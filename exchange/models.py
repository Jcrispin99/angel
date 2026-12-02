from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models.functions import Lower


class User(AbstractUser):
    email = models.EmailField(unique=True, blank=True, null=True)

    def save(self, *args, **kwargs):
        self.username = self.username.strip().lower()
        self.email = self.email.strip().lower() if self.email else None
        super().save(*args, **kwargs)

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower("email"), name="unique_email_casefold"),
            models.UniqueConstraint(Lower("username"), name="unique_username_casefold"),
        ]


class Event(models.Model):
    name = models.CharField(max_length=100, default="Una Navidad para compartir")
    exchange_date = models.DateField(null=True, blank=True)
    budget = models.DecimalField(max_digits=8, decimal_places=2, default=50)
    registration = models.CharField(max_length=12, default="open", choices=[("open", "Abierta"), ("closed", "Cerrada"), ("drawn", "Sorteado")])
    voting = models.CharField(max_length=12, default="nominations", choices=[("nominations", "Nominaciones"), ("open", "Votación"), ("published", "Resultados")])


class Participant(models.Model):
    user = models.OneToOneField(User, on_delete=models.PROTECT, related_name="participant")
    approved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def name(self):
        return self.user.get_full_name() or f"Trabajador {self.pk:04d}"


class Gift(models.Model):
    participant = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="gifts")
    slot = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=100)
    description = models.CharField(max_length=300, blank=True)
    url = models.URLField(max_length=1000, blank=True)

    class Meta:
        ordering = ["slot"]
        constraints = [
            models.UniqueConstraint(fields=["participant", "slot"], name="one_gift_per_slot"),
            models.CheckConstraint(condition=models.Q(slot__gte=1, slot__lte=3), name="three_gift_slots"),
        ]


class Assignment(models.Model):
    giver = models.OneToOneField(Participant, on_delete=models.PROTECT, related_name="assignment")
    receiver = models.OneToOneField(Participant, on_delete=models.PROTECT, related_name="received_assignment")

    class Meta:
        constraints = [models.CheckConstraint(condition=~models.Q(giver=models.F("receiver")), name="no_self_gift")]


class Category(models.Model):
    title = models.CharField(max_length=80)
    title_key = models.CharField(max_length=160, unique=True, editable=False, default="")
    created_by = models.ForeignKey(User, on_delete=models.PROTECT)
    approved = models.BooleanField(default=False)

    class Meta:
        ordering = ["id"]

    def save(self, *args, **kwargs):
        self.title_key = self.title.casefold()
        super().save(*args, **kwargs)


class Nomination(models.Model):
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="nominations")
    participant = models.ForeignKey(Participant, on_delete=models.PROTECT)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["category", "participant"], name="unique_nominee")]


class Vote(models.Model):
    category = models.ForeignKey(Category, on_delete=models.PROTECT)
    voter = models.ForeignKey(Participant, on_delete=models.PROTECT)
    nomination = models.ForeignKey(Nomination, on_delete=models.PROTECT, related_name="votes")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["category", "voter"], name="one_vote_per_category")]
