# Changelog

Notable changes to the site, the feed and the collector.

## 4.0.0 · December 2026

### Changed

- **Sample rotation.** Projects now leave the sample by growth: when it is full, those with the fewest net stars over the last seven days make room. Before, the hundred projects from the launch day were kept permanently and every project added later was removed after 34 days, however fast it grew.
- **Observations move to a `data` branch.** The scheduled job no longer commits to `main`.
- The collector is a Python package without dependencies. It used to be a script that called the `gh` CLI and `curl`.
- The web app is split into domain logic, state and components, with tests at each level.

### Added

- **Exclusion of repositories with low-trust signals**, such as hundreds of stars without a fork. See the [methodology](docs/methodology.md#what-is-kept-out).
- **Links to any view.** View, topic, language, time window, sort order and the open project are part of the address.
- Keyboard access to the leading projects on the radar chart, and sort direction announced on table headers.
- Documentation of the [feed format](docs/feed.md), the [methodology](docs/methodology.md), the [architecture](docs/architecture.md) and the main [decisions](docs/decisions).
- CI for pull requests, including a dry run of the collector against the live APIs.
- Feed fields `seen` (when a project entered the sample) and `retired`.

### Fixed

- CSV export: a cell beginning with `=` followed by a digit was not protected against being run as a spreadsheet formula.
- Star counts in the search dialog ignored the selected language.

### Removed

- The Classic study from 2025 and its replay. It remains in the git history.
- The feed field `seed`.

## 3.0.0 · 21 December 2026

First public version: measured star growth for a sample of repositories, Hacker News links and optional X counts.
