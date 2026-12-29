# Methodology

What Radar measures, how projects get into the sample, and what the numbers do not tell you. The parameters named here are constants in the code; the file is given for each.

## What is measured

Four times a day (00:23, 06:23, 12:23 and 18:23 UTC, give or take GitHub's scheduling delay) the collector reads two public counters for every tracked repository: stargazers and forks. One reading of both is an **observation**.

Everything on the site is derived from observations:

| Value     | Definition                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------ |
| Net stars | Stars at the latest observation minus stars at the baseline. Unstars make it smaller and it can be negative. |
| Growth    | Net stars divided by stars at the baseline. Undefined when the baseline is zero.                             |
| Net forks | The same difference for forks.                                                                               |

Repositories are identified by GitHub's numeric ID, so a rename or a transfer does not break the series.

## Baselines and time windows

The **baseline** is the earlier observation that the latest one is compared with.

- For 24 hours, 7 days and 30 days it is the observation closest to that point in time, and only if it lies within **four hours** of it. If no observation is that close, the project has no value for the window and is shown as _pending_.
- For _Since start_ it is the oldest observation still retained for that project. Start dates differ between projects, so these values are not comparable across projects, and the comparison dialog says so when two periods do not match.

Nothing is interpolated or extrapolated. A gap in the data stays a gap. A project with a single observation has a total and no change.

History is kept for **35 days**.

### Views

- **Hidden gems** lists projects with 20 to 999 stars and a gain in the chosen window, ranked by percentage.
- **New** lists projects that entered the sample less than **72 hours** ago, ranked by the stars gained since their first observation. The feed records the arrival in `seen`, so the view does not depend on how much history is retained.
- **Community** lists projects with a Hacker News story in the last seven days.

### Last push, release and licence

These come from GitHub with every reading. The age of the last push is counted in calendar days (UTC) up to the reading, not up to the moment you look.

The filter **Ready to try** keeps projects that have a release, a licence GitHub can identify, and a push in the last **14 days**. It answers whether you could try something today. It does not say that a project is good, safe or maintained in the long run.

### Since your last visit

The browser remembers the time of the newest reading it has shown you. When a newer one is there, the page lists what happened in between: projects that entered the sample, the largest gains measured from the reading you saw, and releases of saved projects. A gain needs a reading within four hours of that time, as everywhere else. Nothing about your visits leaves the browser.

`src/domain/metrics.ts`, `src/domain/ranking.ts`, `src/domain/upkeep.ts`, `src/domain/visit.ts`, `collector/radar/retention.py`

## The sample

Radar does not track all of GitHub. It tracks up to **240** repositories in six topics: `ai-agents`, `llm`, `developer-tools`, `cli`, `self-hosted` and `automation`.

### How projects get in

Once a day, for each topic, the collector asks GitHub's search for the four repositories with the most stars in each of two groups:

- created 2 to 45 days ago, with 25 to 900 stars
- created 2 to 14 days ago, with at least 100 stars

Forks and archived repositories are excluded. A project has to carry one of the topics to be found.

It is then listed under every one of the six topics it carries on GitHub, not only the one it was found under. On the radar it sits in the sector of the most specific one, in this order: `cli`, `automation`, `self-hosted`, `developer-tools`, `llm`, `ai-agents`. If a topic is dropped from the six, its projects stay as long as they carry another one.

This favours projects that already attracted attention. A project that grows without one of these topics, or more slowly than the top four of its group, is not in the sample. Its absence says nothing about it.

`collector/radar/github.py`

### How projects leave

When the sample exceeds 240, the projects with the smallest net star gain over the last **seven days** leave first. Projects in their first seven days are exempt, because they cannot have a seven-day gain yet. No project is kept for any other reason.

A project that was rotated out is not picked up again by discovery. Repositories that were deleted, made private, archived or turned into a fork are dropped at the next run.

`collector/radar/retention.py`

### What is kept out

Stars can be bought. A ranking by star growth is only useful if the obvious cases stay out, so a repository is excluded when one of these holds:

| Signal               | Rule                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| No forks             | 100 stars or more and not a single fork                                                                                         |
| Hardly any forks     | 300 stars or more and fewer than 3 forks per 1,000 stars                                                                        |
| Search-phrase topics | Three or more topics shaped like search queries, such as `install-…`, `…-windows-11`, `…-tutorial`, `…-crack`                   |
| Made for abuse       | The description or a topic names bulk account creation or fake audiences, such as `account generator`, `follower bot`, `注册机` |

The first three rules come from repositories that had entered the sample in December 2026: pages named after commercial video software, created on the same day, with close to 400 stars each and not one fork.

The fourth rule is about purpose, not about stars. It goes by the project's own words and only by phrases that hardly mean anything else.

The rules are deliberately few, so that anyone can check why a repository is missing. They can exclude a legitimate project; that costs one entry in a sample. They also do not catch purchased stars on a repository that has real forks.

The site lists what was left out under **Left out**, with the rule, the counters and the day of the check. The daily search is the only place where such a repository is checked again. An entry disappears when the rules no longer apply to it, or 14 days after it was last found. The names are not links, because some of these pages exist to lead visitors to a download somewhere else.

`collector/radar/quality.py`, `collector/radar/retention.py`

## Hacker News

On each run the collector fetches up to 1,000 of the most recent Hacker News stories from the last seven days whose URL contains `github.com`, through the [HN Search API](https://hn.algolia.com/api), and attaches those that link to a tracked repository.

Only direct links count. A story that links to a project's website, or a mention in a comment, is not found. If the service is unreachable, the previous stories are kept and the displayed timestamp does not advance.

`collector/radar/hackernews.py`

## X

Radar itself has no data from X. Counts appear only if you import them with the [X client](../x-client/radar_x.py): posts that contain a link to the repository, without reposts, for the seven complete UTC days before the run. Mentions without a link are not counted. A project without imported counts shows nothing, which is different from zero.

## Feeds

`feeds/new.xml` and one feed per topic list the projects that entered the sample in the last 14 days, 50 at most, with the counters they had when they entered.

`feeds/weekly.xml` has one entry about the last full week, Monday to Monday in UTC: the ten largest gains and up to three projects of 20 to 999 stars with the highest growth. All projects are measured between the same two readings, the ones closest to the two Mondays and at most a day away. The entry names both times, so a missed run is visible. A project without both readings is not ranked. The feed holds only the latest week, because projects that have left the sample since would be missing from a ranking of older ones.

`src/domain/atom.ts`

## Watchlist and GitHub search

The search and manual checks happen in your browser and go directly to GitHub's public REST API.

A saved project keeps the counters from the moment you saved it. While it is in the sample, every new reading is added when you open the site. For the others, _Check GitHub now_ reads the current counters and shows the difference. If the repository under that name is no longer the same one (a different ID), no comparison is made.

The search returns up to 50 public repositories created 3 to 90 days ago with at least 20 stars, ordered by stars. They have a single observation and therefore no change until you save them and check again.

## What the numbers cannot tell you

- **Stars are attention.** They do not show that software is used, maintained, secure or good.
- **The sample is a sample.** Rankings are positions within it, not on GitHub.
- **Short windows are noisy.** A launch post produces a spike. Look at the history before reading a trend into one day.
- **Descriptions are the authors' words**, shown unedited.

## Failure behaviour

A run is abandoned, and the previous feed stays published, when GitHub returns errors or fewer than 85 % of the expected repositories. The web app validates the feed on load and rejects it as a whole if anything is malformed. The timestamp on the site is the time of the last successful collection; after 36 hours without one, its label changes from _Updated_ to _Snapshot_.
