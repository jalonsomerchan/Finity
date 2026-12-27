import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  use: { baseURL: "http://localhost:4382" },
  webServer: {
    command: "npm run preview -- --port 4382 --strictPort",
    url: "http://localhost:4382",
  },
});
