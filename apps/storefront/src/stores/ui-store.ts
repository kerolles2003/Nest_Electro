import { create } from 'zustand';

interface UIStore {
  isCartOpen: boolean;
  isMobileMenuOpen: boolean;
  isFilterOpen: boolean;
  theme: 'light' | 'dark' | 'system';
  openCart: () => void;
  closeCart: () => void;
  toggleMobileMenu: () => void;
  closeMobileMenu: () => void;
  openFilter: () => void;
  closeFilter: () => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  toggleTheme: () => void;
}

/**
 * Applies a theme choice to the document and persists it.
 *
 * Persisted in TWO places, deliberately: `localStorage` is the store's
 * runtime source, and a `nest-theme` cookie is what the server reads —
 * the root layout renders the `dark` class from the cookie, so a
 * returning dark-mode user gets the right first paint with no inline
 * script at all (an inline script in the layout was tried first: a raw
 * `<script>` mismatches hydration because the browser hides a script's
 * `nonce` from the DOM once parsed, and `next/script`
 * `beforeInteractive` has the same mismatch unsuppressed — and on
 * data-driven 404s the raw script is in the flight payload but not in
 * the dev error-shell HTML, so React creates it during hydration and
 * warns. A cookie has none of those failure modes: it is plain HTML
 * on every render path).
 */
export function applyTheme(theme: 'light' | 'dark' | 'system') {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', isDark);
  try {
    localStorage.setItem('nest-theme', theme);
    // Same value, for the server: the layout reads this cookie and
    // renders the `dark` class. No `Secure` flag — the dev server is
    // plain http, where a Secure cookie would be rejected.
    document.cookie = `nest-theme=${theme}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {}
}

export const useUIStore = create<UIStore>()((set, get) => ({
  isCartOpen: false,
  isMobileMenuOpen: false,
  isFilterOpen: false,
  theme: 'system',
  openCart: () => set({ isCartOpen: true }),
  closeCart: () => set({ isCartOpen: false }),
  toggleMobileMenu: () => set((s) => ({ isMobileMenuOpen: !s.isMobileMenuOpen })),
  closeMobileMenu: () => set({ isMobileMenuOpen: false }),
  openFilter: () => set({ isFilterOpen: true }),
  closeFilter: () => set({ isFilterOpen: false }),
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },
  toggleTheme: () => {
    // The DOM side effect lives OUTSIDE the `set()` updater: an updater
    // must be pure — StrictMode/dev runs it twice, which would apply the
    // theme twice and read stale state on the second run. `setTheme` already
    // had this shape; `toggleTheme` did not.
    const current = get().theme;
    const next = current === 'light' ? 'dark' : current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    set({ theme: next });
  },
}));

// Initialize theme from localStorage on client side. The saved choice is
// APPLIED, not just stored in state: the old code only did
// `setState({ theme: saved })`, so a returning dark-mode user got a light
// page until they toggled — and there was no toggle to press. (The root
// layout already applied it before first paint from the cookie; this keeps
// the store in sync with what the page shows, and writes the cookie for
// users whose choice predates it, so the next load is server-correct.)
if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem('nest-theme') as 'light' | 'dark' | 'system' | null;
    if (saved) {
      applyTheme(saved);
      useUIStore.setState({ theme: saved });
    }
  } catch {}
}
