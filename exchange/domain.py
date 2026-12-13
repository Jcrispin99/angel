from secrets import SystemRandom

SEARCH_LIMIT = 200_000
NO_CIRCLE = "No se encontró un sorteo que cumpla estas reglas. Quita o cambia alguna e inténtalo de nuevo."
ALONE = ("Las reglas «debe regalarle a» forman un círculo aparte y dejan a una sola persona sin nadie con quién "
         "sortear. Quita una regla o espera a otra persona.")


def make_assignments(participants, avoid=(), force=None):
    """Draw the round: each participant gives to the next in their circle, the last to the first.

    avoid: pairs that must not give to each other, in either direction.
    force: {giver: receiver} links that must be part of the draw.
    Forced links that close on themselves play apart as their own circle; everyone else forms one
    random circle, so nobody there can deduce who gives to them (no mutual pairs).
    """
    people = list(participants)
    if len(people) < 2:
        raise ValueError("Se necesitan al menos dos participantes.")
    if len(set(people)) != len(people):
        raise ValueError("Los participantes deben ser únicos.")
    avoided = {frozenset(pair) for pair in avoid}
    forced = dict(force or {})
    check_forced(people, forced, avoided)
    chains = open_chains(people, forced)
    circles = closed_loops(people, forced, chains)
    if chains:
        circles.append(random_circle(chains, avoided))
    return {giver: receiver for circle in circles for giver, receiver in zip(circle, circle[1:] + circle[:1])}


def check_forced(people, forced, avoided):
    members = set(people)
    if not (set(forced) | set(forced.values())) <= members:
        raise ValueError("Una regla «debe regalarle a» incluye a alguien que no entra en este sorteo.")
    if len(set(forced.values())) != len(forced):
        raise ValueError("Dos personas no pueden tener que regalarle a la misma persona.")
    if any(giver == receiver or frozenset((giver, receiver)) in avoided for giver, receiver in forced.items()):
        raise ValueError("Una regla «debe regalarle a» contradice otra regla.")


def open_chains(people, forced):
    receivers = set(forced.values())
    chains = []
    for head in (person for person in people if person not in receivers):
        chain = [head]
        while chain[-1] in forced:
            chain.append(forced[chain[-1]])
        chains.append(chain)
    return chains


def closed_loops(people, forced, chains):
    """Whoever is in no open chain receives and gives a forced gift: they are in a loop that plays apart."""
    placed = {person for chain in chains for person in chain}
    loops = []
    for start in people:
        if start not in placed:
            loop = loop_from(start, forced)
            placed.update(loop)
            loops.append(loop)
    return loops


def loop_from(start, forced):
    loop = [start]
    while forced[loop[-1]] != start:
        loop.append(forced[loop[-1]])
    return loop


def random_circle(chains, avoided):
    """One circle with everyone outside the closed loops, in a random order that honours the avoided pairs."""
    if sum(map(len, chains)) < 2:
        raise ValueError(ALONE)
    SystemRandom().shuffle(chains)
    return [person for chain in chain_circle(chains, avoided) for person in chain]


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
