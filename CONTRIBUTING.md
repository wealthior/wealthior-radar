# Contributing

Thanks for looking into this. Bug reports, corrections to the methodology and pull requests are welcome.

## Before you start

For anything larger than a fix, open an issue first and describe what you want to change. It saves you from building something that does not fit.

Good first places to look:

- A project that should not be in the sample, or one that is wrongly excluded. Include the repository and what you see.
- A number that looks wrong. Include the project, the time window and the timestamp shown on the site.
- Wording in English or German.

## Setup

```sh
npm ci
npm run dev
```

Node.js 22 or later. The collector and the X client need Python 3.11 or later and nothing else.

## Checks

CI runs these on every pull request. Run them before you push:

```sh
npm run lint            # Biome: formatting and lint rules
npm test                # Vitest
npm run build           # type check and build
npm run test:collector  # Python unit tests
ruff check collector x-client && ruff format --check collector x-client
```

`npm run format` fixes formatting and the lint findings that can be fixed automatically.

## Where things go

- A rule about numbers (baselines, ranking, what counts as a gem) belongs in `src/domain/` with a test next to it. Domain code does not import React or touch browser APIs.
- Text shown to people goes into `src/i18n/en.ts` and `de.ts`. The German catalogue is typed against the English one, so both must change together.
- A rule about what the collector tracks belongs in `collector/radar/`. If it changes what people see, update `docs/methodology.md` in the same pull request. The methodology is part of the product.
- The feed format is documented in `docs/feed.md` and other people read the file. Add fields; do not rename or remove them without raising `version`.

## Pull requests

- One topic per pull request.
- Explain why in the description. The diff already shows what.
- Add or adjust a test for every change in behaviour.
- New dependencies need a reason. The web app has no runtime dependency besides React, and the collector has none. Icons and fonts are part of the repository.

## What this project will not do

- Handle anyone's API token on the site or on a server.
- Add analytics or tracking.
- Estimate numbers that were not measured.
