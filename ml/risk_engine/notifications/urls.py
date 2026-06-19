from django.urls import path
from .views import (
    NotificationListView,
    NotificationDetailView,
    NotificationGenerateView,
    NotificationDownloadView,
    NotificationResendView,
    AuthorityListView,
    SnapshotListView,
    SnapshotDetailView,
    SnapshotGenerateView,
)

urlpatterns = [
    path('notifications', NotificationListView.as_view(), name='notifications'),
    path('notifications/<uuid:pk>', NotificationDetailView.as_view(), name='notification-detail'),
    path('notifications/generate', NotificationGenerateView.as_view(), name='notification-generate'),
    path('notifications/<uuid:pk>/download', NotificationDownloadView.as_view(), name='notification-download'),
    path('notifications/<uuid:pk>/resend', NotificationResendView.as_view(), name='notification-resend'),
    path('authorities', AuthorityListView.as_view(), name='authorities'),
    path('snapshots', SnapshotListView.as_view(), name='snapshots'),
    path('snapshots/generate', SnapshotGenerateView.as_view(), name='snapshot-generate'),
    path('snapshots/<str:snapshot_date>', SnapshotDetailView.as_view(), name='snapshot-detail'),
]
