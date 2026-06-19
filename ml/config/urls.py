from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from risk_engine.views import HealthView

urlpatterns = [
    path('api/v1/', include('risk_engine.urls')),
    path('api/v1/', include('risk_engine.notifications.urls')),
    path('health', HealthView.as_view(), name='health'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
