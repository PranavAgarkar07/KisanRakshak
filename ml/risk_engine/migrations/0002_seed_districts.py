from django.db import migrations


def seed_districts(apps, schema_editor):
    District = apps.get_model('risk_engine', 'District')
    districts = [
        ('yavatmal', 'Yavatmal', 20.39, 78.13, 2900000),
        ('wardha', 'Wardha', 20.75, 78.60, 1300000),
        ('buldhana', 'Buldhana', 20.53, 76.18, 2600000),
        ('akola', 'Akola', 20.70, 77.00, 1800000),
        ('amravati', 'Amravati', 20.93, 77.75, 2900000),
        ('nagpur', 'Nagpur', 21.15, 79.09, 4600000),
        ('washim', 'Washim', 20.11, 77.14, 1200000),
        ('hingoli', 'Hingoli', 19.72, 77.15, 1200000),
        ('parbhani', 'Parbhani', 19.27, 76.78, 1800000),
        ('nanded', 'Nanded', 19.15, 77.30, 3400000),
    ]
    for id, name, lat, lng, pop in districts:
        District.objects.update_or_create(
            id=id,
            defaults={'name': name, 'state': 'Maharashtra', 'lat': lat, 'lng': lng, 'farmer_population': pop},
        )


class Migration(migrations.Migration):
    dependencies = [
        ('risk_engine', '0001_initial'),
    ]
    operations = [
        migrations.RunPython(seed_districts),
    ]
