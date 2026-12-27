from django.contrib import admin
from django.contrib.auth import get_user_model
from django.db.models import Count, F, Q
from django.utils import timezone
from datetime import timedelta
from django.utils.html import format_html
from .owner_forms import ProfileForm, ImageForm, LibraryForm, HEADINGS, EXTRA
from .models import HomeBlock, PaymentMethod, StoreImage
from .access import is_store_owner
from .forms import OwnerAuthenticationForm
from .models import Category, Deal, Order, OrderItem, Product, SavedCartItem, StoreMetric, StoreProfile


class OwnerAdminSite(admin.AdminSite):
    site_header = "KTrustmart Store Administration"
    site_title = "KTrustmart Admin"
    index_title = "Store management"
    index_template = "store/admin_index.html"
    login_template = "store/owner_login.html"
    login_form = OwnerAuthenticationForm

    def index(self, request, extra_context=None):
        from .views import sales_summary
        tools = [
            ("Catalogue", [
                ("Products & stock", "store/product", "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M7 5l9 5"),
                ("Categories", "store/category", "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"),
                ("Timed deals", "store/deal", "M21 12l-9 9-10-10V2h9z M7 6a1 1 0 1 0 .01 0"),
                ("Photo library", "store/storeimage", "M3 3h18v18H3z M3 16l5-5 4 4 3-3 6 6 M16 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2"),
            ]),
            ("Sales & customers", [
                ("Orders & payments", "store/order", "M5 7h14l2 14H3z M9 9V5a3 3 0 0 1 6 0v4"),
                ("Payment methods", "store/paymentmethod", "M2 5h20v14H2z M2 10h20 M6 15h4"),
                ("Sales dashboard", "store-report", "M3 3v18h18 M8 17v-5 M13 17V6 M18 17V9"),
                ("Customers", "auth/user", "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0"),
                ("Saved bags", "store/savedcartitem", "M2 3h3l3 13h11l3-9H6 M9 21v-1 M18 21v-1"),
            ]),
            ("Storefront", [
                ("Brand, theme & delivery", "store/storeprofile", "M4 3v18 M12 3v18 M20 3v18 M1 8h6 M9 15h6 M17 10h6"),
                ("Homepage content", "store/homeblock", "M3 3h18v18H3z M3 9h18 M10 9v12"),
                ("Customer activity", "store/storemetric", "M2 12h5l3-9 5 18 3-9h4"),
                ("Change password", "password_change", "M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3"),
            ]),
        ]
        return super().index(request, {"tools_menu": tools, "stats": sales_summary(), **(extra_context or {})})

    def each_context(self, request):
        from django.conf import settings
        context = super().each_context(request)
        context["local_demo"] = getattr(settings, "LOCAL_DEMO", False)
        context["show_local_demo"] = (
            settings.DEBUG and not settings.ON_VERCEL and not context["local_demo"]
            and request.get_host().split(":")[0] in {"127.0.0.1", "localhost"}
            and (settings.BASE_DIR.parent / "Run-Admin-Demo.bat").is_file()
        )
        context["site_url"] = "/"
        return context

    def has_permission(self, request):
        return is_store_owner(request.user)


owner_admin_site = OwnerAdminSite(name="owner_admin")


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("product", "product_name", "unit_price", "quantity")
    can_delete = False


@admin.register(Product, site=owner_admin_site)
class ProductAdmin(admin.ModelAdmin):
    form = ImageForm
    list_per_page = 30
    list_display = ("name", "sku", "category", "price", "sale_price", "stock", "section", "trending", "is_active")
    list_editable = ("price", "sale_price", "stock", "section", "trending", "is_active")
    actions = ("two_day_offer", "hide_preview")
    @admin.action(description="Create a 48-hour deal at 10%% off current prices")
    def two_day_offer(self, request, queryset):
        start = timezone.now()
        count = 0
        for item in queryset.filter(is_active=True, stock__gt=0):
            if item.deals.filter(is_active=True, starts_at__lt=start+timedelta(days=2), ends_at__gt=start).exists():
                continue
            price = round(item.current_price * 9 / 10, 2)
            if 0 < price < item.current_price:
                Deal.objects.create(product=item, title="48-hour offer", starts_at=start, ends_at=start+timedelta(days=2), deal_price=price)
                count += 1
        self.message_user(request, f"Created {count} deals. Unavailable products and overlapping offers were skipped.")

    @admin.action(description="Hide selected preview products")
    def hide_preview(self, request, queryset):
        count = queryset.filter(sku__startswith="DEMO-").update(is_active=False)
        self.message_user(request, f"Hidden {count} preview products.")
    list_filter = ("category", "section", "is_active")
    search_fields = ("name", "sku", "description")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(PaymentMethod, site=owner_admin_site)
class PaymentMethodAdmin(admin.ModelAdmin):
    list_display = ("name", "kind", "account_title", "requires_reference", "sort_order", "is_active")
    list_editable = ("sort_order", "is_active")
    list_filter = ("kind", "is_active")
    search_fields = ("name", "account_title")
    fieldsets = (
        ("Checkout option", {"fields": ("name", "kind", "sort_order", "is_active")}),
        ("Public payment details", {
            "description": "Customers see these details. Verify transfers manually in Orders before marking an order paid.",
            "fields": ("account_title", "account_number", "instructions", "requires_reference"),
        }),
    )


@admin.register(Order, site=owner_admin_site)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("reference", "customer_name", "phone", "city", "total", "payment_method", "payment_channel", "status", "paid", "created_at")
    list_filter = ("status", "payment_method", "payment_channel", "paid", "created_at")
    search_fields = ("reference", "customer_name", "phone", "email")
    readonly_fields = ("reference", "user", "customer_name", "email", "phone", "city", "address", "note", "payment_method", "payment_channel", "transaction_id", "subtotal", "delivery_fee", "total", "created_at")
    inlines = [OrderItemInline]

    def has_add_permission(self, request):
        return False

    def save_model(self, request, obj, form, change):
        previous = Order.objects.select_for_update().get(pk=obj.pk)
        if previous.status != "cancelled" and obj.status == "cancelled":
            for line in previous.items.all():
                Product.objects.filter(pk=line.product_id).update(stock=F("stock") + line.quantity)
        super().save_model(request, obj, form, change)

    def get_readonly_fields(self, request, obj=None):
        return self.readonly_fields + ("delivered_at",) + (("status",) if obj and obj.status == "cancelled" else ())


@admin.register(Category, site=owner_admin_site)
class CategoryAdmin(admin.ModelAdmin):
    form = ImageForm
    list_display = ("name", "slug", "sort_order", "is_active")
    list_editable = ("sort_order", "is_active")
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Deal, site=owner_admin_site)
class DealAdmin(admin.ModelAdmin):
    list_display = ("title", "product", "deal_price", "starts_at", "ends_at", "is_active")
    list_filter = ("is_active", "starts_at", "ends_at")
    search_fields = ("title", "product__name")

@admin.register(StoreProfile, site=owner_admin_site)
class StoreProfileAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "whatsapp", "updated_at")
    form = ProfileForm
    fieldsets = (("Brand & homepage", {"fields": ("name", "tagline", "logo", "upload_logo", "announcement_text", "hero_title", "hero_subtitle", "hero_image_url", "hero_photo", "upload_banner")}),
                 ("Theme", {"fields": ("accent_color", "background_color", "text_color", "header_color", "footer_color")}),
                 ("Homepage titles and visibility", {"classes": ("collapse",), "fields": tuple((key+"_visible", key+"_label", key+"_title") for key in HEADINGS)}),
                 ("Section descriptions", {"classes": ("collapse",), "fields": tuple(EXTRA)}),
                 ("Contact & social links", {"fields": ("email", "whatsapp", "instagram_url", "tiktok_url", "facebook_url")}),
                 ("Delivery & payment", {"fields": ("delivery_fee", "free_delivery_from", "advance_payment_note")}))
    def has_add_permission(self, request):
        return not StoreProfile.objects.exists()


@admin.register(StoreMetric, site=owner_admin_site)
class StoreMetricAdmin(admin.ModelAdmin):
    list_display = ("event", "customer", "created_at")
    list_filter = ("event", "created_at")
    readonly_fields = ("event", "created_at")
    def has_add_permission(self, request):
        return False
    def has_change_permission(self, request, obj=None):
        return False


@admin.register(SavedCartItem, site=owner_admin_site)
class SavedCartItemAdmin(admin.ModelAdmin):
    list_display = ("user", "product", "quantity", "updated_at")
    search_fields = ("user__email", "product__name")
    readonly_fields = ("user", "product", "quantity", "updated_at")
    def has_add_permission(self, request):
        return False
    def has_change_permission(self, request, obj=None):
        return False

@admin.register(HomeBlock, site=owner_admin_site)
class BlockAdmin(admin.ModelAdmin):
    form = ImageForm
    list_display = ("title", "kind", "position", "category", "is_active")
    list_editable = ("position", "is_active")
    list_filter = ("kind", "is_active")
    search_fields = ("title", "body")


@admin.register(StoreImage, site=owner_admin_site)
class PhotoAdmin(admin.ModelAdmin):
    form = LibraryForm
    list_display = ("preview", "name")
    search_fields = ("name",)
    def get_queryset(self, request):
        return super().get_queryset(request).defer("data")
    def has_change_permission(self, request, obj=None):
        return False
    def preview(self, obj):
        return format_html('<img src="/api/images/{}/" alt="" width="72" height="60" style="object-fit:contain">', obj.pk)


@admin.register(get_user_model(), site=owner_admin_site)
class Customers(admin.ModelAdmin):
    list_display = ("email", "first_name", "date_joined", "last_login", "logins", "bag", "orders")
    fields = ("email", "first_name", "date_joined", "last_login", "logins", "bag", "orders")
    readonly_fields = fields
    search_fields = ("email", "first_name")
    ordering = ("-date_joined",)
    def get_queryset(self, request):
        return super().get_queryset(request).filter(is_staff=False, is_superuser=False).annotate(
            login_count=Count("storemetric", filter=Q(storemetric__event="login"), distinct=True),
            bag_count=Count("saved_cart_items", distinct=True),
            order_count=Count("store_orders", distinct=True))
    @admin.display(description="Logins")
    def logins(self, obj):
        return obj.login_count
    @admin.display(description="Bag products")
    def bag(self, obj):
        return obj.bag_count
    def orders(self, obj):
        return obj.order_count
    def has_add_permission(self, request):
        return False
    def has_change_permission(self, request, obj=None):
        return False
    def has_delete_permission(self, request, obj=None):
        return False
