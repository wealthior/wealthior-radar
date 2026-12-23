"""Builders for test data."""

from __future__ import annotations

from datetime import date

from radar.github import Candidate, Reading
from radar.model import Project
from radar.retention import DAY

NOW = 1_800_000_000


def reading(uid: int = 1, name: str | None = None, **overrides) -> Reading:
    values = {
        "node_id": f"R_{uid}",
        "database_id": uid,
        "name": name or f"owner/project-{uid}",
        "stars": 500,
        "forks": 40,
        "is_fork": False,
        "is_archived": False,
        "description": "",
        "language": "Python",
        "avatar_id": 7,
        "created": "2026-12-01",
        "pushed": "2026-12-20",
        "license": "MIT",
        "release": None,
        "topics": ("llm",),
    }
    return Reading(**{**values, **overrides})


def project(uid: int = 1, *, stars: list[int] | None = None, first_seen_days_ago: int = 20):
    """A project with one observation per day, the last one a day before NOW."""
    stars = stars or [100, 110]
    start = NOW - len(stars) * DAY
    return Project(
        node_id=f"R_{uid}",
        database_id=uid,
        name=f"owner/project-{uid}",
        topics=["llm"],
        first_seen=NOW - first_seen_days_ago * DAY,
        history=[(start + i * DAY, count, 5) for i, count in enumerate(stars)],
    )


class FakeGitHub:
    """Stands in for radar.github.GitHub."""

    def __init__(self, readings: list[Reading], candidates: list[Candidate] | None = None):
        self.readings = {item.node_id: item for item in readings}
        self.candidates = candidates or []
        self.discovered_on: date | None = None

    def discover(self, today: date) -> list[Candidate]:
        self.discovered_on = today
        return self.candidates

    def read(self, node_ids: list[str]) -> dict[str, Reading]:
        return {node_id: self.readings[node_id] for node_id in node_ids if node_id in self.readings}
