from django.conf import settings


def is_store_owner(user):
    """Only the configured active owner superuser can enter the store admin."""
    owner_identity = (getattr(user, "email", "") or "").strip().lower()
    return bool(
        user
        and user.is_authenticated
        and user.is_active
        and user.is_staff
        and user.is_superuser
        and owner_identity
        and owner_identity == settings.STORE_OWNER_EMAIL
    )
