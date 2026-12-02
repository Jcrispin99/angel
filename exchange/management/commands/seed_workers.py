from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from exchange.models import User, Participant, Gift
from exchange.services import registration_open, nominations_open


WORKERS = [
    ('90000001', 'Ana Demo', ['Libro de cuentos', 'Taza navideña', 'Agenda']),
    ('90000002', 'Luis Demo', ['Audífonos', 'Termo', 'Mouse inalámbrico']),
    ('90000003', 'Carla Demo', ['Rompecabezas', 'Set de acuarelas', 'Libreta']),
    ('90000004', 'Diego Demo', ['Pelota', 'Gorra', 'Botella deportiva']),
    ('90000005', 'Sofía Demo', ['Vela aromática', 'Maceta', 'Chocolates']),
]


def seed_worker(dni, name, gifts):
    user, created = User.objects.get_or_create(username=dni, defaults={'first_name': name})
    if not created and user.first_name != name:
        raise CommandError(f'El DNI de prueba {dni} pertenece a otra cuenta. No se modificó.')
    if user.is_staff or user.is_superuser:
        raise CommandError('No se pueden usar cuentas administrativas como datos de prueba.')
    if created:
        user.set_unusable_password()
        user.save()
    participant, _ = Participant.objects.get_or_create(user=user, defaults={'approved': True})
    for slot, title in enumerate(gifts, 1):
        Gift.objects.get_or_create(participant=participant, slot=slot, defaults={
            'title': title, 'description': 'Regalo de demostración; reemplaza el enlace por el producto real.',
            'url': 'https://example.com/regalo',
        })


class Command(BaseCommand):
    help = 'Crea cinco trabajadores ficticios aprobados y quince regalos sin sobrescribir datos.'

    @transaction.atomic
    def handle(self, *args, **options):
        registration_open()
        nominations_open()
        for dni, name, gifts in WORKERS:
            seed_worker(dni, name, gifts)
            self.stdout.write(f'{dni} · {name} · 3 regalos')
