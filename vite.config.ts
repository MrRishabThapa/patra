import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PATCH_NOTES } from './src/core/data/patchNotes';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

/** The one origin connect-src allows, or '' when the build has no Supabase settings. */
function supabaseOrigin(env: Record<string, string>): string {
  try {
    const url = new URL((env.VITE_SUPABASE_URL ?? '').trim());
    return url.protocol === 'https:' && (env.VITE_SUPABASE_ANON_KEY ?? '').trim().length > 20 ? url.origin : '';
  } catch {
    return '';
  }
}

/** Fills %SUPABASE_ORIGIN% in the CSP (index.html and the Cloudflare _headers file). */
function supabaseCsp(origin: string): Plugin {
  let outDir = 'dist';
  const fill = (s: string) => s.replace(/ ?%SUPABASE_ORIGIN%/g, origin ? ` ${origin}` : '');
  return {
    name: 'patra-supabase-csp',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    transformIndexHtml: fill,
    closeBundle() {
      const f = resolve(outDir, '_headers');
      if (existsSync(f)) writeFileSync(f, fill(readFileSync(f, 'utf8')));
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const origin = supabaseOrigin(loadEnv(mode, process.cwd(), 'VITE_'));
  if (command === 'build') {
    // never prints the key
    console.log(`[patra] sync configured: ${origin ? `yes (${origin})` : 'no (the app runs on the device only)'}`);
    if (PATCH_NOTES[0]?.version !== pkg.version) {
      throw new Error(`[patra] package.json is ${pkg.version} but the newest patch note is ${PATCH_NOTES[0]?.version ?? 'missing'}.`);
    }
  }
  return {
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    plugins: [
      react(),
      supabaseCsp(origin),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.png', 'logo-mark.png', 'boot.js'],
        manifest: {
          name: 'पत्र: प्रश्नपत्र निर्माता',
          short_name: 'पत्र',
          description: 'नेपाली प्रश्नपत्र सजिलै बनाउनुहोस्।',
          lang: 'ne',
          id: '/',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#FAF8F4',
          theme_color: '#4F8A7B',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // woff2: the Devanagari font must be on the phone for offline screens and printing
          globPatterns: ['**/*.{js,css,html,png,woff2,webmanifest}'],
          // the 1 MB source logo is only the input to scripts/make-icons.sh
          globIgnores: ['**/Logo.png', '**/pdf-*.js', '**/pdf.worker*', '**/jsQR-*.js'], // PDF and QR reading need internet anyway: not downloaded with the app
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          // no runtimeCaching: the service worker never touches Supabase requests, so data is never served stale
        },
      }),
    ],
    build: { sourcemap: false },
    test: { environment: 'node', include: ['src/**/*.test.ts'], setupFiles: ['fake-indexeddb/auto'] },
  } as any;
});
