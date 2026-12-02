import json
import os
import subprocess
import sys
from django.conf import settings
from django.test import SimpleTestCase

SCRIPT = (
    "import json, config.settings as s; "
    "print(json.dumps({'proxy': getattr(s, 'SECURE_PROXY_SSL_HEADER', None), 'static_root': str(s.STATIC_ROOT)}))"
)


def production_settings(**env):
    """Load settings in a fresh interpreter, as the WSGI server does."""
    base = {key: value for key, value in os.environ.items() if not key.startswith("DJANGO_")}
    environment = {**base, "DJANGO_DEBUG": "0", "DJANGO_SECRET_KEY": "x" * 50, **env}
    result = subprocess.run([sys.executable, "-c", SCRIPT], env=environment, cwd=settings.BASE_DIR,
                            capture_output=True, text=True, check=True)
    return json.loads(result.stdout)


class ProductionSettingsTests(SimpleTestCase):
    def test_https_from_proxy_is_trusted_only_when_enabled(self):
        self.assertIsNone(production_settings()["proxy"])
        enabled = production_settings(DJANGO_TRUST_X_FORWARDED_PROTO="1")
        self.assertEqual(enabled["proxy"], ["HTTP_X_FORWARDED_PROTO", "https"])

    def test_static_root_defaults_to_staticfiles_and_can_be_configured(self):
        self.assertEqual(production_settings()["static_root"], str(settings.BASE_DIR / "staticfiles"))
        self.assertEqual(production_settings(DJANGO_STATIC_ROOT="/srv/site/static")["static_root"], "/srv/site/static")
