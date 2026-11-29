import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for the Conduit E2E test suite.
 *
 * - Frontend (React/Vite):   http://localhost:3000   (HashRouter: /#/login, /#/editor ...)
 * - Backend  (Express API):  http://localhost:3001/api
 * - Database (PostgreSQL):   checked directly from tests via tests/helpers/db.ts
 *
 * If the app is not already running, Playwright starts it with `npm run dev`
 * from the project root and waits until the API answers.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 7_000 },

  // All tests share one database, so run them one at a time for stable results.
  fullyParallel: false,
  workers: 1,
  retries: 0,

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'results.json' }],
  ],

  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
  },

  // Cross-browser: Chromium (Chrome/Edge), Firefox (Gecko) and WebKit (Safari)
  // Each browser writes to its own results folder, so runs can't delete each other's files.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, outputDir: 'test-results/chromium' },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, outputDir: 'test-results/firefox' },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, outputDir: 'test-results/webkit' },
  ],

  webServer: {
    command: 'npm run dev',
    cwd: '..',
    url: 'http://localhost:3001/api/tags',
    reuseExistingServer: true,
    timeout: 120_000,
    // Show the app's console output, so database/connection errors are visible
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
