# 3. Collector on the standard library

December 2026

## Context

The collector makes a handful of HTTPS requests, transforms JSON and writes a file. It runs unattended with a token, several times a day.

## Decision

Python with no third-party packages. HTTP goes through `urllib` behind one small function that every module receives as a parameter.

## Consequences

- No install step in the workflow and no lockfile to keep patched. Code that runs unattended with write access to the repository has no supply chain beyond the Python on the runner.
- Tests inject a fake transport instead of patching a library, so they need no network and no mocking framework.
- `urllib` is less pleasant than `requests` or `httpx`. The wrapper is about fifty lines, which is the price.
- No retries or backoff. A failed run leaves the previous feed in place and the next scheduled run tries again, which is the retry policy.

The earlier version shelled out to the `gh` CLI and `curl`. That hid the same dependency in the runner image and made the calls impossible to test.
