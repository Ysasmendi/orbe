import { defineConfig } from "@playwright/test"
import { existsSync } from "node:fs"

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  timeout: 75_000,
  expect: { timeout: 12000 },
  workers: 1,
  reporter: "list",
  use: {
    actionTimeout: 15000,
    baseURL: "http://127.0.0.1:4173/",
    viewport: { width: 1180, height: 760 },
    reducedMotion: "reduce",
    locale: "es-ES",
    // The stored copy would hide the requests that tests intercept. It has
    // its own test in offline.e2e.ts.
    serviceWorkers: "block",
    // A returning visitor. The first visit has its own test.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:4173",
          localStorage: [{ name: "orbe:visited", value: "true" }],
        },
      ],
    },
    screenshot: "only-on-failure",
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
      args: ["--enable-unsafe-swiftshader"],
    },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    gracefulShutdown: { signal: "SIGINT", timeout: 3000 },
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: !process.env.CI,
  },
})
