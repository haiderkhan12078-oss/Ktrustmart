from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class Category(models.Model):
    photo = models.ForeignKey("StoreImage", null=True, blank=True, on_delete=models.SET_NULL)
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True)
    icon = models.CharField(max_length=40, default="home")
    image_url = models.URLField(blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "name"]

    def __str__(self):
        return self.name


class Product(models.Model):
    photo = models.ForeignKey("StoreImage", null=True, blank=True, on_delete=models.SET_NULL)
    trending = models.BooleanField(default=False, help_text="Show in the six-item homepage carousel.")
    name = models.CharField(max_length=140)
    slug = models.SlugField(max_length=160, unique=True)
    description = models.TextField(blank=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    sku = models.CharField(max_length=60, blank=True, unique=True, null=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    sale_price = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    stock = models.PositiveIntegerField(default=0)
    image_url = models.URLField(blank=True)
    section = models.CharField(max_length=20, choices=[("new", "New arrivals"), ("featured", "Featured"), ("best", "Best sellers")], default="new")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def current_price(self):
        return self.sale_price if self.sale_price and self.sale_price < self.price else self.price

    def __str__(self):
        return self.name

    def clean(self):
        if self.price is not None and self.price <= 0:
            raise ValidationError({"price": "Enter a positive regular price."})
        if self.sale_price is not None and self.sale_price <= 0:
            raise ValidationError({"sale_price": "Enter a positive sale price."})
        if self.sale_price is not None and self.price is not None and self.sale_price >= self.price:
            raise ValidationError({"sale_price": "Sale price must be lower than the regular price."})


class Deal(models.Model):
    title = models.CharField(max_length=100, default="Today’s offer")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="deals")
    deal_price = models.DecimalField(max_digits=10, decimal_places=2)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.title}: {self.product}"

    def clean(self):
        if self.deal_price is not None and self.deal_price <= 0:
            raise ValidationError({"deal_price": "Enter a positive deal price."})
        if self.product_id and self.deal_price is not None and self.deal_price >= self.product.current_price:
            raise ValidationError({"deal_price": "Deal price must be lower than the current product price."})
        if self.starts_at and self.ends_at and self.ends_at <= self.starts_at:
            raise ValidationError({"ends_at": "Deal end time must be after its start time."})


class StoreProfile(models.Model):
    facebook_url = models.URLField(blank=True)
    logo = models.ForeignKey("StoreImage", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    hero_photo = models.ForeignKey("StoreImage", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    homepage = models.JSONField(default=dict, blank=True, editable=False)
    text_color = models.CharField(max_length=7, default="#262523")
    header_color = models.CharField(max_length=7, default="#ffffff")
    footer_color = models.CharField(max_length=7, default="#181817")
    name = models.CharField(max_length=100, default="KTrustmart.shop")
    tagline = models.CharField(max_length=180, default="Home essentials, thoughtfully chosen.")
    announcement_text = models.CharField(max_length=220, default="Thoughtful home essentials · Cash on Delivery nationwide · Need help choosing? WhatsApp us")
    hero_title = models.CharField(max_length=140, default="Timeless pieces for a beautiful home")
    hero_subtitle = models.CharField(max_length=240, default="Everyday home and kitchen essentials, thoughtfully chosen for the way you live.")
    hero_image_url = models.URLField(blank=True)
    accent_color = models.CharField(max_length=7, default="#aa8241", help_text="Hex color, for example #aa8241")
    background_color = models.CharField(max_length=7, default="#ffffff", help_text="Hex color, for example #ffffff")
    email = models.EmailField(default="khuzaimtrust@gmail.com")
    whatsapp = models.CharField(max_length=24, default="03288837827")
    instagram_url = models.URLField(blank=True)
    tiktok_url = models.URLField(blank=True)
    delivery_fee = models.DecimalField(max_digits=8, decimal_places=2, default=200)
    free_delivery_from = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    advance_payment_note = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class PaymentMethod(models.Model):
    KINDS = [("COD", "Pay on delivery"), ("ADVANCE", "Manual advance payment")]
    name = models.CharField(max_length=80, unique=True, help_text="Name shown at checkout, such as JazzCash or bank transfer.")
    kind = models.CharField(max_length=10, choices=KINDS, default="ADVANCE")
    account_title = models.CharField(max_length=120, blank=True, help_text="Public recipient name for transfers.")
    account_number = models.CharField("Receiving number or IBAN", max_length=80, blank=True,
                                      help_text="Visible to customers. Never enter a PIN, password, secret key or card number.")
    instructions = models.TextField(max_length=600, blank=True, help_text="Public payment steps or transfer instructions.")
    requires_reference = models.BooleanField("Ask for a transaction ID", default=True)
    is_active = models.BooleanField("Show at checkout", default=False)
    sort_order = models.PositiveSmallIntegerField("Display order", default=10)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("sort_order", "name")

    def __str__(self):
        return self.name

    def clean(self):
        self.name = self.name.strip()
        if PaymentMethod.objects.exclude(pk=self.pk).filter(name__iexact=self.name).exists():
            raise ValidationError({"name": "Choose a unique payment method name."})
        if self.kind == "COD":
            self.requires_reference = False
            if self.account_number or self.account_title:
                raise ValidationError("Choose manual advance payment to display a receiving account.")


class Order(models.Model):
    STATUS = [(x, x.title()) for x in ("pending", "confirmed", "processing", "shipped", "delivered", "cancelled")]
    PAYMENT = [("COD", "Cash on Delivery"), ("ADVANCE", "Advance payment")]
    reference = models.CharField(max_length=24, unique=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, blank=True, null=True, related_name="store_orders")
    customer_name = models.CharField(max_length=100)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20)
    city = models.CharField(max_length=80)
    address = models.CharField(max_length=350)
    note = models.CharField(max_length=300, blank=True)
    payment_method = models.CharField(max_length=10, choices=PAYMENT)
    payment_channel = models.CharField(max_length=80, blank=True)
    transaction_id = models.CharField(max_length=80, blank=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    delivery_fee = models.DecimalField(max_digits=8, decimal_places=2)
    total = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=16, choices=STATUS, default="pending")
    paid = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    delivered_at = models.DateTimeField(null=True, editable=False, db_index=True)

    def save(self, *args, **kwargs):
        fields = kwargs.get("update_fields")
        if fields is None or "status" in fields:
            if self.status == "delivered":
                self.delivered_at = self.delivered_at or timezone.now()
            else:
                self.delivered_at = None
            if fields is not None:
                kwargs["update_fields"] = set(fields) | {"delivered_at"}
        super().save(*args, **kwargs)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.reference


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    product_name = models.CharField(max_length=140)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveSmallIntegerField()


class StoreMetric(models.Model):
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    event = models.CharField(max_length=20, choices=[("page_view", "Page view"), ("register", "Customer registration"), ("login", "Customer login"), ("cart", "Add to cart"), ("checkout", "Checkout")])
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class RequestWindow(models.Model):
    """Short-lived counters shared across app instances. No raw addresses or emails."""
    key = models.CharField(max_length=64, primary_key=True)
    hits = models.PositiveIntegerField(default=0)
    expires_at = models.DateTimeField(db_index=True)


class AccountPasscode(models.Model):
    PURPOSE = [("register", "Verify new account"), ("reset", "Reset password")]
    email = models.EmailField(db_index=True)
    purpose = models.CharField(max_length=10, choices=PURPOSE)
    code_hash = models.CharField(max_length=128)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(db_index=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    used_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["email", "purpose", "created_at"])]

    def __str__(self):
        return f"{self.purpose} code for {self.email}"


class SavedCartItem(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_cart_items")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="saved_by_customers")
    quantity = models.PositiveSmallIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [models.UniqueConstraint(fields=["user", "product"], name="unique_customer_saved_cart_product")]

    def __str__(self):
        return f"{self.user} · {self.product} × {self.quantity}"

class StoreImage(models.Model):
    """Small, immutable catalogue images stored alongside the product data."""
    name = models.CharField(max_length=150)
    data = models.BinaryField()
    mime = models.CharField(max_length=20, editable=False)

    def __str__(self):
        return self.name


class HomeBlock(models.Model):
    kind = models.CharField(max_length=16, choices=[
        ("hero", "Banner slide"), ("feature", "Featured collection"),
        ("promise", "Store promise"), ("tile", "Collection tile"),
        ("faq", "FAQ"), ("social", "Instagram tile"), ("review", "Customer feedback"),
    ])
    label = models.CharField(max_length=90, blank=True)
    title = models.CharField(max_length=180)
    body = models.TextField(blank=True)
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL)
    photo = models.ForeignKey(StoreImage, null=True, blank=True, on_delete=models.SET_NULL)
    image_url = models.URLField(blank=True)
    default_photo = models.PositiveSmallIntegerField(null=True, editable=False)
    position = models.PositiveSmallIntegerField(default=1)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["kind", "position", "pk"]
        verbose_name = "homepage block"

    def __str__(self):
        return self.title

    def clean(self):
        if self.kind in ("hero", "feature", "tile", "social") and self.default_photo is None and not (self.photo_id or self.image_url):
            raise ValidationError("Select a photo or enter an image URL for this block.")
        if self.kind in ("faq", "review") and not self.body.strip():
            raise ValidationError({"body": "Enter the answer or review text."})
