from django.db import migrations


def create_event(apps, schema_editor):
    apps.get_model("exchange", "Event").objects.create(pk=1)


class Migration(migrations.Migration):
    dependencies = [("exchange", "0001_initial")]
    operations = [migrations.RunPython(create_event, migrations.RunPython.noop)]
