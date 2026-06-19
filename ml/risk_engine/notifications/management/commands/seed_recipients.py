from django.core.management.base import BaseCommand
from risk_engine.models import District
from risk_engine.notifications.models import NotificationRecipient


class Command(BaseCommand):
    help = 'Seed default notification recipients for all districts'

    def handle(self, *args, **options):
        districts = District.objects.all()
        created = 0

        recipients_data = [
            {'name': 'District Collector', 'designation': 'collector', 'district': None},
            {'name': 'Chief Agriculture Officer', 'designation': 'agri_officer', 'district': None},
            {'name': 'DMHP Psychiatrist', 'designation': 'dmhp', 'district': None},
            {'name': 'Block Development Officer', 'designation': 'block_officer', 'district': None},
            {'name': 'KVK Scientist', 'designation': 'kvo', 'district': None},
            {'name': 'NGO Coordinator', 'designation': 'ngo', 'district': None},
        ]

        for district in districts:
            for rec in recipients_data:
                obj, is_new = NotificationRecipient.objects.get_or_create(
                    name=f'{rec["name"]} - {district.name}',
                    designation=rec['designation'],
                    district=district,
                    defaults={
                        'email': f'{rec["designation"]}.{district.id}@example.in',
                        'phone': '1800-000-0000',
                    },
                )
                if is_new:
                    created += 1

        for rec in recipients_data:
            obj, is_new = NotificationRecipient.objects.get_or_create(
                name=f'{rec["name"]} (State)',
                designation=rec['designation'],
                district=None,
                defaults={
                    'email': f'{rec["designation"]}@example.in',
                        'phone': '1800-000-0000',
                },
            )
            if is_new:
                created += 1

        self.stdout.write(self.style.SUCCESS(f'Seeded {created} notification recipients'))
