"""Data model of the feed and its JSON representation.

The JSON keys are short because the file is downloaded by every visitor.
``docs/feed.md`` documents them for people who want to reuse the data.
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from itertools import pairwise
from pathlib import Path
from typing import Any

FEED_VERSION = 3

# One observation: Unix time in seconds, stargazers, forks.
Observation = tuple[int, int, int]


class FeedError(ValueError):
    """The feed file does not have the expected shape."""


@dataclass
class Story:
    """A Hacker News submission that links straight to a repository."""

    id: str
    points: int
    comments: int
    time: int

    def to_json(self) -> dict[str, Any]:
        return {"id": self.id, "points": self.points, "comments": self.comments, "time": self.time}

    @classmethod
    def from_json(cls, raw: dict[str, Any]) -> Story:
        return cls(str(raw["id"]), int(raw["points"]), int(raw["comments"]), int(raw["time"]))


@dataclass
class Project:
    """A tracked repository with its rolling history of observations."""

    node_id: str
    database_id: int
    name: str
    topics: list[str]
    first_seen: int
    history: list[Observation] = field(default_factory=list)
    language: str = ""
    avatar_id: int = 0
    created: str = ""
    pushed: str = ""
    license: str = ""
    release: dict[str, str] | None = None
    description: str = ""
    stories: list[Story] = field(default_factory=list)

    @property
    def stars(self) -> int:
        return self.history[-1][1]

    def to_json(self) -> dict[str, Any]:
        return {
            "nid": self.node_id,
            "uid": self.database_id,
            "name": self.name,
            "tags": self.topics,
            "seen": self.first_seen,
            "language": self.language,
            "avatar": self.avatar_id,
            "created": self.created,
            "pushed": self.pushed,
            "license": self.license,
            "release": self.release,
            "description": self.description,
            "history": [list(point) for point in self.history],
            "hn": [story.to_json() for story in self.stories],
        }

    @classmethod
    def from_json(cls, raw: dict[str, Any]) -> Project:
        history = [_observation(point) for point in raw["history"]]
        if any(later[0] <= earlier[0] for earlier, later in pairwise(history)):
            raise FeedError(f"History of {raw['name']} is not in chronological order")
        first_seen = raw.get("seen") or (history[0][0] if history else 0)
        return cls(
            node_id=str(raw["nid"]),
            database_id=int(raw["uid"]),
            name=str(raw["name"]),
            topics=[str(topic) for topic in raw["tags"]],
            first_seen=int(first_seen),
            history=history,
            language=raw.get("language") or "",
            avatar_id=int(raw.get("avatar") or 0),
            created=raw.get("created") or "",
            pushed=raw.get("pushed") or "",
            license=raw.get("license") or "",
            release=raw.get("release"),
            description=raw.get("description") or "",
            stories=[Story.from_json(story) for story in raw.get("hn", [])],
        )


@dataclass(frozen=True)
class Signal:
    """One rule that kept a repository out, with the words that triggered it, if any."""

    rule: str
    found: str = ""

    def __str__(self) -> str:
        return f"{self.rule} ({self.found})" if self.found else self.rule


@dataclass
class Exclusion:
    """A repository that was found but left out, as it looked the last time it was checked."""

    database_id: int
    name: str
    checked_at: int
    stars: int
    forks: int
    signals: list[Signal]

    def to_json(self) -> dict[str, Any]:
        return {
            "uid": self.database_id,
            "name": self.name,
            "at": self.checked_at,
            "stars": self.stars,
            "forks": self.forks,
            "why": [[signal.rule, signal.found] for signal in self.signals],
        }

    @classmethod
    def from_json(cls, raw: dict[str, Any]) -> Exclusion:
        return cls(
            database_id=int(raw["uid"]),
            name=str(raw["name"]),
            checked_at=int(raw["at"]),
            stars=int(raw["stars"]),
            forks=int(raw["forks"]),
            signals=[Signal(str(rule), str(found)) for rule, found in raw["why"]],
        )


@dataclass
class Feed:
    """Everything the web app needs, as written to ``feed.json``."""

    observed_at: int = 0
    discovered_at: int = 0
    stories_at: int | None = None
    projects: list[Project] = field(default_factory=list)
    # Database IDs of projects that were rotated out, with the time it happened.
    retired: dict[int, int] = field(default_factory=dict)
    # Repositories left out by a rule in the last days, the latest check first.
    excluded: list[Exclusion] = field(default_factory=list)

    def to_json(self) -> dict[str, Any]:
        return {
            "version": FEED_VERSION,
            "stamp": self.observed_at,
            "discovery": self.discovered_at,
            "hnAt": self.stories_at,
            "retired": [[uid, at] for uid, at in sorted(self.retired.items())],
            "excluded": [exclusion.to_json() for exclusion in self.excluded],
            "rows": [p.to_json() for p in sorted(self.projects, key=lambda p: p.database_id)],
        }

    @classmethod
    def from_json(cls, raw: dict[str, Any]) -> Feed:
        if raw.get("version") != FEED_VERSION:
            raise FeedError(f"Unsupported feed version {raw.get('version')!r}")
        try:
            return cls(
                observed_at=int(raw["stamp"]),
                discovered_at=int(raw.get("discovery") or 0),
                stories_at=raw.get("hnAt"),
                projects=[Project.from_json(row) for row in raw["rows"]],
                retired={int(uid): int(at) for uid, at in raw.get("retired", [])},
                excluded=[Exclusion.from_json(entry) for entry in raw.get("excluded", [])],
            )
        except (KeyError, TypeError) as error:
            raise FeedError(f"Malformed feed: {error}") from error


def _observation(point: Any) -> Observation:
    if len(point) != 3 or any(type(value) is not int or value < 0 for value in point):
        raise FeedError(f"Malformed observation {point!r}")
    return (point[0], point[1], point[2])


def load_feed(path: Path) -> Feed:
    """Read the feed, or start an empty one when the file does not exist yet."""
    if not path.exists():
        return Feed()
    return Feed.from_json(json.loads(path.read_text(encoding="utf-8")))


def save_feed(feed: Feed, path: Path) -> None:
    """Write the feed atomically so a crash never leaves a half-written file."""
    text = json.dumps(feed.to_json(), ensure_ascii=False, separators=(",", ":")) + "\n"
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(text, encoding="utf-8")
    os.replace(temporary, path)
