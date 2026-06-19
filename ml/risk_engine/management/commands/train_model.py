import os
import csv
import numpy as np
from django.core.management.base import BaseCommand
from risk_engine.models import District
from risk_engine.ml.features import FeatureEngineering
from risk_engine.ml.ensemble import EnsembleModel


class Command(BaseCommand):
    help = 'Train ensemble model on historical suicide data'

    def add_arguments(self, parser):
        parser.add_argument('--data', type=str, default='', help='Path to CSV with historical data')

    def handle(self, *args, **options):
        data_path = options.get('data') or os.path.join(
            os.path.dirname(__file__), '../../../data/ncrb_synthetic.csv'
        )
        data_path = os.path.abspath(data_path)

        if not os.path.exists(data_path):
            self.stdout.write(self.style.WARNING(f"Data file not found: {data_path}"))
            self.stdout.write("Generate data first: python scripts/load_ncrb_data.py")
            return

        rows = []
        with open(data_path, 'r') as f:
            reader = csv.DictReader(f)
            for row in reader:
                rows.append(row)

        if not rows:
            self.stdout.write(self.style.ERROR("No data found in CSV"))
            return

        self.stdout.write(f"Loaded {len(rows)} records from {data_path}")

        district_map = {d.name.lower(): d.id for d in District.objects.all()}
        fe = FeatureEngineering()
        X_list, y_list = [], []

        for row in rows:
            district_name = row['district'].strip().lower()
            district_id = district_map.get(district_name)
            if not district_id:
                continue
            features = fe.extract_all(district_id)
            X_list.append([features[k] for k in features])
            y_list.append(float(row['suicide_rate_per_1l']))

        if len(X_list) < 10:
            self.stdout.write(self.style.WARNING(f"Only {len(X_list)} samples. Need more for training."))
            return

        X = np.array(X_list)
        y = np.array(y_list)

        model = EnsembleModel()
        model.train(X, y)

        y_pred = model.predict(X)
        from sklearn.metrics import r2_score, mean_squared_error
        r2 = r2_score(y, y_pred)
        rmse = np.sqrt(mean_squared_error(y, y_pred))

        self.stdout.write(self.style.SUCCESS(f"Model trained on {len(X)} samples"))
        self.stdout.write(f"R²: {r2:.4f}")
        self.stdout.write(f"RMSE: {rmse:.4f}")

        feature_names = list(fe.keys()) if hasattr(fe, 'extract_all') else []
        if model.is_trained:
            importances = model.feature_importances()
            for name, imp in zip(feature_names, importances):
                self.stdout.write(f"  {name}: {imp:.4f}")

        self.stdout.write(f"Model saved to {model.MODEL_PATH}")
