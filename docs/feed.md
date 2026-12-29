# The feed

Everything the site shows comes from one file:

```
https://wealthior.github.io/wealthior-radar/feed.json
```

It is refreshed every six hours and can be fetched from any origin. You are welcome to build on it. Please cache it; there is nothing new more often than that.

Every past version is a commit on the [`data` branch](https://github.com/wealthior/wealthior-radar/commits/data).

## Format

The keys are short because every visitor downloads the file.

```jsonc
{
  "version": 3,
  "stamp": 1797964101, // time of this observation, Unix seconds
  "discovery": 1797964090, // when new candidates were last searched for
  "hnAt": 1797964101, // when Hacker News was last read, or null
  "retired": [[123456, 1797000000]], // [repository ID, time] of projects rotated out
  "excluded": [
    {
      "uid": 456789, // repository ID
      "name": "owner/repository",
      "at": 1797964101, // when it was last checked; the counters are from then
      "stars": 394,
      "forks": 0,
      "why": [
        ["no-forks", ""],
        ["search-topics", "install-acme-v5, acme-windows-11, acme-tutorial"]
      ] // [rule, what triggered it]
    }
  ],
  "rows": [
    {
      "nid": "R_kgDO…", // GitHub GraphQL node ID
      "uid": 987654321, // GitHub numeric repository ID, stable across renames
      "name": "owner/repository",
      "tags": ["self-hosted", "llm"], // the followed topics it carries, most specific first
      "seen": 1797700000, // when it entered the sample
      "language": "Rust", // primary language, may be empty
      "avatar": 4711, // numeric ID in the owner's avatar URL, 0 if unknown
      "created": "2026-12-02",
      "pushed": "2026-12-22", // last push, may be empty
      "license": "MIT", // SPDX ID, "NOASSERTION" or empty
      "release": { "tagName": "v1.2.0", "publishedAt": "2026-12-20T09:00:00Z" }, // or null
      "description": "…", // the author's text as one plain line, cut at 260 characters
      "history": [
        [1797700000, 1200, 85], // [Unix seconds, stars, forks], oldest first
        [1797721600, 1260, 88]
      ],
      "hn": [{ "id": "43812345", "points": 212, "comments": 64, "time": 1797650000 }]
    }
  ]
}
```

## Atom feeds

| File                    | Entries                                                     |
| ----------------------- | ----------------------------------------------------------- |
| `feeds/weekly.xml`      | One about the last full week, from Monday                   |
| `feeds/new.xml`         | One per project that entered the sample in the last 14 days |
| `feeds/new-<topic>.xml` | The same for one topic, for example `feeds/new-llm.xml`     |

They are written from `feed.json` when the site is built. Entry IDs are stable, so a reader shows each entry once.

## Guarantees

- `rows` is sorted by `uid` and contains each repository once.
- `history` is in strictly increasing time order, holds at most 35 days and is never empty. Its last entry has the time `stamp`.
- All counters are non-negative integers. Times are Unix seconds in UTC.
- Until version 4.1 of the project, `tags` held only the topics a repository was found under, and `react` was one of them.
- `excluded` holds repositories that a rule left out in the last 14 days, at most 100, the latest check first. The rules are `no-forks`, `few-forks`, `search-topics` and `abuse`; more may follow. It was added in version 4.3 of the project. An entry is a pattern, not proof of anything: please do not present it as more.
- `seen` and `retired` were added in version 4.0 of the project and may be missing in older commits on the `data` branch.

A field may be added without changing `version`. Removing or redefining one increments it. The web app refuses versions it does not know.

## Reading it

Net stars over a period is the difference between two `history` entries. The site only reports a 24-hour, 7-day or 30-day value when an entry lies within four hours of the start of the period; you may want the same rule. See the [methodology](methodology.md) for how projects enter and leave the sample before drawing conclusions from who is listed.

`description` and `name` are third-party text. Escape them.
