import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import type { Plugin } from 'vite';

/** PR number from a merge commit ("Merge pull request #12 …") or a squash merge ("Titel (#13)"). */
const prNumber = (subject: string) => {
  const m = /^Merge pull request #(\d+)/.exec(subject) ?? /\(#(\d+)\)$/.exec(subject);
  return m?.[1] ?? '';
};

/** The commit being built: short id, commit time and, for a merge on main, the number of the pull request. */
function version() {
  const git = (args: string) => {
    try {
      return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      return '';
    }
  };
  const subject = git('log -1 --format=%s');
  return { sha: git('rev-parse --short HEAD'), date: git('log -1 --format=%cI'), pr: prNumber(subject) };
}

/**
 * GitHub Pages cannot send headers, so the built pages carry their Content Security Policy as a meta tag: scripts
 * only from the app itself (pdf.js may compile WebAssembly), no plugins, no foreign <base> or form targets.
 * Pictures, videos and API calls stay open because the app reaches many hosts (image search, AI, sync).
 * Build only: the dev server needs an inline script for hot reload.
 */
const csp = {
  name: 'csp',
  apply: 'build' as const,
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; base-uri 'self'; form-action 'self'",
      },
      injectTo: 'head-prepend' as const,
    },
  ],
};

/** The MIT licence asks for this notice beside every copy. */
const EMOJI_LIZENZ = `Fluent Emoji, https://github.com/microsoft/fluentui-emoji

MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
`;

/**
 * Lernquest's pictures instead of the device's emojis (src/lernquest/emoji.ts): one small file per emoji in assets/emoji/, named by
 * its code points, from Fluent Emoji (Microsoft, MIT). Loaded one by one when an exercise shows it. Without the skin tones.
 */
function emojiBilder(): Plugin {
  const pkg = createRequire(import.meta.url);
  const lesen = () => {
    const chars = pkg('@iconify-json/fluent-emoji-flat/chars.json') as Record<string, string>;
    const { icons } = pkg('@iconify-json/fluent-emoji-flat/icons.json') as { icons: Record<string, { body: string }> };
    return new Map(
      Object.entries(chars)
        .filter(([code, name]) => icons[name] && !/1f3f[b-f]/.test(code))
        .map(([code, name]) => [code, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${icons[name].body}</svg>`]),
    );
  };
  let bilder: Map<string, string> | undefined;
  return {
    name: 'emoji-bilder',
    generateBundle() {
      for (const [code, source] of lesen()) this.emitFile({ type: 'asset', fileName: `assets/emoji/${code}.svg`, source });
      this.emitFile({ type: 'asset', fileName: 'assets/emoji/LICENSE.txt', source: EMOJI_LIZENZ });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const code = /\/assets\/emoji\/([0-9a-f-]+)\.svg/.exec(req.url ?? '')?.[1];
        if (!code) return next();
        const svg = (bilder ??= lesen()).get(code);
        res.statusCode = svg ? 200 : 404;
        res.setHeader('Content-Type', 'image/svg+xml');
        res.end(svg ?? '');
      });
    },
  };
}

const SEITEN: Record<string, string> = { main: 'index.html', aufgabe: 'a/index.html', lernquest: 'lernquest/index.html', vorschau: 'lernquest/vorschau.html' };
const LABOR_SEITEN: Record<string, string> = { lernquest: 'lernquest/index.html', aufgaben: 'lernquest/aufgaben.html', vorschau: 'lernquest/vorschau.html', unterricht: 'unterricht/index.html' };

// Relative base so the build works on GitHub Pages under /<repo>/ and anywhere else.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), csp, emojiBilder()],
  // Build id for the service worker URL, so every deployment refreshes the offline copy.
  // The version shown in the settings ("Version").
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)), __APP_VERSION__: JSON.stringify(version()) },
  // Four pages: the Baukasten, the student view for tasks handed out by link (a/#<id>), Lernquest (lernquest/#<code>) and
// the preview the teacher plays from the pool (lernquest/vorschau.html, „Als Kind spielen“).
  // The manifest lists the on-demand chunks for the service worker (not in a dot folder: Pages leaves those out).
  // The lab build (`npm run build:labor`, mode labor): Lernquest with the Varianten-Labor and made-up data, no server, into
  // dist/labor (on Pages under …/labor/lernquest/), together with the Aufgaben-Werkstatt and the lab "Unterricht" (…/labor/unterricht/,
  // writing on the worksheet with the pencil, docs/plan-unterricht.md).
  build:
    mode === 'labor'
      ? { outDir: 'dist/labor', emptyOutDir: true, rollupOptions: { input: LABOR_SEITEN } }
      : { manifest: 'assets/manifest.json', rollupOptions: { input: SEITEN } },
  test: {
    environment: 'node',
    exclude: ['**/node_modules/**', '.claude/**'],
  },
}));
