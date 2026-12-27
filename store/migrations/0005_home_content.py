from django.db import migrations


def populate(apps, schema_editor):
    Block = apps.get_model("store", "HomeBlock")
    groups = {
        "hero": [
            ("THE HOME EDIT", "Make room for everyday beauty.", ""),
            ("THOUGHTFUL DETAILS", "A calmer home starts here.", ""),
            ("MADE FOR EVERYDAY", "Find the little things that last.", ""),
        ],
        "feature": [
            ("THE KTRUST EDIT", "Small details, warmer rooms.", "Thoughtful home accents that bring a softer finish to the spaces you use every day."),
            ("THE KTRUST EDIT", "Make everyday spaces yours.", "Explore useful pieces chosen for comfort, calm and everyday living."),
            ("THE KTRUST EDIT", "A little order goes a long way.", "Simple storage and kitchen finds to keep your home feeling clear."),
        ],
        "promise": [
            ("", "Chosen with care", "Practical home essentials for the details of everyday living."),
            ("", "Pay your way", "Choose Cash on Delivery or advance payment at checkout."),
            ("", "Order updates", "Follow your orders from your signed-in customer account."),
            ("", "Real support", "Questions? We’re a message away on WhatsApp."),
        ],
        "tile": [("KTRUSTMART HOME EDIT", t, "") for t in (
            "Calm kitchen corners", "A little more order", "Details for slow mornings", "Living room accents")],
        "social": [("", t, "") for t in ("A SOFTER START.", "ROOM TO UNWIND.", "DETAILS THAT FEEL LIKE HOME.", "KEEP THE EVERYDAY SIMPLE.")],
        "faq": [
            ("", "What are the delivery charges?", "Delivery is {delivery}. The final amount is shown before you place your order."),
            ("", "How long does delivery take?", "Delivery timing depends on your city. We will confirm the expected delivery window when we contact you."),
            ("", "Is Cash on Delivery available?", "Yes. Choose Cash on Delivery at checkout. Advance payment is also available."),
            ("", "How will my order be confirmed?", "Our team will contact you using the phone number you provide at checkout."),
            ("", "How can I track my order?", "Sign in and check your account for order updates, or message us on WhatsApp."),
        ],
    }
    for kind, rows in groups.items():
        for i, (label, title, body) in enumerate(rows):
            Block.objects.create(kind=kind, title=title, label=label, position=i + 1, body=body,
                                 default_photo=i if kind in ("hero", "feature", "tile", "social") else None)


class Migration(migrations.Migration):
    dependencies = [("store", "0004_owner_tools")]
    operations = [migrations.RunPython(populate, migrations.RunPython.noop)]
