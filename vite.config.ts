import { readFileSync } from 'node:fs';
import { type Plugin, runnerImport } from 'vite';
import { defineConfig } from 'vitest/config';

const X_CLIENT = new URL('./x-client/radar_x.py', import.meta.url);

/**
 * Serves the X client twice from one source: as a download (`radar_x.py`)
 * and as plain text (`radar_x.txt`), so people can read it in the browser
 * before they run it.
 */
function xClient(): Plugin {
  const targets = ['radar_x.py', 'radar_x.txt'];
  return {
    name: 'radar-x-client',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!targets.some((file) => request.url === server.config.base + file)) return next();
        response.setHeader('Content-Type', 'text/plain; charset=utf-8');
        response.end(readFileSync(X_CLIENT));
      });
    },
    generateBundle() {
      for (const fileName of targets)
        this.emitFile({ type: 'asset', fileName, source: readFileSync(X_CLIENT) });
    },
  };
}

const FEED = new URL('./public/feed.json', import.meta.url);

/**
 * Where the site will be served. Feed readers need absolute addresses. In
 * GitHub Actions the address follows from the repository, so a copy of this
 * project links to itself. Set RADAR_URL when using a domain of your own.
 */
function siteUrl(): URL {
  const [owner, name] = (process.env.GITHUB_REPOSITORY || 'wealthior/wealthior-radar').split('/');
  const address = process.env.RADAR_URL || `https://${owner.toLowerCase()}.github.io/${name}/`;
  return new URL(address.endsWith('/') ? address : `${address}/`);
}

/** The Atom feeds by path. The app's own code is run through Vite, not imported by this file. */
async function atomFeeds(): Promise<Record<string, string>> {
  const [atom, feed] = await Promise.all([
    runnerImport<typeof import('./src/domain/atom')>('./src/domain/atom.ts'),
    runnerImport<typeof import('./src/domain/feed')>('./src/domain/feed.ts'),
  ]);
  return atom.module.atomFeeds(
    feed.module.decodeFeed(JSON.parse(readFileSync(FEED, 'utf8'))),
    siteUrl(),
  );
}

/** Writes the Atom feeds next to feed.json, so subscribing needs no server. */
function atom(): Plugin {
  return {
    name: 'radar-atom',
    configureServer(server) {
      const prefix = `${server.config.base}feeds/`;
      server.middlewares.use(async (request, response, next) => {
        if (!request.url?.startsWith(prefix)) return next();
        const file = (await atomFeeds())[request.url.slice(server.config.base.length)];
        if (!file) return next();
        response.setHeader('Content-Type', 'application/atom+xml; charset=utf-8');
        response.end(file);
      });
    },
    async generateBundle() {
      for (const [fileName, source] of Object.entries(await atomFeeds()))
        this.emitFile({ type: 'asset', fileName, source });
    },
    // Lets feed readers find the feeds from the address of the site.
    transformIndexHtml: {
      order: 'post',
      handler: () =>
        [
          { path: 'feeds/weekly.xml', title: 'Wealthior Radar: the week on GitHub' },
          { path: 'feeds/new.xml', title: 'Wealthior Radar: new projects' },
        ].map(({ path, title }) => ({
          tag: 'link',
          attrs: { rel: 'alternate', type: 'application/atom+xml', title, href: `./${path}` },
          injectTo: 'head' as const,
        })),
    },
  };
}

/**
 * GitHub Pages cannot send response headers, so the policy travels in the
 * page. Only in the build: the dev server relies on inline scripts.
 *
 * The app loads its own files, avatars from GitHub, and calls the GitHub
 * API. Inline style attributes position chart elements.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://avatars.githubusercontent.com",
  "connect-src 'self' https://api.github.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'radar-content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig({
  // Relative paths, so the build works under any GitHub Pages project path.
  base: './',
  plugins: [xClient(), atom(), contentSecurityPolicy()],
  build: {
    license: { fileName: 'third-party-notices.txt' },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
