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


@transaction.atomic
def save_gifts(user, data):
    registration_open()
    participant = Participant.objects.get(user=user)
    require(isinstance(data, list), "Envía una lista con tus tres regalos.")
    require(len(data) == 3, "Completa exactamente tres opciones de regalo.")
    require(all(isinstance(gift, dict) for gift in data), "Cada regalo debe incluir sus datos.")
    gifts = [validated(GiftForm, gift) for gift in data]
    participant.gifts.all().delete()
    Gift.objects.bulk_create([Gift(participant=participant, slot=slot, **gift) for slot, gift in enumerate(gifts, 1)])


@transaction.atomic
def draw():
    event = Event.objects.get(pk=1)
    if event.registration == "drawn":
        return
    require(event.registration == "closed", "Cierra las inscripciones antes de sortear.")
    participants = Participant.objects.filter(approved=True).annotate(gift_count=Count("gifts"))
    require(participants.count() >= 2, "Se necesitan al menos dos participantes aprobados.")
    require(not participants.exclude(gift_count=3).exists(), "Todos los participantes aprobados deben completar sus tres regalos.")
    pairs = make_assignments(list(participants.values_list("id", flat=True)))
    Assignment.objects.bulk_create([Assignment(giver_id=giver, receiver_id=receiver) for giver, receiver in pairs.items()])
    event.registration = "drawn"
    event.save(update_fields=["registration"])


@transaction.atomic
def approve_participant(data):
    registration_open()
    nominations_open()
    participant = Participant.objects.get(pk=data["id"])
    participant.approved = data["approved"]
    participant.save(update_fields=["approved"])
    if not participant.approved:
        Nomination.objects.filter(participant=participant).delete()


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
    require(event.registration == "closed", "Solo puedes reabrir antes del sorteo.")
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
