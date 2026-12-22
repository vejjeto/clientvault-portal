import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3014",
    headless: true,
  },
  webServer: {
    command: "pnpm start",
    url: "http://localhost:3014/api/health",
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
