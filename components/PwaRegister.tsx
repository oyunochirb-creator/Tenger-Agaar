'use client';

import { useEffect } from 'react';

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    // Register service worker only in production, never in AI Studio preview/dev
    const isProd = process.env.NODE_ENV === 'production';
    const isPreviewHost = window.location.hostname.startsWith('ais-dev-');
    if (!isProd || isPreviewHost) {
      return;
    }

    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Fail silently if service worker registration is blocked
    });
  }, []);

  return null;
}
