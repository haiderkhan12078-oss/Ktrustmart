import json
import logging
import re
import secrets
from datetime import timedelta
from decimal import Decimal
from email.utils import formataddr, parseaddr
from smtplib import SMTPAuthenticationError, SMTPRecipientsRefused, SMTPResponseException

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.decorators import user_passes_test
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.template.loader import render_to_string
from django.core.validators import validate_email
from django.db import transaction
from django.db.models import Sum, Count, Q
from django.http import JsonResponse, HttpResponse
from django.shortcuts import get_object_or_404
from .models import HomeBlock, PaymentMethod, StoreImage
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST
from django.shortcuts import render

from .preview import preview_item
from .access import is_store_owner
from .protection import reserve, slow_down
from .models import AccountPasscode, Category, Order, OrderItem, Product, SavedCartItem, StoreMetric, StoreProfile

mail_logger = logging.getLogger("store.mail")


def image_path(photo_id, fallback=""):
    return f"/api/images/{photo_id}/" if photo_id else fallback


@require_GET
def store_image(request, pk):
    photo = get_object_or_404(StoreImage, pk=pk)
    result = HttpResponse(bytes(photo.data), content_type=photo.mime)
    result["Cache-Control"] = "public, max-age=86400, s-maxage=86400, stale-while-revalidate=3600"
    return result


def active_price(p, now=None):
    now = now or timezone.now()
    deal = min((d for d in p.deals.all() if d.is_active and d.starts_at <= now < d.ends_at
                and 0 < d.deal_price < p.current_price), key=lambda d: d.ends_at, default=None)
    current = deal.deal_price if deal and deal.deal_price < p.current_price else p.current_price
    return current, deal


def product_json(p, now=None):
    current, deal = active_price(p, now)
    return {"preview": preview_item(p), "photo": (p.sku or "").removeprefix("DEMO-HOME-") if preview_item(p) else "",
            "id": p.pk, "name": p.name, "slug": p.slug, "description": p.description,
            "category": p.category.name, "category_slug": p.category.slug, "price": str(p.price),
            "sale_price": str(current) if current < p.price else "", "stock": p.stock,
            "trending": p.trending, "image": image_path(p.photo_id, p.image_url), "section": p.section, "deal_ends": deal.ends_at.isoformat() if deal else None}


@ensure_csrf_cookie
@require_GET
def csrf(request):
    return JsonResponse({"ok": True})


@require_GET
def storefront(request):
    profile = StoreProfile.objects.first() or StoreProfile.objects.create()
    categories = Category.objects.filter(is_active=True)
    products = Product.objects.filter(is_active=True, category__is_active=True).select_related("category").prefetch_related("deals")
    now = timezone.now()
    rows = []
    offer = None
    next_change = None
    for product in products:
        row = product_json(product, now)
        rows.append(row)
        for deal in product.deals.all():
            if not deal.is_active or not 0 < deal.deal_price < product.current_price or deal.ends_at <= now:
                continue
            boundary = deal.starts_at if deal.starts_at > now else deal.ends_at
            if next_change is None or boundary < next_change:
                next_change = boundary
            if product.stock and deal.starts_at <= now and (offer is None or deal.ends_at < offer[0]):
                offer = (deal.ends_at, row | {"title": deal.title, "ends_at": deal.ends_at.isoformat(),
                                             "deal_price": row["sale_price"]})
    blocks = {}
    for block in HomeBlock.objects.filter(is_active=True).select_related("category"):
        if block.category and not block.category.is_active:
            continue
        blocks.setdefault(block.kind, []).append({
            "id": block.pk, "title": block.title, "body": block.body, "label": block.label,
            "image": image_path(block.photo_id, block.image_url), "slot": block.default_photo,
            "category": block.category.slug if block.category else "",
        })
    if not settings.SALES_ENABLED:
        browsing = {
            "Pay your way": ("Save favourites", "Use the heart on a product to save it on this device."),
            "Order updates": ("Pick up where you left off", "Sign in to keep your shopping bag across devices."),
            "What are the delivery charges?": ("Can I order now?", "Checkout is closed. No orders or payments are being taken."),
            "How long does delivery take?": ("How do I find a product?", "Use search or browse by room and category."),
            "Is Cash on Delivery available?": ("Can I save my bag?", "Sign in to keep your bag across devices."),
            "How will my order be confirmed?": ("How can I reset my password?", "Choose Forgot your password at login to receive an email code."),
            "How can I track my order?": ("How do I get help?", "Use the contact links in the menu to reach us."),
        }
        for block in blocks.get("promise", []) + blocks.get("faq", []):
            if block["title"] in browsing:
                block["title"], block["body"] = browsing[block["title"]]
    methods = list(PaymentMethod.objects.filter(is_active=True).values(
        "id", "name", "kind", "account_title", "account_number", "instructions", "requires_reference"))
    return JsonResponse({"sales_enabled": settings.SALES_ENABLED,
                         "payment_methods": methods if settings.SALES_ENABLED else [], "blocks": blocks, "store": {"name": profile.name, "tagline": profile.tagline,
                                    "homepage": profile.homepage, "logo": image_path(profile.logo_id),
                                    "header_color": profile.header_color, "footer_color": profile.footer_color,
                                    "text_color": profile.text_color, "facebook": profile.facebook_url,
                                    "announcement_text": profile.announcement_text, "hero_title": profile.hero_title,
                                    "hero_subtitle": profile.hero_subtitle, "hero_image_url": image_path(profile.hero_photo_id, profile.hero_image_url),
                                    "accent_color": profile.accent_color, "background_color": profile.background_color,
                                    "email": profile.email,
                                    "whatsapp": profile.whatsapp, "instagram": profile.instagram_url,
                                    "tiktok": profile.tiktok_url, "delivery_fee": str(profile.delivery_fee),
                                    "free_delivery_from": str(profile.free_delivery_from or ""),
                                    "advance_note": profile.advance_payment_note if settings.SALES_ENABLED else ""},
                         "categories": [{"id": c.pk, "name": c.name, "slug": c.slug, "icon": c.icon, "image": image_path(c.photo_id, c.image_url)} for c in categories],
                         "products": rows,
                         "next_price_change": next_change.isoformat() if next_change else None,
                         "deal": offer[1] if offer else None})


def is_customer(user):
    return user.is_authenticated and not user.is_staff and not user.is_superuser


def user_json(user):
    return {"name": user.get_full_name() or user.username, "email": user.email}


@require_GET
def account(request):
    if not is_customer(request.user):
        return JsonResponse({"user": None, "orders": []})
    orders = request.user.store_orders.prefetch_related("items")
    return JsonResponse({"user": user_json(request.user), "orders": [{"reference": o.reference, "status": o.status,
        "total": str(o.total), "created_at": o.created_at.isoformat(),
        "items": [{"name": i.product_name, "quantity": i.quantity} for i in o.items.all()]} for o in orders]})


@require_GET
def customer_cart(request):
    if not is_customer(request.user):
        return JsonResponse({"error": "Log in to sync your saved bag."}, status=401)
    items = SavedCartItem.objects.filter(user=request.user, product__is_active=True, product__category__is_active=True).select_related("product").prefetch_related("product__deals")
    return JsonResponse({"items": [{"id": item.product_id, "name": item.product.name, "price": str(active_price(item.product)[0]),
        "image": image_path(item.product.photo_id, item.product.image_url), "stock": item.product.stock, "quantity": min(item.quantity, item.product.stock)} for item in items if item.product.stock > 0]})


@require_POST
def save_customer_cart(request):
    if not is_customer(request.user):
        return JsonResponse({"error": "Log in to sync your saved bag."}, status=401)
    items = read_json(request).get("items")
    if not isinstance(items, list) or len(items) > 50:
        return JsonResponse({"error": "Invalid shopping bag."}, status=400)
    quantities = {}
    for item in items:
        if (not isinstance(item, dict) or type(item.get("id")) is not int or
                not 0 < item["id"] < 2**63 or item["id"] in quantities or
                type(item.get("quantity")) is not int or not 1 <= item["quantity"] <= 99):
            return JsonResponse({"error": "Invalid shopping bag."}, status=400)
        quantities[item["id"]] = item["quantity"]
    with transaction.atomic():
        get_user_model().objects.select_for_update().get(pk=request.user.pk)
        products = Product.objects.filter(pk__in=quantities, is_active=True, category__is_active=True, stock__gt=0)
        rows = [SavedCartItem(user=request.user, product=p, quantity=min(quantities[p.pk], p.stock)) for p in products]
        SavedCartItem.objects.filter(user=request.user).delete()
        SavedCartItem.objects.bulk_create(rows)
    return JsonResponse({"ok": True})


def read_json(request):
    try:
        data = json.loads(request.body or b"{}")
        return data if isinstance(data, dict) else {}
    except (json.JSONDecodeError, TypeError):
        return {}


@require_POST
def send_account_code(request):
    data = read_json(request)
    email = str(data.get("email", "")).strip().lower()
    purpose = str(data.get("purpose", ""))
    if purpose not in ("register", "reset"):
        return JsonResponse({"error": "Invalid passcode request."}, status=400)
    try:
        validate_email(email)
    except ValidationError:
        return JsonResponse({"error": "Enter a valid email address."}, status=400)

    if len(email) > 150:
        return JsonResponse({"error": "Use an email address up to 150 characters."}, status=400)
    wait = reserve("passcode-mailbox", email, limit=6, seconds=3600)
    if wait:
        return slow_down(request, wait)
    User = get_user_model()
    user = User.objects.filter(email__iexact=email, is_active=True, is_staff=False, is_superuser=False).first()
    if purpose == "register" and (email == settings.STORE_OWNER_EMAIL or User.objects.filter(email__iexact=email).exists() or User.objects.filter(username__iexact=email).exists()):
        return JsonResponse({"error": "An account with this email already exists."}, status=409)
    # Keep password-reset responses identical for known and unknown addresses.
    if purpose == "reset" and not user:
        return JsonResponse({"message": "If an account exists, a passcode has been sent."})

    now = timezone.now()
    recent = AccountPasscode.objects.filter(email=email, purpose=purpose, created_at__gt=now - timedelta(seconds=60)).exists()
    if recent:
        if purpose == "reset":
            return JsonResponse({"message": "If an account exists, a passcode has been sent."})
        return JsonResponse({"error": "Please wait one minute before requesting another passcode."}, status=429)
    AccountPasscode.objects.filter(expires_at__lt=now).delete()
    AccountPasscode.objects.filter(email=email, purpose=purpose, used_at__isnull=True).delete()
    code = f"{secrets.randbelow(1_000_000):06d}"
    record = AccountPasscode.objects.create(email=email, purpose=purpose, code_hash=make_password(code), expires_at=now + timedelta(minutes=10))
    reset = purpose == "reset"
    heading = "Reset your password" if reset else "Verify your email"
    subject = "Your KTrustmart password reset code" if reset else "Your KTrustmart verification code"
    summary = ("Enter this code on KTrustmart to set a new password." if reset else
               "Enter this code on KTrustmart to finish signing up.")
    note = ("If you didn’t request this, your password is unchanged." if reset else
            "If you didn’t sign up, you can ignore this email.")
    message = (f"{summary}\n\nYour KTrustmart passcode is {code}. It expires in 10 minutes.\n\n"
               f"Keep this code private.\n{note}")
    try:
        sender = formataddr(("KTrustmart", parseaddr(settings.DEFAULT_FROM_EMAIL)[1]))
        html = render_to_string("store/passcode.html", {
            "heading": heading, "summary": summary, "note": note, "code": code,
        })
        sent = send_mail(subject, message, sender, [email], fail_silently=False, html_message=html)
        if sent != 1:
            raise RuntimeError("The email service did not accept the message.")
    except Exception as exc:
        # SMTP replies and exception bodies may include addresses or message contents.
        if isinstance(exc, SMTPAuthenticationError):
            reason = "authentication"
        elif isinstance(exc, SMTPRecipientsRefused):
            reason = "recipient_rejected"
        elif isinstance(exc, SMTPResponseException):
            reason = "smtp_rejected"
        elif isinstance(exc, OSError):
            reason = "connection"
        else:
            reason = "send_failed"
        status = exc.smtp_code if isinstance(exc, SMTPResponseException) else None
        mail_logger.error("OTP mail failed purpose=%s reason=%s smtp_status=%s", purpose, reason, status)
        record.delete()
        return JsonResponse({"error": "We could not send the email right now. Please try again shortly."}, status=503)
    if purpose == "reset":
        message = "If an account exists, a passcode has been sent."
    elif settings.EMAIL_BACKEND.endswith("console.EmailBackend"):
        message = "Local email preview is active: check the Django server window for your 6-digit passcode. Set SMTP details in .env to send real email."
    else:
        message = "A 6-digit passcode has been sent to your email."
    return JsonResponse({"message": message})


def get_valid_passcode(email, purpose, code):
    if not re.fullmatch(r"\d{6}", code):
        return None, "Enter the 6-digit passcode from your email."
    record = AccountPasscode.objects.select_for_update().filter(email=email, purpose=purpose, used_at__isnull=True,
        expires_at__gt=timezone.now(), attempts__lt=5).first()
    if not record:
        return None, "That passcode has expired or is no longer valid. Request a new one."
    if not check_password(code, record.code_hash):
        record.attempts += 1
        record.save(update_fields=["attempts"])
        return None, "That passcode is incorrect. Check it and try again."
    return record, None


@require_POST
def register(request):
    data = read_json(request)
    email = str(data.get("email", "")).strip().lower()
    name = str(data.get("name", "")).strip()
    password = str(data.get("password", ""))
    if len(email) > 150:
        return JsonResponse({"error": "Use an email address up to 150 characters."}, status=400)
    if len(name) < 2:
        return JsonResponse({"error": "Enter your name."}, status=400)
    try:
        validate_email(email)
        validate_password(password)
    except ValidationError as exc:
        return JsonResponse({"error": " ".join(exc.messages)}, status=400)
    User = get_user_model()
    if (email == settings.STORE_OWNER_EMAIL or User.objects.filter(email__iexact=email).exists() or User.objects.filter(username__iexact=email).exists()):
        return JsonResponse({"error": "An account with this email already exists."}, status=409)
    with transaction.atomic():
        record, error = get_valid_passcode(email, "register", str(data.get("code", "")).strip())
        if error:
            return JsonResponse({"error": error}, status=400)
        user = User.objects.create_user(username=email, email=email, password=password, first_name=name[:150])
        record.used_at = timezone.now()
        record.save(update_fields=["used_at"])
    login(request, user)
    StoreMetric.objects.create(event="register", customer=user)
    return JsonResponse({"user": user_json(user)}, status=201)


@require_POST
def reset_password(request):
    data = read_json(request)
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    try:
        validate_email(email)
        validate_password(password)
    except ValidationError as exc:
        return JsonResponse({"error": " ".join(exc.messages)}, status=400)
    User = get_user_model()
    user = User.objects.filter(email__iexact=email, is_active=True, is_staff=False, is_superuser=False).first()
    if not user:
        return JsonResponse({"error": "That passcode has expired or is no longer valid. Request a new one."}, status=400)
    with transaction.atomic():
        record, error = get_valid_passcode(email, "reset", str(data.get("code", "")).strip())
        if error:
            return JsonResponse({"error": error}, status=400)
        user.set_password(password)
        user.save(update_fields=["password"])
        record.used_at = timezone.now()
        record.save(update_fields=["used_at"])
    return JsonResponse({"message": "Password updated. You can now log in."})


@require_POST
def sign_in(request):
    try:
        data = read_json(request)
        email = str(data.get("email", "")).strip().lower()
        user = authenticate(request, username=email, password=str(data.get("password", "")))
        if not user or user.is_staff or user.is_superuser:
            return JsonResponse({"error": "Email or password is incorrect."}, status=401)
        login(request, user)
        StoreMetric.objects.create(event="login", customer=user)
        return JsonResponse({"user": user_json(user)})
    except (json.JSONDecodeError, TypeError):
        return JsonResponse({"error": "Invalid request."}, status=400)


@require_POST
def sign_out(request):
    logout(request)
    return JsonResponse({"ok": True})


@require_POST
def metric(request):
    try:
        event = json.loads(request.body or b"{}").get("event")
    except (json.JSONDecodeError, AttributeError):
        event = None
    if event not in ("page_view", "cart"):
        return JsonResponse({"error": "Unknown event."}, status=400)
    if not request.user.is_staff:
        StoreMetric.objects.create(event=event, customer=request.user if is_customer(request.user) else None)
    return JsonResponse({"ok": True})


def sales_summary():
    today = timezone.localdate()
    created = Q(created_at__date=today)
    delivered = Q(status="delivered")
    delivered_today = delivered & Q(delivered_at__date=today)
    # Keep event, order and line-item aggregates independent to avoid fan-out.
    events = {}
    for event, label in (("login", "logins"), ("cart", "cart_additions"), ("page_view", "page_views")):
        events[label + "_total"] = Count("pk", filter=Q(event=event))
        events[label + "_today"] = Count("pk", filter=Q(event=event) & created)
    for event, label in (("login", "unique_logins"), ("cart", "unique_carts")):
        events[label] = Count("customer", filter=Q(event=event), distinct=True)
        events[label + "_today"] = Count("customer", filter=Q(event=event) & created, distinct=True)
    result = StoreMetric.objects.aggregate(**events)
    result.update(get_user_model().objects.filter(is_staff=False, is_superuser=False).aggregate(
        signups_today=Count("pk", filter=Q(date_joined__date=today)), signups_total=Count("pk")))
    result.update(SavedCartItem.objects.aggregate(
        saved_cart_items=Sum("quantity", default=0), customers_with_saved_carts=Count("user", distinct=True)))
    result.update(Order.objects.aggregate(
        orders_total=Count("pk"), orders_today=Count("pk", filter=created),
        pending_orders=Count("pk", filter=Q(status="pending")),
        pending_today=Count("pk", filter=created & Q(status="pending")),
        customers_with_orders=Count("user", distinct=True),
        delivered_total=Count("pk", filter=delivered),
        buyers=Count("user", filter=delivered, distinct=True),
        buyers_today=Count("user", filter=delivered_today, distinct=True),
        guest_orders=Count("pk", filter=delivered & Q(user=None)),
        paid_deliveries=Sum("total", filter=delivered & Q(paid=True), default=0),
        unpaid_deliveries=Sum("total", filter=delivered & Q(paid=False), default=0),
        advance_review=Count("pk", filter=Q(payment_method="ADVANCE", paid=False) & ~Q(status="cancelled")),
        cancelled_paid=Count("pk", filter=Q(status="cancelled", paid=True)),
        delivered_revenue=Sum("total", filter=delivered, default=0),
        delivered_revenue_today=Sum("total", filter=delivered_today, default=0)))
    result.update(OrderItem.objects.filter(order__status="delivered").aggregate(
        products_delivered=Sum("quantity", default=0),
        delivered_units_today=Sum("quantity", filter=Q(order__delivered_at__date=today), default=0)))
    for key in ("delivered_revenue", "delivered_revenue_today"):
        result[key] = str(result[key])
    return result


@require_GET
def dashboard_metrics(request):
    if not is_store_owner(request.user):
        return JsonResponse({"error": "Admin login required."}, status=403)
    return JsonResponse(sales_summary())


@user_passes_test(is_store_owner, login_url="/admin/login/")
def admin_report(request):
    metrics = sales_summary()
    context = {
        **metrics, "today": timezone.localdate(),
        "views_today": metrics["page_views_today"], "views_total": metrics["page_views_total"],
        "cart_today": metrics["cart_additions_today"], "cart_total": metrics["cart_additions_total"],
        "order_total": metrics["orders_total"], "products_sold": metrics["products_delivered"],
        "revenue": metrics["delivered_revenue"], "units_today": metrics["delivered_units_today"],
        "revenue_today": metrics["delivered_revenue_today"],
    }
    context["recent"] = Order.objects.all()[:6]
    context["low_stock"] = Product.objects.filter(stock__lte=5, is_active=True).exclude(sku__startswith="DEMO-").order_by("stock")[:6]
    context["leaders"] = OrderItem.objects.filter(order__status="delivered").values("product_name").annotate(units=Sum("quantity")).order_by("-units")[:6]
    return render(request, "store/admin_report.html", context)


@require_POST
def place_order(request):
    if not settings.SALES_ENABLED:
        return JsonResponse({"error": "Checkout is closed."}, status=403)
    try:
        data = read_json(request)
        items = data.get("items", [])
        if not isinstance(items, list) or not items or len(items) > 30 or not all(isinstance(item, dict) for item in items):
            return JsonResponse({"error": "Your cart is empty or too large."}, status=400)
        name, phone, city, address = [str(data.get(k, "")).strip() for k in ("name", "phone", "city", "address")]
        if not 2 <= len(name) <= 100 or not re.fullmatch(r"03\d{9}", phone) or not 2 <= len(city) <= 80 or not 4 <= len(address) <= 350:
            return JsonResponse({"error": "Check your name, mobile number, city and delivery address."}, status=400)
        method = data.get("payment_method")
        if method not in ("COD", "ADVANCE"):
            return JsonResponse({"error": "Choose Cash on Delivery or Advance payment."}, status=400)
        channel = data.get("payment_channel") or ("Cash on Delivery" if method == "COD" else "")
        reference = data.get("transaction_id", "")
        profile = StoreProfile.objects.first() or StoreProfile.objects.create()
        with transaction.atomic():
            options = PaymentMethod.objects.select_for_update().filter(is_active=True, kind=method, name=channel)
            if "payment_option_id" in data:
                options = options.filter(pk=data["payment_option_id"])
            option = options.first()
            if not option:
                return JsonResponse({"error": "This payment option is unavailable. Please choose again."}, status=409)
            if option.requires_reference and (not isinstance(reference, str) or not 4 <= len(reference.strip()) <= 80):
                return JsonResponse({"error": "Enter your transaction ID to confirm the transfer."}, status=400)
            subtotal = Decimal("0.00")
            locked = []
            seen = set()
            for item in items:
                product = Product.objects.select_for_update().filter(pk=item.get("product_id"), is_active=True, category__is_active=True).first()
                if product and (preview_item(product) or product.pk in seen):
                    return JsonResponse({"error": "Remove preview or duplicate items before ordering."}, status=400)
                if product:
                    seen.add(product.pk)
                quantity = item.get("quantity")
                if not product or not isinstance(quantity, int) or quantity < 1 or quantity > 99 or quantity > product.stock:
                    return JsonResponse({"error": "A product is out of stock or the quantity changed."}, status=409)
                price, _ = active_price(product)
                locked.append((product, quantity, price))
                subtotal += price * quantity
            delivery = Decimal("0") if profile.free_delivery_from and subtotal >= profile.free_delivery_from else profile.delivery_fee
            if "expected_total" in data and str(subtotal + delivery) != data["expected_total"]:
                return JsonResponse({"error": "Prices changed. Please review your updated total."}, status=409)
            order = Order.objects.create(reference="KT-" + secrets.token_hex(5).upper(), user=request.user if is_customer(request.user) else None,
                customer_name=name, email=str(data.get("email", "")).strip()[:254], phone=phone, city=city, address=address,
                note=str(data.get("note", "")).strip()[:300], payment_method=method, payment_channel=option.name,
                transaction_id=reference.strip() if option.requires_reference else "", subtotal=subtotal, delivery_fee=delivery, total=subtotal + delivery)
            for product, quantity, price in locked:
                OrderItem.objects.create(order=order, product=product, product_name=product.name, unit_price=price, quantity=quantity)
                product.stock -= quantity
                product.save(update_fields=["stock"])
            if is_customer(request.user):
                SavedCartItem.objects.filter(user=request.user).delete()
            StoreMetric.objects.create(event="checkout")
        return JsonResponse({"reference": order.reference, "total": str(order.total)}, status=201)
    except (json.JSONDecodeError, TypeError, ValueError):
        return JsonResponse({"error": "Invalid checkout details."}, status=400)
