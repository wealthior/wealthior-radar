# 4. X counts stay with the visitor

December 2026

## Context

How often a repository is linked on X is a useful second signal next to stars. The X API charges per request and needs a bearer token. A static site has no place to keep one ([decision 1](0001-static-site-without-a-backend.md)).

Options considered:

- **Our token in the scheduled job.** A recurring cost that grows with the sample, and a secret in the pipeline, for one secondary signal.
- **A token field on the site.** The site would handle a credential in the browser, in reach of every script on the page and of whatever extension the visitor runs.
- **A proxy that holds visitors' tokens.** A backend whose only job is to keep other people's secrets.
- **Leave it to the visitor.**

## Decision

The site never sees a token. People who have X API access run `x-client/radar_x.py` on their own machine. It asks for the token at a hidden prompt, sends it only to `api.x.com`, and writes a CSV with repository names, dates and counts. The site imports that file and keeps the counts in the browser.

Everyone else gets a link that opens the equivalent search on x.com.

## Consequences

- No credential ever reaches the site, its hosting or its repository. A test fails if the web app's source references the X API.
- The feature takes several manual steps and a terminal. Few people will use it. That is accepted.
- The CSV is untrusted input even though it comes from the visitor. The import rejects the whole file on any irregularity, because a partly imported week would look like a real, lower number.
- Counts from different visitors are not comparable and are not shared.
