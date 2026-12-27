"""Preview SKUs have illustrative prices and cannot be ordered."""
from django.utils.text import slugify

# Photo number, category, display name, illustrative PKR.
ITEMS = [
    (11, 1, "Upholstered Double Bed", 68500),
    (12, 4, "Walnut Frame Sofa", 59900),
    (13, 1, "Cherry Wood Bedside Table", 9500),
    (14, 4, "Ruby Swivel Chair", 16500),
    (15, 2, "Vanity Cabinet with Mirror", 24900),
    (43, 4, "Hanging Egg Chair", 28900),
    (44, 4, "Family Tree Photo Frames", 2850),
    (46, 4, "Round Tabletop Planter", 1350),
    (48, 0, "Bamboo Spatula", 390),
    (49, 0, "Matte Black Travel Cup", 1150),
    (50, 0, "Balloon Whisk", 450),
    (51, 0, "Countertop Blender", 6250),
    (53, 0, "Wooden Chopping Board", 1790),
    (54, 0, "Citrus Juicer with Bowl", 850),
    (55, 0, "Compact Egg Slicer", 650),
    (56, 0, "Black Electric Cooktop", 17500),
    (57, 0, "Fine Mesh Strainer", 590),
    (58, 0, "Classic Dinner Fork", 240),
    (59, 0, "Clear Glass Tumbler", 490),
    (60, 0, "Four-Sided Box Grater", 990),
    (61, 0, "Cherry Red Hand Blender", 5250),
    (62, 3, "Blue Ice Cube Tray", 480),
    (63, 0, "Wood Handle Kitchen Sieve", 890),
    (64, 0, "Chef’s Knife", 1750),
    (65, 3, "Stackable Steel Lunch Box", 2750),
    (66, 0, "Compact Microwave Oven", 26900),
    (67, 3, "Black Mug Tree", 1390),
    (68, 0, "Everyday Frying Pan", 2490),
    (69, 0, "Floral Rim Dinner Plate", 750),
    (70, 0, "Red Grip Kitchen Tongs", 570),
    (71, 0, "Silver Cooking Pot with Glass Lid", 3450),
    (72, 0, "Slotted Turner", 460),
    (74, 0, "Classic Tablespoon", 220),
    (76, 0, "Rolling Pin and Board", 1650),
    (77, 0, "Yellow Vegetable Peeler", 320),
    (80, 5, "Blue and Yellow Cleaning Set", 3950),
    (82, 5, "Yellow Household Gloves", 470),
    (83, 2, "Shower Squeegee", 650),
    (84, 5, "Cleaning Bucket with Caddy", 1580),
    (86, 2, "Sand Soap Dispenser", 990),
    (88, 2, "Bamboo Soap Dish", 770),
    (89, 5, "Lint Roller", 490),
    (81, 5, "Dustpan and Hand Brush", 790),
    (87, 2, "Green Glass Bathroom Trio", 2650),
    (75, 0, "Wooden Serving Tray", 1990),
    (73, 3, "Rotating Spice Rack", 2290),
    (85, 2, "Matte Black Bathroom Trio", 2490),
    (52, 0, "Carbon Steel Wok", 3290),
    (47, 1, "Amber Bedside Lamp", 3490),
    (45, 4, "Raised Planter with Stand", 1890),
]


def preview_item(product):
    return (product.sku or "").startswith("DEMO-")


def add_preview_products(product_model, categories):
    for photo, group, name, price in ITEMS:
        category = categories.get(group)
        if category:
            product_model.objects.get_or_create(
                sku=f"DEMO-HOME-{photo}",
                defaults=dict(name=name, slug="preview-" + slugify(name), category=category,
                              price=price, stock=8, section="new"),
            )
