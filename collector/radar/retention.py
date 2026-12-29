"""How long observations and projects stay in the feed."""

from __future__ import annotations

from .model import Exclusion, Observation, Project

DAY = 86_400

HISTORY_DAYS = 35
CAPACITY = 240

# A project needs a few readings before its growth says anything.
GRACE_DAYS = 7
MOMENTUM_DAYS = 7

# Discovery only returns repositories younger than 45 days, so a retired
# project cannot come back after that and its entry can be forgotten.
RETIRED_MEMORY_DAYS = 46

# A repository that was left out is only checked again when discovery finds it.
# After this long without a check, its entry says too little about today.
EXCLUDED_MEMORY_DAYS = 14
EXCLUDED_CAPACITY = 100


def record(history: list[Observation], now: int, stars: int, forks: int) -> list[Observation]:
    """Append an observation and drop those older than the history window.

    Gaps are kept as gaps. Nothing is interpolated.
    """
    if history and now <= history[-1][0]:
        raise ValueError("The clock is behind the latest observation")
    recent = [point for point in history if now - point[0] < HISTORY_DAYS * DAY]
    return [*recent, (now, stars, forks)]


def momentum(project: Project, now: int) -> int:
    """Net stars gained over the momentum window, or since the first reading."""
    start = now - MOMENTUM_DAYS * DAY
    baseline = next((point for point in project.history if point[0] >= start), project.history[-1])
    return project.stars - baseline[1]


def rotate(
    projects: list[Project], now: int, capacity: int = CAPACITY
) -> tuple[list[Project], list[Project]]:
    """Split projects into those that stay and those that make room.

    When the sample is full, the projects with the least recent growth leave
    first. Projects in their first days are safe, because they cannot have
    momentum yet. No project is exempt for any other reason.
    """
    if len(projects) <= capacity:
        return projects, []
    in_grace = [p for p in projects if now - p.first_seen < GRACE_DAYS * DAY]
    established = [p for p in projects if now - p.first_seen >= GRACE_DAYS * DAY]
    established.sort(key=lambda p: (-momentum(p, now), p.first_seen, p.database_id))
    room = max(0, capacity - len(in_grace))
    return [*in_grace, *established[:room]], established[room:]


def forget_old_retirements(retired: dict[int, int], now: int) -> dict[int, int]:
    return {uid: at for uid, at in retired.items() if now - at < RETIRED_MEMORY_DAYS * DAY}


def remember_exclusions(
    earlier: list[Exclusion], current: list[Exclusion], checked: set[int], now: int
) -> list[Exclusion]:
    """Merge the exclusions of this run into the earlier ones, the latest check first.

    ``checked`` holds the IDs of all repositories that were read in this run. An
    earlier entry among them is either in ``current`` again or no longer applies.
    """
    kept = [
        entry
        for entry in earlier
        if entry.database_id not in checked and now - entry.checked_at < EXCLUDED_MEMORY_DAYS * DAY
    ]
    merged = sorted([*current, *kept], key=lambda e: (-e.checked_at, -e.stars, e.database_id))
    return merged[:EXCLUDED_CAPACITY]
