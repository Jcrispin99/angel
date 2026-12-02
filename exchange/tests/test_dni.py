import json
from io import StringIO
from django.test import TestCase
from django.core.management import call_command
from django.core.management.base import CommandError
from exchange.models import User, Participant, Gift, Event

NAMES = {'first_name': 'María Elena', 'last_name': 'Pérez Rojas'}


class DniTests(TestCase):
    def post(self, route, data):
        return self.client.post('/api/' + route, json.dumps(data), content_type='application/json')

    def register(self, dni, **names):
        return self.post('register', {'dni': dni, **NAMES, **names})

    def test_register_with_dni_and_full_name_and_return_without_password(self):
        response = self.register('01234567', first_name='  María   Elena ', last_name='Pérez  Rojas')
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()['ok'])
        user = User.objects.get(username='01234567')
        self.assertFalse(user.has_usable_password())
        self.assertIsNone(user.email)
        self.assertFalse(user.is_staff)
        self.assertFalse(user.participant.approved)
        self.client.logout()
        self.assertEqual(self.post('worker-login', {'dni': '01234567'}).status_code, 200)
        self.assertEqual(self.client.get('/api/state').json()['me']['username'], '01234567')
        self.assertEqual(self.client.get('/api/state').json()['me']['name'], 'María Elena Pérez Rojas')
        self.assertTrue(self.post('logout', {}).json()['ok'])

    def test_dni_does_not_grant_access_to_administrator_or_inactive_account(self):
        for flags in ({'is_staff': True}, {'is_superuser': True}, {'is_active': False}):
            user = User.objects.create_user('12345678', **flags)
            self.assertEqual(self.post('worker-login', {'dni': '12345678'}).status_code, 400)
            self.assertEqual(self.register('12345678').status_code, 400)
            self.assertEqual(self.client.get('/api/state').status_code, 401)
            user.delete()

    def test_registration_rejects_duplicates_bad_dni_and_closed_event(self):
        for value in ('123', '123456789', 'abcdefgh', '１２３４５６７８', '', ['12345678']):
            self.assertEqual(self.register(value).status_code, 400)
        for missing in ({'first_name': ''}, {'last_name': '   '}, {'first_name': 'x' * 81}):
            self.assertEqual(self.register('12345678', **missing).status_code, 400)
        self.assertFalse(User.objects.exists())
        self.register('12345678')
        self.assertEqual(self.register('12345678').status_code, 400)
        self.assertEqual(User.objects.count(), 1)
        Event.objects.filter(pk=1).update(registration='closed')
        self.client.logout()
        self.assertEqual(self.register('23456789').status_code, 400)
        self.assertEqual(self.post('worker-login', {'dni': '12345678'}).status_code, 200)
        self.client.logout()
        self.assertEqual(self.post('worker-login', {'dni': '99999999'}).status_code, 400)

    def test_admin_password_is_still_required(self):
        User.objects.create_superuser('admin', 'admin@example.com', 'Navidad!2026')
        self.assertEqual(self.post('login', {'username': 'admin', 'password': 'wrong'}).status_code, 400)
        self.assertEqual(self.post('login', {'username': 'admin', 'password': 'Navidad!2026'}).status_code, 200)
        self.assertTrue(self.client.get('/api/state').json()['me']['is_staff'])

    def test_seed_is_repeatable_and_keeps_edited_gifts(self):
        call_command('seed_workers', stdout=StringIO())
        self.assertEqual(Participant.objects.filter(approved=True).count(), 5)
        self.assertEqual(Gift.objects.count(), 15)
        gift = Gift.objects.first()
        gift.title = 'Mi cambio personal'
        gift.save()
        call_command('seed_workers', stdout=StringIO())
        self.assertEqual(User.objects.count(), 5)
        gift.refresh_from_db()
        self.assertEqual(gift.title, 'Mi cambio personal')
        self.assertEqual(self.post('worker-login', {'dni': '90000001'}).status_code, 200)

    def test_seed_refuses_existing_people_or_admins_without_partial_changes(self):
        for flags in ({'first_name': 'Persona real'}, {'first_name': 'Ana Demo', 'is_staff': True}, {'first_name': 'Ana Demo', 'is_superuser': True}):
            user = User.objects.create_user('90000001', **flags)
            with self.assertRaises(CommandError):
                call_command('seed_workers', stdout=StringIO())
            self.assertEqual(User.objects.count(), 1)
            self.assertFalse(Gift.objects.exists())
            user.delete()
