import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/release",
  outputDir: "./test-results-auth",
  workers: 1,
  use: { trace: "off", screenshot: "off", video: "off", serviceWorkers: "block" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
