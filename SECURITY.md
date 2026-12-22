# Security

## Reporting a problem

Please report vulnerabilities privately through **Security → Report a vulnerability** on this repository ([direct link](https://github.com/wealthior/wealthior-radar/security/advisories/new)). Do not open a public issue for them.

## What is in scope

- The web app at `wealthior.github.io/wealthior-radar`, for example a way to run script in a visitor's browser through data in the feed, a repository name or description, the URL fragment, or an imported CSV.
- The X client in `x-client/`, in particular anything that could send a token to a host other than `api.x.com` or write it to disk.
- The workflows in `.github/workflows/`, in particular anything that would let an outsider write to this repository or its Pages site.
- The collector, for example a crafted repository on GitHub that makes it publish a malformed or misleading feed.

A repository that appears in the sample with purchased stars is a data quality issue, not a vulnerability. Please open a normal issue for it.

## How the project limits exposure

The design notes are in [docs/architecture.md](docs/architecture.md#security-and-privacy). In short: the site is static and has no backend, handles no credentials and sets no cookies; everything loaded from outside is validated before use; workflows run with the minimum permissions and pin actions to commit hashes.
