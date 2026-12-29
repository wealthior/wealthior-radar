# 5. Exclude repositories with low-trust signals

December 2026

## Context

Two days after launch the sample contained three repositories named after commercial video software. Each had been created on the same day, had close to 400 stars, no forks, and topics such as `install-…-v5` and `…-windows-11`. They had entered through the ordinary discovery search, which looks for young repositories with many stars. That is exactly what purchased stars produce.

A list that ranks by star growth and links to such pages is not only wrong. It sends people to them.

## Decision

Before a repository is added or updated, the collector checks a few public signals and leaves it out if one applies. The rules and thresholds are in [the methodology](../methodology.md#what-is-kept-out) and in `collector/radar/quality.py`.

They are kept simple on purpose: counts and patterns that anyone can verify on the repository page. No scoring model, no hidden list.

## Consequences

- The cases seen so far are caught, along with a handful of repositories that have hundreds of stars and one or no fork.
- A real project can be excluded. It loses a place in a sample of 240, nothing else. If that happens often, the thresholds are in one file.
- Purchased stars on a repository that also has genuine activity are not detected. The site says that stars are a signal of attention and not more.
- Every exclusion is logged with its reason in the workflow run, so the effect of the rules can be reviewed.
- A fourth rule followed in version 4.2, after a template for mass registration reached the top 15. It goes by the project's own words, because its numbers looked ordinary.
- Since version 4.3 the site shows the exclusions with their reasons, after a reader asked for them. They are shown without links, and as a pattern rather than a verdict.
- There is no manual blocklist. If one becomes necessary, it should be a file in the repository with a reason per entry.
