import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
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
  plugins: [xClient(), contentSecurityPolicy()],
  build: {
    license: { fileName: 'third-party-notices.txt' },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
