from rest_framework import serializers
from .models import Notification, NotificationRecipient, CDISnapshot


class NotificationRecipientSerializer(serializers.ModelSerializer):
    district_name = serializers.CharField(source='district.name', read_only=True, default='State-level')

    class Meta:
        model = NotificationRecipient
        fields = ['id', 'name', 'designation', 'email', 'phone', 'district', 'district_name', 'is_active', 'created_at']


class NotificationListSerializer(serializers.ModelSerializer):
    district_name = serializers.CharField(source='district.name', read_only=True)

    class Meta:
        model = Notification
        fields = ['id', 'district_id', 'district_name', 'cdi_score', 'alert_level',
                  'triggered_at', 'sent_at', 'delivered_at', 'status', 'delivery_method',
                  'report_pdf', 'error_message', 'recipients_snapshot']


class NotificationDetailSerializer(serializers.ModelSerializer):
    district_name = serializers.CharField(source='district.name', read_only=True)
    report_url = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = ['id', 'district_id', 'district_name', 'cdi_score', 'alert_level',
                  'triggered_at', 'sent_at', 'delivered_at', 'status', 'delivery_method',
                  'report_pdf', 'report_url', 'tracking_id', 'error_message', 'recipients_snapshot']

    def get_report_url(self, obj):
        if obj.report_pdf:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.report_pdf.url)
            return obj.report_pdf.url
        return None


class NotificationGenerateSerializer(serializers.Serializer):
    district_id = serializers.CharField()
    force = serializers.BooleanField(default=False)


class CDISnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = CDISnapshot
        fields = ['id', 'snapshot_date', 'rankings', 'alerts', 'created_at']
        read_only_fields = ['id', 'created_at']
