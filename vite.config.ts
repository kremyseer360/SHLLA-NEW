import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const MUSIC_FILE_RE = /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i;

function inferMime(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.m4a') || lower.endsWith('.aac')) return 'audio/mp4';
  if (lower.endsWith('.ogg') || lower.endsWith('.opus')) return 'audio/ogg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

function buildMusicManifest(musicDir: string, basePath = '/') {
  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
  const entries: Array<{
    id: string;
    name: string;
    size: number;
    mimeType: string;
    addedAt: number;
    source: 'bundled' | 'remote';
    url: string;
  }> = [];

  if (fs.existsSync(musicDir)) {
    const files = fs
      .readdirSync(musicDir)
      .filter((f) => !f.startsWith('.') && MUSIC_FILE_RE.test(f))
      .sort((a, b) => a.localeCompare(b, 'ar'));

    files.forEach((fileName, idx) => {
      const fullPath = path.join(musicDir, fileName);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) return;
      const cleanName = fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
      entries.push({
        id: `bundled_${fileName}`,
        name: cleanName || `مقطع ${idx + 1}`,
        size: stat.size,
        mimeType: inferMime(fileName),
        addedAt: idx,
        source: 'bundled',
        url: `${normalizedBase}music/${encodeURIComponent(fileName)}`,
      });
    });

    const tracksJsonPath = path.join(musicDir, 'tracks.json');
    if (fs.existsSync(tracksJsonPath)) {
      try {
        const parsed: unknown = JSON.parse(fs.readFileSync(tracksJsonPath, 'utf-8'));
        if (Array.isArray(parsed)) {
          parsed.forEach((raw, idx) => {
            if (!raw || typeof raw !== 'object') return;
            const item = raw as Record<string, unknown>;
            const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
            if (!/^https?:\/\//i.test(rawUrl)) return;
            const name =
              typeof item.name === 'string' && item.name.trim()
                ? item.name.trim()
                : `مقطع ${entries.length + 1}`;
            entries.push({
              id: `remote_${idx}_${name.slice(0, 16)}`,
              name,
              size: 0,
              mimeType: inferMime(rawUrl),
              addedAt: entries.length,
              source: 'remote',
              url: rawUrl,
            });
          });
        }
      } catch {
        // Ignore malformed tracks.json gracefully
      }
    }
  }

  return entries;
}

export default defineConfig(() => {
  const rawBase = process.env.VITE_BASE || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icons/icon-192.png',
          'icons/icon-512.png',
          'icons/icon-maskable-512.png',
          'icons/apple-touch-icon.png',
        ],
        manifest: {
          id: base,
          name: 'شِلّة بلس | SHILLA PLUS',
          short_name: 'شِلّة بلس',
          description: 'حاسبة وجلسة ألعاب الورق الحديثة — تركس وكمبلكس وطرنيب سوري 41 وعادي مع مزامنة مشفّرة وأرشيف أوفلاين.',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          dir: 'rtl',
          lang: 'ar',
          theme_color: '#06100e',
          background_color: '#000000',
          icons: [
            {
              src: `${base}icons/icon-192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}icons/icon-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}icons/icon-maskable-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          globIgnores: ['**/assets/aistudio/**', '**/music/**'],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/music\/manifest\.json$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'shilla-music-manifest-cache',
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 2, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/music\/.+\.(m4a|mp3|ogg|opus|wav|aac|flac|webm)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'shilla-music-audio-cache',
                rangeRequests: true,
                expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 90 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Scans public/music/ (and optional public/music/tracks.json) to emit
      // /music/manifest.json automatically without manual code edits.
      {
        name: 'shilla-music-manifest',
        configureServer(server) {
          server.middlewares.use('/music/manifest.json', (_req, res) => {
            const manifest = buildMusicManifest(path.resolve(__dirname, 'public/music'), base);
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify(manifest));
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const musicDir = path.resolve(__dirname, 'public/music');
          const outDir = path.resolve(__dirname, 'dist/music');
          const manifest = buildMusicManifest(musicDir, base);
          fs.mkdirSync(outDir, {recursive: true});
          fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest), 'utf-8');
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
