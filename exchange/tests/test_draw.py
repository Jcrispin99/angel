from unittest import TestCase
from unittest.mock import patch
from exchange.domain import make_assignments


def is_single_circle(assignments):
    start = next(iter(assignments))
    seen, current = {start}, assignments[start]
    while current != start:
        seen.add(current)
        current = assignments[current]
    return seen == set(assignments)


def gives(assignments, a, b):
    return assignments[a] == b or assignments[b] == a


class DrawTests(TestCase):
    def test_everyone_gives_and_receives_once_in_a_single_circle(self):
        for size in (2, 3, 4, 11, 100):
            participants = list(range(size))
            assignments = make_assignments(participants)
            self.assertEqual(set(assignments), set(participants))
            self.assertEqual(set(assignments.values()), set(participants))
            self.assertTrue(all(giver != receiver for giver, receiver in assignments.items()))
            self.assertTrue(is_single_circle(assignments))
            self.assertEqual(participants, list(range(size)))

    def test_rejects_insufficient_or_duplicate_participants(self):
        for participants in ([], [1], [1, 1], [1, 2, 1]):
            with self.assertRaises(ValueError):
                make_assignments(participants)

    def test_draw_does_not_always_return_the_same_assignment(self):
        outcomes = {tuple(make_assignments(list(range(8))).items()) for _ in range(12)}
        self.assertGreater(len(outcomes), 1)

    def test_avoided_pairs_never_give_to_each_other(self):
        avoid = [(0, 1), (2, 3), (4, 0)]
        for _ in range(50):
            assignments = make_assignments(range(6), avoid=avoid)
            self.assertTrue(is_single_circle(assignments))
            self.assertFalse(any(gives(assignments, a, b) for a, b in avoid))

    def test_forced_links_always_appear_and_the_rest_stays_random(self):
        outcomes = set()
        for _ in range(30):
            assignments = make_assignments(range(7), force={0: 1, 1: 2, 5: 3}, avoid=[(4, 6)])
            self.assertEqual((assignments[0], assignments[1], assignments[5]), (1, 2, 3))
            self.assertFalse(gives(assignments, 4, 6))
            self.assertTrue(is_single_circle(assignments))
            outcomes.add(tuple(sorted(assignments.items())))
        self.assertGreater(len(outcomes), 1)

    def test_forced_links_may_close_the_whole_circle(self):
        self.assertEqual(make_assignments([0, 1, 2], force={0: 1, 1: 2, 2: 0}), {0: 1, 1: 2, 2: 0})
        self.assertEqual(make_assignments([0, 1], force={0: 1}), {0: 1, 1: 0})

    def test_impossible_rules_raise_a_readable_error(self):
        cases = {
            "two people who must avoid each other": ([0, 1], [(0, 1)], {}),
            "someone who may give to nobody": ([0, 1, 2], [(0, 1), (0, 2)], {}),
            "self gift": ([0, 1, 2], [], {0: 0}),
            "two givers for one receiver": ([0, 1, 2], [], {0: 2, 1: 2}),
            "forced and avoided at once": ([0, 1, 2], [(0, 1)], {0: 1}),
            "closed loop leaving people out": ([0, 1, 2], [], {0: 1, 1: 0}),
            "someone outside the round": ([0, 1, 2], [], {0: 9}),
        }
        for label, (people, avoid, force) in cases.items():
            with self.subTest(label), self.assertRaises(ValueError) as raised:
                make_assignments(people, avoid=avoid, force=force)
            self.assertTrue(str(raised.exception))

    def test_hopeless_rules_give_up_instead_of_searching_forever(self):
        # 0 and 1 may only meet 2, but 2 has room for just one of them on each side.
        # A full search over 16 people would take hours; the search limit stops it.
        everyone = range(16)
        avoid = [(a, b) for a in (0, 1) for b in everyone if b not in (a, 2)]
        with self.assertRaises(ValueError):
            make_assignments(everyone, avoid=avoid)

    def test_the_search_may_use_exactly_its_step_limit(self):
        # Two people without rules need exactly one search step.
        with patch("exchange.domain.SEARCH_LIMIT", 1):
            self.assertEqual(make_assignments([0, 1]), {0: 1, 1: 0})
        with patch("exchange.domain.SEARCH_LIMIT", 0), self.assertRaises(ValueError):
            make_assignments([0, 1])
