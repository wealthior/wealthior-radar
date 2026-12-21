# Wealthior Radar

[Open the radar](https://wealthior.github.io/wealthior-radar/) · [Inspect the public feed](public/feed.json) · [See recent refreshes](https://github.com/wealthior/wealthior-radar/actions/workflows/radar.yml)

Which GitHub projects are picking up stars? Choose a topic, inspect the actual readings and compare two projects. See direct links on Hacker News, open a matching search on X or export a chart for a post.

[![Three leading projects in our sample by net stars from 19 to 21 December 2026](public/radar-preview.png)](https://wealthior.github.io/wealthior-radar/)

## Try it

1. Pick a topic or search by name. You can also search public GitHub repositories beyond the sample.
2. Open a dot or a table row to check dates, stars, forks, release details and discussions.
3. Save a project to your local watchlist, compare projects or export a PNG or CSV. Public links open the latest available data. Save the image to preserve a specific reading.

The app is available in English and German with light and dark themes. There is no Radar account, shared paid API key or analytics script. The hosting service receives ordinary page requests. Avatars load from GitHub. Live search and watchlist checks contact GitHub directly and are subject to its rate limits. Preferences and saved projects belong to this browser and origin.

## How to read the numbers

- Net growth is the difference between two observed GitHub counters. Unstars can lower the result. We track repositories by GitHub ID across renames.
- **Since start** uses the earliest retained observation of each project. Start dates may differ. The 24-hour, 7-day and 30-day views require a reading within four hours of the target time. Gaps stay missing. A single reading gives a total and no growth estimate.
- The rolling history keeps 35 days. A scheduled job checks public counters four times a day. The timestamp on screen shows when the last successful collection took place.
- This is a selected sample of up to 240 repositories. We keep the original study and check for new candidates daily across six topics. Per topic, we look at up to four projects in each of two groups, aged 2 to 45 days with 25 to 900 stars and aged 2 to 14 days with at least 100 stars. Results are ordered by stars. Forks and archived repositories are excluded. Selection favours projects that already attracted attention.
- Hacker News coverage matches the owner and project in direct GitHub links among up to 1,000 recent story results from [HN Search](https://hn.algolia.com/api) over seven days. Links to a project website and mentions in comments can be missed. When the service is unavailable, the prior results keep their timestamp.

Stars are a signal of attention. To assess adoption or reliability, check the project, its maintainers, releases and issue history.

## X is optional

Open the X search link for any project without an API credential. X may require a login. For aggregate counts, each person runs their own copy of the [small Python client](public/radar_x.py). The website has no token field.

1. Choose up to 12 projects in **Connect X**, download the script and inspect it.
2. Check the [X API price](https://docs.x.com/x-api/getting-started/pricing) and your own developer account limits. Review the exact queries offline with `python3 radar_x.py owner/repo --plan`.
3. Run `python3 radar_x.py owner/repo` in a terminal. After `START`, enter your own app-only Bearer Token at the hidden prompt. Only the client contacts `api.x.com` with the token. Each project can incur a charge on your X account. An interrupted run may already have used credits.
4. Import or paste the generated CSV in Radar. Only project names, dates and aggregate counts are needed. The browser processes them locally. Never paste a credential into the CSV or a public issue.

Counts cover the preceding seven complete UTC days and search for the GitHub URL excluding reposts. They miss mentions without that link. The script uses the Python standard library and has no background task.

## Run locally

Use Node.js 24, npm and Python 3.10 or later. The committed snapshot works without credentials.

```sh
npm ci --ignore-scripts
npm test
npm run dev
```

For a static deployment, run `npm run build` and serve `dist` over HTTP. A local preview works with `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`.

## Refresh a self-hosted copy

The [collector](scripts/feed.py) uses the GitHub CLI, Python and curl. With `gh` authenticated, run `python3 -B scripts/feed.py`, then test and rebuild. No X request is part of collection or deployment.

The [workflow](.github/workflows/radar.yml) runs on public non-fork repositories. To deploy your own instance, create a new public repository from the source, select GitHub Actions as the Pages source, set the repository variable `RADAR_PAGES` to `true` and allow the workflow to write its validated public feed to `main`. Update the preview image URL and project links for your deployment. Pushes build the committed data. Scheduled and manual runs also collect a new snapshot. GitHub can delay scheduled runs. Check the Actions log if the displayed observation is overdue.

The original [Classic study](docs/CLASSIC.md) remains available separately under `public/classic`. Its historical rankings use different methods.

## License

Original code by [Wealthior Labs](https://labs.wealthior-group.ch) is available under the [MIT License](LICENSE). Fonts include their own [OFL notices](public/fonts). The build emits `third-party-notices.txt` for dependencies. Repository descriptions, trademarks and third-party content remain subject to their respective owners' rights and source terms.
