/**
 * Shared Jest configuration for the frontend apps (`apps/storefront`,
 * `apps/admin`) and `@nest/types`.
 *
 * Why this file exists: neither frontend app had ANY unit-test setup (no
 * runner, no config, no tests) — the previous mission changed 142 files
 * without adding a single test file. These suites are the permanent
 * regression net for the refactored architecture.
 *
 * ## How `ts-jest` is found
 *
 * Each app declares `jest`, `ts-jest` and `@jest/globals` as devDependencies
 * (same versions as the API, the workspace's existing Jest owner). After a
 * real `pnpm install` they resolve from the app's own `node_modules`.
 * Until then — the sandbox cannot run `pnpm install` (chown EPERM, see the
 * verification report) — they resolve from the API workspace's installed
 * copy via the fallback below. The fallback is repo-relative, not
 * machine-absolute, so it keeps working on any checkout that has the API
 * installed, which every checkout does.
 *
 * Run from the repo root, e.g.:
 *   apps/api/node_modules/.bin/jest --config apps/storefront/jest.config.js
 * or, after a real install, `pnpm --filter storefront test`.
 */
const path = require('node:path');

function resolveFromAppOrApi(appDir, name) {
  try {
    return require.resolve(name, { paths: [appDir] });
  } catch {
    return require.resolve(name, {
      paths: [path.join(appDir, '..', '..', 'apps', 'api')],
    });
  }
}

/**
 * @param {string} appDir - absolute path of the app/package directory.
 * @param {{ testMatch?: string[], extraMapper?: Record<string, string> }} [opts]
 */
function frontendJestConfig(appDir, opts = {}) {
  return {
    rootDir: appDir,
    testEnvironment: 'node',
    testMatch: opts.testMatch ?? ['<rootDir>/src/**/__tests__/**/*.spec.ts?(x)'],
    transform: {
      '^.+\\.tsx?$': [
        resolveFromAppOrApi(appDir, 'ts-jest'),
        { tsconfig: '<rootDir>/tsconfig.test.json' },
      ],
    },
    moduleNameMapper: {
      '^@/(.*)$': '<rootDir>/src/$1',
      '^@nest/types$': '<rootDir>/../../packages/types/src/index.ts',
      '^@nest/ui$': '<rootDir>/../../packages/ui/src/index.ts',
      '^server-only$': '<rootDir>/test-support/server-only-stub.ts',
      '^next/headers$': '<rootDir>/test-support/next-headers-stub.ts',
      '^next/navigation$': '<rootDir>/test-support/next-navigation-stub.ts',
      '^@jest/globals$': resolveFromAppOrApi(appDir, '@jest/globals'),
      ...(opts.extraMapper ?? {}),
    },
    clearMocks: true,
  };
}

module.exports = { frontendJestConfig };
