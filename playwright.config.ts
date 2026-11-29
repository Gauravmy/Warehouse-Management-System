import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against an ALREADY RUNNING frontend and backend.
 * No `webServer` is configured on purpose: the evaluator starts the servers.
 *
 *   UI_BASE_URL (or BASE_URL)  frontend origin  (default http://127.0.0.1:5173)
 *   API_BASE_URL               backend origin   (default http://127.0.0.1:8000)
 *   EVAL_*_USERNAME / EVAL_*_PASSWORD           demo credentials
 *   PLAYWRIGHT_JSON_OUTPUT_FILE                 full JSON report path
 */
const uiBaseUrl = (process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173").replace(/\/+$/, "");
const jsonOutput = process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "test-results/results.json";

export default defineConfig({
  testDir: "./e2e",
  // Tests share one warehouse, so run them serially for deterministic state.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["json", { outputFile: jsonOutput }]],
  use: {
    baseURL: uiBaseUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
