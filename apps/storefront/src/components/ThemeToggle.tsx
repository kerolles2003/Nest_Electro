'use client';

import { Sun, Moon } from 'lucide-react';
import { applyTheme, useUIStore } from '@/stores/ui-store';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * The OS colour-scheme preference, read through `useSyncExternalStore` —
 * the React API for subscribing to a browser-only value.
 *
 * The previous version read `matchMedia` in a `useState` initializer: on
 * the server that returns `false`, on a first-visit system-dark client it
 * returns `true`, so the first client render showed the Sun where the
 * server rendered the Moon — a hydration mismatch plus an icon swap
 * (SF-F-03). `useSyncExternalStore` declares the two snapshots up front
 * (server: `false`; client: the live preference), which is the supported
 * shape for this — React reconciles the difference without a mismatch
 * warning, and the icon follows the OS from then on.
 *
 * The snapshot/subscribe functions are exported so the contract is
 * unit-testable without rendering the button.
 */
export function subscribeToSystemDark(onChange: () => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

export function getSystemDarkSnapshot(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function getSystemDarkServerSnapshot(): boolean {
  return false;
}

export function usePrefersDark(): boolean {
  return useSyncExternalStore(
    subscribeToSystemDark,
    getSystemDarkSnapshot,
    getSystemDarkServerSnapshot,
  );
}

export function ThemeToggle() {
  // Selectors, not a whole-store subscription: every cart-open/close or
  // menu toggle used to re-render this button (SF-F-04).
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const systemDark = usePrefersDark();
  const isDark = theme === 'dark' ? true : theme === 'light' ? false : systemDark;

  useEffect(() => {
    if (theme !== 'system') return;
    // The icon follows the OS via `usePrefersDark`; a system change while
    // mounted must also re-apply the `dark` class, or the page stays on the
    // old scheme.
    applyTheme('system');
  }, [theme, systemDark]);

  return (
    <button
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="navbar-action-btn group"
    >
      {isDark ? (
        <Sun className="w-5 h-5 text-foreground-muted group-hover:text-primary transition-colors" />
      ) : (
        <Moon className="w-5 h-5 text-foreground-muted group-hover:text-primary transition-colors" />
      )}
    </button>
  );
}
