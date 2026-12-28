import {defineConfig} from 'vitest/config';

// Separate from vite.config.ts so tests do not start the editor plugins.
export default defineConfig({test: {include: ['tests/**/*.test.ts']}});
