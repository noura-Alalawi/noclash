import { useSyncExternalStore } from 'react';

// Pages live in the address after "#", so the browser's own back button works too.
export const to = (...parts: string[]): string => `#/${parts.map(encodeURIComponent).join('/')}`;

export const go = (href: string) => {
  window.location.hash = href;
};

export function parseRoute(hash: string): string[] {
  try {
    return hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return [];
  }
}

export function useHash(): string {
  return useSyncExternalStore(
    (listener) => {
      window.addEventListener('hashchange', listener);
      return () => window.removeEventListener('hashchange', listener);
    },
    () => window.location.hash,
  );
}
