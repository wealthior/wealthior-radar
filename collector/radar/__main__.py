"""Command line entry point: ``python -m radar --feed public/feed.json``."""

from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

from .collect import IncompleteRun, collect
from .github import GitHub, GitHubError
from .hackernews import recent_stories
from .http import HttpError
from .model import FeedError, load_feed, save_feed


def main(arguments: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="radar", description=__doc__)
    parser.add_argument("--feed", type=Path, default=Path("public/feed.json"))
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="query the live services and report, but leave the feed file untouched",
    )
    options = parser.parse_args(arguments)
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN") or ""
    try:
        feed = load_feed(options.feed)
        next_feed, report = collect(feed, GitHub(token), recent_stories, int(time.time()))
    except (GitHubError, HttpError, IncompleteRun, FeedError, ValueError) as error:
        # ValueError covers a feed file that is not JSON and a clock behind the last reading.
        # The previous feed stays in place. A later run picks up from there.
        print(f"No new feed: {error}", file=sys.stderr)
        return 1
    print("\n".join(report.lines(next_feed)))
    if not options.dry_run:
        save_feed(next_feed, options.feed)
    return 0


if __name__ == "__main__":
    sys.exit(main())
