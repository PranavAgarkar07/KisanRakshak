from django.core.management.base import BaseCommand
from risk_engine.models import District
from risk_engine.ml.cdi import CDIEngine


class Command(BaseCommand):
    help = 'Compute CDI for all districts and generate alerts'

    def handle(self, *args, **options):
        engine = CDIEngine()
        results = engine.recompute_all()

        counts = {'critical': 0, 'high': 0, 'medium': 0, 'low': 0}
        for r in results:
            counts[r.alert_level] = counts.get(r.alert_level, 0) + 1

        self.stdout.write(self.style.SUCCESS(
            f"Computed CDI for {len(results)} districts. "
            f"{counts['critical']} critical, {counts['high']} high, "
            f"{counts['medium']} medium."
        ))

        for r in sorted(results, key=lambda x: x.score, reverse=True):
            self.stdout.write(
                f"  {r.district_name:12s}  CDI {r.score:5.1f}  "
                f"{r.alert_level.upper():8s}  trend {r.trend} ({r.trend_pct:+.1f}%)"
            )
