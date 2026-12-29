"""One collection run: discover, read, filter, rotate, attach stories."""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime

from . import retention
from .github import TOPICS, GitHub, Reading
from .http import HttpError
from .model import Exclusion, Feed, Project, Story
from .quality import low_trust_signals

DISCOVERY_INTERVAL = 23 * 3600

# GitHub sometimes answers with partial data. Below this share of expected
# repositories the run is abandoned and the previous feed stays in place.
MINIMUM_COMPLETENESS = 0.85

_REPOSITORY_NAME = re.compile(r"[A-Za-z0-9-]+/[A-Za-z0-9._-]+")

StorySource = Callable[[int], dict[str, list[Story]]]


class IncompleteRun(RuntimeError):
    """Too much data was missing to publish a new feed."""


@dataclass
class Report:
    """What a run changed, for the log."""

    added: list[str] = field(default_factory=list)
    excluded: list[Exclusion] = field(default_factory=list)
    gone: list[str] = field(default_factory=list)
    off_topic: list[str] = field(default_factory=list)
    retired: list[str] = field(default_factory=list)
    stories_refreshed: bool = True

    def lines(self, feed: Feed) -> list[str]:
        with_growth = sum(len(project.history) >= 2 for project in feed.projects)
        on_hacker_news = sum(bool(project.stories) for project in feed.projects)
        lines = [
            f"{len(feed.projects)} projects, {with_growth} with a growth reading, "
            f"{on_hacker_news} on Hacker News"
        ]
        if self.added:
            lines.append("New: " + ", ".join(self.added))
        for entry in self.excluded:
            reasons = "; ".join(str(signal) for signal in entry.signals)
            lines.append(
                f"Excluded {entry.name}: {reasons} ({entry.stars} stars, {entry.forks} forks)"
            )
        if self.gone:
            lines.append("No longer public, archived or now a fork: " + ", ".join(self.gone))
        if self.off_topic:
            lines.append("Carries none of the topics any more: " + ", ".join(self.off_topic))
        if self.retired:
            lines.append("Rotated out: " + ", ".join(self.retired))
        if not self.stories_refreshed:
            lines.append("Hacker News was unreachable. Kept the previous stories.")
        return lines


def collect(feed: Feed, github: GitHub, stories: StorySource, now: int) -> tuple[Feed, Report]:
    """Return the next feed. The given feed is not modified."""
    report = Report()
    known = {project.node_id: project for project in feed.projects}
    topics = {node_id: list(project.topics) for node_id, project in known.items()}
    retired = retention.forget_old_retirements(feed.retired, now)

    discovered_at = feed.discovered_at
    if now - feed.discovered_at >= DISCOVERY_INTERVAL:
        today = datetime.fromtimestamp(now, UTC).date()
        for candidate in github.discover(today):
            if candidate.database_id in retired:
                continue
            found = topics.setdefault(candidate.node_id, [])
            if candidate.topic not in found:
                found.append(candidate.topic)
        discovered_at = now

    readings = github.read(sorted(topics))
    if len(readings) < len(topics) * MINIMUM_COMPLETENESS:
        raise IncompleteRun(f"GitHub returned {len(readings)} of {len(topics)} repositories")

    projects = []
    for node_id, project_topics in topics.items():
        previous = known.get(node_id)
        reading = readings.get(node_id)
        if reading is None or reading.is_fork or reading.is_archived:
            if previous:
                report.gone.append(previous.name)
            continue
        if previous and previous.database_id != reading.database_id:
            raise IncompleteRun(f"{reading.name} changed its database ID")
        if not _REPOSITORY_NAME.fullmatch(reading.name):
            continue
        signals = low_trust_signals(reading)
        if signals:
            report.excluded.append(
                Exclusion(
                    database_id=reading.database_id,
                    name=reading.name,
                    checked_at=now,
                    stars=reading.stars,
                    forks=reading.forks,
                    signals=signals,
                )
            )
            continue
        followed = _followed_topics(project_topics, reading)
        if not followed:
            report.off_topic.append(reading.name)
            continue
        if previous is None:
            report.added.append(reading.name)
        projects.append(_observe(previous, reading, followed, now))

    kept, rotated_out = retention.rotate(projects, now)
    for project in rotated_out:
        retired[project.database_id] = now
        report.retired.append(project.name)

    stories_at = feed.stories_at
    try:
        by_repository = stories(now)
        stories_at = now
    except (HttpError, KeyError, TypeError, AttributeError):
        by_repository = {project.name.lower(): project.stories for project in feed.projects}
        report.stories_refreshed = False
    for project in kept:
        project.stories = by_repository.get(project.name.lower(), [])

    next_feed = Feed(
        observed_at=now,
        discovered_at=discovered_at,
        stories_at=stories_at,
        projects=kept,
        retired=retired,
        excluded=retention.remember_exclusions(
            feed.excluded,
            report.excluded,
            {reading.database_id for reading in readings.values()},
            now,
        ),
    )
    return next_feed, report


def _followed_topics(found_under: list[str], reading: Reading) -> list[str]:
    """The topics of the sample that a project belongs to, most specific first.

    Those it was found under stay, even if the owner edits the topics later.
    Topics that the sample no longer follows drop out here.
    """
    return [topic for topic in TOPICS if topic in found_under or topic in reading.topics]


def _observe(previous: Project | None, reading: Reading, topics: list[str], now: int) -> Project:
    history = previous.history if previous else []
    return Project(
        node_id=reading.node_id,
        database_id=reading.database_id,
        name=reading.name,
        topics=topics,
        first_seen=previous.first_seen if previous else now,
        history=retention.record(history, now, reading.stars, reading.forks),
        language=reading.language,
        avatar_id=reading.avatar_id,
        created=reading.created,
        pushed=reading.pushed,
        license=reading.license,
        release=reading.release,
        description=reading.description,
    )
