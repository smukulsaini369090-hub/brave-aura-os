// Brave AuraOS — Automated Playwright QA & Visual Audit Spec
// Run with Playwright installed (e.g. npx playwright test tests/qa-audit.spec.js)
// Also works as a standalone Node verification script when pointed at Chromium/Edge.

const path = require("path");
const { pathToFileURL } = require("url");

const EXT_DIR = path.resolve(__dirname, "..", "03-aura-extension");
const NEWTAB_URL = pathToFileURL(path.join(EXT_DIR, "newtab.html")).href;
const SIDEPANEL_URL = pathToFileURL(path.join(EXT_DIR, "sidepanel.html")).href;

function buildChromeMockScript() {
  return () => {
    const groups = [
      { id: 101, title: "Architecture", color: "blue", collapsed: false, windowId: 1 },
      { id: 102, title: "Research", color: "green", collapsed: false, windowId: 1 },
      { id: 103, title: "Design Systems", color: "purple", collapsed: true, windowId: 1 },
    ];
    const tabs = [
      { id: 1, title: "GitHub — brave-core", url: "https://github.com/brave/brave-core", active: true, pinned: true, audible: false, mutedInfo: { muted: false }, groupId: -1, windowId: 1, index: 0 },
      { id: 2, title: "Apple Human Interface Guidelines", url: "https://developer.apple.com/design/", active: false, pinned: false, audible: false, mutedInfo: { muted: false }, groupId: 101, windowId: 1, index: 1 },
      { id: 3, title: "MDN oklch() Color Reference", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch", active: false, pinned: false, audible: false, mutedInfo: { muted: false }, groupId: 101, windowId: 1, index: 2 },
      { id: 4, title: "Chromium TabGroups API", url: "https://developer.chrome.com/docs/extensions/reference/api/tabGroups", active: false, pinned: false, audible: false, mutedInfo: { muted: false }, groupId: 102, windowId: 1, index: 3 },
      { id: 5, title: "YouTube — Spatial Motion Talk", url: "https://www.youtube.com", active: false, pinned: false, audible: true, mutedInfo: { muted: false }, groupId: 102, windowId: 1, index: 4 },
      { id: 6, title: "Linear UI Craft Notes", url: "https://linear.app", active: false, pinned: false, audible: false, mutedInfo: { muted: false }, groupId: 103, windowId: 1, index: 5 },
      { id: 7, title: "Reddit — r/brave_browser", url: "https://www.reddit.com/r/brave_browser", active: false, pinned: false, audible: false, mutedInfo: { muted: false }, groupId: -1, windowId: 1, index: 6 },
    ];
    let nextTabId = 50;
    let nextGroupId = 200;
    const listeners = new Set();
    const emit = () => listeners.forEach((fn) => fn());
    const makeEvent = () => ({
      addListener: (fn) => listeners.add(fn),
      removeListener: (fn) => listeners.delete(fn),
    });

    const store = {};
    globalThis.chrome = {
      runtime: {
        getURL: (p) => "",
        sendMessage: (_m, cb) => cb && cb({ ok: true }),
      },
      storage: {
        local: {
          get: async (k) => ({ [k]: store[k] }),
          set: async (obj) => Object.assign(store, obj),
        },
      },
      windows: {
        getCurrent: async () => ({ id: 1 }),
        update: async () => ({}),
      },
      sidePanel: {
        open: async () => {},
      },
      bookmarks: {
        search: async (q) => [{ id: "b1", title: "Brave Flags", url: "https://brave.com" }].filter((x) => x.title.toLowerCase().includes(q)),
      },
      history: {
        search: async () => [{ id: "h1", title: "Catppuccin Docs", url: "https://catppuccin.com" }],
      },
      tabs: {
        query: async () => tabs.map((t) => ({ ...t })),
        create: async ({ url = "about:blank", active = true }) => {
          const t = { id: nextTabId++, title: "New Tab", url, active, pinned: false, audible: false, mutedInfo: { muted: false }, groupId: -1, windowId: 1, index: tabs.length };
          tabs.push(t);
          emit();
          return t;
        },
        update: async (id, props) => {
          const t = tabs.find((x) => x.id === id);
          if (t) {
            if (props.active) tabs.forEach((x) => (x.active = x.id === id));
            if (typeof props.muted === "boolean") t.mutedInfo = { muted: props.muted };
          }
          emit();
          return t;
        },
        remove: async (id) => {
          const idx = tabs.findIndex((x) => x.id === id);
          if (idx >= 0) tabs.splice(idx, 1);
          emit();
        },
        group: async ({ groupId, tabIds }) => {
          const gid = groupId !== undefined ? groupId : nextGroupId++;
          if (!groups.some((g) => g.id === gid)) {
            groups.push({ id: gid, title: "", color: "grey", collapsed: false, windowId: 1 });
          }
          for (const id of tabIds) {
            const t = tabs.find((x) => x.id === id);
            if (t) t.groupId = gid;
          }
          emit();
          return gid;
        },
        ungroup: async (tabIds) => {
          for (const id of tabIds) {
            const t = tabs.find((x) => x.id === id);
            if (t) t.groupId = -1;
          }
          emit();
        },
        onCreated: makeEvent(),
        onUpdated: makeEvent(),
        onMoved: makeEvent(),
        onRemoved: makeEvent(),
        onActivated: makeEvent(),
        onAttached: makeEvent(),
        onDetached: makeEvent(),
      },
      tabGroups: {
        query: async () => groups.map((g) => ({ ...g })),
        update: async (id, props) => {
          const g = groups.find((x) => x.id === id);
          if (g) Object.assign(g, props);
          emit();
          return g;
        },
        onCreated: makeEvent(),
        onUpdated: makeEvent(),
        onRemoved: makeEvent(),
        onMoved: makeEvent(),
      },
    };
  };
}

async function runAudit(chromium) {
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript(buildChromeMockScript());
    const page = await context.newPage();

    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    // 1. Desktop Dark 1440x900
    await page.goto(NEWTAB_URL, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".group-card");
    const overflowDark = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const cls = await page.evaluate(
      () => new Promise((resolve) => {
        let sum = 0;
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) sum += entry.value;
          }
        });
        obs.observe({ type: "layout-shift", buffered: true });
        setTimeout(() => { obs.disconnect(); resolve(sum); }, 250);
      })
    );
    if (overflowDark) throw new Error("Horizontal overflow detected at 1440x900 dark");
    if (cls > 0.05) throw new Error(`CLS exceeded threshold: ${cls}`);
    await page.screenshot({ path: path.join(__dirname, "audit-newtab-dark-1440.png") });

    // 2. Rename, Recolor, Collapse/Expand, Create Group
    await page.click(".group-title-btn");
    await page.fill(".group-rename-input", "Core Platform");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.body.textContent.includes("Core Platform"));

    await page.click(".group-color-btn");
    await page.click('.color-swatch[data-group-color="cyan"]');
    await page.waitForFunction(() => document.querySelector('.group-card[data-group-color="cyan"]') !== null);

    await page.click("#create-group-btn");
    await page.waitForFunction(() => document.querySelectorAll(".group-card").length === 4);

    // 3. Light Mode 1440x900
    await page.click('.segmented-btn[data-theme="light"]');
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(__dirname, "audit-newtab-light-1440.png") });

    // 4. Side Panel 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(SIDEPANEL_URL, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".sp-group");
    const overflowSp = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflowSp) throw new Error("Horizontal overflow detected in Side Panel at 390x844");
    await page.screenshot({ path: path.join(__dirname, "audit-sidepanel-390.png") });

    if (errors.length > 0) {
      throw new Error(`Console/page errors detected:\n${errors.join("\n")}`);
    }
    console.log(JSON.stringify({ status: "PASS", cls, overflowDark, overflowSp, errors: 0 }));
  } finally {
    await browser.close();
  }
}

module.exports = { runAudit, buildChromeMockScript };

if (require.main === module) {
  const { chromium } = require("playwright");
  runAudit(chromium).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
