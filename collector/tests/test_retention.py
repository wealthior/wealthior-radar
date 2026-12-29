import unittest

from radar import retention
from radar.model import Exclusion, Signal
from radar.retention import DAY

from .factories import NOW, project


class Record(unittest.TestCase):
    def test_keeps_the_window_and_leaves_gaps_alone(self):
        history = [(1, 4, 0), (40 * DAY, 8, 1)]
        self.assertEqual(
            retention.record(history, 41 * DAY, 5, 0), [(40 * DAY, 8, 1), (41 * DAY, 5, 0)]
        )

    def test_refuses_a_clock_that_runs_backwards(self):
        with self.assertRaises(ValueError):
            retention.record([(100, 0, 0)], 99, 2, 3)


class Momentum(unittest.TestCase):
    def test_counts_net_stars_over_the_last_week_only(self):
        tracked = project(stars=[100, 900, 900, 900, 900, 900, 900, 900, 905])
        self.assertEqual(retention.momentum(tracked, NOW), 5)

    def test_unstars_give_negative_momentum(self):
        self.assertEqual(retention.momentum(project(stars=[50, 44]), NOW), -6)


class Rotate(unittest.TestCase):
    def test_nothing_leaves_while_there_is_room(self):
        projects = [project(1), project(2)]
        self.assertEqual(retention.rotate(projects, NOW, capacity=2), (projects, []))

    def test_the_slowest_established_project_makes_room(self):
        fast = project(1, stars=[100, 400])
        slow = project(2, stars=[5000, 5001])
        newcomer = project(3, stars=[30, 30], first_seen_days_ago=1)
        kept, retired = retention.rotate([fast, slow, newcomer], NOW, capacity=2)
        self.assertEqual([p.database_id for p in kept], [3, 1])
        self.assertEqual([p.database_id for p in retired], [2])

    def test_a_project_stays_as_long_as_it_keeps_growing(self):
        # Regression: discovered projects used to be dropped after 34 days, whatever their growth.
        veteran = project(1, stars=[100 * day for day in range(1, 36)], first_seen_days_ago=90)
        idle = project(2, stars=[700, 700], first_seen_days_ago=10)
        kept, _ = retention.rotate([veteran, idle], NOW, capacity=1)
        self.assertEqual([p.database_id for p in kept], [1])

    def test_retirements_are_forgotten_once_discovery_cannot_return_them(self):
        retired = {1: NOW - 50 * DAY, 2: NOW - 3 * DAY}
        self.assertEqual(retention.forget_old_retirements(retired, NOW), {2: NOW - 3 * DAY})


class RememberExclusions(unittest.TestCase):
    @staticmethod
    def entry(uid: int, days_ago: int = 0, stars: int = 400) -> Exclusion:
        return Exclusion(uid, f"a/{uid}", NOW - days_ago * DAY, stars, 0, [Signal("no-forks")])

    def test_old_entries_expire_and_the_latest_check_comes_first(self):
        earlier = [self.entry(1, 14), self.entry(2, 13), self.entry(3, 1)]
        current = [self.entry(3, stars=300), self.entry(4, stars=900)]
        merged = retention.remember_exclusions(earlier, current, {3, 4}, NOW)
        self.assertEqual([entry.database_id for entry in merged], [4, 3, 2])

    def test_the_list_is_capped(self):
        many = [self.entry(uid) for uid in range(150)]
        self.assertEqual(len(retention.remember_exclusions([], many, set(), NOW)), 100)


if __name__ == "__main__":
    unittest.main()
