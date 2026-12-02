from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.db.models import Count
from .domain import make_assignments
from .forms import GiftForm, validated
from .models import Assignment, Category, Event, Gift, Nomination, Participant, Vote


def require(condition, message):
    if not condition:
        raise ValidationError(message)


def approved_participant(user):
    participant = Participant.objects.filter(user=user, approved=True).first()
    if participant is None:
        raise PermissionDenied
    return participant


def registration_open():
    require(Event.objects.get(pk=1).registration == "open", "Las inscripciones y listas de regalos ya están cerradas.")


def nominations_open():
    require(Event.objects.get(pk=1).voting == "nominations", "Las nominaciones ya están cerradas.")


def in_draw(participant):
    return Assignment.objects.filter(giver=participant).exists()


@transaction.atomic
def save_gifts(user, data):
    participant = Participant.objects.get(user=user)
    require(not in_draw(participant), "Tu lista quedó fija porque tu amigo secreto ya la está usando.")
    require(isinstance(data, list), "Envía una lista con tus tres regalos.")
    require(len(data) == 3, "Completa exactamente tres opciones de regalo.")
    require(all(isinstance(gift, dict) for gift in data), "Cada regalo debe incluir sus datos.")
    gifts = [validated(GiftForm, gift) for gift in data]
    participant.gifts.all().delete()
    Gift.objects.bulk_create([Gift(participant=participant, slot=slot, **gift) for slot, gift in enumerate(gifts, 1)])


@transaction.atomic
def draw():
    """Draw a new circle among approved people with three gifts who are not drawn yet.

    Earlier pairs never change, so a single newcomer waits until someone else is ready."""
    ready = Participant.objects.filter(approved=True, assignment__isnull=True).annotate(gift_count=Count("gifts"))
    ids = list(ready.filter(gift_count=3).values_list("id", flat=True))
    require(len(ids) >= 2, "Para sortear se necesitan al menos dos personas aprobadas, con sus tres regalos y aún sin amigo secreto. "
                           "Las parejas anteriores no se modifican.")
    pairs = make_assignments(ids)
    Assignment.objects.bulk_create([Assignment(giver_id=giver, receiver_id=receiver) for giver, receiver in pairs.items()])


@transaction.atomic
def approve_participant(data):
    participant = Participant.objects.get(pk=data["id"])
    if not data["approved"]:
        nominations_open()
        require(not in_draw(participant), "Esta persona ya está en el sorteo del amigo secreto; no se puede retirar.")
        Nomination.objects.filter(participant=participant).delete()
    participant.approved = data["approved"]
    participant.save(update_fields=["approved"])


@transaction.atomic
def create_category(user, data):
    approved_participant(user)
    nominations_open()
    return Category.objects.create(created_by=user, **data)


@transaction.atomic
def approve_category(data):
    nominations_open()
    category = Category.objects.get(pk=data["id"])
    category.approved = data["approved"]
    category.save(update_fields=["approved"])


@transaction.atomic
def nominate(user, data):
    approved_participant(user)
    nominations_open()
    category = Category.objects.get(pk=data["category_id"])
    participant = Participant.objects.get(pk=data["participant_id"])
    require(category.approved, "La categoría todavía no está aprobada.")
    require(participant.approved, "Solo puedes nominar a trabajadores aprobados.")
    Nomination.objects.get_or_create(category=category, participant=participant)


@transaction.atomic
def vote(user, data):
    voter = approved_participant(user)
    require(Event.objects.get(pk=1).voting == "open", "La votación no está abierta.")
    nomination = Nomination.objects.select_related("category", "participant").get(pk=data["nomination_id"])
    require(nomination.category.approved, "Esta categoría no está habilitada.")
    require(nomination.participant.approved, "Este candidato no está habilitado.")
    require(nomination.participant_id != voter.pk, "No puedes votar por ti mismo.")
    existing, _ = Vote.objects.get_or_create(category=nomination.category, voter=voter, defaults={"nomination": nomination})
    require(existing.nomination_id == nomination.pk, "Ya votaste en esta categoría. Tu voto es definitivo.")


def open_voting(event):
    require(event.voting == "nominations", "La votación ya fue abierta.")
    categories = Category.objects.filter(approved=True).annotate(candidates=Count("nominations"))
    require(categories.exists(), "Aprueba al menos una categoría.")
    require(not categories.filter(candidates=0).exists(), "Cada categoría aprobada necesita al menos un candidato.")
    event.voting = "open"


def close_registration(event):
    require(event.registration == "open", "Las inscripciones ya están cerradas.")
    event.registration = "closed"


def reopen_registration(event):
    require(event.registration == "closed", "Las inscripciones ya están abiertas.")
    event.registration = "open"


def publish_results(event):
    require(event.voting == "open", "Primero abre la votación.")
    event.voting = "published"


EVENT_ACTIONS = {"close-registration": close_registration, "reopen-registration": reopen_registration,
                 "open-voting": open_voting, "publish-results": publish_results}


@transaction.atomic
def change_event(action):
    require(action in EVENT_ACTIONS, "Acción desconocida.")
    event = Event.objects.get(pk=1)
    EVENT_ACTIONS[action](event)
    event.save(update_fields=["registration", "voting"])
