from django.urls import path
from .views import (
    CDIDetailView, CDIRankingsView, CDIHistoryView,
    AlertListView, MetricsView, PredictView, RecomputeView,
)

urlpatterns = [
    path('cdi/rankings', CDIRankingsView.as_view(), name='cdi-rankings'),
    path('cdi/history/<str:district_id>', CDIHistoryView.as_view(), name='cdi-history'),
    path('cdi/<str:district_id>', CDIDetailView.as_view(), name='cdi-detail'),
    path('alerts', AlertListView.as_view(), name='alerts'),
    path('metrics/<str:district_id>', MetricsView.as_view(), name='metrics'),
    path('predict', PredictView.as_view(), name='predict'),
    path('recompute', RecomputeView.as_view(), name='recompute'),
]
