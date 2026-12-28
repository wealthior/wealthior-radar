"""Hacker News stories that link straight to a GitHub repository."""

from __future__ import annotations

from urllib.parse import urlencode, urlsplit

from .http import Transport, request_json
from .model import Story
from .retention import DAY

SEARCH_URL = "https://hn.algolia.com/api/v1/search_by_date"
LOOKBACK_DAYS = 7
MAX_STORIES = 1000


def repository_from_url(url: str) -> str:
    """Return ``owner/name`` in lower case for a github.com URL, else an empty string."""
    try:
        parts = urlsplit(url)
    except ValueError:
        return ""
    if parts.scheme not in ("http", "https") or parts.hostname not in (
        "github.com",
        "www.github.com",
    ):
        return ""
    segments = parts.path.strip("/").split("/")
    if len(segments) < 2 or not segments[0] or not segments[1]:
        return ""
    return f"{segments[0]}/{segments[1].removesuffix('.git')}".lower()


def recent_stories(now: int, transport: Transport = request_json) -> dict[str, list[Story]]:
    """Group the stories of the last week by the repository they link to."""
    query = urlencode(
        {
            "tags": "story",
            "query": "github.com",
            "restrictSearchableAttributes": "url",
            "hitsPerPage": MAX_STORIES,
            "numericFilters": f"created_at_i>{now - LOOKBACK_DAYS * DAY}",
        }
    )
    response = transport(f"{SEARCH_URL}?{query}", timeout=25)
    stories: dict[str, list[Story]] = {}
    for hit in response["hits"]:
        if not isinstance(hit, dict):
            continue
        url = hit.get("url")
        repository = repository_from_url(url) if isinstance(url, str) else ""
        story_id = str(hit.get("objectID", ""))
        time = hit.get("created_at_i")
        # A story without a time cannot be placed, so it is left out like one without a link.
        numbered = story_id.isascii() and story_id.isdigit()
        if not repository or not numbered or not _is_count(time):
            continue
        stories.setdefault(repository, []).append(
            Story(
                id=story_id,
                points=_count(hit.get("points")),
                comments=_count(hit.get("num_comments")),
                time=time,
            )
        )
    return stories


def _is_count(value: object) -> bool:
    return type(value) is int and value >= 0


def _count(value: object) -> int:
    """A counter as the feed wants it. Anything that is not a whole number counts as zero."""
    return value if _is_count(value) else 0  # type: ignore[return-value]
