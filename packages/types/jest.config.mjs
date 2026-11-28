import base from '../../jest.frontend-base.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const { frontendJestConfig } = base;

export default frontendJestConfig(
  path.dirname(fileURLToPath(import.meta.url)),
);
