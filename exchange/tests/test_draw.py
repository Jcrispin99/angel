from unittest import TestCase
from exchange.domain import make_assignments


class DrawTests(TestCase):
    def test_everyone_gives_and_receives_once_for_even_and_odd_groups(self):
        for size in (2, 3, 4, 11, 100):
            participants = list(range(size))
            assignments = make_assignments(participants)
            self.assertEqual(set(assignments), set(participants))
            self.assertEqual(set(assignments.values()), set(participants))
            self.assertTrue(all(giver != receiver for giver, receiver in assignments.items()))
            self.assertEqual(participants, list(range(size)))

    def test_rejects_insufficient_or_duplicate_participants(self):
        for participants in ([], [1], [1, 1], [1, 2, 1]):
            with self.assertRaises(ValueError):
                make_assignments(participants)

    def test_draw_does_not_always_return_the_same_assignment(self):
        outcomes = {tuple(make_assignments(list(range(8))).items()) for _ in range(12)}
        self.assertGreater(len(outcomes), 1)
