import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { localDiskDbPlugin } from './vite-disk-plugin';
// @ts-ignore
import { execSync } from 'child_process';
// @ts-ignore
import fs from 'fs';
// @ts-ignore
import path from 'path';

declare const process: any;

const getAppVersion = (): string => {
  if (process.env.VITE_APP_VERSION) {
    const v = process.env.VITE_APP_VERSION.trim();
    return v.startsWith('v') ? v : `v${v}`;
  }
  if (process.env.GITHUB_RUN_NUMBER) {
    return `v1.0.${process.env.GITHUB_RUN_NUMBER}`;
  }
  try {
    const gradlePath = path.resolve('android/app/build.gradle');
    if (fs.existsSync(gradlePath)) {
      const gradleText = fs.readFileSync(gradlePath, 'utf8');
      const match = gradleText.match(/versionName\s+["']([^"']+)["']/);
      if (match?.[1]) {
        const v = match[1].trim();
        return v.startsWith('v') ? v : `v${v}`;
      }
    }
  } catch {}
  try {
    const gitCount = execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    if (gitCount) {
      return `v1.0.${gitCount}`;
    }
  } catch {}
  return 'v1.0.0';
};

const appVersion = getAppVersion();

export default defineConfig(({ mode }) => {
  const isDevTest = mode === 'devtest';
  const allowEnvCredentials = mode === 'devtest' || mode === 'development';

  return {
    base: './',
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion),
      'import.meta.env.VITE_IS_DEVTEST': JSON.stringify(isDevTest),
      // Hard safety guard: strip any VITE_SUPABASE_* env vars from production & demo builds
      ...(!allowEnvCredentials
        ? {
            'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(''),
            'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(''),
            'import.meta.env.VITE_BOAT_SYNC_ID': JSON.stringify(''),
          }
        : {}),
    },
    plugins: [
      react(),
      localDiskDbPlugin(),
      {
        name: 'devtest-release-guard-marker',
        writeBundle(options) {
          const outDir = options.dir || 'dist';
          const flagPath = path.resolve(outDir, 'devtest-mode.flag');
          if (isDevTest) {
            fs.writeFileSync(
              flagPath,
              'DEVTEST BUILD — DO NOT PACKAGE INTO RELEASE AAB\n',
              'utf8'
            );
          } else if (fs.existsSync(flagPath)) {
            fs.unlinkSync(flagPath);
          }
        },
      },
      VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: "Captain's Logger — Sailboat Maintenance & Fuel Log",
        short_name: "Captain's Log",
        description: 'Offline-first sailboat maintenance tracker, fuel log, and marine parts catalog.',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'apple-touch-icon.png',
            sizes: '180x180',
            type: 'image/png',
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-leaflet': ['leaflet'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
  };
});
