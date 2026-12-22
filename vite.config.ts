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

export default defineConfig({
  // Relative paths, so the build works under any GitHub Pages project path.
  base: './',
  plugins: [xClient()],
  build: {
    license: { fileName: 'third-party-notices.txt' },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
