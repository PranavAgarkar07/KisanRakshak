from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db.models import Max
from .models import District, CDIScore, Alert, CropPrice, WeatherRecord
from .serializers import (
    DistrictSerializer, CDIScoreSerializer, AlertSerializer,
    CropPriceSerializer, WeatherRecordSerializer,
    PredictRequestSerializer, PredictResponseSerializer,
)
from .ml.cdi import CDIEngine

engine = CDIEngine()


class CDIDetailView(APIView):
    def get(self, request, district_id):
        try:
            result = engine.compute(district_id)
            return Response({
                'district_id': result.district_id,
                'district_name': result.district_name,
                'cdi_score': result.score,
                'alert_level': result.alert_level,
                'trend': result.trend,
                'trend_pct': result.trend_pct,
                'feature_breakdown': result.feature_breakdown,
            })
        except District.DoesNotExist:
            return Response({'error': 'District not found'}, status=status.HTTP_404_NOT_FOUND)


class CDIRankingsView(APIView):
    def get(self, request):
        districts = District.objects.all()
        rankings = []
        for d in districts:
            latest = CDIScore.objects.filter(district_id=d.id).order_by('-date').first()
            if not latest:
                result = engine.compute(d.id)
                score = result.score
                alert_level = result.alert_level
                trend = result.trend
                breakdown = result.feature_breakdown
            else:
                score = latest.cdi_score
                alert_level = latest.alert_level
                trend = latest.trend
                breakdown = [
                    {'name': k, 'value': v.get('value', 0), 'contribution': v.get('contribution', 0), 'unit': ''}
                    for k, v in (latest.feature_contributions or {}).items()
                ]
            rankings.append({
                'district_id': d.id,
                'district_name': d.name,
                'cdi_score': score,
                'alert_level': alert_level,
                'trend': trend,
                'feature_breakdown': breakdown,
            })
        rankings.sort(key=lambda x: x['cdi_score'], reverse=True)
        for i, r in enumerate(rankings, 1):
            r['rank'] = i
        return Response(rankings)


class CDIHistoryView(APIView):
    def get(self, request, district_id):
        scores = CDIScore.objects.filter(district_id=district_id).order_by('date')[:90]
        data = [
            {
                'date': s.date.isoformat(),
                'cdi_score': s.cdi_score,
                'alert_level': s.alert_level,
            }
            for s in scores
        ]
        return Response(data)


class AlertListView(APIView):
    def get(self, request):
        alerts = Alert.objects.filter(acknowledged=False).order_by('-triggered_at')
        serializer = AlertSerializer(alerts, many=True)
        return Response(serializer.data)


class MetricsView(APIView):
    def get(self, request, district_id):
        try:
            district = District.objects.get(id=district_id)
        except District.DoesNotExist:
            return Response({'error': 'District not found'}, status=status.HTTP_404_NOT_FOUND)

        prices = CropPrice.objects.filter(district=district).order_by('-date')[:10]
        weather = WeatherRecord.objects.filter(district=district).order_by('-date')[:10]

        from .ml.features import FeatureEngineering
        fe = FeatureEngineering()
        fe_data = fe.extract_all(district_id)
        ndvi = {
            'current_anomaly': fe_data['ndvi_anomaly'],
            'description': 'Deviation from 5-year average NDVI',
            'scale': '0-100 (higher = worse)',
        }
        groundwater = {
            'depletion_index': fe_data['groundwater_depletion'],
            'description': 'Year-over-year change in groundwater depth',
            'scale': '0-100 (higher = worse)',
        }

        return Response({
            'district_id': district_id,
            'prices': CropPriceSerializer(prices, many=True).data,
            'weather': WeatherRecordSerializer(weather, many=True).data,
            'ndvi': ndvi,
            'groundwater': groundwater,
        })


class PredictView(APIView):
    def post(self, request):
        serializer = PredictRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        district_id = serializer.validated_data['district_id']
        try:
            district = District.objects.get(id=district_id)
        except District.DoesNotExist:
            return Response({'error': 'District not found'}, status=status.HTTP_404_NOT_FOUND)

        result = engine.compute(district_id)
        return Response({
            'district_id': district_id,
            'district_name': district.name,
            'cdi': result.score,
            'confidence': round(min(result.score / 100, 0.95), 2),
            'alert_level': result.alert_level,
            'features': {fb['name']: fb['value'] for fb in result.feature_breakdown},
            'contributions': result.feature_breakdown,
        })


class HealthView(APIView):
    def get(self, request):
        district_count = District.objects.count()
        return Response({
            'status': 'ok',
            'version': '1.0.0',
            'districts_loaded': district_count,
        })


class RecomputeView(APIView):
    def post(self, request):
        results = engine.recompute_all()
        counts = {'critical': 0, 'high': 0, 'medium': 0, 'low': 0}
        for r in results:
            counts[r.alert_level] = counts.get(r.alert_level, 0) + 1
        return Response({
            'message': f"Computed CDI for {len(results)} districts.",
            'summary': counts,
            'results': [
                {
                    'district_id': r.district_id,
                    'district_name': r.district_name,
                    'cdi_score': r.score,
                    'alert_level': r.alert_level,
                    'trend': r.trend,
                }
                for r in results
            ],
        })
