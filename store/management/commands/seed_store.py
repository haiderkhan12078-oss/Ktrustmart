from django.core.management.base import BaseCommand
from django.utils.text import slugify
from store.preview import add_preview_products
from store.models import Category, Product, StoreProfile


class Command(BaseCommand):
    help = "Create the KTrustmart store profile and home essentials categories."

    def add_arguments(self, parser):
        parser.add_argument("--preview", action="store_true", help="Add non-orderable demo merchandise.")

    def handle(self, *args, **options):
        profile, created = StoreProfile.objects.get_or_create(pk=1, defaults={
            "name": "KTrustmart.shop", "tagline": "Home essentials, thoughtfully chosen.",
            "email": "khuzaimtrust@gmail.com", "whatsapp": "03288837827",
            "instagram_url": "https://www.instagram.com/kkmart.trust?srtk=MTV1dnVxajh6MjVtcQ==",
            "tiktok_url": "https://www.tiktok.com/@kkmart.trust",
        })
        categories = [
            ("Kitchen Accessories", "kitchen", 1),
            ("Bedroom Essentials", "bedroom", 2),
            ("Bathroom Essentials", "bathroom", 3),
            ("Storage & Organization", "storage", 4),
            ("Home & Living", "home", 5),
            ("Cleaning Supplies", "cleaning", 6),
        ]
        if not created and not options["preview"] and Category.objects.exists():
            return
        groups = {}
        for name, icon, order in categories:
            groups[order - 1], _ = Category.objects.get_or_create(slug=slugify(name), defaults={"name": name, "icon": icon, "sort_order": order})
        if not options["preview"]:
            return
        # Retire only unedited legacy samples. Keep all rows and references.
        samples = [
            ("Sample · Ribbed Ceramic Mug Set", "kitchen-accessories", "880", "690", "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=82"),
            ("Sample · Bamboo Serving Tray", "kitchen-accessories", "2450", "1990", "https://images.unsplash.com/photo-1603199506016-b9a594b593c0?auto=format&fit=crop&w=900&q=82"),
            ("Sample · Linen Cushion Cover", "bedroom-essentials", "1450", "1190", "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=900&q=82"),
            ("Sample · Minimal Glass Dispenser", "bathroom-essentials", "990", "790", "https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=900&q=82"),
            ("Sample · Countertop Storage Jar", "storage-organization", "1250", "990", "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=900&q=82"),
            ("Sample · Ceramic Table Vase", "home-living", "1850", "1490", "https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=82"),
            ("Sample · Bamboo Fruit Stand", "kitchen-accessories", "2850", "2390", "https://images.unsplash.com/photo-1565538810643-b5bdb714032a?auto=format&fit=crop&w=900&q=82"),
            ("Sample · Stackable Pantry Canisters", "storage-organization", "2150", "1790", "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=82"),
        ]
        for index, (name, category_slug, price, sale_price, image) in enumerate(samples, 1):
            Product.objects.filter(
                sku=f"DEMO-{index:03d}", name=name, slug=slugify(name), stock=8,
                price=price, sale_price=sale_price, category__slug=category_slug,
                image_url=image, section="new", description__startswith="Sample catalogue item."
            ).update(is_active=False)
        add_preview_products(Product, groups)
        self.stdout.write(self.style.SUCCESS("Preview items added. DEMO- SKUs cannot be ordered."))
