import django.db.models.deletion
from django.db import migrations, models


def reset_awards(apps, schema_editor):
    """Old nominations do not record who nominated, so they cannot become votes."""
    apps.get_model("exchange", "Vote").objects.all().delete()
    apps.get_model("exchange", "Nomination").objects.all().delete()
    apps.get_model("exchange", "Event").objects.filter(voting="open").update(voting="nominations")


class Migration(migrations.Migration):

    dependencies = [
        ('exchange', '0005_rolling_draw'),
    ]

    operations = [
        migrations.RunPython(reset_awards, migrations.RunPython.noop),
        migrations.DeleteModel(name='Vote'),
        migrations.DeleteModel(name='Nomination'),
        migrations.CreateModel(
            name='Nomination',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('category', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='nominations', to='exchange.category')),
                ('nominator', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='nominations_made', to='exchange.participant')),
                ('nominee', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='nominations_received', to='exchange.participant')),
            ],
            options={
                'constraints': [
                    models.UniqueConstraint(fields=('category', 'nominator'), name='one_nomination_per_category'),
                    models.CheckConstraint(condition=models.Q(('nominator', models.F('nominee')), _negated=True), name='no_self_nomination'),
                ],
            },
        ),
        migrations.AlterField(
            model_name='event',
            name='voting',
            field=models.CharField(choices=[('nominations', 'Nominaciones'), ('published', 'Resultados')], default='nominations', max_length=12),
        ),
    ]
