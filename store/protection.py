"""Local and deployed storefront protections shared by Django workers."""
from datetime import timedelta
from ipaddress import ip_address
from math import ceil

from django.conf import settings
from django.db.models import F
from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.utils.cache import add_never_cache_headers
from django.utils.crypto import salted_hmac
from django.utils.deprecation import MiddlewareMixin

from .access import is_store_owner
from .models import RequestWindow


# Per source address, counted from the first submission in each ten minute window.
POST_LIMITS = {
    "/admin/login/": 10,
    "/admin/password_change/": 10,
    "/api/account/login/": 30,
    "/api/account/send-code/": 20,
    "/api/account/register/": 20,
    "/api/account/reset-password/": 20,
    "/api/orders/": 20,
}


def client_address(request):
    source = request.META.get("REMOTE_ADDR", "")
    if settings.ON_VERCEL:
        source = request.headers.get("X-Vercel-Forwarded-For", source).split(",")[0]
    try:
        return str(ip_address(source.strip()))
    except ValueError:
        return "unknown"


def reserve(scope, identity, limit, seconds=600):
    """Return retry delay in seconds, or zero when admitted."""
    now = timezone.now()
    key = salted_hmac("store.request-window." + scope, identity, algorithm="sha256").hexdigest()
    windows = RequestWindow.objects
    # Conditional updates avoid a read-modify-write race between workers.
    if windows.filter(pk=key, expires_at__gt=now, hits__lt=limit).update(hits=F("hits") + 1):
        return 0
    expiry = now + timedelta(seconds=seconds)
    if windows.filter(pk=key, expires_at__lte=now).update(expires_at=expiry, hits=1):
        return 0
    row, created = windows.get_or_create(pk=key, defaults={"hits": 1, "expires_at": expiry})
    if created:
        expired = list(windows.filter(expires_at__lte=now).values_list("pk", flat=True)[:64])
        if expired:
            windows.filter(pk__in=expired, expires_at__lte=now).delete()
        return 0
    if row.hits < limit and windows.filter(pk=key, hits__lt=limit).update(hits=F("hits") + 1):
        return 0
    return max(1, ceil((row.expires_at - now).total_seconds()))


def slow_down(request, wait):
    minutes = max(1, ceil(wait / 60))
    message = f"Please try again in {minutes} minute{'s' if minutes != 1 else ''}."
    if request.path_info.startswith("/admin/"):
        response = render(request, "store/retry.html", {"message": message}, status=429)
    else:
        response = JsonResponse({"error": message}, status=429)
    response["Retry-After"] = str(wait)
    return response


class StoreProtection(MiddlewareMixin):
    def process_view(self, request, view_func, view_args, view_kwargs):
        path = request.path_info
        if request.method == "POST" and path in POST_LIMITS:
            wait = reserve(path, client_address(request), POST_LIMITS[path])
            if wait:
                return slow_down(request, wait)
        return None

    def process_response(self, request, response):
        path = request.path_info
        admin = path.startswith(("/admin/", "/api/admin/"))
        if admin or path.startswith(("/api/account/", "/api/orders/", "/api/csrf/")):
            add_never_cache_headers(response)
        if admin and response.status_code < 400 and is_store_owner(request.user):
            request.session.set_expiry(settings.OWNER_IDLE_SECONDS)
        response.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        response.setdefault("Content-Security-Policy", "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'")
        return response
