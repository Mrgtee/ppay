import { defineConfig } from "@playwright/test";
const origin = process.env.PPAY_TEST_ORIGIN || "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: origin, headless: true },
  timeout: 45000,
  workers: 1,
  reporter: "list",
  webServer:
    origin === "http://127.0.0.1:3100"
      ? {
          command: "npm run start -- --hostname 127.0.0.1 --port 3100",
          url: "http://127.0.0.1:3100",
          reuseExistingServer: !process.env.CI,
          timeout: 60000,
        }
      : undefined,
});
