import datetime as dt
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import radar_x as x

STOP = dt.date(2026, 12, 21)


def buckets(days: range) -> list[dict]:
    return [
        {
            "start": f"{STOP - i * x.DAY}T00:00:00Z",
            "end": f"{STOP - (i - 1) * x.DAY}T00:00:00Z",
            "tweet_count": i,
        }
        for i in days
    ]


class Plan(unittest.TestCase):
    def test_one_request_per_repository_for_the_last_seven_complete_days(self):
        jobs = x.plan(["org/repo"], STOP)
        self.assertEqual(list(jobs), ["org/repo"])
        self.assertTrue(jobs["org/repo"].startswith("https://api.x.com/2/tweets/counts/all?"))
        self.assertIn("start_time=2026-12-14T00%3A00%3A00Z", jobs["org/repo"])
        self.assertIn("end_time=2026-12-21T00%3A00%3A00Z", jobs["org/repo"])

    def test_rejects_anything_that_is_not_a_plain_repository_name(self):
        too_many = [f"t/{i}" for i in range(13)]
        for names in ([], ["../a"], ["org/.."], ["bad/repo?a=b"], ["t/a", "T/A"], too_many):
            with self.assertRaises(ValueError, msg=names):
                x.plan(names, STOP)

    def test_never_follows_redirects(self):
        self.assertIsNone(x.NoRedirect().redirect_request(None))


class Counts(unittest.TestCase):
    def test_accepts_a_complete_week(self):
        body = {"data": buckets(range(1, 8)), "meta": {"total_tweet_count": 28}}
        self.assertEqual(sum(x.counts(body, STOP).values()), 28)

    def test_an_empty_week_is_seven_zeros(self):
        self.assertEqual(list(x.counts({"meta": {"total_post_count": 0}}, STOP).values()), [0] * 7)

    def test_rejects_partial_duplicated_paged_or_inconsistent_answers(self):
        week = buckets(range(1, 8))
        for body in (
            {"data": week[:-1]},
            {"data": [*week, week[0]]},
            {"data": week, "meta": {"next_token": "page2"}},
            {"data": week, "meta": {"total_tweet_count": 2}},
            {"errors": [{}]},
            {},
        ):
            with self.assertRaises(ValueError, msg=body):
                x.counts(body, STOP)


if __name__ == "__main__":
    unittest.main()
