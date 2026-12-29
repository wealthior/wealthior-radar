# Wealthior Radar

Which GitHub projects are picking up stars right now, and how fast?

Radar reads the public star and fork counters of a sample of young repositories four times a day and shows the measured change between readings. No estimates, no trend scores.

**[Open the radar](https://wealthior.github.io/wealthior-radar/)** · [Methodology](docs/methodology.md) · [Architecture](docs/architecture.md) · [Use the data](docs/feed.md)

[![The radar with the leading projects of the last 24 hours](docs/images/overview.png)](https://wealthior.github.io/wealthior-radar/)

## What you can do with it

- See what moved in the last 24 hours, 7 days or 30 days, across six topics: AI agents, LLMs, developer tools, CLI, self-hosted and automation.
- Read the ranking as a radar, or switch to a mountain range where every summit is a project and its height the gain.
- Pick any project to see what it is, open it on GitHub, and step through the ranking from there.
- Find small projects with high relative growth under **Hidden gems**.
- See what entered the sample in the last 72 hours under **New**.
- See which tracked projects were linked on Hacker News this week.
- Compare two projects over the same period and export the result as an image for a post.
- Save projects to a watchlist. It records the counters at that moment and follows the project with every new reading.
- Come back and see what changed since your last visit: new projects, the largest gains, and releases on your watchlist.
- Subscribe in a feed reader: the week in one entry every Monday, or new projects, all or by topic. No email address needed.
- Take the release feeds of your whole watchlist to your reader as one OPML file.
- See last push, release and licence in the list, and filter for projects that are ready to try.
- See which repositories were left out of the ranking, and by which rule.
- Search GitHub beyond the sample for young repositories on any topic.
- Link to any view. The address bar always points to what is on screen.

Available in English and German. There is no account, no analytics and no server of ours involved: the site is static files, and your watchlist stays in your browser.

| The same ranking as a mountain range                                                    | A project, opened from the radar                                                                          |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![Five summits with the names and gains of the leading projects](docs/images/peaks.jpg) | ![Side panel with the counters, star history and community links of one project](docs/images/project.png) |

| One topic, fanned out over the whole dial                                  | The complete list                                                                   |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![The radar showing only the projects of one topic](docs/images/topic.png) | ![The results table with stars, net stars, growth and forks](docs/images/table.png) |

| The image to post                                                               | On a phone                                                                                                       |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| ![Share card with the net new stars of one project](docs/images/share-card.png) | <img src="docs/images/mobile.png" alt="The radar on a phone, with the views in a bar at the foot" width="300" /> |

The screenshots show the sample feed in this repository. Where an owner's avatar cannot load, the first two letters of the repository stand in, as here.

## How the numbers are made

Net stars is the latest reading minus an earlier one, so unstars lower it. A time window only shows a value if there is a reading within four hours of its start. Otherwise the project is listed as pending rather than given a guessed number.

The sample holds up to 240 repositories. Young projects that already drew attention are added daily; when the sample is full, those with the least growth over the last seven days make room. Repositories that match one of three public rules for unusual figures are excluded. That is a pattern, not proof that stars were bought. Tools that describe themselves as made for bulk account creation or fake audiences are left out as well.

Stars measure attention, not quality or adoption. The [methodology](docs/methodology.md) spells out every rule and what the numbers cannot tell you.

## Use the data

The feed behind the site is a single JSON file, updated every six hours and served with permissive CORS headers:

```sh
curl https://wealthior.github.io/wealthior-radar/feed.json
```

The Atom feeds are under `feeds/`, for example [`feeds/weekly.xml`](https://wealthior.github.io/wealthior-radar/feeds/weekly.xml). The format of the JSON file is documented in [docs/feed.md](docs/feed.md). The history of every observation is on the [`data` branch](https://github.com/wealthior/wealthior-radar/commits/data).

## How it is built

```mermaid
flowchart LR
  github[(GitHub GraphQL API)] --> collector
  hn[(Hacker News Search)] --> collector
  subgraph actions [GitHub Actions, every six hours]
    collector[Collector<br/>Python, standard library] --> feed[feed.json]
    feed --> build[Vite build]
  end
  feed --> data[(data branch)]
  build --> pages[GitHub Pages]
  pages --> app[Web app<br/>React, TypeScript]
  app -. search and watchlist checks .-> rest[(GitHub REST API)]
  xclient[x-client<br/>on your machine] -. CSV with counts .-> app
```

There is no backend. A scheduled job collects, validates and publishes; everything else happens in the browser. The reasons are in [docs/architecture.md](docs/architecture.md) and the [decision records](docs/decisions).

| Path                          | What it is                                                                          |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| `collector/`                  | Reads GitHub and Hacker News and maintains the feed. Python 3.11+, no dependencies. |
| `src/domain/`                 | Decoding the feed, baselines, ranking, exports. Pure TypeScript.                    |
| `src/state/`, `src/services/` | Screen state with URL sync, browser storage, GitHub REST calls.                     |
| `src/components/`             | The React components.                                                               |
| `x-client/`                   | Optional script to count posts on X with your own API token.                        |
| `.github/workflows/`          | CI for pull requests, and the scheduled collection and deployment.                  |

## Run it locally

You need Node.js 22 or later. The repository contains a sample feed, so no credentials are required.

```sh
npm ci
npm run dev
```

| Command                  | Purpose                                                        |
| ------------------------ | -------------------------------------------------------------- |
| `npm test`               | Tests of the web app                                           |
| `npm run lint`           | Formatting and lint rules (`npm run format` fixes what it can) |
| `npm run build`          | Type check and production build into `dist/`                   |
| `npm run test:collector` | Tests of the collector and the X client (Python 3.11+)         |

To collect a fresh observation yourself, pass any GitHub token that can read public data:

```sh
GITHUB_TOKEN=$(gh auth token) PYTHONPATH=collector python3 -m radar --feed public/feed.json
```

Add `--dry-run` to see what would change without writing the file.

## Host your own

1. Create a public repository from this one.
2. Under **Settings → Pages**, choose **GitHub Actions** as the source.
3. Under **Settings → Secrets and variables → Actions → Variables**, set `RADAR_PAGES` to `true`.
4. Run the **Publish** workflow once. It creates the `data` branch and deploys.

To track other topics, change `TOPICS` in `collector/radar/github.py` and `src/domain/topics.ts`.

## Counts from X

X has no free way to count posts, so Radar does not query it. Every project has a link that opens the matching search on x.com.

If you have X API access, [`x-client/radar_x.py`](x-client/radar_x.py) counts the posts that link to up to twelve repositories over the last seven days. It runs on your machine, asks for your token at a hidden prompt, sends it only to `api.x.com` and writes a CSV that you import into the site. The script is about 130 lines of standard library Python; read it before you run it. Each repository costs one API request on your account.

## Contributing

Bug reports and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the details. To report a security problem, see [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). Built by [Wealthior Labs](https://www.wealthiorlabs.ch). The bundled fonts carry their own [OFL notices](public/fonts), and the build writes `third-party-notices.txt` for the dependencies. Repository names and descriptions shown on the site belong to their authors.
