from exchange.models import Assignment, Gift
from exchange.tests import test_api


class DrawRuleTests(test_api.ApiCase):
    """The organizer sets rules, previews a private draft and publishes it."""

    def setUp(self):
        super().setUp()
        self.ana, self.luis, self.carla = (user.participant for user in self.people)
        self.pedro = self.worker("pedro")

    def rule(self, kind, giver, receiver):
        return self.post("add-draw-rule", {"kind": kind, "giver_id": giver.pk, "receiver_id": receiver.pk})

    def state(self):
        return self.client.get("/api/state").json()

    def draft(self):
        return {pair["giver"]["id"]: pair["receiver"]["id"] for pair in self.state()["draft"]}

    def test_preview_is_private_until_the_organizer_publishes_it(self):
        self.staff()
        self.assertEqual(self.post("draw-preview").status_code, 200)
        draft = self.draft()
        self.assertEqual(set(draft), {self.ana.pk, self.luis.pk, self.carla.pk, self.pedro.pk})
        self.assertFalse(Assignment.objects.exists())
        self.client.force_login(self.people[0])
        worker_view = self.state()
        self.assertIsNone(worker_view["recipient"])
        self.assertNotIn("draft", worker_view)
        self.assertNotIn("draw_rules", worker_view)
        self.staff()
        self.assertEqual(self.post("draw-publish").status_code, 200)
        self.assertEqual(dict(Assignment.objects.values_list("giver_id", "receiver_id")), draft)
        self.assertEqual(self.state()["draft"], [])
        self.assertEqual(self.post("draw-publish").status_code, 400)
        self.client.force_login(self.people[0])
        self.assertEqual(self.state()["recipient"]["id"], draft[self.ana.pk])

    def test_a_new_preview_replaces_the_draft_and_a_stale_draft_cannot_be_published(self):
        self.staff()
        self.post("draw-preview")
        self.post("draw-preview")
        self.assertEqual(len(self.draft()), 4)
        maria = self.worker("maria")
        response = self.post("draw-publish")
        self.assertEqual(response.status_code, 400)
        self.assertIn("Vuelve a previsualizar", response.json()["error"])
        Gift.objects.filter(participant=maria).delete()
        self.assertEqual(self.post("draw-publish").status_code, 200)
        self.assertEqual(Assignment.objects.count(), 4)

    def test_previews_follow_the_rules(self):
        self.staff()
        self.assertEqual(self.rule("avoid", self.luis, self.ana).status_code, 200)
        self.assertEqual(self.rule("force", self.carla, self.luis).status_code, 200)
        rules = self.state()["draw_rules"]
        self.assertEqual([(r["kind"], r["giver"]["name"], r["receiver"]["name"]) for r in rules],
                         [("avoid", "Ana", "Luis"), ("force", "Carla", "Luis")])
        for _ in range(10):
            self.post("draw-preview")
            draft = self.draft()
            self.assertEqual(draft[self.carla.pk], self.luis.pk)
            self.assertNotEqual(draft[self.ana.pk], self.luis.pk)
            self.assertNotEqual(draft[self.luis.pk], self.ana.pk)

    def test_rules_are_checked_when_added_and_any_change_discards_the_draft(self):
        self.staff()
        self.assertEqual(self.rule("avoid", self.ana, self.ana).status_code, 400)
        self.assertEqual(self.rule("force", self.ana, self.luis).status_code, 200)
        for kind, giver, receiver, words in (("avoid", self.luis, self.ana, "contraria"),
                                             ("force", self.ana, self.carla, "Ana ya tiene"),
                                             ("force", self.carla, self.luis, "regalarle a Luis")):
            response = self.rule(kind, giver, receiver)
            self.assertEqual(response.status_code, 400)
            self.assertIn(words, response.json()["error"])
        self.assertEqual(self.rule("avoid", self.carla, self.pedro).status_code, 200)
        self.assertEqual(self.rule("avoid", self.pedro, self.carla).status_code, 200)
        self.assertEqual(len(self.state()["draw_rules"]), 2)
        self.post("draw-preview")
        rule_id = self.state()["draw_rules"][0]["id"]
        self.assertEqual(self.post("remove-draw-rule", {"id": rule_id}).status_code, 200)
        self.assertEqual(self.state()["draft"], [])
        self.assertEqual(self.post("remove-draw-rule", {"id": rule_id}).status_code, 404)
        self.post("draw-preview")
        self.rule("avoid", self.ana, self.luis)
        self.assertEqual(self.state()["draft"], [])

    def test_rules_cannot_involve_people_already_drawn(self):
        self.staff()
        self.draw()
        late = self.worker("maria")
        response = self.rule("avoid", self.ana, late)
        self.assertEqual(response.status_code, 400)
        self.assertIn("ya está en el sorteo", response.json()["error"])

    def test_a_forced_link_waits_for_both_people_but_an_avoided_pair_does_not(self):
        maria = self.worker("maria", gifts=1)
        self.staff()
        self.assertEqual(self.rule("avoid", self.luis, maria).status_code, 200)
        self.assertEqual(self.post("draw-preview").status_code, 200)
        self.assertEqual(self.rule("force", self.ana, maria).status_code, 200)
        response = self.post("draw-preview")
        self.assertEqual(response.status_code, 400)
        self.assertIn("Maria aún no puede entrar al sorteo", response.json()["error"])

    def test_impossible_rules_are_explained_instead_of_broken(self):
        self.staff()
        self.rule("avoid", self.ana, self.luis)
        self.rule("avoid", self.ana, self.carla)
        self.rule("avoid", self.ana, self.pedro)
        response = self.post("draw-preview")
        self.assertEqual(response.status_code, 400)
        self.assertIn("No se encontró un sorteo", response.json()["error"])
        self.assertEqual(self.state()["draft"], [])
