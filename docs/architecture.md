# Architecture

Radar is a static site with a scheduled data pipeline. This page explains the parts, how data moves between them and where the boundaries are. The reasons behind the larger choices are in the [decision records](decisions).

## Overview

```mermaid
flowchart TB
  subgraph sources [Public sources]
    graphql[(GitHub GraphQL API)]
    hn[(Hacker News Search API)]
  end

  subgraph actions [GitHub Actions: Publish workflow]
    restore[Restore feed.json<br/>from the data branch] --> collect[Collector]
    collect --> validate[Tests decode the new feed]
    validate --> build[Vite build]
    build --> record[Commit feed.json<br/>to the data branch]
  end

  graphql --> collect
  hn --> collect
  record --> deploy[GitHub Pages]

  subgraph browser [Visitor's browser]
    app[Web app]
    storage[(IndexedDB and<br/>localStorage)]
    app <--> storage
  end

  deploy -->|static files and feed.json| app
  app -.->|search, watchlist checks| rest[(GitHub REST API)]
```

Three things follow from this shape:

- **Nothing runs on request.** A visit is a download of static files. There is no server to scale, patch or pay for, and nothing to take down.
- **No credentials near the visitor.** The only secret is the workflow's own short-lived token, used to read public data. The browser makes anonymous calls only.
- **The feed is the contract.** The collector and the web app share one file and no code. Either side can be replaced as long as the file keeps its shape.

## The collector

`collector/radar/`, Python 3.11 or later, standard library only.

| Module          | Responsibility                                                           |
| --------------- | ------------------------------------------------------------------------ |
| `http.py`       | One JSON-over-HTTPS function. Refuses redirects and oversized responses. |
| `github.py`     | Discovery searches and counter readings through GraphQL.                 |
| `hackernews.py` | Stories that link to a repository.                                       |
| `quality.py`    | Signals that a star count is not organic.                                |
| `retention.py`  | How long observations and projects stay.                                 |
| `model.py`      | The feed as dataclasses, and its JSON form.                              |
| `collect.py`    | One run, composed from the above. No I/O of its own.                     |
| `__main__.py`   | Command line, environment, exit code.                                    |

`collect()` takes the previous feed, a GitHub client, a source of stories and the current time, and returns the next feed with a report of what changed. It does not read the clock, the environment or the disk, so a whole run can be tested with fakes in milliseconds.

A run is all or nothing. If GitHub answers with errors or with fewer than 85 % of the expected repositories, the run exits non-zero and the previous feed stays published. A Hacker News outage does not fail the run; the previous stories are kept with their old timestamp. The file is written to a temporary name and renamed, so a crash cannot leave half a feed.

## The Publish workflow

`.github/workflows/publish.yml`

| Trigger                   | What happens                                  |
| ------------------------- | --------------------------------------------- |
| Schedule, every six hours | Restore, collect, test, build, record, deploy |
| Manual run                | The same                                      |
| Push to `main`            | Restore, test, build, deploy. No collection.  |

Observations are committed to a `data` branch that contains only `feed.json`. The step that records them builds the commit with git plumbing (`hash-object`, `mktree`, `commit-tree`) and pushes it without force. `main` is never written to by automation, and if two runs overlap, the later push fails instead of overwriting the earlier one.

The order matters: the feed is only recorded after the web app's tests have decoded it and the build has succeeded. A feed the app cannot read never becomes the starting point of the next run.

`public/feed.json` in the repository is a sample. It lets the app run locally without credentials, and it is the starting point for a fresh installation before the `data` branch exists.

## The web app

`src/`, React 19 and TypeScript, built with Vite. No router, no state library, no component library.

```
src/
  domain/       Pure functions and types. No React, no browser APIs.
  state/        Reducer for the screen, hooks for persisted data.
  services/     Browser storage and the GitHub REST API.
  i18n/         Message catalogues and number and date formatting.
  components/   Markup. Dialog contents under dialogs/, the chart under radar/.
  styles/       Plain CSS: tokens, base, layout, radar, dialog.
  App.tsx       Wires state to components.
  main.tsx      Loads the feed and mounts the app.
```

Dependencies point one way: components use state and domain, state uses services and domain, domain uses nothing.

### Data in the browser

```mermaid
flowchart LR
  feed[feed.json] --> decode[decodeFeed]
  stored[(Watchlist)] --> decodeP[decodeProject]
  rest[GitHub REST] --> decodeP
  decode --> projects[Project]
  decodeP --> projects
  projects --> select[select<br/>measure, filter, rank]
  state[RadarState] --> select
  select --> ui[Components]
  state <--> url[URL fragment]
```

- **Everything from outside is decoded once.** `domain/feed.ts` turns untyped JSON into `Project` values or throws. The feed, the watchlist in storage and GitHub's REST responses all pass through it. Past that point the code works with typed values and does not re-check them.
- **Derived data is not stored.** `domain/selection.ts` computes what a view shows from the projects and the screen state on each change. With a few hundred projects that is cheap, and there is no second copy of the data that could go stale.
- **The screen state is one reducer.** `state/radarState.ts` holds the view, filters, time window, sort order, page and open dialog. `toFragment` and `fromFragment` map it to the URL fragment and back, so every view can be linked to. Unknown or hostile fragment values fall back to defaults.
- **Persistence is isolated.** The watchlist lives in IndexedDB, with localStorage as a fallback, behind `useWatchlist`. If neither works, the app keeps the list for the session and says so.

### The radar

The radar is drawn as an object: a disc seen at an angle, with a column for every project.

- `components/radar/layout.ts` decides where a project stands on the disc. Distance from the centre is the metric on a logarithmic scale, the sector is the topic, the thickness is the total star count. The angle inside a sector has no meaning. It is derived from the repository ID, so a project appears in the same place on every visit, and adjusted until projects stop overlapping.
- `components/radar/scene.ts` turns the disc into a scene: a parallel projection, a column per project whose height is close to proportional to the value, the drawing order from back to front, and the test for which column is under the pointer.
- `components/radar/RadarScene.tsx` paints the scene on a canvas each frame: the disc with its scale as bands of two tones, the sweep, the columns with their shadows. It turns the leader to the front, sways a little, leans towards the pointer and can be dragged around.

Distance is logarithmic so the many small values spread out; height is close to proportional so the few large ones stand out. Both show the same number.

There is no 3D library. A parallel projection of a disc and upright columns is a few lines of trigonometry, and painting back to front needs no depth buffer.

The first three projects carry a flag, an HTML button the scene moves with the disc. Topic names around the rim are buttons too, and narrow the page to their topic.

### Look

The interface uses three surfaces: paper for the page and for figures that are read, ultramarine for the stage that carries the radar, and night for the dark theme and the leader's flag. `styles/tokens.css` names the colours by role. The `.paper` class switches those roles for everything inside it, so a button or a field needs no second set of rules to sit on paper. Surfaces are told apart by fills rather than by lines.

Icons are a small set of paths in `components/ui/icons.tsx`, drawn on one grid with one stroke weight. Text is set in Schibsted Grotesk and figures in JetBrains Mono, both served from the site. Glyphs the font files do not carry, such as arrows and stars, are drawn as icons so they look the same on every system.

### Accessibility

The results table is the accessible form of the data: every project is a row with a real button, and sortable headers announce their direction. On the radar, the flagged leaders and the topic names are buttons and work with the keyboard; the remaining columns are pointer targets only. Dialogs use the native `<dialog>` element, which brings the focus trap and Escape handling. Under `prefers-reduced-motion` the radar stands still: no sweep, no sway, no rise, and figures do not count up.

## Security and privacy

- A content security policy in the built page allows scripts and styles from the site itself only, images from the site and GitHub's avatar host, and requests to the site and `api.github.com`.
- The site sets no cookies and loads no third-party scripts. Avatars are images from `avatars.githubusercontent.com`, requested without a referrer.
- Browser requests to GitHub are sent without credentials and refuse redirects.
- Repository names from any source must match a strict pattern before they are used in a URL. Descriptions are rendered as text.
- The CSV export quotes every cell and neutralises cells that a spreadsheet would run as a formula.
- The X client is the only code that touches a secret. It runs on the visitor's machine, reads the token from a hidden prompt, sends it to one fixed host, refuses redirects and never writes it to disk. A test fails if the web app's source ever references the X API.
- Workflows pin actions to commit hashes, start with no permissions and grant each job only what it needs.

## Testing

| Layer     | Tool                    | What is covered                                                                            |
| --------- | ----------------------- | ------------------------------------------------------------------------------------------ |
| Domain    | Vitest                  | Baselines and tolerances, ranking, feed validation, CSV escaping, X import                 |
| State     | Vitest                  | Reducer transitions, URL round trip, hostile fragments                                     |
| Chart     | Vitest                  | Dots inside the ring and in the right sector, stable positions, labels that do not overlap |
| App       | Vitest, Testing Library | Main flows through the rendered app: ranking, views, filters, links, language, search      |
| Collector | unittest                | Each module, and whole runs with fake services                                             |
| Collector | CI dry run              | The real GraphQL and HN queries, once per pull request                                     |

The scheduled workflow runs the web app's tests against the freshly collected feed before it publishes.
