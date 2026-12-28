import unittest

from radar.hackernews import recent_stories, repository_from_url

from .factories import NOW


class RepositoryFromUrl(unittest.TestCase):
    def test_reads_owner_and_name_from_any_page_of_the_repository(self):
        url = "https://github.com/Example/One/pull/7?ref=x"
        self.assertEqual(repository_from_url(url), "example/one")
        self.assertEqual(repository_from_url("https://www.github.com/a/b.git"), "a/b")

    def test_rejects_lookalike_hosts_and_other_schemes(self):
        for url in (
            "https://github.com.evil.example/o/p",
            "https://github.com@wrong.example/t/u",
            "https://github.com/abc",
            "file://github.com/t/x",
            "https://[broken",
        ):
            self.assertEqual(repository_from_url(url), "", url)


class RecentStories(unittest.TestCase):
    def test_groups_stories_by_repository_and_skips_other_links(self):
        hits = [
            {"objectID": "11", "url": "https://github.com/a/b", "points": 9, "created_at_i": 5},
            {"objectID": "12", "url": "https://github.com/A/B/issues/1", "created_at_i": 6},
            {"objectID": "13", "url": "https://example.com/a/b", "created_at_i": 7},
            {"objectID": "x", "url": "https://github.com/c/d", "created_at_i": 8},
        ]
        requested = []

        def transport(url, **_):
            requested.append(url)
            return {"hits": hits}

        stories = recent_stories(NOW, transport)
        self.assertEqual(list(stories), ["a/b"])
        self.assertEqual([story.id for story in stories["a/b"]], ["11", "12"])
        self.assertEqual(stories["a/b"][1].points, 0)
        self.assertIn(f"created_at_i%3E{NOW - 7 * 86400}", requested[0])

    def test_leaves_out_hits_it_cannot_place_and_counts_only_whole_numbers(self):
        hits = [
            "not a story",
            {"objectID": "21", "url": "https://github.com/a/b"},
            {"objectID": "22", "url": "https://github.com/a/b", "created_at_i": "soon"},
            {"objectID": "23", "url": 7, "created_at_i": 5},
            {"objectID": "²", "url": "https://github.com/a/b", "created_at_i": 5},
            {
                "objectID": 24,
                "url": "https://github.com/a/b",
                "created_at_i": 9,
                "points": "many",
                "num_comments": -3,
            },
        ]
        stories = recent_stories(NOW, lambda url, **_: {"hits": hits})

        self.assertEqual(list(stories), ["a/b"])
        (story,) = stories["a/b"]
        self.assertEqual((story.id, story.points, story.comments, story.time), ("24", 0, 0, 9))

    def test_an_answer_without_hits_is_an_error_the_run_survives(self):
        for answer in ([], {"message": "busy"}, None):
            with self.assertRaises((KeyError, TypeError)):
                recent_stories(NOW, lambda url, answer=answer, **_: answer)


if __name__ == "__main__":
    unittest.main()
