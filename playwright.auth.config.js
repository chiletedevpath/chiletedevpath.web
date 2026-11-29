import { defineConfig, devices } from "@playwright/test";
const port = Number(process.env.PLATFORM_TEST_PORT || 4400);
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./tests/platform",
  outputDir: "./test-results-auth",
  workers: 1,
  // Never capture credentials, MFA secrets or sessions in traces, screenshots or video.
  use: { baseURL, trace: "off", screenshot: "off", video: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port}`,
    url: `${baseURL}/acceso/`,
    reuseExistingServer: true,
  },
});
