import os
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LogisticRegression
import joblib


class EnsembleModel:
    MODEL_PATH = os.path.join(os.path.dirname(__file__), '../../models/ensemble.joblib')

    def __init__(self):
        self.rf = RandomForestRegressor(n_estimators=100, random_state=42)
        self.xgb = None
        self.lr = LogisticRegression(random_state=42, max_iter=1000)
        self.is_trained = False
        self._load()

    def _load(self):
        if os.path.exists(self.MODEL_PATH):
            try:
                data = joblib.load(self.MODEL_PATH)
                self.rf = data.get('rf', self.rf)
                self.xgb = data.get('xgb', self.xgb)
                self.lr = data.get('lr', self.lr)
                self.is_trained = True
            except Exception:
                self.is_trained = False

    def save(self):
        os.makedirs(os.path.dirname(self.MODEL_PATH), exist_ok=True)
        joblib.dump({
            'rf': self.rf,
            'xgb': self.xgb,
            'lr': self.lr,
        }, self.MODEL_PATH)

    def load(self):
        self._load()

    def train(self, X, y):
        X = np.array(X)
        y = np.array(y)
        self.rf.fit(X, y)
        try:
            import xgboost as xgb
            self.xgb = xgb.XGBRegressor(n_estimators=100, random_state=42)
            self.xgb.fit(X, y)
        except ImportError:
            self.xgb = None
        self.lr.fit(X, (y > np.median(y)).astype(int))
        self.is_trained = True
        self.save()

    def predict(self, X):
        X = np.asarray(X)
        X = X.reshape(1, -1) if X.ndim == 1 else X
        if self.is_trained:
            preds = []
            rf_pred = self.rf.predict(X)
            preds.append(rf_pred * 0.4)
            if self.xgb is not None:
                xgb_pred = self.xgb.predict(X)
                preds.append(xgb_pred * 0.4)
            else:
                preds.append(rf_pred * 0.4)
            lr_prob = self.lr.predict_proba(X)[:, 1] * 100 if hasattr(self.lr, 'predict_proba') else rf_pred * 0.2
            preds.append(lr_prob * 0.2)
            return np.clip(sum(preds), 0, 100)
        return None

    def predict_fallback(self, features):
        w = np.array([0.25, 0.25, 0.15, 0.10, 0.15, 0.10])
        f = np.array([features.get(k, 0) for k in
                       ['price_volatility', 'rainfall_deviation', 'ndvi_anomaly',
                        'groundwater_depletion', 'debt_exposure', 'historical_base_rate']])
        return np.clip(np.dot(w, f), 0, 100)

    def feature_importances(self):
        if self.is_trained:
            return self.rf.feature_importances_.tolist()
        return [0.25, 0.25, 0.15, 0.10, 0.15, 0.10]
