from io import BytesIO
from unittest.mock import patch
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from PIL import Image
from exchange.images import normalized_image


def image_file(fmt="JPEG", size=(1600, 900), mode="RGB", exif=None, name="foto.jpg"):
    buffer = BytesIO()
    options = {"exif": exif} if exif is not None else {}
    Image.new(mode, size, "red").save(buffer, fmt, **options)
    return SimpleUploadedFile(name, buffer.getvalue(), content_type=f"image/{fmt.lower()}")


def opened(content):
    return Image.open(BytesIO(content.read()))


class NormalizedImageTests(SimpleTestCase):
    def test_photo_is_rotated_resized_stripped_and_saved_as_webp_with_random_name(self):
        exif = Image.Exif()
        exif[0x0112] = 6  # taken in portrait: rotate 90 degrees
        exif[0x010F] = "Cámara del trabajador"
        content = normalized_image(image_file(exif=exif))
        self.assertRegex(content.name, r"^[0-9a-f]{32}\.webp$")
        result = opened(content)
        self.assertEqual((result.format, result.size), ("WEBP", (675, 1200)))
        self.assertEqual(dict(result.getexif()), {})

    def test_small_transparent_png_keeps_its_size_and_names_are_unique(self):
        first = normalized_image(image_file("PNG", size=(300, 200), mode="RGBA", name="logo.png"))
        second = normalized_image(image_file("PNG", size=(300, 200), mode="RGBA", name="logo.png"))
        self.assertEqual(opened(first).size, (300, 200))
        self.assertNotEqual(first.name, second.name)

    def test_rejects_files_that_are_not_supported_images(self):
        cases = {
            "texto": SimpleUploadedFile("nota.jpg", b"no soy una imagen"),
            "gif": image_file("GIF", mode="P", name="animacion.gif"),
            "pesada": SimpleUploadedFile("grande.jpg", b"0" * (5 * 1024 * 1024 + 1)),
            "enorme": image_file("PNG", size=(9000, 9000), mode="1", name="bomba.png"),
        }
        for label, upload in cases.items():
            with self.subTest(label), self.assertRaises(ValidationError):
                normalized_image(upload)

    def test_size_and_pixel_limits_include_the_limit_itself(self):
        upload = image_file("PNG", size=(30, 20), name="justo.png")
        with patch("exchange.images.MAX_BYTES", upload.size), patch("exchange.images.MAX_PIXELS", 600):
            self.assertEqual(opened(normalized_image(upload)).size, (30, 20))
        upload.seek(0)
        with patch("exchange.images.MAX_BYTES", upload.size - 1), self.assertRaises(ValidationError):
            normalized_image(upload)
        upload.seek(0)
        with patch("exchange.images.MAX_PIXELS", 599), self.assertRaises(ValidationError):
            normalized_image(upload)
