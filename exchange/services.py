from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.core.files.storage import default_storage
from django.db.models import Count, Q
from .domain import make_assignments
from .forms import GiftForm, validated
from .images import normalized_image
from .models import Assignment, Category, Event, Gift, Nomination, Participant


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


def is_blank(gift):
    return not any(str(gift.get(field) or "").strip() for field in ("title", "description", "url", "price"))


def for_slot(slot, check, value):
    try:
        return check(value)
    except ValidationError as error:
        raise ValidationError([f"Opción {slot}: {message}" for message in error.messages])


def filled_slots(data, files):
    """Validate the three slots; blank ones are empty. At least one gift is needed to take part."""
    require(isinstance(data, list) and len(data) == 3, "Envía las tres casillas de regalo, aunque alguna esté vacía.")
    require(all(isinstance(gift, dict) for gift in data), "Cada regalo debe incluir sus datos.")
    gifts = {slot: for_slot(slot, lambda values: validated(GiftForm, values), gift)
             for slot, gift in enumerate(data, 1) if not is_blank(gift) or f"image_{slot}" in files}
    require(gifts, "Agrega al menos un regalo para participar.")
    return gifts


def discard_files(names):
    """Delete replaced images only once the database change is committed."""
    names = [name for name in names if name]
    transaction.on_commit(lambda: [default_storage.delete(name) for name in names])


def store_gift(participant, slot, values, image):
    replace = values.pop("remove_image") or image is not None
    gift, _ = Gift.objects.update_or_create(participant=participant, slot=slot, defaults=values)
    if replace:
        discard_files([gift.image.name])
        gift.image = image or ""
        gift.save(update_fields=["image"])


@transaction.atomic
def save_gifts(user, data, files):
    participant = Participant.objects.get(user=user)
    require(not in_draw(participant), "Tu lista quedó fija porque tu amigo secreto ya la está usando.")
    gifts = filled_slots(data, files)
    images = {slot: for_slot(slot, normalized_image, files[f"image_{slot}"]) for slot in gifts if f"image_{slot}" in files}
    cleared = participant.gifts.exclude(slot__in=gifts)
    discard_files([gift.image.name for gift in cleared])
    cleared.delete()
    for slot, values in gifts.items():
        store_gift(participant, slot, values, images.get(slot))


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
        Nomination.objects.filter(Q(nominator=participant) | Q(nominee=participant)).delete()
    participant.approved = data["approved"]
    participant.save(update_fields=["approved"])


@transaction.atomic
def reject_participant(data):
    """Remove a pending registration so its DNI can register again. Admin accounts stay."""
    participant = Participant.objects.select_related("user").get(pk=data["id"])
    require(not participant.approved, "Solo puedes rechazar inscripciones pendientes. Primero retira la aprobación.")
    user = participant.user
    keep_account = user.is_staff or user.is_superuser
    require(keep_account or not Category.objects.filter(created_by=user).exists(),
            "Esta persona propuso categorías; no se puede eliminar su cuenta.")
    discard_files([gift.image.name for gift in participant.gifts.all()])
    participant.delete()
    if not keep_account:
        user.delete()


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
    nominator = approved_participant(user)
    nominations_open()
    category = Category.objects.get(pk=data["category_id"])
    nominee = Participant.objects.get(pk=data["participant_id"])
    require(category.approved, "La categoría todavía no está aprobada.")
    require(nominee.approved, "Solo puedes nominar a trabajadores aprobados.")
    require(nominee.pk != nominator.pk, "No puedes nominarte a ti mismo.")
    existing, _ = Nomination.objects.get_or_create(category=category, nominator=nominator, defaults={"nominee": nominee})
    require(existing.nominee_id == nominee.pk, "Ya nominaste en esta categoría. Tu voto es definitivo.")


def close_registration(event):
    require(event.registration == "open", "Las inscripciones ya están cerradas.")
    event.registration = "closed"


def reopen_registration(event):
    require(event.registration == "closed", "Las inscripciones ya están abiertas.")
    event.registration = "open"


def publish_results(event):
    require(event.voting == "nominations", "Los resultados ya fueron publicados.")
    require(Category.objects.filter(approved=True).exists(), "Aprueba al menos una categoría.")
    event.voting = "published"


EVENT_ACTIONS = {"close-registration": close_registration, "reopen-registration": reopen_registration,
                 "publish-results": publish_results}


@transaction.atomic
def change_event(action):
    require(action in EVENT_ACTIONS, "Acción desconocida.")
    event = Event.objects.get(pk=1)
    EVENT_ACTIONS[action](event)
    event.save(update_fields=["registration", "voting"])
