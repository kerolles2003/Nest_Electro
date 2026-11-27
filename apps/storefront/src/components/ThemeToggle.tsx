'use client';

import { Sun, Moon } from 'lucide-react';
import { applyTheme, useUIStore } from '@/stores/ui-store';
import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const { theme, toggleTheme } = useUIStore();
  // The OS preference, tracked only so the icon can render it while the
  // choice is `system`. Derived during render from `theme` + this state —
  // no effect syncs one piece of state from another (that was the
  // `set-state-in-effect` warning here).
  const [systemDark, setSystemDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const isDark = theme === 'dark' ? true : theme === 'light' ? false : systemDark;

  useEffect(() => {
    if (theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      setSystemDark(media.matches);
      // The icon is not the theme: a system change while mounted must also
      // re-apply the `dark` class, or the page stays on the old scheme.
      applyTheme('system');
    };
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [theme]);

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
