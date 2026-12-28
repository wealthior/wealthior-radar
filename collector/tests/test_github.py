import unittest
from datetime import date

from radar.github import GRAPHQL_URL, GitHub, GitHubError

NODE = {
    "id": "R_1",
    "databaseId": 1,
    "nameWithOwner": "owner/name",
    "description": "d" * 400,
    "createdAt": "2026-12-01T10:00:00Z",
    "pushedAt": None,
    "isFork": False,
    "isArchived": False,
    "stargazerCount": 12,
    "forkCount": 3,
    "primaryLanguage": None,
    "owner": {"avatarUrl": "https://avatars.githubusercontent.com/u/4711?s=80&v=4"},
    "licenseInfo": None,
    "latestRelease": None,
    "repositoryTopics": {"nodes": [{"topic": {"name": "llm"}}]},
}


class Recorder:
    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []

    def __call__(self, url, **kwargs):
        self.calls.append((url, kwargs))
        return self.responses.pop(0)


class Discover(unittest.TestCase):
    def test_runs_two_searches_per_topic_in_one_request(self):
        node = {"id": "R_1", "databaseId": 1, "nameWithOwner": "owner/name"}
        data = {f"s{i}": {"nodes": [node] if i == 3 else [None]} for i in range(12)}
        transport = Recorder({"data": data})
        candidates = GitHub("token", transport).discover(date(2026, 12, 23))

        self.assertEqual([(c.name, c.topic) for c in candidates], [("owner/name", "automation")])
        url, request = transport.calls[0]
        self.assertEqual(url, GRAPHQL_URL)
        self.assertEqual(request["headers"], {"Authorization": "Bearer token"})
        variables = request["body"]["variables"]
        self.assertEqual(len(variables), 12)
        self.assertEqual(
            variables["q0"],
            "topic:cli created:2026-11-08..2026-12-21 stars:25..900 "
            "archived:false fork:false sort:stars-desc",
        )
        self.assertIn("created:2026-12-09..2026-12-21 stars:>=100", variables["q1"])


class Read(unittest.TestCase):
    def test_maps_a_repository_and_tolerates_deleted_ones(self):
        transport = Recorder(
            {"data": {"nodes": [NODE, None]}, "errors": [{"type": "NOT_FOUND", "message": "gone"}]}
        )
        readings = GitHub("token", transport).read(["R_1", "R_2"])

        self.assertEqual(list(readings), ["R_1"])
        reading = readings["R_1"]
        self.assertEqual((reading.stars, reading.forks, reading.avatar_id), (12, 3, 4711))
        self.assertEqual(
            (reading.created, reading.pushed, reading.language), ("2026-12-01", "", "")
        )
        self.assertEqual(len(reading.description), 260)
        self.assertEqual(reading.topics, ("llm",))

    def test_other_peoples_text_becomes_one_plain_line(self):
        node = {
            **NODE,
            # A mark that makes "exe.txt" read as "txt.exe", a line break and a NUL.
            "description": "Safe\u202e tool\n\x00for you",
            "latestRelease": {
                "tagName": "v1\u2066" + "x" * 200,
                "publishedAt": "2026-12-01T00:00:00Z",
            },
        }
        reading = GitHub("token", Recorder({"data": {"nodes": [node]}})).read(["R_1"])["R_1"]

        self.assertEqual(reading.description, "Safe tool for you")
        self.assertEqual(len(reading.release["tagName"]), 80)
        self.assertTrue(reading.release["tagName"].startswith("v1 x"))
        self.assertEqual(reading.release["publishedAt"], "2026-12-01T00:00:00Z")

    def test_a_release_without_a_usable_name_is_no_release(self):
        for release in ({"tagName": "\u200e"}, {"tagName": None}, "v1", {}):
            node = {**NODE, "latestRelease": release}
            reading = GitHub("token", Recorder({"data": {"nodes": [node]}})).read(["R_1"])["R_1"]
            self.assertIsNone(reading.release, release)

    def test_a_repository_in_an_unexpected_shape_stops_the_run(self):
        for broken in ({**NODE, "owner": None}, {**NODE, "createdAt": None}, {"id": "R_1"}):
            with self.assertRaisesRegex(GitHubError, "unexpected shape"):
                GitHub("token", Recorder({"data": {"nodes": [broken]}})).read(["R_1"])

    def test_splits_large_requests(self):
        transport = Recorder({"data": {"nodes": []}}, {"data": {"nodes": []}})
        GitHub("token", transport).read([f"R_{i}" for i in range(61)])
        self.assertEqual(
            [len(call[1]["body"]["variables"]["ids"]) for call in transport.calls], [60, 1]
        )

    def test_any_other_error_stops_the_run(self):
        transport = Recorder(
            {"data": None, "errors": [{"type": "RATE_LIMITED", "message": "slow"}]}
        )
        with self.assertRaisesRegex(GitHubError, "slow"):
            GitHub("token", transport).read(["R_1"])

    def test_a_token_is_required(self):
        with self.assertRaises(GitHubError):
            GitHub("")


if __name__ == "__main__":
    unittest.main()
