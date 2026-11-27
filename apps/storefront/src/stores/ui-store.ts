import { create } from 'zustand';

interface UIStore {
  isCartOpen: boolean;
  isMobileMenuOpen: boolean;
  isSearchOpen: boolean;
  isFilterOpen: boolean;
  theme: 'light' | 'dark' | 'system';
  openCart: () => void;
  closeCart: () => void;
  toggleMobileMenu: () => void;
  closeMobileMenu: () => void;
  openSearch: () => void;
  closeSearch: () => void;
  openFilter: () => void;
  closeFilter: () => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  toggleTheme: () => void;
}

/** Applies a theme choice to the document and persists it. */
export function applyTheme(theme: 'light' | 'dark' | 'system') {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', isDark);
  try {
    localStorage.setItem('nest-theme', theme);
  } catch {}
}

export const useUIStore = create<UIStore>()((set, get) => ({
  isCartOpen: false,
  isMobileMenuOpen: false,
  isSearchOpen: false,
  isFilterOpen: false,
  theme: 'system',
  openCart: () => set({ isCartOpen: true }),
  closeCart: () => set({ isCartOpen: false }),
  toggleMobileMenu: () => set((s) => ({ isMobileMenuOpen: !s.isMobileMenuOpen })),
  closeMobileMenu: () => set({ isMobileMenuOpen: false }),
  openSearch: () => set({ isSearchOpen: true }),
  closeSearch: () => set({ isSearchOpen: false }),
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
// page until they toggled — and there was no toggle to press. (The blocking
// inline script in the root layout already applied it before first paint;
// this keeps the store in sync with what the page shows.)
if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem('nest-theme') as 'light' | 'dark' | 'system' | null;
    if (saved) {
      applyTheme(saved);
      useUIStore.setState({ theme: saved });
    }
  } catch {}
}
