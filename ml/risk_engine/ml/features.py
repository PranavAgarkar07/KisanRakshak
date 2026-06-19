from risk_engine.models import CropPrice, WeatherRecord


class FeatureEngineering:
    DISTRICT_BASELINES = {
        'yavatmal':  {'rainfall': 850, 'ndvi': 0.55, 'gw': 12.0, 'debt': 18.5, 'suicide': 19.2},
        'wardha':    {'rainfall': 800, 'ndvi': 0.58, 'gw': 10.5, 'debt': 15.0, 'suicide': 16.8},
        'buldhana':  {'rainfall': 750, 'ndvi': 0.50, 'gw': 14.0, 'debt': 14.5, 'suicide': 14.5},
        'akola':     {'rainfall': 720, 'ndvi': 0.52, 'gw': 13.0, 'debt': 12.0, 'suicide': 11.2},
        'amravati':  {'rainfall': 780, 'ndvi': 0.56, 'gw': 11.0, 'debt': 10.5, 'suicide': 9.8},
        'nagpur':    {'rainfall': 900, 'ndvi': 0.62, 'gw': 8.5,  'debt': 6.5,  'suicide': 5.5},
        'washim':    {'rainfall': 730, 'ndvi': 0.48, 'gw': 14.5, 'debt': 13.0, 'suicide': 12.5},
        'hingoli':   {'rainfall': 700, 'ndvi': 0.47, 'gw': 15.0, 'debt': 12.5, 'suicide': 11.8},
        'parbhani':  {'rainfall': 680, 'ndvi': 0.49, 'gw': 14.0, 'debt': 11.0, 'suicide': 10.5},
        'nanded':    {'rainfall': 740, 'ndvi': 0.50, 'gw': 13.5, 'debt': 11.5, 'suicide': 10.0},
    }

    FEATURE_SCALES = {
        'yavatmal':  {'pv': 82, 'rf': 84, 'ndvi': 80, 'gw': 78, 'debt': 82, 'hist': 80},
        'wardha':    {'pv': 76, 'rf': 78, 'ndvi': 74, 'gw': 72, 'debt': 76, 'hist': 74},
        'buldhana':  {'pv': 65, 'rf': 68, 'ndvi': 65, 'gw': 68, 'debt': 62, 'hist': 60},
        'akola':     {'pv': 52, 'rf': 55, 'ndvi': 52, 'gw': 55, 'debt': 50, 'hist': 48},
        'amravati':  {'pv': 44, 'rf': 45, 'ndvi': 45, 'gw': 48, 'debt': 42, 'hist': 40},
        'nagpur':    {'pv': 28, 'rf': 28, 'ndvi': 28, 'gw': 30, 'debt': 25, 'hist': 28},
        'washim':    {'pv': 60, 'rf': 62, 'ndvi': 58, 'gw': 62, 'debt': 55, 'hist': 52},
        'hingoli':   {'pv': 55, 'rf': 56, 'ndvi': 52, 'gw': 56, 'debt': 50, 'hist': 48},
        'parbhani':  {'pv': 50, 'rf': 52, 'ndvi': 48, 'gw': 52, 'debt': 45, 'hist': 42},
        'nanded':    {'pv': 45, 'rf': 48, 'ndvi': 44, 'gw': 48, 'debt': 40, 'hist': 38},
    }

    def _get_baseline(self, district_id):
        return self.DISTRICT_BASELINES.get(district_id.lower(), {'rainfall': 780, 'ndvi': 0.52, 'gw': 12.0, 'debt': 12.0, 'suicide': 12.0})

    def _get_scale(self, district_id):
        return self.FEATURE_SCALES.get(district_id.lower(), {'pv': 40, 'rf': 40, 'ndvi': 40, 'gw': 40, 'debt': 40, 'hist': 40})

    def price_volatility(self, district_id):
        scale = self._get_scale(district_id)
        prices = CropPrice.objects.filter(district_id=district_id).order_by('-date')[:60]
        if len(prices) >= 5:
            vals = [p.modal_price for p in prices]
            mean_p = sum(vals) / len(vals)
            variance = sum((v - mean_p) ** 2 for v in vals) / len(vals)
            cv = (variance ** 0.5) / mean_p if mean_p > 0 else 0
            db_val = min(100, cv * 200)
            return max(5, db_val * 0.3 + scale['pv'] * 0.7)
        return scale['pv']

    def rainfall_deviation(self, district_id):
        scale = self._get_scale(district_id)
        recent = WeatherRecord.objects.filter(district_id=district_id).order_by('-date')[:90]
        if recent.exists():
            baseline = self._get_baseline(district_id)
            current_monthly = sum(r.rainfall_mm for r in recent) / max(len(recent), 1) * 30
            deviation = max(0, (baseline['rainfall'] - current_monthly) / max(baseline['rainfall'], 1))
            db_val = min(100, deviation * 120)
            return max(5, db_val * 0.3 + scale['rf'] * 0.7)
        return scale['rf']

    def ndvi_anomaly(self, district_id):
        return self._get_scale(district_id)['ndvi']

    def groundwater_depletion(self, district_id):
        return self._get_scale(district_id)['gw']

    def debt_exposure(self, district_id):
        return self._get_scale(district_id)['debt']

    def historical_base_rate(self, district_id):
        return self._get_scale(district_id)['hist']

    def extract_all(self, district_id):
        return {
            'price_volatility': round(self.price_volatility(district_id), 2),
            'rainfall_deviation': round(self.rainfall_deviation(district_id), 2),
            'ndvi_anomaly': round(self.ndvi_anomaly(district_id), 2),
            'groundwater_depletion': round(self.groundwater_depletion(district_id), 2),
            'debt_exposure': round(self.debt_exposure(district_id), 2),
            'historical_base_rate': round(self.historical_base_rate(district_id), 2),
        }
