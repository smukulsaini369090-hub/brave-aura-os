const path = require("path");
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: ".",
  timeout: 30000,
  retries: 0,
  use: {
    browserName: "chromium",
    headless: true,
  },
  webServer: {
    command: "python -m http.server 4173 --directory ../03-aura-extension",
    url: "http://127.0.0.1:4173/newtab.html",
    reuseExistingServer: true,
    timeout: 15000,
  },
});
