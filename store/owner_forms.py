from django import forms
from django.core.exceptions import ValidationError
from .models import StoreImage, StoreProfile

HEADINGS = {
    "categories": ("Curated collections", "Shop by category"),
    "trending": ("The daily edit", "Trending now"),
    "arrivals": ("Just arrived", "New arrivals"),
    "promise": ("The KTrustmart promise", "A better way to shop for home"),
    "storage": ("A place for everything", "Storage & everyday essentials"),
    "faq": ("Here to help", "Frequently asked questions"),
    "intro": ("KTrustmart home essentials", "Thoughtful finds for the way you live."),
    "gift": ("KTrustmart gift finder", "Find a thoughtful gift"),
    "experience": ("The KTrustmart experience", "Real homes, real feedback"),
    "social": ("@kkmart.trust", "Follow KTrustmart"),
}
EXTRA = {
    "support_label": "Need help choosing?",
    "support_title": "A real person is here to help.",
    "support_copy": "Message us for product details, delivery questions or order support.",
    "storage_copy": "Small, useful details to help your home feel more considered.",
    "intro_copy": "Explore useful home and kitchen essentials, with Cash on Delivery and advance payment available across Pakistan.",
    "gift_copy": "A few quick choices to help narrow down a home essential.",
    "feedback_title": "Your first review could be here.",
    "feedback_copy": "We’ll share customer feedback after real orders are delivered. Have a question today? Our team is a WhatsApp message away.",
}


class PhotoField(forms.ImageField):
    def to_python(self, data):
        if data and data.size > 3 * 1024 * 1024:
            raise ValidationError("Choose an image smaller than 3 MB.")
        file = super().to_python(data)
        if file and (file.image.format not in ("JPEG", "PNG", "WEBP") or file.image.width * file.image.height > 24000000):
            raise ValidationError("Choose a JPEG, PNG or WebP photo up to 24 megapixels.")
        return file


def store_image(upload):
    return StoreImage.objects.create(name=upload.name[:150], mime=upload.content_type, data=upload.read())


class ImageForm(forms.ModelForm):
    upload = PhotoField(required=False, help_text="JPEG, PNG or WebP, up to 3 MB. An uploaded photo takes priority over an image URL.")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "photo" in self.fields:
            self.fields["photo"].queryset = StoreImage.objects.defer("data")

    def save(self, commit=True):
        if self.cleaned_data.get("upload"):
            self.instance.photo = store_image(self.cleaned_data["upload"])
        return super().save(commit)


class LibraryForm(forms.ModelForm):
    upload = PhotoField()
    class Meta:
        model = StoreImage
        fields = ("name",)

    def save(self, commit=True):
        file = self.cleaned_data["upload"]
        self.instance.data = file.read()
        self.instance.mime = file.content_type
        return super().save(commit)


class ProfileForm(forms.ModelForm):
    upload_logo = PhotoField(required=False)
    upload_banner = PhotoField(required=False)
    for key, (label, title) in HEADINGS.items():
        locals()[key + "_label"] = forms.CharField(max_length=80, label=key.title()+" label", initial=label)
        locals()[key + "_title"] = forms.CharField(max_length=140, label=key.title()+" title", initial=title)
        locals()[key + "_visible"] = forms.BooleanField(required=False, initial=True, label="Show "+key)
    for key, value in EXTRA.items():
        locals()[key] = forms.CharField(max_length=320, initial=value, label=key.replace("_", " ").title())

    class Meta:
        model = StoreProfile
        fields = "__all__"
        widgets = {field: forms.TextInput(attrs={"type": "color"}) for field in (
            "accent_color", "text_color", "background_color", "header_color", "footer_color")}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.initial.update(self.instance.homepage or {})
        for key in ("logo", "hero_photo"):
            self.fields[key].queryset = StoreImage.objects.defer("data")

    def clean(self):
        data = super().clean()
        for name in ("delivery_fee", "free_delivery_from"):
            if data.get(name) is not None and data[name] < 0:
                self.add_error(name, "Enter zero or a positive amount.")
        return data

    def save(self, commit=True):
        for field, name in (("upload_banner", "hero_photo"), ("upload_logo", "logo")):
            if self.cleaned_data.get(field):
                setattr(self.instance, name, store_image(self.cleaned_data[field]))
        keys = [k + suffix for k in HEADINGS for suffix in ("_label", "_title", "_visible")]
        self.instance.homepage = {k: self.cleaned_data[k] for k in keys + list(EXTRA)}
        return super().save(commit)
