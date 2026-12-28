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
| `quality.py`    | Rules for what stays out: unusual star counts and tools for abuse.       |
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

The build also writes the Atom feeds from `feed.json`. Their addresses are absolute and follow from the name of the repository; set `RADAR_URL` for a domain of your own.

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
- **Persistence is isolated.** The watchlist lives in IndexedDB, with localStorage as a fallback, behind `useWatchlist`. If neither works, the app keeps the list for the session and says so. The language, the chosen view and the time of the last visit are settings in localStorage.

### The stage

The ranking is shown on one canvas, either as a radar or as a mountain range. Names and controls are real elements laid over it, so they can be read, focused and clicked.

- `components/radar/layout.ts` decides where a project stands on the dial. Distance from the centre is the metric on a logarithmic scale, the sector is the topic, the size is the total star count. The angle inside a sector has no meaning. It is derived from the repository ID, so a project appears in the same place on every visit, and adjusted until projects stop overlapping. With one topic selected, its projects use the whole dial.
- `components/radar/terrain.ts` builds the mountain range: a height field seen in perspective, drawn as rows of points from the horizon towards the viewer and lit from one side. The five leaders stand on one ridge at the same depth, so their heights on screen stay proportional to their values. The projects after them are foothills.
- `components/radar/geometry.ts` holds what is neither layout nor drawing: the points of the dial, the column of leader cards ordered so that no two lines cross, labels that make room for each other, and what lies under the pointer.
- `components/radar/paint.ts` draws a frame from a model. `components/radar/Stage.tsx` owns that model, moves it towards the current layout a little each frame and renders the elements on top.

A new ranking never changes the view: in the mountains, the new range rises in front of the old one.

Dots keep their identity between layouts. When the topic, the period or the view changes, each dot travels to its new place instead of jumping, and when the view changes to the mountains the leaders travel to their summits.

The dial is a field of fine points. The beam is one line that lights the points it passes; they cool down behind it, and a dot brightens as the beam crosses it. That is the whole effect: there is no glow, and nothing pulses.

The mountain range is drawn once per size and ranking into an off-screen canvas. Each frame only places that image and adds the light behind it, the mist and the summit lights. With a few thousand points in the dial and one image for the mountains, a frame costs a fraction of a millisecond of script time.

People who ask for reduced motion get still frames: no beam, no travel, and changes apply at once.

### Look

One thing on the page is round: the radar. Everything else is a calm rectangle. Surfaces are solid fields told apart by their fill, never by outlines or shadows. Colour means a topic, and the one accent, ember, means a figure. A chosen topic, a chosen card and the inspector fill with the topic's colour and carry dark text.

`styles/tokens.css` names the colours by role. Icons are a small set of paths in `components/ui/icons.tsx`, drawn on one grid with one stroke weight. Text and figures are set in Schibsted Grotesk, figures with tabular numerals so columns line up; JetBrains Mono is kept for the numerals on the dial and for code. Both are served from the site. Glyphs the font files do not carry, such as arrows and stars, are drawn as icons so they look the same on every system.

### Accessibility

The results table is the accessible form of the data: every project is a row with a real button, and sortable headers announce their direction. On the stage, the cards of the leaders and the topic names are buttons and work with the keyboard; the other dots are pointer targets only. The arrow keys step through the ranking. Dialogs use the native `<dialog>` element, which brings the focus trap and Escape handling. Under `prefers-reduced-motion` the stage stands still and figures do not count up.

## Security and privacy

- A content security policy in the built page allows scripts and styles from the site itself only, images from the site and GitHub's avatar host, and requests to the site and `api.github.com`.
- Atom entries carry other people's descriptions. They are escaped as HTML and again as XML, and a test makes sure that no description becomes markup.
- The site sets no cookies and loads no third-party scripts. Avatars are images from `avatars.githubusercontent.com`, requested without a referrer.
- Browser requests to GitHub are sent without credentials and refuse redirects.
- Repository names from any source must match a strict pattern before they are used in a URL. Descriptions and release names are rendered as text, after control characters and the marks that reorder a line from right to left have been removed, so a description cannot read as something it is not.
- The CSV export quotes every cell and neutralises cells that a spreadsheet would run as a formula.
- The X client is the only code that touches a secret. It runs on the visitor's machine, reads the token from a hidden prompt, sends it to one fixed host, refuses redirects and never writes it to disk. A test fails if the web app's source ever references the X API.
- Workflows pin actions to commit hashes, start with no permissions and grant each job only what it needs.
- Dependabot proposes updates for the npm tooling and the pinned actions once a week.
- GitHub Pages sends no response headers of ours, so the page cannot forbid being framed by another site. Nothing in it acts beyond the visitor's own browser: there is no account, and a click can at most change the visitor's local watchlist.

## Testing

| Layer     | Tool                    | What is covered                                                                                                                                          |
| --------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain    | Vitest                  | Baselines and tolerances, ranking, feed validation, Atom feeds, CSV escaping, X import                                                                   |
| State     | Vitest                  | Reducer transitions, URL round trip, hostile fragments                                                                                                   |
| Stage     | Vitest                  | Dots inside the ring and in the right sector, stable positions, summit heights in proportion, cards whose lines do not cross, labels that do not overlap |
| App       | Vitest, Testing Library | Main flows through the rendered app: ranking, views, filters, links, language, search                                                                    |
| Collector | unittest                | Each module, and whole runs with fake services                                                                                                           |
| Collector | CI dry run              | The real GraphQL and HN queries, once per pull request                                                                                                   |

The scheduled workflow runs the web app's tests against the freshly collected feed before it publishes.
