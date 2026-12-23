#!/usr/bin/env python3
"""Wealthior Radar. Local X Counts collector, Python 3.10+, standard library only.
Usage: python3 radar_x.py owner/repo [owner/other]
Append --plan to inspect the URLs without making any requests.
The bearer token is requested interactively. Never put it on the command line.
"""

import csv
import json
import re
import sys
import warnings
from datetime import datetime, timedelta, timezone
from getpass import GetPassWarning, getpass
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

DAY = timedelta(days=1)
ENDPOINT = "https://api.x.com/2/tweets/counts/all"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def epoch(raw):
    value = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    if value.tzinfo is None:
        raise ValueError("Timezone required")
    value = value.astimezone(timezone.utc)
    if any([value.hour, value.minute, value.second, value.microsecond]):
        raise ValueError("Expected UTC midnight")
    return value.date()


def counts(body, stop):
    meta = body.get("meta", {})
    if body.get("errors") or meta.get("next_token"):
        raise ValueError("Incomplete response")
    result = {}
    for row in body.get("data", []):
        day = epoch(row["start"])
        count = row.get("tweet_count", row.get("post_count"))
        if day in result or epoch(row["end"]) != day + DAY or type(count) is not int or count < 0:
            raise ValueError("Bad bucket")
        if row.get("post_count", count) != count:
            raise ValueError("Conflicting counts")
        result[day] = count
    totals = [meta[k] for k in ("total_tweet_count", "total_post_count") if k in meta]
    if any(type(n) is not int or n != sum(result.values()) for n in totals):
        raise ValueError("Bad total")
    days = [stop - k * DAY for k in range(7, 0, -1)]
    if not result and totals and totals[0] == 0:
        return dict.fromkeys(days, 0)
    if sorted(result) != days:
        raise ValueError("Missing dates")
    return result


def plan(names, stop):
    if not 1 <= len(names) <= 12 or len(set(n.lower() for n in names)) != len(names):
        raise ValueError("Select 1 to 12 different repositories")
    jobs = {}
    for name in names:
        if not re.fullmatch(r"[a-zA-Z0-9-]{1,39}/[A-Za-z0-9._-]{1,100}", name) or name.split("/")[
            1
        ] in (".", ".."):
            raise ValueError("Invalid repository")
        jobs[name] = (
            ENDPOINT
            + "?"
            + urlencode(
                {
                    "query": f'url:"https://github.com/{name}" -is:retweet',
                    "start_time": (stop - 7 * DAY).isoformat() + "T00:00:00Z",
                    "end_time": stop.isoformat() + "T00:00:00Z",
                    "granularity": "day",
                }
            )
        )
    return jobs


def main(args):
    when = datetime.now(timezone.utc)
    names = [a for a in args if a != "--plan"]
    if not names:
        names = input("Repository names separated by spaces, e.g. owner/repo\n> ").split()
    jobs = plan(names, when.date())
    print(
        f"{len(jobs)} X request(s), estimated USD {len(jobs) * 0.01:.2f} at $0.01 each. "
        "Check X pricing first."
    )
    for name, url in jobs.items():
        print(name, url)
    if "--plan" in args:
        return
    if not sys.stdin.isatty() or input("Type START to use your own X credits: ").strip() != "START":
        return
    warnings.simplefilter("error", GetPassWarning)
    token = getpass("Your X app-only bearer token (hidden): ").strip()
    if not token or not token.isascii() or any(c.isspace() for c in token):
        raise ValueError("Invalid token")
    # Never redirect. Only api.x.com may receive the header. No retry on error.
    opener = build_opener(NoRedirect())
    file = Path("Radar-X-" + when.strftime("%Y%m%dT%H%M%SZ") + ".csv")
    with file.open("x", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["repo", "date", "posts"])
        print("Import this CSV in Radar. Completed projects survive an interruption:", file)
        for name, url in jobs.items():
            req = Request(url, headers={"Authorization": "Bearer " + token}, method="GET")
            with opener.open(req, timeout=25) as resp:
                if resp.status != 200:
                    raise ValueError("X error")
                days = counts(json.loads(resp.read(500000)), when.date())
            for day, total in sorted(days.items()):
                writer.writerow([name, day.isoformat(), total])
            stream.flush()
            print(name, "OK")
    print("Done. The file contains names, dates and counts only.")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except HTTPError as exc:
        sys.exit(f"Stopped. X returned HTTP {exc.code}. Check app-only access, balance and limits.")
    except (Exception, KeyboardInterrupt):
        sys.exit("Stopped. Check the command, permissions and response completeness. No retries.")
