"""Build the frozen, deduplicated discovery dataset from GitHub Search.
Usage: python3 scripts/snapshot.py <empty-cache-directory> [YYYY-MM-DD]
A cache directory is bound to one capture date. Keep it out of the distribution.
"""
import datetime as dt
import sys
import json
from pathlib import Path
import subprocess
import time

TOPICS = ["ai-agents", "llm", "developer-tools", "react", "self-hosted", "automation"]
def capture(root, day):
    start, end = [str(day-dt.timedelta(days=i)) for i in (90, 3)]
    rows = {}
    root.mkdir(parents=True, exist_ok=True)
    stamp = root/"capture-date"
    if stamp.exists() and stamp.read_text() != str(day):
        raise ValueError("Use a separate directory for each day")
    stamp.write_text(str(day))
    for topic in TOPICS:
        path = root/(topic+".json")
        if not path.exists():
            if day != dt.datetime.now(dt.timezone.utc).date():
                raise ValueError("Fetching totals for a past day is impossible")
            q = f"topic:{topic} created:{start}..{end} archived:false fork:false stars:>=20"
            raw = subprocess.check_output(["curl", "--max-time", "40", "-fsS", "-G", "-H",
                "User-Agent: Wealthior-Radar/2.0", "https://api.github.com/search/repositories",
                "--data-urlencode", "q="+q, "--data", "sort=stars", "--data", "order=desc", "--data", "per_page=20"])
            if json.loads(raw)["incomplete_results"]:
                raise ValueError("Incomplete result from GitHub")
            path.write_bytes(raw)
            time.sleep(6.2)
        data=json.loads(path.read_text())
        assert not data["incomplete_results"] and len(data["items"])==20
        for r in data["items"]:
            created = r["created_at"][:10]
            assert start<=created<=end and not r["fork"] and not r["archived"] and r["stargazers_count"]>=20
            item = rows.setdefault(r["id"],dict(uid=r["id"],id=r["full_name"],created=created,stars=r["stargazers_count"],
                forks=r["forks_count"],lang=r["language"] or "",tags=[],terms=r["topics"],
                license=(r["license"] or {}).get("spdx_id") or "",desc=(r["description"] or "")[:260]))
            item["tags"].append(topic)
    assert len({x["id"].lower() for x in rows.values()}) == len(rows)
    return dict(asOf=str(day),rows=list(rows.values()))

if __name__=="__main__":
    dataset=capture(Path(sys.argv[1]), dt.date.fromisoformat(sys.argv[2]) if len(sys.argv)>2 else dt.datetime.now(dt.timezone.utc).date())
    path=Path(__file__).resolve().parents[1]/"public/classic"/"current.js"
    path.write_text("const CURRENT="+json.dumps(dataset,ensure_ascii=False,separators=(",",":")).replace("<", "\\u003c")+";\n")
    print(len(dataset["rows"]), "unique projects")

