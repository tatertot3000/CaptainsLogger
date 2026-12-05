import React from 'react';
import ReactDOM from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import App from './App';
import './index.css';

// Manage Service Worker registration:
// - On native Android/iOS (Capacitor), assets are already bundled locally inside the APK,
//   so any previously registered PWA Service Worker must be unregistered to prevent serving stale UI after updates.
// - On web browsers, register ./sw.js for offline PWA support and reload cleanly on updates.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (Capacitor.isNativePlatform()) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker
      .getRegistrations()
      .then(async (regs) => {
        if (regs.length === 0) return;
        await Promise.all(regs.map((r) => r.unregister()));
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
        if (hadController && !sessionStorage.getItem('cap_sw_cleared')) {
          sessionStorage.setItem('cap_sw_cleared', '1');
          window.location.reload();
        }
      })
      .catch(() => {});
  } else if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      let refreshing = false;
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    });
  }
}

// Ensure clicking anywhere in a date or datetime input immediately pops open the native calendar
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (
      target instanceof HTMLInputElement &&
      (target.type === 'date' || target.type === 'datetime-local')
    ) {
      try {
        target.showPicker?.();
      } catch {
        // Fallback gracefully if browser restricts showPicker
      }
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

