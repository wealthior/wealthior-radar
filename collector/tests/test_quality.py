import unittest

from radar.model import Signal
from radar.quality import low_trust_signals

from .factories import reading


class LowTrustSignals(unittest.TestCase):
    def test_an_ordinary_project_raises_no_objection(self):
        self.assertEqual(low_trust_signals(reading(stars=800, forks=45)), [])

    def test_a_small_project_without_forks_is_fine(self):
        self.assertEqual(low_trust_signals(reading(stars=60, forks=0)), [])

    def test_hundreds_of_stars_without_a_fork_are_flagged(self):
        self.assertEqual(low_trust_signals(reading(stars=394, forks=0)), [Signal("no-forks")])

    def test_a_tiny_share_of_forks_is_flagged(self):
        self.assertEqual(low_trust_signals(reading(stars=789, forks=1)), [Signal("few-forks")])
        self.assertEqual(low_trust_signals(reading(stars=789, forks=3)), [])

    def test_topics_written_as_search_phrases_are_flagged(self):
        stuffed = reading(
            stars=50,
            forks=4,
            topics=(
                "automation",
                "install-acme-v5",
                "acme-v6-windows-11",
                "acme-v6-tutorial-for-beginners",
            ),
        )
        found = "install-acme-v5, acme-v6-windows-11, acme-v6-tutorial-for-beginners"
        self.assertEqual(low_trust_signals(stuffed), [Signal("search-topics", found)])

    def test_one_tutorial_topic_is_not_enough(self):
        honest = reading(topics=("llm", "tutorial", "self-hosted"))
        self.assertEqual(low_trust_signals(honest), [])

    def test_tools_for_mass_registration_and_fake_audiences_are_flagged(self):
        for description in (
            "Universal template for a 注册机",
            "Bulk account creation for any site",
            "Discord account generator",
            "A follower bot that just works",
        ):
            with self.subTest(description):
                (signal,) = low_trust_signals(reading(description=description))
                self.assertEqual(signal.rule, "abuse")
                self.assertIn(signal.found, description)
        self.assertEqual(len(low_trust_signals(reading(topics=("viewbot", "automation")))), 1)

    def test_ordinary_uses_of_the_same_words_are_fine(self):
        for description in (
            "Dependency injection with auto-registration of services",
            "Run several accounts at the same time, no registration",
            "A chatbot that answers like a person",
            "Generates bulk email templates in React",
        ):
            with self.subTest(description):
                self.assertEqual(low_trust_signals(reading(description=description)), [])


if __name__ == "__main__":
    unittest.main()
