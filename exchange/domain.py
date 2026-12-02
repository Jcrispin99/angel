from secrets import SystemRandom

SEARCH_LIMIT = 200_000
NO_CIRCLE = "No se encontró un sorteo que cumpla estas reglas. Quita o cambia alguna e inténtalo de nuevo."


def make_assignments(participants, avoid=(), force=None):
    """Draw one random circle: each participant gives to the next, the last to the first.

    avoid: pairs that must not give to each other, in either direction.
    force: {giver: receiver} links that must be part of the circle.
    A single circle means nobody can deduce who gives to them (no mutual pairs).
    """
    people = list(participants)
    if len(people) < 2:
        raise ValueError("Se necesitan al menos dos participantes.")
    if len(set(people)) != len(people):
        raise ValueError("Los participantes deben ser únicos.")
    avoided = {frozenset(pair) for pair in avoid}
    forced = dict(force or {})
    check_forced(people, forced, avoided)
    chains = forced_chains(people, forced)
    SystemRandom().shuffle(chains)
    circle = [person for chain in chain_circle(chains, avoided) for person in chain]
    return dict(zip(circle, circle[1:] + circle[:1]))


def check_forced(people, forced, avoided):
    members = set(people)
    if not (set(forced) | set(forced.values())) <= members:
        raise ValueError("Una regla «debe regalarle a» incluye a alguien que no entra en este sorteo.")
    if len(set(forced.values())) != len(forced):
        raise ValueError("Dos personas no pueden tener que regalarle a la misma persona.")
    if any(giver == receiver or frozenset((giver, receiver)) in avoided for giver, receiver in forced.items()):
        raise ValueError("Una regla «debe regalarle a» contradice otra regla.")


def forced_chains(people, forced):
    """Join forced links into chains. A closed loop is only possible if it holds everyone."""
    chains = open_chains(people, forced)
    if chains and sum(map(len, chains)) == len(people):
        return chains
    loop = [] if chains else whole_loop(people, forced)
    if len(loop) == len(people):
        return [loop]
    raise ValueError("Las reglas «debe regalarle a» forman un círculo cerrado que deja fuera a otras personas.")


def open_chains(people, forced):
    receivers = set(forced.values())
    chains = []
    for head in (person for person in people if person not in receivers):
        chain = [head]
        while chain[-1] in forced:
            chain.append(forced[chain[-1]])
        chains.append(chain)
    return chains


def whole_loop(people, forced):
    """Everyone receives a forced gift, so the links form loops; follow the one through the first person."""
    loop = [people[0]]
    while forced[loop[-1]] != people[0]:
        loop.append(forced[loop[-1]])
    return loop


def chain_circle(chains, avoided):
    """Depth-first search for an order of chains where every tail may give to the next head."""
    first = chains[0]
    steps = [0]

    def allowed(giver, receiver):
        return frozenset((giver, receiver)) not in avoided

    def extend(path, remaining):
        if not remaining:
            return path if allowed(path[-1][-1], first[0]) else None
        for index, chain in enumerate(remaining):
            steps[0] += 1
            if steps[0] > SEARCH_LIMIT:
                raise ValueError(NO_CIRCLE)
            if allowed(path[-1][-1], chain[0]):
                found = extend(path + [chain], remaining[:index] + remaining[index + 1:])
                if found:
                    return found
        return None

    found = extend([first], chains[1:])
    if found is None:
        raise ValueError(NO_CIRCLE)
    return found
