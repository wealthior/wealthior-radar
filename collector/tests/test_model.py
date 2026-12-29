import json
import tempfile
import unittest
from pathlib import Path

from radar.model import Exclusion, Feed, FeedError, Signal, load_feed, save_feed

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]


class FeedFile(unittest.TestCase):
    def test_the_committed_sample_round_trips(self):
        sample = REPOSITORY_ROOT / "public" / "feed.json"
        feed = load_feed(sample)
        self.assertGreater(len(feed.projects), 50)
        for project in feed.projects:
            self.assertEqual(project.history[-1][0], feed.observed_at)
            self.assertLessEqual(project.first_seen, feed.observed_at)

        with tempfile.TemporaryDirectory() as directory:
            copy = Path(directory) / "feed.json"
            save_feed(feed, copy)
            self.assertEqual(load_feed(copy), feed)
            self.assertEqual(list(Path(directory).iterdir()), [copy])

    def test_exclusions_round_trip_and_may_be_missing(self):
        signals = [Signal("no-forks"), Signal("search-topics", "install-acme")]
        feed = Feed(observed_at=1, excluded=[Exclusion(2, "a/b", 1, 394, 0, signals)])
        raw = json.loads(json.dumps(feed.to_json()))
        self.assertEqual(Feed.from_json(raw), feed)
        del raw["excluded"]
        self.assertEqual(Feed.from_json(raw).excluded, [])

    def test_a_missing_file_starts_an_empty_feed(self):
        self.assertEqual(load_feed(Path("/nonexistent/feed.json")), Feed())

    def test_malformed_feeds_are_rejected(self):
        row = {"nid": "R_1", "uid": 1, "name": "a/b", "tags": [], "history": [[2, 1, 0], [1, 1, 0]]}
        for raw in (
            {"version": 2, "stamp": 1, "rows": []},
            {"version": 3, "rows": []},
            {"version": 3, "stamp": 1, "rows": [row]},
            {"version": 3, "stamp": 1, "rows": [{**row, "history": [[1, -1, 0]]}]},
            {"version": 3, "stamp": 1, "rows": [{**row, "history": [[1, 1.5, 0]]}]},
            {"version": 3, "stamp": 1, "rows": [], "excluded": [{"uid": 1, "name": "a/b"}]},
        ):
            with self.assertRaises(FeedError, msg=json.dumps(raw)):
                Feed.from_json(raw)


if __name__ == "__main__":
    unittest.main()
