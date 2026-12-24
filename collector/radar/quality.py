"""Signals that a repository does not belong in the sample.

Stars can be bought, and some tools exist to abuse other services. A ranking
by star growth is only worth something if the obvious cases of both stay out.
The rules below are deliberately few and explainable, and each one was derived
from repositories that reached the sample in December 2026. They can exclude a
legitimate project. That costs one entry in a sample; including a fake costs
the credibility of the whole list.
"""

from __future__ import annotations

import re

from .github import Reading

# People who star a project they use also fork it now and then. Hundreds of
# stars without a single fork do not happen organically.
NO_FORKS_FROM_STARS = 100
LOW_FORK_RATIO_FROM_STARS = 300
LOW_FORK_RATIO = 0.003

# Topics that read like search phrases for commercial software, for example
# "install-acme-v5" or "acme-windows-11". Pages like that exist to rank in
# search and lead to a download somewhere else.
_SEARCH_PHRASE_TOPIC = re.compile(
    r"(^|-)(install|download|setup|crack|cracked|keygen|activation|activator|"
    r"tutorial|course|release|windows-1[01]|win-1[01])(-|$)"
)
SEARCH_PHRASE_TOPICS = 3

# Tools whose stated purpose is to create accounts in bulk or to fake an
# audience. Only the project's own words count, and only phrases that hardly
# have a second meaning: "auto-registration" alone is an ordinary term in
# dependency injection and is not listed.
_ABUSE_PURPOSE = re.compile(
    r"注册机|批量注册|"
    r"\b(?:bulk|mass|batch)[ -](?:account|e-?mail)[ -](?:creat|registr|generat)\w*|"
    r"\baccount[ -](?:generator|creator bot|registration bot|farming)\b|"
    r"\b(?:followers?|viewers?|engagement)[ -]bots?\b|\bviewbots?\b",
    re.IGNORECASE,
)


def low_trust_signals(reading: Reading) -> list[str]:
    """Return the reasons to exclude a repository. Empty means no objection."""
    signals = []
    if reading.stars >= NO_FORKS_FROM_STARS and reading.forks == 0:
        signals.append(f"{reading.stars} stars and no forks")
    elif (
        reading.stars >= LOW_FORK_RATIO_FROM_STARS
        and reading.forks < reading.stars * LOW_FORK_RATIO
    ):
        signals.append(f"{reading.forks} forks for {reading.stars} stars")
    phrases = [topic for topic in reading.topics if _SEARCH_PHRASE_TOPIC.search(topic)]
    if len(phrases) >= SEARCH_PHRASE_TOPICS:
        signals.append(f"{len(phrases)} topics written as search phrases")
    purpose = _ABUSE_PURPOSE.search(" ".join((reading.description, *reading.topics)))
    if purpose:
        signals.append(f'describes itself as a tool for abuse: "{purpose.group()}"')
    return signals
