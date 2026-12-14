import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    // Dates are formatted in en-IN and compared in local time; pin the zone so
    // results don't depend on the machine running the tests.
    env: { TZ: 'Asia/Kolkata' },
  },
});
