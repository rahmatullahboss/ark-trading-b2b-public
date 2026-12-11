import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/api/**/*.test.ts', 'test/lib/**/*.test.ts'],
    // Default to the node environment so the source-reading tests that use
    // `new URL('../../src/...', import.meta.url)` keep working.  The
    // browser-DOM helpers used by `emailAttachments.ts` are stubbed at the
    // top of that test file instead of via a global environment, so we
    // don't need happy-dom/jsdom project-wide.
    environment: 'node',
  },
});
