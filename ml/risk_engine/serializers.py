from rest_framework import serializers
from .models import District, CDIScore, Alert, CropPrice, WeatherRecord


class DistrictSerializer(serializers.ModelSerializer):
    class Meta:
        model = District
        fields = ['id', 'name', 'state', 'lat', 'lng', 'farmer_population']


class CDIScoreSerializer(serializers.ModelSerializer):
    district_name = serializers.CharField(source='district.name', read_only=True)

    class Meta:
        model = CDIScore
        fields = ['id', 'district', 'district_name', 'date', 'cdi_score',
                  'alert_level', 'feature_contributions', 'trend', 'trend_pct']


class DistrictRankingSerializer(serializers.Serializer):
    rank = serializers.IntegerField()
    district_id = serializers.CharField()
    district_name = serializers.CharField()
    cdi_score = serializers.FloatField()
    alert_level = serializers.CharField()
    trend = serializers.CharField()
    feature_breakdown = serializers.ListField(child=serializers.DictField())


class AlertSerializer(serializers.ModelSerializer):
    district_name = serializers.CharField(source='district.name', read_only=True)

    class Meta:
        model = Alert
        fields = ['id', 'district', 'district_name', 'cdi_score',
                  'alert_level', 'triggered_at', 'acknowledged']


class CropPriceSerializer(serializers.ModelSerializer):
    class Meta:
        model = CropPrice
        fields = '__all__'


class WeatherRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = WeatherRecord
        fields = '__all__'


class MetricsSerializer(serializers.Serializer):
    prices = CropPriceSerializer(many=True)
    weather = WeatherRecordSerializer(many=True)
    ndvi = serializers.DictField()
    groundwater = serializers.DictField()


class PredictRequestSerializer(serializers.Serializer):
    district_id = serializers.CharField()


class PredictResponseSerializer(serializers.Serializer):
    district_id = serializers.CharField()
    district_name = serializers.CharField()
    cdi = serializers.FloatField()
    confidence = serializers.FloatField()
    alert_level = serializers.CharField()
    features = serializers.DictField()
    contributions = serializers.ListField(child=serializers.DictField())
