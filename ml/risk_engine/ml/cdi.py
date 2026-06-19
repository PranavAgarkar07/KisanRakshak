import uuid
from dataclasses import dataclass, field
from typing import List, Dict
from risk_engine.models import District, CDIScore, Alert
from .features import FeatureEngineering
from .ensemble import EnsembleModel
from .explain import SHAPExplainer


@dataclass
class CDIResult:
    district_id: str
    district_name: str
    score: float
    alert_level: str
    trend: str
    trend_pct: float
    feature_breakdown: List[Dict] = field(default_factory=list)


class CDIEngine:
    FEATURE_NAMES = [
        'price_volatility', 'rainfall_deviation', 'ndvi_anomaly',
        'groundwater_depletion', 'debt_exposure', 'historical_base_rate',
    ]

    def __init__(self):
        self.fe = FeatureEngineering()
        self.model = EnsembleModel()
        self.explainer = SHAPExplainer(self.model)

    def _get_alert_level(self, score):
        if score > 70:
            return 'critical'
        if score > 50:
            return 'high'
        if score > 30:
            return 'medium'
        return 'low'

    def _get_trend(self, district_id, score):
        last = CDIScore.objects.filter(district_id=district_id).order_by('-date').first()
        if last and last.cdi_score > 0:
            diff = score - last.cdi_score
            pct = (diff / last.cdi_score) * 100
            if abs(pct) < 2:
                return 'stable', round(pct, 2)
            return ('up' if diff > 0 else 'down'), round(pct, 2)
        return 'stable', 0.0

    def compute(self, district_id):
        district = District.objects.get(id=district_id)
        features = self.fe.extract_all(district_id)
        ensemble_pred = self.model.predict(list(features.values()))
        score = round(float(ensemble_pred), 2) if ensemble_pred is not None else round(float(self.model.predict_fallback(features)), 2)
        alert_level = self._get_alert_level(score)
        trend, trend_pct = self._get_trend(district_id, score)

        contributions = self.explainer.explain(district_id, features)
        feature_breakdown = [
            {
                'name': k.replace('_', ' ').title(),
                'value': v,
                'contribution': next((c['contribution'] for c in contributions if c['feature_name'] == k), 0),
                'unit': self._get_unit(k),
            }
            for k, v in features.items()
        ]

        return CDIResult(
            district_id=district.id,
            district_name=district.name,
            score=score,
            alert_level=alert_level,
            trend=trend,
            trend_pct=trend_pct,
            feature_breakdown=feature_breakdown,
        )

    def compute_all_from_features(self, features_dict: Dict[str, Dict]) -> List[CDIResult]:
        results = []
        for district_id, features in features_dict.items():
            district = District.objects.get(id=district_id)
            ensemble_pred = self.model.predict(list(features.values()))
            score = round(float(ensemble_pred), 2) if ensemble_pred is not None else round(float(self.model.predict_fallback(features)), 2)
            alert_level = self._get_alert_level(score)
            trend, trend_pct = self._get_trend(district_id, score)
            contributions = self.explainer.explain(district_id, features)
            feature_breakdown = [
                {
                    'name': k.replace('_', ' ').title(),
                    'value': v,
                    'contribution': next((c['contribution'] for c in contributions if c['feature_name'] == k), 0),
                    'unit': self._get_unit(k),
                }
                for k, v in features.items()
            ]
            results.append(CDIResult(
                district_id=district.id,
                district_name=district.name,
                score=score,
                alert_level=alert_level,
                trend=trend,
                trend_pct=trend_pct,
                feature_breakdown=feature_breakdown,
            ))
        return results

    def recompute_all(self):
        districts = District.objects.all()
        results = []
        for district in districts:
            result = self.compute(district.id)
            score_record = CDIScore.objects.create(
                district=district,
                cdi_score=result.score,
                alert_level=result.alert_level,
                feature_contributions={
                    fb['name']: {'value': fb['value'], 'contribution': fb['contribution']}
                    for fb in result.feature_breakdown
                },
                trend=result.trend,
                trend_pct=result.trend_pct,
            )
            if result.alert_level in ('critical', 'high'):
                exists = Alert.objects.filter(
                    district=district,
                    alert_level=result.alert_level,
                    acknowledged=False,
                ).exists()
                if not exists:
                    Alert.objects.create(
                        district=district,
                        cdi_score=result.score,
                        alert_level=result.alert_level,
                    )
            results.append(result)
        return results

    @staticmethod
    def _get_unit(feature_name):
        units = {
            'price_volatility': '%',
            'rainfall_deviation': '%',
            'ndvi_anomaly': '%',
            'groundwater_depletion': '%',
            'debt_exposure': '%',
            'historical_base_rate': 'per 100K',
        }
        return units.get(feature_name, '')
