import json
import os
import shutil
import tempfile
from pathlib import Path
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from exchange.models import Assignment, Participant, User
from exchange.tests.test_images import image_file

MEDIA = tempfile.mkdtemp(prefix="ikoo-media-")
GIFT = {"title": "Una taza", "description": "", "url": "", "price": ""}
BLANK = {"title": "", "description": "", "url": "", "price": ""}


def tearDownModule():
    shutil.rmtree(MEDIA, ignore_errors=True)


@override_settings(MEDIA_ROOT=MEDIA)
class GiftImageTests(TestCase):
    def setUp(self):
        shutil.rmtree(Path(MEDIA) / "gifts", ignore_errors=True)
        self.ana = self.person("ana", approved=True)
        self.client.force_login(self.ana.user)

    def person(self, name, approved=False):
        user = User.objects.create_user(name, first_name=name.title())
        return Participant.objects.create(user=user, approved=approved)

    def save(self, gifts, **files):
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.post("/api/gifts", {"payload": json.dumps({"gifts": gifts}), **files})

    def gifts(self, client=None):
        return (client or self.client).get("/api/state").json()["gifts"]

    def stored(self):
        folder = Path(MEDIA) / "gifts"
        return sorted(path.name for path in folder.iterdir()) if folder.exists() else []

    def test_image_is_kept_replaced_and_removed_with_its_file(self):
        self.assertEqual(self.save([GIFT, BLANK, BLANK], image_1=image_file()).status_code, 200)
        first = self.gifts()[0]["image"]
        self.assertRegex(first, r"^/media/gifts/[0-9a-f]{32}\.webp$")
        self.assertEqual(self.stored(), [Path(first).name])
        self.assertEqual(self.save([{**GIFT, "title": "Taza azul"}, BLANK, BLANK]).status_code, 200)
        self.assertEqual(self.gifts()[0]["image"], first)
        self.save([GIFT, BLANK, BLANK], image_1=image_file("PNG", name="otra.png"))
        second = self.gifts()[0]["image"]
        self.assertNotEqual(second, first)
        self.assertEqual(self.stored(), [Path(second).name])
        self.save([{**GIFT, "remove_image": True}, BLANK, BLANK])
        self.assertIsNone(self.gifts()[0]["image"])
        self.assertEqual(self.stored(), [])

    def test_uploaded_files_are_readable_by_the_web_server_but_not_writable_by_others(self):
        previous = os.umask(0)
        try:
            self.save([GIFT, BLANK, BLANK], image_1=image_file())
        finally:
            os.umask(previous)
        folder = Path(MEDIA) / "gifts"
        self.assertEqual(folder.stat().st_mode & 0o777, 0o755)
        self.assertEqual(next(folder.iterdir()).stat().st_mode & 0o777, 0o644)

    def test_bad_image_changes_nothing_and_an_image_needs_a_named_gift(self):
        self.save([GIFT, BLANK, BLANK], image_1=image_file())
        before = self.gifts()
        response = self.save([{**GIFT, "title": "Cambiado"}, BLANK, BLANK], image_1=SimpleUploadedFile("x.jpg", b"nada"))
        self.assertEqual(response.status_code, 400)
        self.assertIn("Opción 1", response.json()["error"])
        response = self.save([GIFT, BLANK, BLANK], image_2=image_file())
        self.assertEqual(response.status_code, 400)
        self.assertIn("Opción 2", response.json()["error"])
        self.assertEqual(self.gifts(), before)
        self.assertEqual(len(self.stored()), 1)

    def test_secret_friend_sees_the_image(self):
        self.save([GIFT, GIFT, GIFT], image_3=image_file())
        luis = self.person("luis", approved=True)
        self.client.force_login(luis.user)
        self.save([GIFT, GIFT, GIFT])
        admin = User.objects.create_user("organizador", is_staff=True)
        self.client.force_login(admin)
        for step in ("draw-preview", "draw-publish"):
            self.assertEqual(self.client.post(f"/api/{step}", "{}", content_type="application/json").status_code, 200)
        self.client.force_login(luis.user)
        recipient = self.client.get("/api/state").json()["recipient"]["gifts"]
        self.assertEqual([gift["image"] is not None for gift in recipient], [False, False, True])

    def test_once_drawn_a_filled_slot_keeps_its_image_and_an_empty_one_takes_a_new_image(self):
        self.save([GIFT, BLANK, BLANK], image_1=image_file())
        first = self.gifts()[0]["image"]
        luis = self.person("luis", approved=True)
        Assignment.objects.create(giver=self.ana, receiver=luis)
        Assignment.objects.create(giver=luis, receiver=self.ana)
        self.assertEqual(self.save([{**GIFT, "remove_image": True}, GIFT, BLANK], image_1=image_file("PNG", name="otra.png"),
                                   image_2=image_file()).status_code, 200)
        images = [gift["image"] for gift in self.gifts()]
        self.assertEqual(images[0], first)
        self.assertRegex(images[1], r"^/media/gifts/[0-9a-f]{32}\.webp$")
        self.assertEqual(len(self.stored()), 2)

    def test_clearing_a_slot_or_rejecting_the_person_deletes_the_files(self):
        self.save([GIFT, GIFT, BLANK], image_1=image_file(), image_2=image_file())
        self.save([BLANK, GIFT, BLANK])
        self.assertEqual(len(self.stored()), 1)
        maria = self.person("maria")
        self.client.force_login(maria.user)
        self.save([GIFT, BLANK, BLANK], image_1=image_file())
        self.assertEqual(len(self.stored()), 2)
        self.client.force_login(User.objects.create_user("organizador", is_staff=True))
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post("/api/reject-participant", json.dumps({"id": maria.pk}), content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(self.stored()), 1)
