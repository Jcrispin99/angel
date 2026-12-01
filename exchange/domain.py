from secrets import SystemRandom


def make_assignments(participants):
    """Shuffle a circle: each participant gives to the next, including the last."""
    order = list(participants)
    if len(order) < 2:
        raise ValueError("Se necesitan al menos dos participantes.")
    if len(set(order)) != len(order):
        raise ValueError("Los participantes deben ser únicos.")
    SystemRandom().shuffle(order)
    return dict(zip(order, order[1:] + order[:1]))
