import unittest
from datetime import date

from radar.collect import IncompleteRun, collect
from radar.github import Candidate
from radar.http import HttpError
from radar.model import Feed, Story
from radar.retention import DAY

from .factories import NOW, FakeGitHub, project, reading


def no_stories(_now):
    return {}


def feed_with(*projects, **fields):
    return Feed(observed_at=NOW - DAY, discovered_at=NOW - DAY, projects=list(projects), **fields)


class Collect(unittest.TestCase):
    def test_appends_an_observation_to_every_tracked_project(self):
        feed = feed_with(project(1, stars=[100, 110]))
        github = FakeGitHub([reading(1, stars=125, forks=9)])

        next_feed, report = collect(feed, github, no_stories, NOW)

        tracked = next_feed.projects[0]
        self.assertEqual(tracked.history[-1], (NOW, 125, 9))
        self.assertEqual(len(tracked.history), 3)
        self.assertEqual(next_feed.observed_at, NOW)
        self.assertEqual(len(feed.projects[0].history), 2, "the input feed is left untouched")
        self.assertEqual(report.added, [])

    def test_discovery_adds_candidates_once_a_day(self):
        candidates = [
            Candidate("R_2", 2, "new/arrival", "react"),
            Candidate("R_2", 2, "new/arrival", "llm"),
        ]
        github = FakeGitHub([reading(1), reading(2, "new/arrival")], candidates)

        next_feed, report = collect(feed_with(project(1)), github, no_stories, NOW)

        self.assertEqual(github.discovered_on, date(2027, 1, 15))
        arrival = next(p for p in next_feed.projects if p.database_id == 2)
        self.assertEqual(arrival.topics, ["llm", "react"])
        self.assertEqual((arrival.first_seen, len(arrival.history)), (NOW, 1))
        self.assertEqual(report.added, ["new/arrival"])

        recent = feed_with(project(1))
        recent.discovered_at = NOW - 3600
        github = FakeGitHub([reading(1)], candidates)
        collect(recent, github, no_stories, NOW)
        self.assertIsNone(github.discovered_on)

    def test_repositories_with_low_trust_signals_stay_out(self):
        github = FakeGitHub(
            [reading(1), reading(2, "paid/stars", stars=394, forks=0)],
            [Candidate("R_2", 2, "paid/stars", "automation")],
        )
        next_feed, report = collect(feed_with(project(1)), github, no_stories, NOW)

        self.assertEqual([p.database_id for p in next_feed.projects], [1])
        self.assertEqual(report.excluded, {"paid/stars": ["394 stars and no forks"]})

    def test_archived_forked_and_deleted_projects_are_dropped(self):
        feed = feed_with(
            project(1), project(2), project(3), project(4), project(5), project(6), project(7)
        )
        github = FakeGitHub(
            [reading(1), reading(2, is_archived=True), reading(3, is_fork=True)]
            + [reading(uid) for uid in (5, 6, 7)]
        )
        next_feed, report = collect(feed, github, no_stories, NOW)

        self.assertEqual([p.database_id for p in next_feed.projects], [1, 5, 6, 7])
        self.assertEqual(len(report.gone), 3)

    def test_a_partial_answer_from_github_abandons_the_run(self):
        feed = feed_with(*[project(uid) for uid in range(1, 11)])
        github = FakeGitHub([reading(uid) for uid in range(1, 8)])
        with self.assertRaises(IncompleteRun):
            collect(feed, github, no_stories, NOW)

    def test_a_retired_project_is_not_rediscovered(self):
        feed = feed_with(project(1), retired={2: NOW - DAY})
        github = FakeGitHub(
            [reading(1), reading(2)], [Candidate("R_2", 2, "owner/project-2", "llm")]
        )

        next_feed, _ = collect(feed, github, no_stories, NOW)

        self.assertEqual([p.database_id for p in next_feed.projects], [1])
        self.assertEqual(next_feed.retired, {2: NOW - DAY})

    def test_stories_are_attached_case_insensitively(self):
        story = Story("42", 10, 3, NOW - 60)
        github = FakeGitHub([reading(1, "Owner/Project-1")])

        next_feed, _ = collect(
            feed_with(project(1)), github, lambda _: {"owner/project-1": [story]}, NOW
        )

        self.assertEqual(next_feed.projects[0].stories, [story])
        self.assertEqual(next_feed.stories_at, NOW)

    def test_previous_stories_survive_a_hacker_news_outage(self):
        tracked = project(1)
        tracked.stories = [Story("42", 10, 3, NOW - 60)]
        feed = feed_with(tracked, stories_at=NOW - DAY)

        def outage(_now):
            raise HttpError("down")

        next_feed, report = collect(feed, FakeGitHub([reading(1)]), outage, NOW)

        self.assertEqual(next_feed.projects[0].stories, tracked.stories)
        self.assertEqual(next_feed.stories_at, NOW - DAY)
        self.assertFalse(report.stories_refreshed)


if __name__ == "__main__":
    unittest.main()
