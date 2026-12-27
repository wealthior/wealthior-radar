"""Read-only access to the GitHub GraphQL API."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

from .http import Transport, request_json

GRAPHQL_URL = "https://api.github.com/graphql"

# What the sample follows, the most specific topic first. Most projects carry
# several of them. The first one decides where a project sits on the radar, so
# a terminal tool for agents shows up under "cli" and not only under
# "ai-agents", which half of all young projects claim.
TOPICS = ("cli", "automation", "self-hosted", "developer-tools", "llm", "ai-agents")

# Two streams per topic. Both look at young repositories only, so that a
# project can enter the sample before it shows up on trending pages.
DISCOVERY_STREAMS = (
    # (maximum age in days, star filter)
    (45, "25..900"),
    (14, ">=100"),
)
MINIMUM_AGE_DAYS = 2
CANDIDATES_PER_STREAM = 4
NODES_PER_REQUEST = 60

_AVATAR_ID = re.compile(r"/u/(\d+)")

# Characters that cannot be seen but change how a line reads: control
# characters, and the marks that reorder text from right to left. A description
# is someone else's text and is shown next to figures people rely on.
_UNSEEN = re.compile(
    "[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]"
)
DESCRIPTION_LENGTH = 260
TAG_LENGTH = 80

_REPOSITORY_FIELDS = """
  id databaseId nameWithOwner description createdAt pushedAt isFork isArchived
  stargazerCount forkCount
  primaryLanguage { name }
  owner { avatarUrl(size: 80) }
  licenseInfo { spdxId }
  latestRelease { tagName publishedAt }
  repositoryTopics(first: 30) { nodes { topic { name } } }
"""


class GitHubError(RuntimeError):
    """GitHub answered with errors or an incomplete result."""


@dataclass(frozen=True)
class Candidate:
    """A repository found by discovery that is not tracked yet."""

    node_id: str
    database_id: int
    name: str
    topic: str


@dataclass(frozen=True)
class Reading:
    """The public state of a repository at the time of the request."""

    node_id: str
    database_id: int
    name: str
    stars: int
    forks: int
    is_fork: bool
    is_archived: bool
    description: str
    language: str
    avatar_id: int
    created: str
    pushed: str
    license: str
    release: dict[str, str] | None
    topics: tuple[str, ...]


class GitHub:
    def __init__(self, token: str, transport: Transport = request_json) -> None:
        if not token:
            raise GitHubError("A GitHub token is required. Set GITHUB_TOKEN.")
        self._token = token
        self._transport = transport

    def discover(self, today: date) -> list[Candidate]:
        """Search every topic for young repositories that already drew attention."""
        searches = [
            (topic, _search_query(topic, today, max_age, stars))
            for topic in TOPICS
            for max_age, stars in DISCOVERY_STREAMS
        ]
        declarations = ", ".join(f"$q{i}: String!" for i in range(len(searches)))
        selections = "\n".join(
            f"s{i}: search(query: $q{i}, type: REPOSITORY, first: {CANDIDATES_PER_STREAM}) "
            "{ nodes { ... on Repository { id databaseId nameWithOwner } } }"
            for i in range(len(searches))
        )
        data = self._query(
            f"query({declarations}) {{\n{selections}\n}}",
            {f"q{i}": query for i, (_, query) in enumerate(searches)},
        )
        candidates = []
        for i, (topic, _) in enumerate(searches):
            for node in data[f"s{i}"]["nodes"]:
                if node and node.get("databaseId"):
                    candidates.append(
                        Candidate(node["id"], node["databaseId"], node["nameWithOwner"], topic)
                    )
        return candidates

    def read(self, node_ids: list[str]) -> dict[str, Reading]:
        """Fetch current counters. Deleted or private repositories are left out."""
        readings = {}
        for start in range(0, len(node_ids), NODES_PER_REQUEST):
            data = self._query(
                "query($ids: [ID!]!) { nodes(ids: $ids) { ... on Repository {"
                + _REPOSITORY_FIELDS
                + "} } }",
                {"ids": node_ids[start : start + NODES_PER_REQUEST]},
                tolerate_missing=True,
            )
            for node in data["nodes"]:
                if node and node.get("id"):
                    try:
                        readings[node["id"]] = _reading(node)
                    except (KeyError, TypeError, ValueError, AttributeError) as error:
                        raise GitHubError(
                            f"GitHub returned a repository in an unexpected shape: {error!r}"[:200]
                        ) from error
        return readings

    def _query(
        self, query: str, variables: dict[str, Any], *, tolerate_missing: bool = False
    ) -> dict[str, Any]:
        response = self._transport(
            GRAPHQL_URL,
            body={"query": query, "variables": variables},
            headers={"Authorization": f"Bearer {self._token}"},
            timeout=80,
        )
        errors = response.get("errors") or []
        if tolerate_missing:
            errors = [error for error in errors if error.get("type") != "NOT_FOUND"]
        if errors:
            raise GitHubError("GitHub: " + str(errors[0].get("message", "unknown error"))[:200])
        if not isinstance(response.get("data"), dict):
            raise GitHubError("GitHub returned no data")
        return response["data"]


def _search_query(topic: str, today: date, max_age_days: int, stars: str) -> str:
    oldest = today - timedelta(days=max_age_days)
    newest = today - timedelta(days=MINIMUM_AGE_DAYS)
    return (
        f"topic:{topic} created:{oldest}..{newest} stars:{stars} "
        "archived:false fork:false sort:stars-desc"
    )


def plain_text(value: object, length: int) -> str:
    """One line of plain text, cut to a number of characters."""
    if not isinstance(value, str):
        return ""
    return " ".join(_UNSEEN.sub(" ", value).split())[:length].rstrip()


def _release(node: object) -> dict[str, str] | None:
    if not isinstance(node, dict):
        return None
    tag = plain_text(node.get("tagName"), TAG_LENGTH)
    published = node.get("publishedAt")
    if not tag:
        return None
    return {"tagName": tag, "publishedAt": published if isinstance(published, str) else ""}


def _reading(node: dict[str, Any]) -> Reading:
    avatar = _AVATAR_ID.search(node["owner"]["avatarUrl"])
    topics = (node.get("repositoryTopics") or {}).get("nodes") or []
    return Reading(
        node_id=node["id"],
        database_id=node["databaseId"],
        name=node["nameWithOwner"],
        stars=node["stargazerCount"],
        forks=node["forkCount"],
        is_fork=node["isFork"],
        is_archived=node["isArchived"],
        description=plain_text(node["description"], DESCRIPTION_LENGTH),
        language=(node["primaryLanguage"] or {}).get("name", ""),
        avatar_id=int(avatar.group(1)) if avatar else 0,
        created=node["createdAt"][:10],
        pushed=(node["pushedAt"] or "")[:10],
        license=(node["licenseInfo"] or {}).get("spdxId") or "",
        release=_release(node["latestRelease"]),
        topics=tuple(item["topic"]["name"] for item in topics if item),
    )
