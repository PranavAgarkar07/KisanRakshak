import uuid
import os
from django.db import models
from risk_engine.models import District


def report_upload_path(instance, filename):
    date_str = instance.triggered_at.strftime('%Y%m%d')
    return f'reports/{date_str}_{instance.district_id}_{filename}'


class NotificationRecipient(models.Model):
    DESIGNATION_CHOICES = [
        ('collector', 'District Collector'),
        ('agri_officer', 'Chief Agriculture Officer'),
        ('dmhp', 'DMHP Psychiatrist'),
        ('block_officer', 'Block Development Officer'),
        ('kvo', 'KVK Scientist'),
        ('ngo', 'NGO Partner'),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    designation = models.CharField(max_length=50, choices=DESIGNATION_CHOICES)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    district = models.ForeignKey(District, on_delete=models.SET_NULL, null=True, blank=True, related_name='recipients')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['district__name', 'designation']

    def __str__(self):
        district_name = self.district.name if self.district else 'State'
        return f'{self.get_designation_display()} - {district_name}'


class Notification(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('generating_pdf', 'Generating PDF'),
        ('sending', 'Sending'),
        ('sent', 'Sent'),
        ('delivered', 'Delivered'),
        ('failed', 'Failed'),
    ]
    DELIVERY_METHOD_CHOICES = [
        ('email', 'Email'),
        ('sms', 'SMS'),
        ('both', 'Email & SMS'),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    district = models.ForeignKey(District, on_delete=models.CASCADE, related_name='notifications')
    cdi_score = models.FloatField()
    alert_level = models.CharField(max_length=10)
    report_pdf = models.FileField(upload_to=report_upload_path, null=True, blank=True)
    triggered_at = models.DateTimeField(auto_now_add=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    delivery_method = models.CharField(max_length=10, choices=DELIVERY_METHOD_CHOICES, default='email')
    tracking_id = models.CharField(max_length=200, blank=True, help_text='Email/SMS provider tracking ID')
    error_message = models.TextField(blank=True)
    recipients_snapshot = models.JSONField(default=list, help_text='Snapshot of recipients at time of sending')

    class Meta:
        ordering = ['-triggered_at']

    def __str__(self):
        return f'[{self.alert_level.upper()}] {self.district_id} — CDI {self.cdi_score:.1f} ({self.status})'


class CDISnapshot(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    snapshot_date = models.DateField(unique=True)
    rankings = models.JSONField()
    alerts = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-snapshot_date']

    def __str__(self):
        return f'Snapshot {self.snapshot_date}'
