import os
import tempfile
from django.template.loader import render_to_string
from django.conf import settings
from risk_engine.models import District, CDIScore, CropPrice
from risk_engine.ml.cdi import CDIEngine

engine = CDIEngine()


def generate_pdf(notification, result=None):
    district_id = notification.district_id
    district = District.objects.get(id=district_id)
    if result is None:
        result = engine.compute(district_id)

    rankings_cache = getattr(generate_pdf, '_rankings_cache', None)
    if rankings_cache is None:
        r_list = []
        for d in District.objects.all():
            r = engine.compute(d.id)
            r_list.append({
                'rank': 0,
                'district_name': r.district_name,
                'cdi_score': r.score,
                'alert_level': r.alert_level,
                'trend': r.trend,
                'trend_pct': r.trend_pct,
            })
        r_list.sort(key=lambda x: x['cdi_score'], reverse=True)
        for i, r in enumerate(r_list, 1):
            r['rank'] = i
        rankings_cache = r_list[:10]
        setattr(generate_pdf, '_rankings_cache', rankings_cache)
    rankings_data = rankings_cache

    history = CDIScore.objects.filter(district_id=district_id).order_by('-date')[:30]
    trend_data = [
        {'date': s.date.strftime('%d %b'), 'cdi_score': s.cdi_score, 'alert_level': s.alert_level}
        for s in reversed(history)
    ]

    prices = CropPrice.objects.filter(district_id=district_id).order_by('-date')[:5]
    metrics_table = [
        {'metric': 'Price Volatility', 'current': f'{result.feature_breakdown[0]["value"]:.1f}%', 'baseline': '--'},
        {'metric': 'Rainfall Deviation', 'current': f'{result.feature_breakdown[1]["value"]:.1f}%', 'baseline': '--'},
        {'metric': 'NDVI Anomaly', 'current': f'{result.feature_breakdown[2]["value"]:.1f}%', 'baseline': '--'},
    ]
    for p in prices:
        metrics_table.append({'metric': f'{p.commodity} Price', 'current': f'\u20b9{p.modal_price:.0f}', 'baseline': f'\u20b9{p.modal_price * 1.1:.0f}'})

    total = sum(abs(f['contribution']) for f in result.feature_breakdown) if result.feature_breakdown else 1
    feature_chart = [{
        'name': fb['name'],
        'width_pct': abs(fb['contribution']) * 100 / total,
        'value': fb['value'],
        'display': f'{abs(fb["contribution"]) * 100 / total:.0f}%',
    } for fb in result.feature_breakdown]

    report_id = f'KR-{notification.triggered_at.strftime("%Y%m%d-%H%M%S")}-{district_id[:4].upper()}'
    recipients = notification.recipients_snapshot if notification.recipients_snapshot else []

    ctx = {
        'report_id': report_id,
        'district_name': district.name,
        'district_id': district_id,
        'state': district.state,
        'cdi_score': f'{result.score:.1f}',
        'alert_level': result.alert_level.upper(),
        'trend_symbol': '\u25b2' if result.trend == 'up' else '\u25bc' if result.trend == 'down' else '\u2192',
        'trend_pct': f'{abs(result.trend_pct):.1f}',
        'trend_label': 'increase' if result.trend == 'up' else 'decrease' if result.trend == 'down' else 'stable',
        'generated_at': notification.triggered_at.strftime('%d %b %Y %I:%M %p IST'),
        'feature_chart': feature_chart,
        'rankings': rankings_data,
        'trend_data': trend_data,
        'metrics': metrics_table,
        'recommendations': _get_recommendations(result.score, result.feature_breakdown),
        'alert_color': 'red' if result.alert_level == 'critical' else 'orange' if result.alert_level == 'high' else 'yellow' if result.alert_level == 'medium' else 'green',
        'recipients': recipients,
    }

    html = render_to_string('notifications/report.html', ctx)

    try:
        from weasyprint import HTML
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix='.pdf')
        HTML(string=html).write_pdf(tmp.name)
        return tmp.name
    except Exception:
        fallback = os.path.join(settings.MEDIA_ROOT, 'reports', f'{report_id}.html')
        os.makedirs(os.path.dirname(fallback), exist_ok=True)
        with open(fallback, 'w') as f:
            f.write(html)
        return fallback


def _get_recommendations(score, breakdown):
    recs = []
    if score >= 70:
        recs.append({'action': 'DBT Cash Transfer', 'detail': 'Trigger emergency \u20b912,000/farmer via PM-KISAN pipeline', 'priority': 'Immediate'})
        recs.append({'action': 'Loan Moratorium', 'detail': 'Invoke RBI Calamity Framework \u2014 auto-restructure KCC loans', 'priority': 'Immediate'})
        recs.append({'action': 'Counselor Dispatch', 'detail': 'Deploy VISHRAM-trained community health worker within 24h', 'priority': 'Immediate'})
        recs.append({'action': 'Helpline Outreach', 'detail': 'Proactive Tele-MANAS (14416) callback for at-risk farmers', 'priority': '24 hours'})
    elif score >= 50:
        recs.append({'action': 'Counselor Outreach', 'detail': 'Schedule VISHRAM community health worker visit this week', 'priority': 'This week'})
        recs.append({'action': 'Scheme Verification', 'detail': 'Verify PM-KISAN enrollment + PMFBY claim status for all farmers', 'priority': 'This week'})
        recs.append({'action': 'MSP Alert', 'detail': 'Monitor mandi prices \u2014 trigger procurement if below MSP for 7 days', 'priority': 'Ongoing'})
    else:
        recs.append({'action': 'Routine Monitoring', 'detail': 'Continue CDI monitoring \u2014 no immediate intervention needed', 'priority': 'Routine'})
    for fb in breakdown:
        if fb['value'] > 70 and 'price' in fb['name'].lower():
            recs.append({'action': 'Price Stabilization', 'detail': 'Direct NAFED procurement at MSP in this district', 'priority': 'This week'})
        if fb['value'] > 70 and 'rainfall' in fb['name'].lower():
            recs.append({'action': 'Relief Assessment', 'detail': 'Verify drought status \u2014 recommend SDRF allocation', 'priority': 'This week'})
    return recs
