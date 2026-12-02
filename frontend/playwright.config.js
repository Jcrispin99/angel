import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:8001",
    channel: "chrome",
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "../.venv/bin/python ../manage.py migrate --noinput && ../.venv/bin/python ../manage.py shell -c \"from exchange.models import User; User.objects.filter(username='organizador').exists() or User.objects.create_superuser('organizador', 'organizador@example.test', 'Organiza!Prueba2026')\" && ../.venv/bin/python ../manage.py runserver 127.0.0.1:8001 --noreload",
    url: "http://127.0.0.1:8001/api/session",
    env: {
      SQLITE_PATH: `/private/tmp/ikoo-e2e-${Date.now()}.sqlite3`,
      DJANGO_MEDIA_ROOT: `/private/tmp/ikoo-e2e-media-${Date.now()}`,
    },
    reuseExistingServer: false,
  },
});
