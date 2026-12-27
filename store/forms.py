from django import forms
from django.contrib.admin.forms import AdminAuthenticationForm
from .access import is_store_owner


class OwnerAuthenticationForm(AdminAuthenticationForm):
    def confirm_login_allowed(self, user):
        super().confirm_login_allowed(user)
        if not is_store_owner(user):
            raise self.get_invalid_login_error()

    username = forms.EmailField(
        label="Owner email",
        widget=forms.EmailInput(attrs={"autofocus": True, "autocomplete": "email"}),
    )
