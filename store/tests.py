import re
from decimal import Decimal
from datetime import timedelta
from smtplib import SMTPAuthenticationError, SMTPRecipientsRefused
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.management import call_command
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from .models import Category, Deal, Order, Product, StoreMetric
from .views import sales_summary
from .protection import reserve
from .models import AccountPasscode, PaymentMethod, RequestWindow


@override_settings(STORE_OWNER_EMAIL="owner@example.invalid")
class StoreTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_store")
        cls.owner = get_user_model().objects.create_superuser(
            username="owner", email="owner@example.invalid")
        cls.buyer = get_user_model().objects.create_user(
            username="customer", email="customer@example.invalid")
        cls.product = Product.objects.create(
            name="Tray", slug="tray", sku="T01", price=Decimal("600.00"),
            stock=3, category=Category.objects.first())

    @override_settings(SALES_ENABLED=False)
    def test_browsing_without_sales(self):
        body = self.client.get("/api/store/").json()
        self.assertFalse(body["sales_enabled"])
        self.assertEqual(body["payment_methods"], [])
        self.assertEqual(body["store"]["advance_note"], "")
        self.assertTrue(body["products"])
        response = self.client.post("/api/orders/", {}, content_type="application/json")
        self.assertEqual(response.status_code, 403)
        self.assertFalse(Order.objects.exists())

    @override_settings(DEFAULT_FROM_EMAIL="Sender <store@example.invalid>")
    def test_email_passcode_cards(self):
        for purpose, email, heading in [
            ("register", "new@example.invalid", "Verify your email"),
            ("reset", self.buyer.email, "Reset your password"),
        ]:
            with self.subTest(purpose=purpose):
                response = self.client.post("/api/account/send-code/", {
                    "purpose": purpose, "email": email,
                }, content_type="application/json")
                self.assertEqual(response.status_code, 200)
                message = mail.outbox[-1]
                self.assertEqual(message.to, [email])
                mime = message.message()
                self.assertEqual(mime["From"], "KTrustmart <store@example.invalid>")
                self.assertEqual(mime.get_content_type(), "multipart/alternative")
                expected = "password reset" if purpose == "reset" else "verification"
                self.assertEqual(message.subject, f"Your KTrustmart {expected} code")
                code = re.search(r"passcode is (\d{6})", message.body).group(1)
                self.assertNotIn(code, message.subject)
                self.assertNotIn(code, response.content.decode())
                html = message.alternatives[0]
                self.assertEqual(html.mimetype, "text/html")
                self.assertNotRegex(html.content, r"(?i)<img|href=|display:\s*none")
                for text in (code, heading, "10 minutes", "Keep this code private"):
                    self.assertIn(text, html.content)

    def test_mail_failures_are_private_and_discard_unsent_codes(self):
        address = "test-recipient@example.invalid"
        for failure, reason in [
            (SMTPAuthenticationError(535, b"private-reply"), "authentication"),
            (SMTPRecipientsRefused({address: (550, b"private-reply")}), "recipient_rejected"),
            (TimeoutError("private-reply"), "connection"),
        ]:
            with self.subTest(reason=reason), patch("store.views.send_mail", side_effect=failure) as send:
                with self.assertLogs("store.mail", level="ERROR") as logs:
                    response = self.client.post("/api/account/send-code/", {
                        "purpose": "register", "email": address,
                    }, content_type="application/json")
                self.assertEqual(response.status_code, 503)
                self.assertFalse(AccountPasscode.objects.filter(email=address).exists())
                self.assertIn("reason=" + reason, logs.output[0])
                code = re.search(r"passcode is (\d{6})", send.call_args.args[1]).group(1)
                for value in (code, address, "private-reply"):
                    self.assertNotIn(value, str(logs.output) + response.content.decode())

    def test_owner_and_shopper_sessions(self):
        self.client.force_login(self.buyer)
        self.assertEqual(self.client.get("/admin/").status_code, 302)
        self.assertEqual(self.client.get("/api/admin/metrics/").status_code, 403)
        self.client.force_login(self.owner)
        self.assertEqual(self.client.get("/admin/").status_code, 200)
        self.assertEqual(self.client.get("/admin/store-report/").status_code, 200)
        self.assertIsNone(self.client.get("/api/account/").json()["user"])
        self.assertEqual(self.client.get("/api/account/cart/").status_code, 401)

    def test_admin_expiry_and_private_responses(self):
        from django.conf import settings
        self.client.force_login(self.owner)
        for path in ("/admin/", "/admin/store-report/", "/api/admin/metrics/", "/api/account/"):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200)
            self.assertIn("no-store", response["Cache-Control"])
            self.assertIn("frame-ancestors 'none'", response["Content-Security-Policy"])
        self.assertEqual(self.client.session.get_expiry_age(), settings.OWNER_IDLE_SECONDS)

    def test_request_window_accounting(self):
        from django.utils import timezone
        self.assertEqual(reserve("test", "sample", 2), 0)
        self.assertEqual(reserve("test", "sample", 2), 0)
        self.assertGreater(reserve("test", "sample", 2), 0)
        self.assertEqual(RequestWindow.objects.get().hits, 2)
        RequestWindow.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(reserve("test", "sample", 2), 0)
        self.assertEqual(RequestWindow.objects.get().hits, 1)

    def test_local_admin_login_through_vite(self):
        from django.conf import settings
        from secrets import token_urlsafe
        if settings.ON_VERCEL or "http://127.0.0.1:5174" not in settings.CSRF_TRUSTED_ORIGINS:
            self.skipTest("Local Vite origins are only configured for development.")
        password = token_urlsafe(24)
        self.owner.set_password(password)
        self.owner.save()
        url = "/admin/login/?next=/admin/"
        for origin in ("http://127.0.0.1:5174", "http://localhost:5174", "http://127.0.0.1:5173"):
            browser = Client(enforce_csrf_checks=True)
            browser.get(url)
            form = {"username": self.owner.email, "password": password, "next": "/admin/"}
            self.assertEqual(browser.post(url, form, HTTP_ORIGIN=origin).status_code, 403)
            form["csrfmiddlewaretoken"] = browser.cookies[settings.CSRF_COOKIE_NAME].value
            self.assertRedirects(browser.post(url, form, HTTP_ORIGIN=origin), "/admin/")

    def test_bag_survives_invalid_update_and_uses_deal_price(self):
        self.client.force_login(self.buyer)
        line = {"id": self.product.pk, "quantity": 2}
        path = "/api/account/cart/save/"
        self.assertEqual(self.client.post(path, {"items": [line]}, content_type="application/json").status_code, 200)
        self.assertEqual(self.client.post(path, {"items": [line, line]}, content_type="application/json").status_code, 400)
        now = timezone.now()
        Deal.objects.create(product=self.product, starts_at=now, ends_at=now+timedelta(days=2), deal_price=500)
        items = self.client.get("/api/account/cart/").json()["items"]
        self.assertEqual((items[0]["quantity"], items[0]["price"]), (2, "500.00"))

    def test_reporting_and_stock(self):
        self.client.force_login(self.buyer)
        for _ in range(2):
            StoreMetric.objects.create(customer=self.buyer, event="cart")
        payload = dict(name="Buyer", address="Test address", city="Lahore", phone="03000000000",
                       payment_method="COD", items=[dict(product_id=self.product.pk, quantity=2)])
        self.assertEqual(self.client.post("/api/orders/", payload, content_type="application/json").status_code, 201)
        order = Order.objects.get()
        self.assertEqual(sales_summary()["delivered_units_today"], 0)
        self.client.force_login(self.owner)
        line = order.items.get()
        for status in ("delivered", "cancelled", "cancelled"):
            response = self.client.post(f"/admin/store/order/{order.pk}/change/", {
                "status": status, "items-TOTAL_FORMS": 1, "items-INITIAL_FORMS": 1,
                "items-0-id": line.pk, "items-0-order": order.pk, "_save": "Save"})
            self.assertEqual(response.status_code, 302)
            with self.assertNumQueries(5):
                report = sales_summary()
            self.assertEqual((report["unique_carts"], report["cart_additions_total"]), (1, 2))
            self.assertEqual(report["delivered_units_today"], 2 if status == "delivered" else 0)
            self.assertEqual(Decimal(report["delivered_revenue_today"]), order.total if status == "delivered" else 0)
            self.assertEqual(report["unpaid_deliveries"], order.total if status == "delivered" else 0)
            self.assertEqual(report["paid_deliveries"], 0)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 3)

    def test_custom_payment_method_lifecycle(self):
        self.client.force_login(self.owner)
        response = self.client.post("/admin/store/paymentmethod/add/", {
            "name": "Local transfer", "kind": "ADVANCE", "instructions": "Include the receipt number",
            "account_title": "Example recipient", "account_number": "TEST-1234",
            "sort_order": "1", "is_active": "on", "requires_reference": "on", "_save": "Save",
        })
        self.assertEqual(response.status_code, 302)
        method = PaymentMethod.objects.get(name="Local transfer")
        self.client.force_login(self.buyer)
        choice = self.client.get("/api/store/").json()["payment_methods"][0]
        self.assertEqual(choice["account_number"], "TEST-1234")
        payload = dict(name="Buyer", address="Test address", city="Lahore", phone="03000000000",
                       payment_method=choice["kind"], payment_channel=choice["name"], payment_option_id=method.pk,
                       items=[dict(product_id=self.product.pk, quantity=1)])
        def submit():
            return self.client.post("/api/orders/", payload, content_type="application/json").status_code
        self.assertEqual(submit(), 400)
        payload["transaction_id"] = "TEST-123"
        self.assertEqual(submit(), 201)
        method.is_active = False
        method.save()
        self.assertNotIn(choice, self.client.get("/api/store/").json()["payment_methods"])
        self.assertEqual(submit(), 409)
        method.delete()
        order = Order.objects.get()
        self.assertFalse(order.paid)
        self.assertEqual((order.payment_channel, order.transaction_id), ("Local transfer", "TEST-123"))
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 2)

    def test_all_methods_off(self):
        PaymentMethod.objects.update(is_active=False)
        self.assertEqual(self.client.get("/api/store/").json()["payment_methods"], [])
        response = self.client.post("/api/orders/", dict(
            name="Buyer", address="Test address", city="Lahore", phone="03000000000",
            payment_method="COD", items=[dict(product_id=self.product.pk, quantity=1)]),
            content_type="application/json")
        self.assertEqual(response.status_code, 409)
        self.assertFalse(Order.objects.exists())
