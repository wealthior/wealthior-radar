# 2. Observations on a data branch

December 2026

## Context

The collector needs the previous feed to append to, so the feed has to be stored somewhere between runs. The first version committed it to `main`. Four runs a day meant four bot commits a day between the real changes: about 120 a month.

Options considered:

- **Keep committing to `main`.** Simple, but the history becomes unreadable.
- **Workflow cache or artifacts.** No commits, but caches are evicted and artifacts expire. Losing the history would reset every growth figure.
- **External storage.** Durable, but adds an account, a secret and a dependency for one small file.
- **A separate branch.**

## Decision

Observations are committed to a `data` branch that contains only `feed.json`. The workflow reads the file from there, and writes the next version with git plumbing, without checking the branch out.

## Consequences

- `main` contains only changes made by people.
- The history of the data is public, versioned and can be diffed, with no extra infrastructure.
- The push is not forced. Overlapping runs cannot overwrite each other; the later one fails.
- The branch grows by one commit per run. Git stores the versions as deltas, so growth is slow, and the branch can be squashed without affecting the site if it ever matters.
- The deployed site needs the workflow to combine code from `main` with data from `data`. A checkout of `main` alone has only the sample feed.
