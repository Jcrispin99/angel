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
    registration = models.CharField(max_length=12, default="open", choices=[("open", "Abierta"), ("closed", "Cerrada")])
    voting = models.CharField(max_length=12, default="nominations", choices=[("nominations", "Nominaciones"), ("published", "Resultados")])
    draft_everyone = models.BooleanField(default=False, help_text="The draft also takes approved people without their three gifts.")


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
    price = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    image = models.ImageField(upload_to="gifts/", blank=True)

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


class DrawRule(models.Model):
    """Organizer rule for the coming rounds. "avoid" is mutual: neither gives to the other."""
    kind = models.CharField(max_length=5, choices=[("avoid", "No deben tocarse"), ("force", "Debe regalarle a")])
    giver = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="+")
    receiver = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="+")

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["kind", "giver", "receiver"], name="unique_draw_rule"),
            models.UniqueConstraint(fields=["giver"], condition=models.Q(kind="force"), name="one_forced_receiver"),
            models.UniqueConstraint(fields=["receiver"], condition=models.Q(kind="force"), name="one_forced_giver"),
            models.CheckConstraint(condition=~models.Q(giver=models.F("receiver")), name="rule_between_two_people"),
        ]


class DraftPair(models.Model):
    """Unpublished preview of the next round. Only the organizer sees it; publishing copies it to Assignment."""
    giver = models.OneToOneField(Participant, on_delete=models.CASCADE, related_name="+")
    receiver = models.OneToOneField(Participant, on_delete=models.CASCADE, related_name="+")

    class Meta:
        ordering = ["id"]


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
    """One person's single, final pick in a category. Each pick counts as one vote."""
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="nominations")
    nominator = models.ForeignKey(Participant, on_delete=models.PROTECT, related_name="nominations_made")
    nominee = models.ForeignKey(Participant, on_delete=models.PROTECT, related_name="nominations_received")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["category", "nominator"], name="one_nomination_per_category"),
            models.CheckConstraint(condition=~models.Q(nominator=models.F("nominee")), name="no_self_nomination"),
        ]
