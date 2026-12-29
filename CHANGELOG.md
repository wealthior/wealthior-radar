# Changelog

Notable changes to the site, the feed and the collector.

## 4.3.0 · December 2026

### Added

- **Left out.** A list of the repositories the rules kept out of the ranking, each with the reason, its stars and forks, and the day it was checked. It opens from the foot of the page and from the methodology, and has its own address: `#show=left-out`. The names are deliberately not links. Until now the reasons were only in the log of the workflow run.
- `excluded` in the feed, with the same entries for people who use the data.

## 4.2.2 · December 2026

### Fixed

- The radar is no longer stretched when only the height of the stage changes, for example when a phone hides its address bar.
- A long search term without spaces no longer widens the page on a phone. It is cut short in its tag.
- On touch screens every control takes a tap on at least 40 px: the time of the reading, the column heads, the links in the foot and in the side panel.
- The loading screen has the colours of the page. It used to flash blue before the dark page appeared.
- Without JavaScript the page says so and links to the data. The loading screen used to cover that note for ever.
- A feed that does not arrive within 20 seconds ends in the message with the reload button.
- “1 project” and “1 comment” instead of “1 projects” and “1 comments”.
- At 320 px the periods stay on one line.

### Changed

- Descriptions and release names are shown as one plain line. Control characters and the marks that reorder text from right to left are removed, in the collector and again in the app, and a release name is cut at 80 characters.
- Links to a project read `#project=owner/name`. The escaped form still opens.
- The stage stops painting while it is scrolled out of sight.
- The CSV export also neutralises cells that start like a number but are a formula.
- Imported X counts are checked again when they are read back from browser storage.
- The collector leaves out Hacker News entries it cannot place instead of dropping all of them, and stops with one line instead of a traceback when GitHub answers in an unexpected shape.

## 4.2.1 · December 2026

### Added

- Forms for reporting wrong data and bugs.

### Fixed

- The mountain view stays when the topic, the period, a filter or the size of the window changes. It used to flash back to the radar each time.
- Saving a project or sorting the table no longer replays the change of view.
- Names on the summits no longer cover each other or leave the stage, and are only shortened where there is no room.
- With a topic chosen, all of its projects carry its colour.
- The keyboard skips the cards of the radar while the mountains are shown.
- When a topic has no projects, the list of topics is aligned again, and the page no longer scrolls sideways on a phone.

## 4.2.0 · December 2026

### Added

- **Subscribe.** Atom feeds for the week on GitHub, for all new projects, and for new projects by topic. No account, no email address.
- **Since your last visit.** One line at the top says what is new since you were last here and unfolds into new projects, the largest gains and releases on your watchlist. The time of the visit stays in the browser.
- **Release feeds.** A link to a project's release feed on GitHub, and an OPML file with those of the whole watchlist.
- Last push, release and licence in the table and in the inspector. The table can be sorted by last push.
- **Ready to try**, a filter for projects with a release, a recognised licence and a push in the last 14 days.

### Changed

- **CLI replaces React** as a topic. The other five say what a project is for; React only said what it is built with. Projects from the React topic stay if they carry one of the six.
- A project is listed under every topic it carries on GitHub, not only the one it was found under, and sits in the sector of the most specific one.
- Saved projects follow the feed. Until now each one had to be checked by hand.
- Tools that describe themselves as made for bulk account creation or fake audiences are kept out of the sample.

### Fixed

- On a phone, the name in the project panel keeps a line of its own and the header of the change column is no longer cut off in German.
- The help text still described the earlier radar with columns and a disc that could be turned. It now explains the dots.
- The help text and the README called excluded stars evidently not organic. They now say what the rules can show: a pattern, not proof.
- Labels are no longer capitalised in the middle of an English sentence.
- On phones and tablets, the search button and the two view buttons have a name for screen readers.

## 4.1.0 · December 2026

### Added

- **The news first.** Every view opens with one sentence about its leader, such as "freefall leads with +1,669 stars in 24 hours".
- **Two views of the ranking.** The radar, and a mountain range where every summit is a project and its height the value. The leaders travel from their place on the dial to their summit when the view changes. The choice is remembered.
- **An inspector.** One place under the stage shows the chosen project: what it is, its value, a link to GitHub, save, and steps to the project before and after it in the ranking. The arrow keys step too.
- **A topic fans out.** Choosing a topic spreads its projects over the whole dial, so dense sectors become readable. Topics are a list beside the dial, or tabs where the screen is narrow.
- **New**, a view of the projects that entered the sample in the last 72 hours, ranked by the stars gained since.
- A project opens in a panel beside the page instead of covering it. Compare, share and the X import lead back to the project they were opened from.
- On phones and tablets the views sit in a bar at the foot of the screen, the dial uses the full width, and the leaders carry their place as a number that matches the list below.
- A first visit follows the browser's language.
- Link to the feed in the footer.

### Changed

- New look: one dark surface system, solid fields instead of outlines, topic colours as full fields, ember for figures, Schibsted Grotesk throughout, the Wealthior Labs mark, and an icon set of its own. The app has no runtime dependency besides React any more.
- The dial is a field of points that the beam lights up as it passes. Dots keep their identity and move to their new place when the topic or period changes.
- The share image follows the same look.
- The table keeps stars and net stars on a phone and drops the community columns on a tablet, instead of scrolling sideways.
- The radar gives values below ten a scale of their own.
- The X import moved to the head of the table, next to the column it fills.

### Removed

- The light theme. One theme, done properly, instead of two.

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
