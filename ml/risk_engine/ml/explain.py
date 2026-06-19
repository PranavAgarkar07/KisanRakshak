import numpy as np


class SHAPExplainer:
    FEATURE_NAMES = [
        'price_volatility', 'rainfall_deviation', 'ndvi_anomaly',
        'groundwater_depletion', 'debt_exposure', 'historical_base_rate',
    ]

    def __init__(self, model):
        self.model = model
        self._shap_explainer = None

    def explain(self, district_id, features):
        if self.model.is_trained:
            return self._shap_explain(features)
        return self._coefficient_fallback(features)

    def _shap_explain(self, features):
        try:
            import shap
            X = np.array([features.get(k, 0) for k in self.FEATURE_NAMES]).reshape(1, -1)
            if self._shap_explainer is None:
                self._shap_explainer = shap.TreeExplainer(self.model.rf)
            shap_values = self._shap_explainer.shap_values(X)
            result = []
            for i, name in enumerate(self.FEATURE_NAMES):
                contribution = float(shap_values[0][i])
                value = features.get(name, 0)
                result.append({
                    'feature_name': name,
                    'value': value,
                    'contribution': round(abs(contribution), 2),
                    'impact_direction': 'positive' if contribution > 0 else 'negative',
                })
            return result
        except Exception:
            return self._coefficient_fallback(features)

    def _coefficient_fallback(self, features):
        w = np.array([0.25, 0.25, 0.15, 0.10, 0.15, 0.10])
        f = np.array([features.get(k, 0) for k in self.FEATURE_NAMES])
        cdi = np.dot(w, f)
        if cdi == 0:
            return [{'feature_name': k, 'value': 0, 'contribution': 0, 'impact_direction': 'neutral'} for k in self.FEATURE_NAMES]
        result = []
        for i, name in enumerate(self.FEATURE_NAMES):
            contribution = (w[i] * f[i] / cdi) * cdi if cdi > 0 else 0
            result.append({
                'feature_name': name,
                'value': features.get(name, 0),
                'contribution': round(float(contribution), 2),
                'impact_direction': 'positive' if f[i] > 30 else 'negative' if f[i] < 15 else 'neutral',
            })
        return result
