import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { applyTheme, useUIStore } from '../ui-store';

/**
 * Theme persistence: the choice is applied to the document AND persisted in
 * two places — `localStorage` for the store's runtime source, and a
 * `nest-theme` cookie the server reads so the root layout renders the `dark`
 * class into the HTML on first paint (no inline script).
 *
 * The DOM is stubbed by hand (no jsdom in this repo): `applyTheme` only
 * touches `window.matchMedia`, `document.documentElement.classList`,
 * `localStorage`, and `document.cookie`.
 */

const g = globalThis as unknown as {
  window?: { matchMedia: (query: string) => { matches: boolean; media: string } };
  document?: {
    documentElement: { classList: { toggle: (...args: unknown[]) => void } };
    cookie: string;
  };
  localStorage?: {
    setItem: (key: string, value: string) => void;
    getItem: (key: string) => string | null;
  };
};

const toggleMock = jest.fn();
const setItemMock = jest.fn();
let systemDark = false;
let cookieJar = '';

beforeEach(() => {
  toggleMock.mockReset();
  setItemMock.mockReset();
  systemDark = false;
  cookieJar = '';
  g.window = {
    matchMedia: (query: string) => ({ matches: systemDark, media: query }),
  };
  g.document = {
    documentElement: { classList: { toggle: toggleMock } },
    cookie: cookieJar,
  };
  g.localStorage = {
    setItem: (key: string, value: string) => setItemMock(key, value),
    getItem: () => null,
  };
  useUIStore.setState({ theme: 'system', isCartOpen: false });
});

describe('applyTheme', () => {
  it('applies dark: toggles the class, stores the choice, writes the cookie', () => {
    applyTheme('dark');

    expect(toggleMock).toHaveBeenCalledWith('dark', true);
    expect(setItemMock).toHaveBeenCalledWith('nest-theme', 'dark');
    expect(g.document?.cookie).toContain('nest-theme=dark');
    expect(g.document?.cookie).toContain('path=/');
    expect(g.document?.cookie).toContain('SameSite=Lax');
  });

  it('applies light: removes the dark class and persists light', () => {
    applyTheme('light');

    expect(toggleMock).toHaveBeenCalledWith('dark', false);
    expect(setItemMock).toHaveBeenCalledWith('nest-theme', 'light');
    expect(g.document?.cookie).toContain('nest-theme=light');
  });

  it('follows the OS on system: dark when the OS is dark', () => {
    systemDark = true;
    applyTheme('system');

    expect(toggleMock).toHaveBeenCalledWith('dark', true);
    expect(setItemMock).toHaveBeenCalledWith('nest-theme', 'system');
  });

  it('follows the OS on system: light when the OS is light', () => {
    systemDark = false;
    applyTheme('system');

    expect(toggleMock).toHaveBeenCalledWith('dark', false);
  });

  it('does nothing without a window', () => {
    delete g.window;

    applyTheme('dark');

    expect(toggleMock).not.toHaveBeenCalled();
    expect(setItemMock).not.toHaveBeenCalled();
  });
});

describe('useUIStore theme actions', () => {
  it('setTheme updates state and persists the choice', () => {
    useUIStore.getState().setTheme('dark');

    expect(useUIStore.getState().theme).toBe('dark');
    expect(setItemMock).toHaveBeenCalledWith('nest-theme', 'dark');
  });

  it('toggleTheme cycles system -> dark -> light -> dark', () => {
    const { toggleTheme } = useUIStore.getState();

    toggleTheme();
    expect(useUIStore.getState().theme).toBe('dark');

    toggleTheme();
    expect(useUIStore.getState().theme).toBe('light');

    toggleTheme();
    expect(useUIStore.getState().theme).toBe('dark');
  });
});
