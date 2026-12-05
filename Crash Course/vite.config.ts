import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Dev server only: lets the in-game audio preview tool save rendered WAVs to audio-preview/. */
function audioPreviewSaver(): Plugin {
  return {
    name: 'audio-preview-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev/save-audio', (req, res) => {
        const url = new URL(req.url ?? '', 'http://x');
        const name = basename(url.searchParams.get('name') ?? 'preview.wav').replace(/[^\w.-]/g, '');
        if (req.method !== 'POST' || !name.endsWith('.wav')) { res.statusCode = 400; res.end(); return; }
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const dir = resolve(__dirname, 'audio-preview');
          mkdirSync(dir, { recursive: true });
          writeFileSync(resolve(dir, name), Buffer.concat(chunks));
          res.end('ok');
        });
      });
    },
  };
}

// Relative base so the build works when uploaded to Poki (served from a sub-path).
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  plugins: [audioPreviewSaver()],
});
