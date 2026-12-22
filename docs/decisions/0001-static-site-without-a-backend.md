# 1. Static site without a backend

December 2026

## Context

Radar shows numbers that change four times a day, to anonymous visitors, with no per-user data on our side. The obvious build would be an API with a database and a frontend that queries it.

## Decision

A scheduled job writes one JSON file. The site is static files that read it. Per-visitor data, such as the watchlist, stays in the visitor's browser.

## Consequences

- Nothing to operate: no server, no database, no secrets at runtime, no cost that grows with traffic.
- The whole dataset travels to every visitor. At 240 projects and 35 days of history that is below one megabyte before compression. The sample size and the retention period are bounded partly for this reason.
- No server-side search or queries. Filtering and ranking happen in the browser, which is fine at this size and would not be at a hundred times it.
- Anything that needs a secret per user cannot be offered by the site. See [decision 4](0004-x-counts-stay-with-the-visitor.md).
- Data is at most six hours old. For star counts that is fresh enough.

If the sample had to grow by an order of magnitude, the first step would be to split the feed into a summary and per-project history files, not to add a server.
