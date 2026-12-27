"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.urls import path
from django.views.generic import TemplateView
from store import views as store_views
from store.admin import owner_admin_site
from django.conf import settings

urlpatterns = [
    path('admin/store-report/', store_views.admin_report, name='store-report'),
    path('admin/', owner_admin_site.urls),
    path('api/csrf/', store_views.csrf),
    path('api/images/<int:pk>/', store_views.store_image),
    path('api/store/', store_views.storefront),
    path('api/account/', store_views.account),
    path('api/account/cart/', store_views.customer_cart),
    path('api/account/cart/save/', store_views.save_customer_cart),
    path('api/account/send-code/', store_views.send_account_code),
    path('api/account/register/', store_views.register),
    path('api/account/login/', store_views.sign_in),
    path('api/account/reset-password/', store_views.reset_password),
    path('api/account/logout/', store_views.sign_out),
    path('api/metrics/', store_views.metric),
    path('api/admin/metrics/', store_views.dashboard_metrics),
    path('api/orders/', store_views.place_order),
]
if settings.ON_VERCEL:
    urlpatterns.insert(0, path('', TemplateView.as_view(template_name='storefront.html'), name='storefront'))
elif (settings.BASE_DIR / 'frontend' / 'dist' / 'index.html').exists():
    urlpatterns.insert(0, path('', TemplateView.as_view(template_name='index.html'), name='storefront'))
