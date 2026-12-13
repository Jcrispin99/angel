from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.core.files.storage import default_storage
from django.db.models import Count, Q
from .domain import make_assignments
from .forms import GiftForm, validated
from .images import normalized_image
from .models import Assignment, Category, DraftPair, DrawRule, Event, Gift, Nomination, Participant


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


def fixed_slots(participant):
    """Once drawn, the slots already filled are fixed: the secret friend is using them. Empty ones can still be filled."""
    return set(participant.gifts.values_list("slot", flat=True)) if in_draw(participant) else set()


@transaction.atomic
def save_gifts(user, data, files):
    participant = Participant.objects.get(user=user)
    fixed = fixed_slots(participant)
    require(len(fixed) < 3, "Tu lista quedó fija porque tu amigo secreto ya la está usando.")
    gifts = {slot: values for slot, values in filled_slots(data, files).items() if slot not in fixed}
    images = {slot: for_slot(slot, normalized_image, files[f"image_{slot}"]) for slot in gifts if f"image_{slot}" in files}
    cleared = participant.gifts.exclude(slot__in=[*gifts, *fixed])
    discard_files([gift.image.name for gift in cleared])
    cleared.delete()
    for slot, values in gifts.items():
        store_gift(participant, slot, values, images.get(slot))


def ready_ids(everyone=False):
    """Approved people not in a published round yet: those with three gifts or, with everyone, all of them."""
    ready = Participant.objects.filter(approved=True, assignment__isnull=True).annotate(gift_count=Count("gifts"))
    return set((ready if everyone else ready.filter(gift_count=3)).values_list("id", flat=True))


def round_rules(ready):
    """Rules among this round's people. A forced link needs both people in the same round."""
    avoid, force = [], {}
    for rule in DrawRule.objects.select_related("giver__user", "receiver__user"):
        inside = (rule.giver_id in ready) + (rule.receiver_id in ready)
        waiting = rule.receiver if rule.giver_id in ready else rule.giver
        require(rule.kind == "avoid" or inside != 1,
                f"{rule.giver.name} debe regalarle a {rule.receiver.name}, pero {waiting.name} aún no puede entrar al sorteo "
                "(necesita aprobación y sus tres regalos). Espera o quita la regla.")
        if inside == 2 and rule.kind == "force":
            force[rule.giver_id] = rule.receiver_id
        elif inside == 2:
            avoid.append((rule.giver_id, rule.receiver_id))
    return avoid, force


@transaction.atomic
def preview_draw(everyone=False):
    """Draft the next round following the rules. Nobody but the organizer sees it until it is published.

    With everyone, those still missing gifts enter too. Earlier pairs never change, so a single newcomer
    waits until someone else is ready."""
    ready = ready_ids(everyone)
    require(len(ready) >= 2, f"Para sortear se necesitan al menos dos personas aprobadas{'' if everyone else ', con sus tres regalos'} "
                             "y aún sin amigo secreto. Las parejas anteriores no se modifican.")
    avoid, force = round_rules(ready)
    try:
        pairs = make_assignments(sorted(ready), avoid=avoid, force=force)
    except ValueError as error:
        raise ValidationError(str(error))
    DraftPair.objects.all().delete()
    DraftPair.objects.bulk_create([DraftPair(giver_id=giver, receiver_id=receiver) for giver, receiver in pairs.items()])
    Event.objects.filter(pk=1).update(draft_everyone=everyone)


@transaction.atomic
def publish_draw():
    drafts = list(DraftPair.objects.values_list("giver_id", "receiver_id"))
    require(drafts, "Primero previsualiza el sorteo.")
    require({giver for giver, _ in drafts} == ready_ids(Event.objects.get(pk=1).draft_everyone),
            "El borrador quedó desactualizado porque cambió quién está listo para sortear. Vuelve a previsualizar.")
    Assignment.objects.bulk_create([Assignment(giver_id=giver, receiver_id=receiver) for giver, receiver in drafts])
    DraftPair.objects.all().delete()


def forced_rule_conflicts(giver, receiver):
    require(not DrawRule.objects.filter(kind="force", giver=giver).exclude(receiver=receiver).exists(),
            f"{giver.name} ya tiene a quién regalarle por otra regla.")
    require(not DrawRule.objects.filter(kind="force", receiver=receiver).exclude(giver=giver).exists(),
            f"Ya hay alguien que debe regalarle a {receiver.name}.")


@transaction.atomic
def add_draw_rule(data):
    giver = Participant.objects.select_related("user").get(pk=data["giver_id"])
    receiver = Participant.objects.select_related("user").get(pk=data["receiver_id"])
    require(giver.pk != receiver.pk, "Elige a dos personas distintas.")
    for person in (giver, receiver):
        require(not in_draw(person), f"{person.name} ya está en el sorteo; sus parejas no cambian.")
    between = DrawRule.objects.filter(Q(giver=giver, receiver=receiver) | Q(giver=receiver, receiver=giver))
    require(not between.exclude(kind=data["kind"]).exists(), "Ya hay una regla contraria entre estas dos personas.")
    if data["kind"] == "avoid":
        giver, receiver = sorted((giver, receiver), key=lambda person: person.pk)
    else:
        forced_rule_conflicts(giver, receiver)
    DrawRule.objects.get_or_create(kind=data["kind"], giver=giver, receiver=receiver)
    DraftPair.objects.all().delete()


@transaction.atomic
def remove_draw_rule(data):
    DrawRule.objects.get(pk=data["id"]).delete()
    DraftPair.objects.all().delete()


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
