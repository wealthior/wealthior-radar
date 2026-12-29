import unittest
from datetime import date

from radar.collect import IncompleteRun, collect
from radar.github import Candidate
from radar.http import HttpError
from radar.model import Exclusion, Feed, Signal, Story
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
            Candidate("R_2", 2, "new/arrival", "cli"),
            Candidate("R_2", 2, "new/arrival", "llm"),
        ]
        github = FakeGitHub([reading(1), reading(2, "new/arrival")], candidates)

        next_feed, report = collect(feed_with(project(1)), github, no_stories, NOW)

        self.assertEqual(github.discovered_on, date(2027, 1, 15))
        arrival = next(p for p in next_feed.projects if p.database_id == 2)
        self.assertEqual(arrival.topics, ["cli", "llm"])
        self.assertEqual((arrival.first_seen, len(arrival.history)), (NOW, 1))
        self.assertEqual(report.added, ["new/arrival"])

        recent = feed_with(project(1))
        recent.discovered_at = NOW - 3600
        github = FakeGitHub([reading(1)], candidates)
        collect(recent, github, no_stories, NOW)
        self.assertIsNone(github.discovered_on)

    def test_a_project_is_listed_under_every_followed_topic_it_carries(self):
        github = FakeGitHub([reading(1, topics=("rust", "ai-agents", "cli"))])
        next_feed, _ = collect(feed_with(project(1)), github, no_stories, NOW)
        self.assertEqual(next_feed.projects[0].topics, ["cli", "llm", "ai-agents"])

    def test_projects_of_a_topic_that_is_no_longer_followed(self):
        moved, orphan = project(1), project(2)
        moved.topics = orphan.topics = ["react"]
        github = FakeGitHub(
            [reading(1, topics=("react", "self-hosted")), reading(2, topics=("react",))]
        )
        next_feed, report = collect(feed_with(moved, orphan), github, no_stories, NOW)

        self.assertEqual([p.topics for p in next_feed.projects], [["self-hosted"]])
        self.assertEqual(len(next_feed.projects[0].history), 3, "the history is kept")
        self.assertEqual(report.off_topic, ["owner/project-2"])
        self.assertEqual(next_feed.retired, {}, "it may come back under another topic")

    def test_repositories_with_low_trust_signals_stay_out(self):
        github = FakeGitHub(
            [reading(1), reading(2, "paid/stars", stars=394, forks=0)],
            [Candidate("R_2", 2, "paid/stars", "automation")],
        )
        next_feed, report = collect(feed_with(project(1)), github, no_stories, NOW)

        self.assertEqual([p.database_id for p in next_feed.projects], [1])
        expected = [Exclusion(2, "paid/stars", NOW, 394, 0, [Signal("no-forks")])]
        self.assertEqual(report.excluded, expected)
        self.assertEqual(next_feed.excluded, expected)
        self.assertIn("Excluded paid/stars: no-forks (394 stars, 0 forks)", report.lines(next_feed))

    def test_an_exclusion_stays_listed_between_two_searches(self):
        earlier = Exclusion(2, "paid/stars", NOW - DAY, 394, 0, [Signal("no-forks")])
        feed = feed_with(project(1), excluded=[earlier])
        next_feed, report = collect(feed, FakeGitHub([reading(1)]), no_stories, NOW)

        self.assertEqual(report.excluded, [])
        self.assertEqual(next_feed.excluded, [earlier])

    def test_an_exclusion_ends_when_the_rules_no_longer_apply(self):
        earlier = Exclusion(2, "small/tool", NOW - DAY, 120, 0, [Signal("no-forks")])
        github = FakeGitHub(
            [reading(1), reading(2, "small/tool", stars=130, forks=4)],
            [Candidate("R_2", 2, "small/tool", "cli")],
        )
        feed = feed_with(project(1), excluded=[earlier])
        next_feed, _ = collect(feed, github, no_stories, NOW)

        self.assertEqual([p.database_id for p in next_feed.projects], [1, 2])
        self.assertEqual(next_feed.excluded, [])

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
