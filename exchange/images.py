"""Gift images are checked once, where they enter, and stored as small WebP files.

Re-encoding drops every metadata block (phones add GPS location), applies the
camera rotation and gives each file a random name.
"""
from io import BytesIO
from uuid import uuid4
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 50_000_000
MAX_SIDE = 1200
FORMATS = {"JPEG", "PNG", "WEBP"}
INVALID = "Sube una imagen JPG, PNG o WebP."


def normalized_image(upload):
    if upload.size > MAX_BYTES:
        raise ValidationError("Cada imagen puede pesar como máximo 5 MB.")
    try:
        with Image.open(upload) as image:
            if image.format not in FORMATS:
                raise ValidationError(INVALID)
            if image.width * image.height > MAX_PIXELS:
                raise ValidationError("La imagen es demasiado grande. Usa una foto de menor resolución.")
            picture = ImageOps.exif_transpose(image).convert("RGBA")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise ValidationError(INVALID)
    picture.thumbnail((MAX_SIDE, MAX_SIDE))
    output = BytesIO()
    picture.save(output, "WEBP", quality=82)
    return ContentFile(output.getvalue(), name=f"{uuid4().hex}.webp")
