import { defineConfig, devices } from "@playwright/test";

// Needs the local Supabase stack (`pnpm db:start`) and .env.local.
process.loadEnvFile?.(".env.local");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node e2e/fixture-shop.mjs",
      url: "http://127.0.0.1:4010/robots.txt",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "pnpm build && pnpm start",
      url: "http://localhost:3100/login",
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
