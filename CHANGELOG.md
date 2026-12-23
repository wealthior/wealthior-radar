# Changelog

Notable changes to the site, the feed and the collector.

## 4.1.0 · December 2026

### Added

- **The news first.** Every view opens with one sentence about its leader, such as "freefall leads with +1,669 stars in 24 hours", with the ranking from second place below it.
- **New**, a view of the projects that entered the sample in the last 72 hours, ranked by the stars gained since.
- **The radar is an object.** A disc on an ultramarine stage carries a column for every project: the taller, the larger the value. It turns the leader to the front, leans towards the pointer, can be dragged around, and a sweep lights the columns it passes. The first three carry a flag. A click on a topic at the rim narrows the page to it.
- A project opens in a panel beside the page instead of covering it. Compare, share and the X import lead back to the project they were opened from.
- On phones and tablets the views sit in a bar at the foot of the screen, and topics are chosen from a menu.
- A first visit follows the browser's language.
- Link to the feed in the footer.

### Changed

- New look: paper, ultramarine and night surfaces, Schibsted Grotesk and JetBrains Mono, the Wealthior Labs mark, and an icon set of its own. The bright theme is the default. The app has no runtime dependency besides React any more.
- The share image follows the same look.
- The table keeps stars and net stars on a phone and drops the community columns on a tablet, instead of scrolling sideways.
- The radar gives values below ten a scale of their own, and labels the centre as zero for totals.
- The X import moved to the head of the table, next to the column it fills.

### Fixed

- The search field takes the cursor when the search opens with the keyboard shortcut.
- The shortcut is labelled for the keyboard in use.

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
