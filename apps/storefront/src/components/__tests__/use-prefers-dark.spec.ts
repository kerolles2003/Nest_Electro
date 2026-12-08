import { afterEach, describe, expect, it, jest } from '@jest/globals';
import {
  getSystemDarkServerSnapshot,
  getSystemDarkSnapshot,
  subscribeToSystemDark,
} from '../ThemeToggle';

/**
 * The OS-preference contract behind `ThemeToggle` (SF-F-03).
 *
 * The hook itself (`useSyncExternalStore`) is React's API and is not
 * re-tested here; what is pinned is the part this codebase owns: the
 * snapshot the client reads, the snapshot the server renders, and the
 * subscription that re-renders the icon when the OS changes.
 *
 * The server snapshot is `false` on purpose — the server cannot know the
 * OS preference, and the layout renders the light first paint for a
 * first-visit `system` user. `useSyncExternalStore` reconciles the
 * difference without a hydration warning; the old `useState` initializer
 * did not.
 */

const g = globalThis as unknown as {
  window?: {
    matchMedia: (query: string) => {
      matches: boolean;
      media: string;
      addEventListener: (...args: unknown[]) => void;
      removeEventListener: (...args: unknown[]) => void;
    };
  };
};

let systemDark = false;
const addListenerMock = jest.fn();
const removeListenerMock = jest.fn();

function installWindow(): void {
  g.window = {
    matchMedia: () => ({
      matches: systemDark,
      media: '(prefers-color-scheme: dark)',
      addEventListener: addListenerMock,
      removeEventListener: removeListenerMock,
    }),
  };
}

afterEach(() => {
  delete g.window;
  addListenerMock.mockReset();
  removeListenerMock.mockReset();
});

describe('getSystemDarkSnapshot', () => {
  it('reads the live OS preference', () => {
    installWindow();
    systemDark = true;
    expect(getSystemDarkSnapshot()).toBe(true);

    systemDark = false;
    expect(getSystemDarkSnapshot()).toBe(false);
  });
});

describe('getSystemDarkServerSnapshot', () => {
  it('is always false — the server cannot know the OS preference', () => {
    expect(getSystemDarkServerSnapshot()).toBe(false);
  });
});

describe('subscribeToSystemDark', () => {
  it('subscribes to OS changes and unsubscribes on cleanup', () => {
    installWindow();
    const onChange = jest.fn();

    const unsubscribe = subscribeToSystemDark(onChange);

    expect(addListenerMock).toHaveBeenCalledWith('change', onChange);
    unsubscribe();
    expect(removeListenerMock).toHaveBeenCalledWith('change', onChange);
  });
});
