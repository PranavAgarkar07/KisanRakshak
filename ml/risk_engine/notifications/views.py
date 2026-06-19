import os
import shutil
from datetime import date, timedelta
from django.conf import settings
from django.http import FileResponse, Http404
from django.utils.timezone import now
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from risk_engine.models import District, Alert
from risk_engine.ml.cdi import CDIEngine
from risk_engine.serializers import AlertSerializer
from .models import Notification, NotificationRecipient, CDISnapshot
from .serializers import (
    NotificationListSerializer,
    NotificationDetailSerializer,
    NotificationGenerateSerializer,
    NotificationRecipientSerializer,
    CDISnapshotSerializer,
)
from .pdf import generate_pdf

engine = CDIEngine()


class NotificationListView(APIView):
    def get(self, request):
        district = request.query_params.get('district')
        status_filter = request.query_params.get('status')
        date_from = request.query_params.get('from')
        date_to = request.query_params.get('to')

        qs = Notification.objects.select_related('district').all()
        if district:
            qs = qs.filter(district_id=district)
        if status_filter:
            qs = qs.filter(status=status_filter)
        if date_from:
            qs = qs.filter(triggered_at__gte=date_from)
        if date_to:
            qs = qs.filter(triggered_at__lte=date_to)

        qs = qs[:100]
        serializer = NotificationListSerializer(qs, many=True)
        data = serializer.data
        for item in data:
            pdf_path = item.pop('report_pdf', None)
            item['report_url'] = self._get_report_url(request, pdf_path) if pdf_path else None
        return Response(data)

    def _get_report_url(self, request, pdf_path):
        if not pdf_path:
            return None
        if pdf_path.startswith('/'):
            return request.build_absolute_uri(pdf_path) if request else pdf_path
        return request.build_absolute_uri(f'{settings.MEDIA_URL}{pdf_path}') if request else pdf_path


class NotificationDetailView(APIView):
    def get(self, request, pk):
        try:
            notification = Notification.objects.select_related('district').get(id=pk)
        except Notification.DoesNotExist:
            return Response({'error': 'Notification not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = NotificationDetailSerializer(notification, context={'request': request})
        return Response(serializer.data)


class NotificationGenerateView(APIView):
    def post(self, request):
        serializer = NotificationGenerateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        district_id = serializer.validated_data['district_id']
        force = serializer.validated_data['force']

        try:
            district = District.objects.get(id=district_id)
        except District.DoesNotExist:
            return Response({'error': 'District not found'}, status=status.HTTP_404_NOT_FOUND)

        result = engine.compute(district_id)

        if not force and result.score < 50:
            return Response({
                'message': f'CDI {result.score:.1f} is below notification threshold (50). Use force=true to override.',
                'cdi_score': result.score,
                'alert_level': result.alert_level,
            }, status=status.HTTP_400_BAD_REQUEST)

        recipients = NotificationRecipient.objects.filter(
            is_active=True,
        ).filter(
            district=district
        ) | NotificationRecipient.objects.filter(
            is_active=True,
            district__isnull=True,
        )
        recipients_snapshot = [
            {'name': r.name, 'designation': r.designation, 'email': r.email, 'phone': r.phone}
            for r in recipients.distinct()
        ]

        notification = Notification.objects.create(
            district=district,
            cdi_score=result.score,
            alert_level=result.alert_level,
            status='generating_pdf',
            recipients_snapshot=recipients_snapshot,
        )

        try:
            pdf_path = generate_pdf(notification, result=result)
            if pdf_path:
                pdf_filename = f'report_{notification.id}_{district_id}.pdf'
                dest_dir = os.path.join(settings.MEDIA_ROOT, 'reports')
                os.makedirs(dest_dir, exist_ok=True)
                dest_path = os.path.join(dest_dir, pdf_filename)
                shutil.move(pdf_path, dest_path)
                notification.report_pdf = os.path.join('reports', pdf_filename)
                notification.status = 'sent'
                notification.sent_at = now()
                notification.save()
        except Exception as e:
            notification.status = 'failed'
            notification.error_message = str(e)
            notification.save()

        response_serializer = NotificationDetailSerializer(notification, context={'request': request})
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class NotificationDownloadView(APIView):
    def get(self, request, pk):
        try:
            notification = Notification.objects.get(id=pk)
        except Notification.DoesNotExist:
            raise Http404('Notification not found')

        if not notification.report_pdf:
            return Response({
                'error': 'PDF not yet generated',
                'notification_id': pk,
                'status': notification.status,
            }, status=status.HTTP_404_NOT_FOUND)

        pdf_name = str(notification.report_pdf)
        file_path = os.path.join(settings.MEDIA_ROOT, pdf_name)
        if not os.path.exists(file_path):
            return Response({
                'error': 'Report file not found on disk',
                'path': pdf_name,
                'status': notification.status,
            }, status=status.HTTP_404_NOT_FOUND)

        filename = f'KisanRakshak_{notification.district_id}_{notification.triggered_at.strftime("%Y%m%d")}.pdf'
        response = FileResponse(open(file_path, 'rb'), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response


class NotificationResendView(APIView):
    def post(self, request, pk):
        try:
            notification = Notification.objects.get(id=pk)
        except Notification.DoesNotExist:
            return Response({'error': 'Notification not found'}, status=status.HTTP_404_NOT_FOUND)

        notification.status = 'sending'
        notification.sent_at = now()
        notification.delivered_at = None
        notification.error_message = ''
        notification.save(update_fields=['status', 'sent_at', 'delivered_at', 'error_message'])

        notification.status = 'sent'
        notification.save(update_fields=['status'])

        serializer = NotificationDetailSerializer(notification, context={'request': request})
        return Response(serializer.data)


class AuthorityListView(APIView):
    def get(self, request):
        district = request.query_params.get('district')
        qs = NotificationRecipient.objects.filter(is_active=True)
        if district:
            qs = qs.filter(district_id=district)
        serializer = NotificationRecipientSerializer(qs, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = NotificationRecipientSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class SnapshotListView(APIView):
    def get(self, request):
        snapshots = CDISnapshot.objects.all().order_by('-snapshot_date')[:365]
        serializer = CDISnapshotSerializer(snapshots, many=True)
        return Response([
            {'snapshot_date': s['snapshot_date'], 'id': s['id'], 'created_at': s['created_at']}
            for s in serializer.data
        ])


class SnapshotDetailView(APIView):
    def get(self, request, snapshot_date):
        try:
            snapshot = CDISnapshot.objects.get(snapshot_date=snapshot_date)
        except CDISnapshot.DoesNotExist:
            return Response({'error': 'No snapshot for this date'}, status=status.HTTP_404_NOT_FOUND)
        serializer = CDISnapshotSerializer(snapshot)
        data = serializer.data
        data['id'] = str(data['id'])
        return Response(data)


class SnapshotGenerateView(APIView):
    def post(self, request):
        today = date.today()
        rankings = []
        alerts_data = []

        for d in District.objects.all():
            try:
                r = engine.compute(d.id)
                rankings.append({
                    'rank': 0,
                    'district_id': d.id,
                    'district_name': d.name,
                    'state': d.state,
                    'cdi_score': r.score,
                    'alert_level': r.alert_level,
                    'trend': r.trend,
                    'trend_pct': r.trend_pct,
                })
            except Exception:
                rankings.append({
                    'rank': 0,
                    'district_id': d.id,
                    'district_name': d.name,
                    'state': d.state,
                    'cdi_score': 0,
                    'alert_level': 'low',
                    'trend': 'stable',
                    'trend_pct': 0,
                })

        rankings.sort(key=lambda x: x['cdi_score'], reverse=True)
        for i, r in enumerate(rankings, 1):
            r['rank'] = i

        alerts_qs = Alert.objects.filter(acknowledged=False).order_by('-triggered_at')[:20]
        alert_serializer = AlertSerializer(alerts_qs, many=True)
        alerts_data = alert_serializer.data

        snapshot, created = CDISnapshot.objects.update_or_create(
            snapshot_date=today,
            defaults={'rankings': rankings, 'alerts': alerts_data},
        )

        serializer = CDISnapshotSerializer(snapshot)
        data = serializer.data
        data['id'] = str(data['id'])
        data['created'] = created
        return Response(data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)
