import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/candidate",
  outputDir: "./test-results-auth",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:4402", trace: "off", screenshot: "off", video: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev:candidate",
    url: "http://127.0.0.1:4402/acceso/",
    reuseExistingServer: false,
  },
});
