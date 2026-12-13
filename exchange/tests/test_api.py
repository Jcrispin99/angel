import json
from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from exchange.models import Assignment, Category, Event, Gift, Nomination, Participant

User = get_user_model()
PASSWORD = "Nieve!Feliz2026"
GIFTS = [{"title": f"Regalo {n}", "url": "https://example.com/regalo", "description": "Azul"} for n in range(3)]


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ApiCase(TestCase):
    """Three approved workers with three gifts each, an organizer and request helpers."""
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

    def draw(self):
        """Preview and publish a round, as the organizer does."""
        preview = self.post("draw-preview")
        return self.post("draw-publish") if preview.status_code == 200 else preview

    def category(self):
        return Category.objects.create(title="Mejor compañero", created_by=self.people[0], approved=True)

    def worker(self, name, gifts=3, approved=True):
        user = User.objects.create_user(name, f"{name}@example.com", PASSWORD, first_name=name.title())
        participant = Participant.objects.create(user=user, approved=approved)
        for slot, gift in enumerate(GIFTS[:gifts], 1):
            Gift.objects.create(participant=participant, slot=slot, **gift)
        return participant

    def pairs(self):
        return set(Assignment.objects.values_list("giver_id", "receiver_id"))


class ApiTests(ApiCase):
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
        self.assertEqual(self.client.get("/api/draw-preview").status_code, 405)

    def test_three_gifts_saved_atomically_and_only_to_owner(self):
        data = [{**gift, "title": "Un libro"} for gift in GIFTS]
        self.assertEqual(self.post("gifts", {"gifts": data}).status_code, 200)
        self.assertEqual(self.people[0].participant.gifts.get(slot=1).title, "Un libro")
        self.assertEqual(self.people[1].participant.gifts.get(slot=1).title, "Regalo 0")
        for invalid in ([], GIFTS[:2], GIFTS + GIFTS[:1], [{**GIFTS[0], "url": "javascript:alert(1)"}] + GIFTS[1:],
                        [{**GIFTS[0], "price": "-1"}] + GIFTS[1:], [{**GIFTS[0], "price": "mucho"}] + GIFTS[1:]):
            self.assertEqual(self.post("gifts", {"gifts": invalid}).status_code, 400)
            self.assertEqual(self.people[0].participant.gifts.count(), 3)

    def saved_gifts(self):
        return [(g["slot"], g["title"]) for g in self.client.get("/api/state").json()["gifts"]]

    def test_workers_start_with_one_gift_and_need_three_to_enter_the_draw(self):
        maria = self.worker("maria", gifts=0)
        self.client.force_login(maria.user)
        blank = {"title": "", "description": "", "url": "", "price": ""}
        self.assertEqual(self.post("gifts", {"gifts": [blank, blank, blank]}).status_code, 400)
        self.assertEqual(self.post("gifts", {"gifts": [blank, {"title": "Taza"}, blank]}).status_code, 200)
        self.assertEqual(self.saved_gifts(), [(2, "Taza")])
        self.staff()
        self.draw()
        self.assertFalse(Assignment.objects.filter(giver=maria).exists())
        self.client.force_login(maria.user)
        response = self.post("gifts", {"gifts": [blank, {"title": "Taza"}, {**blank, "url": "https://example.com"}]})
        self.assertEqual(response.status_code, 400)
        self.assertIn("Opción 3", response.json()["error"])
        self.assertEqual(self.saved_gifts(), [(2, "Taza")])
        self.assertEqual(self.post("gifts", {"gifts": [{"title": "Libro"}, {"title": "Taza grande"}, {"title": "Gorro"}]}).status_code, 200)
        self.assertEqual(self.saved_gifts(), [(1, "Libro"), (2, "Taza grande"), (3, "Gorro")])
        self.assertEqual(self.post("gifts", {"gifts": [{"title": "Libro"}, blank, blank]}).status_code, 200)
        self.assertEqual(self.saved_gifts(), [(1, "Libro")])

    def test_each_gift_can_carry_an_optional_amount_shown_to_the_secret_friend(self):
        data = [{**GIFTS[0], "price": "45.9"}, {**GIFTS[1], "price": ""}, GIFTS[2]]
        self.assertEqual(self.post("gifts", {"gifts": data}).status_code, 200)
        self.assertEqual([gift["price"] for gift in self.client.get("/api/state").json()["gifts"]], ["45.90", None, None])
        self.staff()
        self.draw()
        giver = Assignment.objects.get(receiver=self.people[0].participant).giver
        self.client.force_login(giver.user)
        self.assertEqual(self.client.get("/api/state").json()["recipient"]["gifts"][0]["price"], "45.90")

    def test_only_staff_can_approve_close_or_draw(self):
        for path, data in (("approve-participant", {"id": self.people[0].participant.pk}), ("event", {"action": "close-registration"}), ("draw-preview", {}), ("draw-publish", {}),
                           ("add-draw-rule", {"kind": "avoid", "giver_id": 1, "receiver_id": 2}), ("remove-draw-rule", {"id": 1})):
            self.assertEqual(self.post(path, data).status_code, 403)

    def test_admin_approves_pending_participant(self):
        participant = self.people[0].participant
        participant.approved = False
        participant.save()
        self.staff()
        self.assertEqual(self.post("approve-participant", {"id": participant.pk, "approved": True}).status_code, 200)
        participant.refresh_from_db()
        self.assertTrue(participant.approved)

    def test_draw_runs_without_closing_and_leaves_people_without_gifts_waiting(self):
        waiting = self.worker("maria", gifts=0)
        self.staff()
        self.assertEqual(self.draw().status_code, 200)
        drawn = {user.participant.pk for user in self.people}
        self.assertEqual({giver for giver, _ in self.pairs()}, drawn)
        self.assertEqual({receiver for _, receiver in self.pairs()}, drawn)
        self.assertFalse(Assignment.objects.filter(giver=waiting).exists())
        self.event.refresh_from_db()
        self.assertEqual(self.event.registration, "open")

    def test_later_rounds_draw_newcomers_among_themselves_and_keep_previous_pairs(self):
        self.staff()
        self.draw()
        first_round = self.pairs()
        self.post("event", {"action": "close-registration"})
        maria = self.worker("maria", gifts=0)
        self.client.force_login(maria.user)
        self.assertEqual(self.post("gifts", {"gifts": GIFTS}).status_code, 200)
        self.staff()
        response = self.draw()
        self.assertEqual(response.status_code, 400)
        self.assertIn("al menos dos", response.json()["error"])
        self.assertEqual(self.pairs(), first_round)
        pedro = self.worker("pedro")
        self.assertEqual(self.draw().status_code, 200)
        self.assertEqual(self.pairs(), first_round | {(maria.pk, pedro.pk), (pedro.pk, maria.pk)})

    def test_workers_see_every_registered_colleague_without_private_data(self):
        self.worker("maria", gifts=0, approved=False)
        participants = self.client.get("/api/state").json()["participants"]
        self.assertEqual([(p["name"], p["approved"]) for p in participants],
                         [("Ana", True), ("Luis", True), ("Carla", True), ("Maria", False)])
        self.assertTrue(all(set(p) == {"id", "name", "approved"} for p in participants))

    def test_organizer_rejects_a_pending_registration_and_frees_the_dni(self):
        pending = self.worker("maria", gifts=2, approved=False)
        maria = Client()
        maria.force_login(pending.user)
        self.assertEqual(self.post("reject-participant", {"id": pending.pk}, maria).status_code, 403)
        self.staff()
        approved = self.people[0].participant
        response = self.post("reject-participant", {"id": approved.pk})
        self.assertEqual(response.status_code, 400)
        self.assertIn("pendientes", response.json()["error"])
        self.assertEqual(self.post("reject-participant", {"id": pending.pk}).status_code, 200)
        self.assertFalse(Participant.objects.filter(pk=pending.pk).exists())
        self.assertFalse(Gift.objects.filter(participant_id=pending.pk).exists())
        self.assertFalse(User.objects.filter(username="maria").exists())
        self.assertEqual(self.post("reject-participant", {"id": pending.pk}).status_code, 404)
        self.assertEqual(maria.get("/api/state").status_code, 401)

    def test_rejecting_keeps_admin_accounts_and_protects_category_authors(self):
        own = Participant.objects.create(user=self.admin)
        author = self.people[1].participant
        Category.objects.create(title="Propuesta de Luis", created_by=author.user)
        author.approved = False
        author.save()
        self.staff()
        self.assertEqual(self.post("reject-participant", {"id": own.pk}).status_code, 200)
        self.assertTrue(User.objects.filter(pk=self.admin.pk).exists())
        self.assertFalse(Participant.objects.filter(pk=own.pk).exists())
        response = self.post("reject-participant", {"id": author.pk})
        self.assertEqual(response.status_code, 400)
        self.assertIn("categorías", response.json()["error"])
        self.assertTrue(Participant.objects.filter(pk=author.pk).exists())

    def test_gift_list_locks_only_after_its_owner_is_drawn(self):
        self.staff()
        self.draw()
        self.client.force_login(self.people[0])
        self.assertEqual(self.post("gifts", {"gifts": GIFTS}).status_code, 400)
        maria = self.worker("maria", gifts=0)
        self.client.force_login(maria.user)
        self.assertEqual(self.post("gifts", {"gifts": GIFTS}).status_code, 200)

    def test_people_drawn_with_empty_slots_fill_them_but_keep_the_filled_ones(self):
        maria, jose = self.worker("maria", gifts=1), self.worker("jose", gifts=0)
        self.staff()
        self.post("draw-preview", {"everyone": True})
        self.post("draw-publish")
        blank = {"title": "", "description": "", "url": "", "price": ""}
        self.client.force_login(maria.user)
        self.assertEqual(self.post("gifts", {"gifts": [{"title": "Otra cosa"}, {"title": "Taza"}, blank]}).status_code, 200)
        self.assertEqual(self.saved_gifts(), [(1, "Regalo 0"), (2, "Taza")])
        self.assertEqual(self.post("gifts", {"gifts": [blank, blank, {"title": "Gorro"}]}).status_code, 200)
        self.assertEqual(self.saved_gifts(), [(1, "Regalo 0"), (2, "Taza"), (3, "Gorro")])
        response = self.post("gifts", {"gifts": [{"title": "Libro"}] * 3})
        self.assertEqual(response.status_code, 400)
        self.assertIn("quedó fija", response.json()["error"])
        self.client.force_login(jose.user)
        self.assertEqual(self.post("gifts", {"gifts": [blank, {"title": "Bufanda"}, blank]}).status_code, 200)
        self.assertEqual(self.saved_gifts(), [(2, "Bufanda")])
        self.client.force_login(Assignment.objects.get(receiver=maria).giver.user)
        recipient = self.client.get("/api/state").json()["recipient"]
        self.assertEqual([gift["title"] for gift in recipient["gifts"]], ["Regalo 0", "Taza", "Gorro"])

    def test_drawn_people_keep_approval_and_late_people_can_still_be_approved(self):
        self.staff()
        self.draw()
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
        self.assertEqual(self.draw().status_code, 200)
        initial = list(Assignment.objects.values_list("giver_id", "receiver_id"))
        self.assertEqual(len(initial), 3)
        self.assertEqual(len({receiver for _, receiver in initial}), 3)
        self.assertTrue(all(a != b for a, b in initial))
        self.assertEqual(self.draw().status_code, 400)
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

    def test_propose_approve_and_nominate_once_per_category(self):
        response = self.post("categories", {"title": "El más galán"})
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()['ok'])
        category = Category.objects.get()
        self.assertFalse(category.approved)
        luis, carla = self.people[1].participant.pk, self.people[2].participant.pk
        self.assertEqual(self.post("nominate", {"category_id": category.pk, "participant_id": luis}).status_code, 400)
        self.staff()
        self.assertEqual(self.post("approve-category", {"id": category.pk, "approved": True}).status_code, 200)
        self.client.force_login(self.people[0])
        own = self.people[0].participant.pk
        self.assertEqual(self.post("nominate", {"category_id": category.pk, "participant_id": own}).status_code, 400)
        data = {"category_id": category.pk, "participant_id": luis}
        self.assertEqual(self.post("nominate", data).status_code, 200)
        self.assertEqual(self.post("nominate", data).status_code, 200)
        response = self.post("nominate", {"category_id": category.pk, "participant_id": carla})
        self.assertEqual(response.status_code, 400)
        self.assertIn("definitiv", response.json()["error"])
        self.assertEqual(list(Nomination.objects.values_list("nominator_id", "nominee_id")), [(own, luis)])
        self.assertEqual(self.post("categories", {"title": "EL MÁS GALÁN"}).status_code, 400)

    def nominate_as(self, user, category, nominee):
        self.client.force_login(user)
        return self.post("nominate", {"category_id": category.pk, "participant_id": nominee.participant.pk})

    def test_each_nomination_counts_one_vote_and_counts_stay_hidden_until_published(self):
        category = self.category()
        ana, luis, carla = self.people
        for voter, nominee in ((ana, luis), (carla, luis), (luis, carla)):
            self.assertEqual(self.nominate_as(voter, category, nominee).status_code, 200)
        self.client.force_login(ana)
        live = self.client.get("/api/state").json()["categories"][0]
        self.assertEqual(live["my_vote"], luis.participant.pk)
        self.assertEqual(live["votes"], 3)
        self.assertEqual({n["id"] for n in live["nominees"]}, {luis.participant.pk, carla.participant.pk})
        self.assertTrue(all("votes" not in n for n in live["nominees"]))
        self.assertNotIn("winners", live)
        self.staff()
        self.assertEqual(self.post("event", {"action": "publish-results"}).status_code, 200)
        self.client.force_login(ana)
        results = self.client.get("/api/state").json()["categories"][0]
        self.assertEqual([(n["id"], n["votes"]) for n in results["nominees"]], [(luis.participant.pk, 2), (carla.participant.pk, 1)])
        self.assertEqual(results["winners"], [luis.participant.pk])
        self.assertEqual(self.nominate_as(self.admin, category, carla).status_code, 403)
        self.client.force_login(ana)
        self.assertEqual(self.post("nominate", {"category_id": category.pk, "participant_id": carla.participant.pk}).status_code, 400)

    def test_pending_people_cannot_propose_or_nominate(self):
        category = self.category()
        participant = self.people[0].participant
        participant.approved = False
        participant.save()
        self.assertEqual(self.post("categories", {"title": "Categoría"}).status_code, 403)
        self.assertEqual(self.post("nominate", {"category_id": category.pk, "participant_id": self.people[1].participant.pk}).status_code, 403)
        self.client.force_login(self.people[1])
        self.assertEqual(self.post("nominate", {"category_id": category.pk, "participant_id": participant.pk}).status_code, 400)

    def test_publishing_needs_an_approved_category_and_freezes_nominations(self):
        self.staff()
        self.assertEqual(self.post("event", {"action": "publish-results"}).status_code, 400)
        category = self.category()
        self.assertEqual(self.post("event", {"action": "publish-results"}).status_code, 200)
        self.assertEqual(self.post("event", {"action": "publish-results"}).status_code, 400)
        self.assertEqual(self.post("event", {"action": "open-voting"}).status_code, 400)
        self.assertEqual(self.post("approve-category", {"id": category.pk, "approved": False}).status_code, 400)
        self.assertEqual(self.post("approve-participant", {"id": self.people[0].participant.pk, "approved": False}).status_code, 400)
        self.client.force_login(self.people[0])
        self.assertEqual(self.post("categories", {"title": "Tarde"}).status_code, 400)
        self.assertEqual(self.post("nominate", {"category_id": category.pk, "participant_id": self.people[2].participant.pk}).status_code, 400)

    def test_workers_see_approved_categories_and_only_their_own_pending_proposals(self):
        Category.objects.create(title="Aprobada de Ana", created_by=self.people[0], approved=True)
        Category.objects.create(title="Pendiente de Ana", created_by=self.people[0])
        Category.objects.create(title="Pendiente de Luis", created_by=self.people[1])
        self.client.force_login(self.people[1])
        titles = [c["title"] for c in self.client.get("/api/state").json()["categories"]]
        self.assertEqual(titles, ["Aprobada de Ana", "Pendiente de Luis"])
        self.staff()
        self.assertEqual(len(self.client.get("/api/state").json()["categories"]), 3)

    def test_organizer_without_participation_is_named_by_username(self):
        self.staff()
        me = self.client.get("/api/state").json()["me"]
        self.assertEqual((me["name"], me["participant_id"], me["approved"]), ("organizador", None, False))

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
        self.assertEqual(self.draw().status_code, 200)
        pairs = set(Assignment.objects.values_list("giver_id", "receiver_id"))
        a, b = [user.participant.pk for user in self.people[:2]]
        self.assertEqual(pairs, {(a, b), (b, a)})

    def test_unapproving_removes_nominations_made_and_received_but_reapproval_preserves_them(self):
        category = self.category()
        ana, luis, carla = (user.participant for user in self.people)
        Nomination.objects.create(category=category, nominator=ana, nominee=luis)
        Nomination.objects.create(category=category, nominator=luis, nominee=ana)
        Nomination.objects.create(category=category, nominator=carla, nominee=luis)
        self.staff()
        self.post("approve-participant", {"id": ana.pk, "approved": True})
        self.assertEqual(Nomination.objects.count(), 3)
        self.post("approve-participant", {"id": ana.pk, "approved": False})
        self.assertEqual(list(Nomination.objects.values_list("nominator_id", "nominee_id")), [(carla.pk, luis.pk)])
        ana.refresh_from_db()
        self.assertFalse(ana.approved)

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
        ana, luis, carla = (user.participant for user in self.people)
        self.event.voting = "published"
        self.event.save()
        self.assertEqual(self.client.get("/api/state").json()["categories"][0]["winners"], [])
        Nomination.objects.create(category=category, nominator=ana, nominee=luis)
        Nomination.objects.create(category=category, nominator=luis, nominee=carla)
        self.assertCountEqual(self.client.get("/api/state").json()["categories"][0]["winners"], [luis.pk, carla.pk])

    def test_non_http_gift_link_and_non_string_action_rejected(self):
        bad_gifts = [{**gift, "url": "ftp://example.com/file"} for gift in GIFTS]
        self.assertEqual(self.post("gifts", {"gifts": bad_gifts}).status_code, 400)
        self.staff()
        self.assertEqual(self.post("event", {"action": []}).status_code, 400)

    def test_organizer_created_from_terminal_can_log_in_case_insensitively(self):
        User.objects.create_superuser("OrganizadorNuevo", "NuevoAdmin@example.com", PASSWORD)
        self.client.logout()
        self.assertEqual(self.post("login", {"username": "ORGANIZADORNUEVO", "password": PASSWORD}).status_code, 200)
