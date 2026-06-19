import uuid
from django.db import models


class District(models.Model):
    id = models.CharField(max_length=20, primary_key=True)
    name = models.CharField(max_length=100)
    state = models.CharField(max_length=50, default='Maharashtra')
    lat = models.FloatField()
    lng = models.FloatField()
    farmer_population = models.IntegerField()

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.id})"


class CDIScore(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    district = models.ForeignKey(District, on_delete=models.CASCADE, related_name='cdi_scores')
    date = models.DateTimeField(auto_now_add=True)
    cdi_score = models.FloatField()
    alert_level = models.CharField(max_length=10, default='low')
    feature_contributions = models.JSONField(default=dict)
    trend = models.CharField(max_length=10, default='stable')
    trend_pct = models.FloatField(default=0.0)

    class Meta:
        ordering = ['-date']

    def __str__(self):
        return f"CDI {self.cdi_score:.1f} - {self.district.name} ({self.date.date()})"


class Alert(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    district = models.ForeignKey(District, on_delete=models.CASCADE, related_name='alerts')
    cdi_score = models.FloatField()
    alert_level = models.CharField(max_length=10)
    triggered_at = models.DateTimeField(auto_now_add=True)
    acknowledged = models.BooleanField(default=False)

    class Meta:
        ordering = ['-triggered_at']

    def __str__(self):
        return f"[{self.alert_level.upper()}] {self.district.name} - CDI {self.cdi_score:.1f}"


class CropPrice(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    district = models.ForeignKey(District, on_delete=models.CASCADE, related_name='crop_prices')
    commodity = models.CharField(max_length=100)
    modal_price = models.FloatField()
    arrivals = models.IntegerField(default=0)
    date = models.DateField()

    class Meta:
        ordering = ['-date']
        verbose_name_plural = 'crop prices'

    def __str__(self):
        return f"{self.commodity} @ {self.modal_price} ({self.district.name})"


class WeatherRecord(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    district = models.ForeignKey(District, on_delete=models.CASCADE, related_name='weather_records')
    date = models.DateField()
    rainfall_mm = models.FloatField()
    temp_max = models.FloatField()
    temp_min = models.FloatField()

    class Meta:
        ordering = ['-date']

    def __str__(self):
        return f"Weather {self.district.name} {self.date}"
