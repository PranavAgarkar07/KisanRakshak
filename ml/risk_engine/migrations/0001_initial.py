from django.db import migrations, models
import uuid


class Migration(migrations.Migration):

    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name='District',
            fields=[
                ('id', models.CharField(max_length=20, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=100)),
                ('state', models.CharField(default='Maharashtra', max_length=50)),
                ('lat', models.FloatField()),
                ('lng', models.FloatField()),
                ('farmer_population', models.IntegerField()),
            ],
            options={'ordering': ['name']},
        ),
        migrations.CreateModel(
            name='CropPrice',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('commodity', models.CharField(max_length=100)),
                ('modal_price', models.FloatField()),
                ('arrivals', models.IntegerField(default=0)),
                ('date', models.DateField()),
                ('district', models.ForeignKey(on_delete=models.CASCADE, related_name='crop_prices', to='risk_engine.district')),
            ],
            options={'ordering': ['-date'], 'verbose_name_plural': 'crop prices'},
        ),
        migrations.CreateModel(
            name='WeatherRecord',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('date', models.DateField()),
                ('rainfall_mm', models.FloatField()),
                ('temp_max', models.FloatField()),
                ('temp_min', models.FloatField()),
                ('district', models.ForeignKey(on_delete=models.CASCADE, related_name='weather_records', to='risk_engine.district')),
            ],
            options={'ordering': ['-date']},
        ),
        migrations.CreateModel(
            name='CDIScore',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('date', models.DateTimeField(auto_now_add=True)),
                ('cdi_score', models.FloatField()),
                ('alert_level', models.CharField(default='low', max_length=10)),
                ('feature_contributions', models.JSONField(default=dict)),
                ('trend', models.CharField(default='stable', max_length=10)),
                ('trend_pct', models.FloatField(default=0.0)),
                ('district', models.ForeignKey(on_delete=models.CASCADE, related_name='cdi_scores', to='risk_engine.district')),
            ],
            options={'ordering': ['-date']},
        ),
        migrations.CreateModel(
            name='Alert',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('cdi_score', models.FloatField()),
                ('alert_level', models.CharField(max_length=10)),
                ('triggered_at', models.DateTimeField(auto_now_add=True)),
                ('acknowledged', models.BooleanField(default=False)),
                ('district', models.ForeignKey(on_delete=models.CASCADE, related_name='alerts', to='risk_engine.district')),
            ],
            options={'ordering': ['-triggered_at']},
        ),
    ]
