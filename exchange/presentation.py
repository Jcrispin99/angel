from collections import Counter
from django.db.models import Count, Exists, OuterRef, Q
from .models import Assignment, Category, DraftPair, DrawRule, Event, Participant


def gift_data(gift):
    return {"slot": gift.slot, "title": gift.title, "description": gift.description, "url": gift.url,
            "price": gift.price, "image": gift.image.url if gift.image else None}


def gift_list(participant):
    return [gift_data(gift) for gift in participant.gifts.all()]


def person(participant):
    return {"id": participant.pk, "name": participant.name}


def event_data(event):
    return {"name": event.name, "date": event.exchange_date, "budget": str(event.budget),
            "registration": event.registration, "voting": event.voting}


def nominee_data(participant, votes, published):
    data = person(participant)
    if published:
        data["votes"] = votes
    return data


def winners(nominees):
    """Everyone with the most votes; every nominee has at least one, so an empty category has no winner."""
    highest = max((item["votes"] for item in nominees), default=None)
    return [item["id"] for item in nominees if item["votes"] == highest]


def category_data(category, participant, published):
    votes = Counter(category.nominations.values_list("nominee_id", flat=True))
    nominees = Participant.objects.filter(pk__in=votes).select_related("user").order_by("pk")
    items = [nominee_data(p, votes[p.pk], published) for p in nominees]
    my_vote = category.nominations.filter(nominator=participant).values_list("nominee_id", flat=True).first()
    data = {"id": category.pk, "title": category.title, "approved": category.approved,
            "nominees": items, "my_vote": my_vote, "votes": votes.total()}
    if published:
        items.sort(key=lambda item: -item["votes"])
        data["winners"] = winners(items)
    return data


def recipient_data(participant):
    assignment = Assignment.objects.filter(giver=participant).select_related("receiver__user").first()
    if assignment is None:
        return None
    return {**person(assignment.receiver), "gifts": gift_list(assignment.receiver)}


def roster_data():
    drawn = Exists(Assignment.objects.filter(giver=OuterRef("pk")))
    participants = Participant.objects.select_related("user").annotate(gift_count=Count("gifts"), drawn=drawn).order_by("created_at")
    return [{**person(p), "username": p.user.username, "email": p.user.email, "approved": p.approved,
             "gift_count": p.gift_count, "drawn": p.drawn} for p in participants]


def draw_plan_data():
    """Organizer-only: rules for the coming rounds and the unpublished draft, in circle order."""
    people = ("giver__user", "receiver__user")
    rules = [{"id": rule.pk, "kind": rule.kind, "giver": person(rule.giver), "receiver": person(rule.receiver)}
             for rule in DrawRule.objects.select_related(*people)]
    draft = [{"giver": person(pair.giver), "receiver": person(pair.receiver)} for pair in DraftPair.objects.select_related(*people)]
    return {"draw_rules": rules, "draft": draft, "draft_everyone": Event.objects.get(pk=1).draft_everyone}


def state_data(user):
    event = Event.objects.get(pk=1)
    participant = Participant.objects.filter(user=user).first()
    categories = Category.objects.all()
    if not user.is_staff:
        categories = categories.filter(Q(approved=True) | Q(created_by=user))
    data = {
        "event": event_data(event),
        "me": {"username": user.username, "name": participant.name if participant else user.get_full_name() or user.username,
               "is_staff": user.is_staff, "approved": bool(participant and participant.approved),
               "participant_id": participant.pk if participant else None},
        "gifts": gift_list(participant) if participant else [],
        "recipient": recipient_data(participant),
        "participants": [{**person(p), "approved": p.approved} for p in Participant.objects.select_related("user").order_by("created_at")],
        "categories": [category_data(c, participant, event.voting == "published") for c in categories],
    }
    if user.is_staff:
        data.update(roster=roster_data(), **draw_plan_data())
    return data
