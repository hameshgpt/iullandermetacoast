'use client';

import { useEffect } from 'react';

declare global {
  interface Window {
    fbq: any;
  }
}

export function ApplyTracker() {
  useEffect(() => {
    if (typeof window !== 'undefined' && window.fbq) {
      window.fbq('track', 'ViewContent', {
        content_name: 'Apply Page'
      });
    }
  }, []);

  return null;
}
