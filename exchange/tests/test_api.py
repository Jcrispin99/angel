import json
from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from exchange.models import Assignment, Category, Event, Gift, Nomination, Participant, Vote

User = get_user_model()
PASSWORD = "Nieve!Feliz2026"
GIFTS = [{"title": f"Regalo {n}", "url": "https://example.com/regalo", "description": "Azul"} for n in range(3)]


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ApiTests(TestCase):
    def setUp(self):
        self.event = Event.objects.get(pk=1)
        self.admin = User.objects.create_user("organizador", "admin@example.com", PASSWORD, is_staff=True)
        self.people = []
        for name in ("ana", "luis", "carla"):
            user = User.objects.create_user(name, f"{name}@example.com", PASSWORD, first_name=name.title())
            participant = Participant.objects.create(user=user, approved=True)
            for slot, gift in enumerate(GIFTS, 1):
                Gift.objects.create(participant=participant, slot=slot, **gift)
            self.people.append(user)
        self.client.force_login(self.people[0])

    def post(self, path, data=None, client=None):
        return (client or self.client).post(f"/api/{path}", json.dumps(data or {}), content_type="application/json")

    def staff(self):
        self.client.force_login(self.admin)

    def category(self):
        return Category.objects.create(title="Mejor compañero", created_by=self.people[0], approved=True)

    def test_login_logout_and_private_state(self):
        self.client.logout()
        self.assertEqual(self.client.get("/api/state").status_code, 401)
        self.assertEqual(self.post("login", {"username": "ana", "password": "wrong"}).status_code, 400)
        self.assertEqual(self.post("login", {"username": "ORGANIZADOR", "password": PASSWORD}).status_code, 200)
        self.assertEqual(self.post("logout").status_code, 200)
        self.assertEqual(self.client.get("/api/state").status_code, 401)

    def test_csrf_required_and_method_restricted(self):
        client = Client(enforce_csrf_checks=True)
        response = client.get("/api/session")
        self.assertIn("csrfToken", response.json())
        self.assertEqual(self.post("login", {"username": "ana", "password": PASSWORD}, client).status_code, 403)
        self.assertEqual(self.client.get("/api/draw").status_code, 405)

    def test_three_gifts_saved_atomically_and_only_to_owner(self):
        data = [{**gift, "title": "Un libro"} for gift in GIFTS]
        self.assertEqual(self.post("gifts", {"gifts": data}).status_code, 200)
        self.assertEqual(self.people[0].participant.gifts.get(slot=1).title, "Un libro")
        self.assertEqual(self.people[1].participant.gifts.get(slot=1).title, "Regalo 0")
        for invalid in ([], GIFTS[:2], GIFTS + GIFTS[:1], [{**GIFTS[0], "url": "javascript:alert(1)"}] + GIFTS[1:]):
            self.assertEqual(self.post("gifts", {"gifts": invalid}).status_code, 400)
            self.assertEqual(self.people[0].participant.gifts.count(), 3)

    def test_only_staff_can_approve_close_or_draw(self):
        for path, data in (("approve-participant", {"id": self.people[0].participant.pk}), ("event", {"action": "close-registration"}), ("draw", {})):
            self.assertEqual(self.post(path, data).status_code, 403)

    def test_admin_approves_pending_participant(self):
        participant = self.people[0].participant
        participant.approved = False
        participant.save()
        self.staff()
        self.assertEqual(self.post("approve-participant", {"id": participant.pk, "approved": True}).status_code, 200)
        participant.refresh_from_db()
        self.assertTrue(participant.approved)

    def worker(self, name, gifts=3, approved=True):
        user = User.objects.create_user(name, f"{name}@example.com", PASSWORD, first_name=name.title())
        participant = Participant.objects.create(user=user, approved=approved)
        for slot, gift in enumerate(GIFTS[:gifts], 1):
            Gift.objects.create(participant=participant, slot=slot, **gift)
        return participant

    def pairs(self):
        return set(Assignment.objects.values_list("giver_id", "receiver_id"))

    def test_draw_runs_without_closing_and_leaves_people_without_gifts_waiting(self):
        waiting = self.worker("maria", gifts=0)
        self.staff()
        self.assertEqual(self.post("draw").status_code, 200)
        drawn = {user.participant.pk for user in self.people}
        self.assertEqual({giver for giver, _ in self.pairs()}, drawn)
        self.assertEqual({receiver for _, receiver in self.pairs()}, drawn)
        self.assertFalse(Assignment.objects.filter(giver=waiting).exists())
        self.event.refresh_from_db()
        self.assertEqual(self.event.registration, "open")

    def test_later_rounds_draw_newcomers_among_themselves_and_keep_previous_pairs(self):
        self.staff()
        self.post("draw")
        first_round = self.pairs()
        self.post("event", {"action": "close-registration"})
        maria = self.worker("maria", gifts=0)
        self.client.force_login(maria.user)
        self.assertEqual(self.post("gifts", {"gifts": GIFTS}).status_code, 200)
        self.staff()
        response = self.post("draw")
        self.assertEqual(response.status_code, 400)
        self.assertIn("al menos dos", response.json()["error"])
        self.assertEqual(self.pairs(), first_round)
        pedro = self.worker("pedro")
        self.assertEqual(self.post("draw").status_code, 200)
        self.assertEqual(self.pairs(), first_round | {(maria.pk, pedro.pk), (pedro.pk, maria.pk)})

    def test_gift_list_locks_only_after_its_owner_is_drawn(self):
        self.staff()
        self.post("draw")
        self.client.force_login(self.people[0])
        self.assertEqual(self.post("gifts", {"gifts": GIFTS}).status_code, 400)
        maria = self.worker("maria", gifts=0)
        self.client.force_login(maria.user)
        self.assertEqual(self.post("gifts", {"gifts": GIFTS}).status_code, 200)

    def test_drawn_people_keep_approval_and_late_people_can_still_be_approved(self):
        self.staff()
        self.post("draw")
        self.post("event", {"action": "close-registration"})
        drawn = self.people[0].participant
        self.assertEqual(self.post("approve-participant", {"id": drawn.pk, "approved": False}).status_code, 400)
        late = self.worker("maria", approved=False)
        self.assertEqual(self.post("approve-participant", {"id": late.pk, "approved": True}).status_code, 200)
        state = self.client.get("/api/state").json()
        drawn_flags = {person["id"]: person["drawn"] for person in state["roster"]}
        self.assertTrue(drawn_flags[drawn.pk])
        self.assertFalse(drawn_flags[late.pk])
        self.assertEqual(self.post("event", {"action": "reopen-registration"}).status_code, 200)

    def test_draw_is_permanent_one_to_one_and_recipient_private(self):
        self.staff()
        self.post("event", {"action": "close-registration"})
        self.assertEqual(self.post("draw").status_code, 200)
        initial = list(Assignment.objects.values_list("giver_id", "receiver_id"))
        self.assertEqual(len(initial), 3)
        self.assertEqual(len({receiver for _, receiver in initial}), 3)
        self.assertTrue(all(a != b for a, b in initial))
        self.assertEqual(self.post("draw").status_code, 400)
        self.assertEqual(initial, list(Assignment.objects.values_list("giver_id", "receiver_id")))
        self.client.force_login(self.people[0])
        state = self.client.get("/api/state").json()
        recipient = Assignment.objects.get(giver=self.people[0].participant).receiver
        self.assertEqual(state["recipient"]["name"], recipient.user.first_name)
        self.assertEqual(len(state["recipient"]["gifts"]), 3)
        self.assertNotIn("assignments", state)
        self.assertNotIn("roster", state)
        self.assertNotIn("email", state["participants"][0])
        self.assertEqual(self.post("gifts", {"gifts": GIFTS}).status_code, 400)
        self.staff()
        self.assertEqual(self.post("approve-participant", {"id": self.people[0].participant.pk, "approved": False}).status_code, 400)

    def test_closed_registration_blocks_new_accounts(self):
        self.event.registration = "closed"
        self.event.save()
        self.assertEqual(self.post("register", {"username": "new", "name": "New", "email": "new@example.com", "password": PASSWORD, "password_confirm": PASSWORD}).status_code, 400)

    def test_propose_approve_and_nominate(self):
        response = self.post("categories", {"title": "El más galán"})
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()['ok'])
        category = Category.objects.get()
        self.assertFalse(category.approved)
        self.assertEqual(self.post("nominate", {"category_id": category.pk, "participant_id": self.people[1].participant.pk}).status_code, 400)
        self.staff()
        self.assertEqual(self.post("approve-category", {"id": category.pk, "approved": True}).status_code, 200)
        self.client.force_login(self.people[0])
        data = {"category_id": category.pk, "participant_id": self.people[1].participant.pk}
        self.assertEqual(self.post("nominate", data).status_code, 200)
        self.assertEqual(self.post("nominate", data).status_code, 200)
        self.assertEqual(Nomination.objects.count(), 1)
        self.assertEqual(self.post("categories", {"title": "EL MÁS GALÁN"}).status_code, 400)

    def test_one_vote_per_category_self_vote_denied_and_results_hidden(self):
        category = self.category()
        own = Nomination.objects.create(category=category, participant=self.people[0].participant)
        other = Nomination.objects.create(category=category, participant=self.people[1].participant)
        self.assertEqual(self.post("vote", {"nomination_id": other.pk}).status_code, 400)
        self.event.voting = "open"
        self.event.save()
        self.assertEqual(self.post("vote", {"nomination_id": own.pk}).status_code, 400)
        self.assertEqual(self.post("vote", {"nomination_id": other.pk}).status_code, 200)
        self.assertEqual(self.post("vote", {"nomination_id": other.pk}).status_code, 200)
        self.assertEqual(Vote.objects.count(), 1)
        third = Nomination.objects.create(category=category, participant=self.people[2].participant)
        self.assertEqual(self.post("vote", {"nomination_id": third.pk}).status_code, 400)
        state = self.client.get("/api/state").json()
        self.assertNotIn("votes", state["categories"][0]["nominees"][0])
        self.staff()
        self.assertEqual(self.post("event", {"action": "publish-results"}).status_code, 200)
        self.client.force_login(self.people[0])
        results = self.client.get("/api/state").json()["categories"][0]
        self.assertEqual(results["winners"], [self.people[1].participant.pk])
        self.assertEqual(self.post("vote", {"nomination_id": third.pk}).status_code, 400)

    def test_pending_people_cannot_nominate_or_vote(self):
        participant = self.people[0].participant
        participant.approved = False
        participant.save()
        self.assertEqual(self.post("categories", {"title": "Categoría"}).status_code, 403)
        self.assertEqual(self.post("vote", {"nomination_id": 1}).status_code, 403)

    def test_open_voting_freezes_nominations_and_validates_candidates(self):
        self.staff()
        self.assertEqual(self.post("event", {"action": "open-voting"}).status_code, 400)
        category = self.category()
        self.assertEqual(self.post("event", {"action": "open-voting"}).status_code, 400)
        Nomination.objects.create(category=category, participant=self.people[1].participant)
        self.assertEqual(self.post("event", {"action": "open-voting"}).status_code, 200)
        self.assertEqual(self.post("approve-category", {"id": category.pk, "approved": False}).status_code, 400)
        self.client.force_login(self.people[0])
        self.assertEqual(self.post("nominate", {"category_id": category.pk, "participant_id": self.people[2].participant.pk}).status_code, 400)

    def test_bad_json_and_unknown_objects_return_controlled_errors(self):
        response = self.client.post("/api/gifts", "[]", content_type="application/json")
        self.assertEqual(response.status_code, 400)
        response = self.client.post("/api/gifts", "{", content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.post("nominate", {"category_id": 999, "participant_id": 999}).status_code, 404)

    def test_draw_with_exactly_two_approved_workers(self):
        third = self.people[2].participant
        third.approved = False
        third.save()
        self.staff()
        self.post("event", {"action": "close-registration"})
        self.assertEqual(self.post("draw").status_code, 200)
        pairs = set(Assignment.objects.values_list("giver_id", "receiver_id"))
        a, b = [user.participant.pk for user in self.people[:2]]
        self.assertEqual(pairs, {(a, b), (b, a)})

    def test_unapproving_removes_nominations_but_reapproval_preserves_them(self):
        category = self.category()
        participant = self.people[0].participant
        Nomination.objects.create(category=category, participant=participant)
        self.staff()
        self.post("approve-participant", {"id": participant.pk, "approved": True})
        self.assertEqual(Nomination.objects.count(), 1)
        self.post("approve-participant", {"id": participant.pk, "approved": False})
        self.assertFalse(Nomination.objects.exists())
        participant.refresh_from_db()
        self.assertFalse(participant.approved)

    def test_admin_state_settings_and_reopening_registration(self):
        self.staff()
        state = self.client.get("/api/state").json()
        self.assertEqual(len(state["roster"]), 3)
        self.assertEqual(state["roster"][0]["gift_count"], 3)
        settings = {"name": "Navidad IKOO", "exchange_date": "2026-12-23", "budget": "80.50"}
        self.assertEqual(self.post("settings", settings).status_code, 200)
        self.assertEqual(self.client.get("/api/state").json()["event"]["date"], "2026-12-23")
        self.assertEqual(self.client.get("/api/state").json()["event"]["budget"], "80.50")
        self.assertEqual(self.post("settings", {**settings, "budget": "-1"}).status_code, 400)
        self.post("event", {"action": "close-registration"})
        self.assertEqual(self.post("settings", settings).status_code, 400)
        self.assertEqual(self.post("event", {"action": "reopen-registration"}).status_code, 200)

    def test_results_include_tied_winners_but_not_zero_vote_winners(self):
        category = self.category()
        first = Nomination.objects.create(category=category, participant=self.people[1].participant)
        second = Nomination.objects.create(category=category, participant=self.people[2].participant)
        self.event.voting = "published"
        self.event.save()
        self.assertEqual(self.client.get("/api/state").json()["categories"][0]["winners"], [])
        Vote.objects.create(category=category, voter=self.people[0].participant, nomination=first)
        Vote.objects.create(category=category, voter=self.people[1].participant, nomination=second)
        self.assertCountEqual(self.client.get("/api/state").json()["categories"][0]["winners"], [first.participant_id, second.participant_id])

    def test_non_http_gift_link_and_non_string_action_rejected(self):
        bad_gifts = [{**gift, "url": "ftp://example.com/file"} for gift in GIFTS]
        self.assertEqual(self.post("gifts", {"gifts": bad_gifts}).status_code, 400)
        self.staff()
        self.assertEqual(self.post("event", {"action": []}).status_code, 400)

    def test_organizer_created_from_terminal_can_log_in_case_insensitively(self):
        User.objects.create_superuser("OrganizadorNuevo", "NuevoAdmin@example.com", PASSWORD)
        self.client.logout()
        self.assertEqual(self.post("login", {"username": "ORGANIZADORNUEVO", "password": PASSWORD}).status_code, 200)
