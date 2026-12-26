(() => {
  "use strict";
  if (globalThis.__auraSpotlightMounted) return;
  globalThis.__auraSpotlightMounted = true;

  const HOST = location.hostname.toLowerCase();
  let prefs = {
    spotlightEnabled: true,
    disabledDomains: [],
    scrollbarDomains: [],
    theme: "system",
  };

  let hostEl = null;
  let shadow = null;
  let overlay = null;
  let inputEl = null;
  let listEl = null;
  let countEl = null;
  let items = [];
  let selectedIdx = 0;
  let isOpen = false;
  let scrollbarStyleEl = null;

  function matchesDomainList(list) {
    return Array.isArray(list) && list.some((d) => {
      const clean = d.trim().toLowerCase();
      return clean && (HOST === clean || HOST.endsWith(`.${clean}`));
    });
  }

  function applyOptionalScrollbarPolish() {
    const enabled = matchesDomainList(prefs.scrollbarDomains);
    if (enabled && !scrollbarStyleEl) {
      scrollbarStyleEl = document.createElement("style");
      scrollbarStyleEl.textContent =
        "html { scrollbar-width: thin; scroll-behavior: smooth; }";
      document.head?.appendChild(scrollbarStyleEl);
    } else if (!enabled && scrollbarStyleEl) {
      scrollbarStyleEl.remove();
      scrollbarStyleEl = null;
    }
  }

  function resolveTheme() {
    if (prefs.theme === "dark" || prefs.theme === "light") return prefs.theme;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function buildShadowDom() {
    hostEl = document.createElement("div");
    hostEl.setAttribute("data-aura-spotlight-host", "true");
    shadow = hostEl.attachShadow({ mode: "closed" });

    const style = document.createElement("style");
    style.textContent = `
      :host { all: initial; }
      .wrap {
        --p-bg-dark: oklch(0.165 0.011 252 / 0.84);
        --p-bg-light: oklch(0.992 0.002 250 / 0.88);
        --p-scrim-dark: oklch(0.08 0.008 258 / 0.56);
        --p-scrim-light: oklch(0.2 0.01 258 / 0.24);
        --p-ink-dark: oklch(0.955 0.006 250);
        --p-ink-light: oklch(0.19 0.014 256);
        --p-muted-dark: oklch(0.71 0.012 252);
        --p-muted-light: oklch(0.45 0.014 256);
        --p-border-dark: oklch(1 0 0 / 0.16);
        --p-border-light: oklch(0.15 0.01 250 / 0.12);
        --p-wash-dark: oklch(1 0 0 / 0.08);
        --p-wash-light: oklch(0.15 0.01 250 / 0.06);
        --p-accent-dark: oklch(0.72 0.135 245);
        --p-accent-light: oklch(0.51 0.175 252);
        --bg: var(--p-bg-dark);
        --scrim: var(--p-scrim-dark);
        --ink: var(--p-ink-dark);
        --muted: var(--p-muted-dark);
        --border: var(--p-border-dark);
        --wash: var(--p-wash-dark);
        --accent: var(--p-accent-dark);
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding: 12vh 16px 24px;
        background: var(--scrim);
        -webkit-backdrop-filter: blur(12px) saturate(150%);
        backdrop-filter: blur(12px) saturate(150%);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Inter", system-ui, sans-serif;
      }
      .wrap[data-theme="light"] {
        --bg: var(--p-bg-light);
        --scrim: var(--p-scrim-light);
        --ink: var(--p-ink-light);
        --muted: var(--p-muted-light);
        --border: var(--p-border-light);
        --wash: var(--p-wash-light);
        --accent: var(--p-accent-light);
      }
      .wrap[hidden] { display: none; }
      .sheet {
        width: 100%;
        max-width: 620px;
        box-sizing: border-box;
        padding: 16px;
        border-radius: 24px;
        background: var(--bg);
        color: var(--ink);
        border: 1px solid var(--border);
        box-shadow: inset 0 1px 0 oklch(1 0 0 / 0.14), 0 24px 64px oklch(0 0 0 / 0.38);
        -webkit-backdrop-filter: blur(40px) saturate(200%);
        backdrop-filter: blur(40px) saturate(200%);
      }
      .input-row {
        display: flex;
        align-items: center;
        gap: 12px;
        height: 44px;
        padding: 0 12px;
        border-radius: 8px;
        background: var(--wash);
        border: 1px solid var(--border);
      }
      input {
        flex: 1 1 auto;
        min-width: 0;
        border: 0;
        outline: none;
        background: transparent;
        color: var(--ink);
        font-family: inherit;
        font-size: 14px;
      }
      input::placeholder { color: var(--muted); }
      .list {
        margin-top: 12px;
        max-height: 320px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .item {
        width: 100%;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        padding: 8px 12px;
        border-radius: 8px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--ink);
        text-align: left;
        font-family: inherit;
        cursor: pointer;
      }
      .item[aria-selected="true"], .item:hover {
        background: var(--wash);
        border-color: var(--border);
      }
      .title { font-size: 13px; font-weight: 500; }
      .sub { font-size: 11px; color: var(--muted); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .footer {
        margin-top: 12px;
        padding-top: 8px;
        border-top: 1px solid var(--border);
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        color: var(--muted);
        font-variant-numeric: tabular-nums;
      }
      .kbd {
        padding: 2px 8px;
        border-radius: 6px;
        border: 1px solid var(--border);
        background: var(--wash);
        color: var(--muted);
        font-size: 11px;
      }
    `;

    overlay = document.createElement("div");
    overlay.className = "wrap";
    overlay.hidden = true;
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });

    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "AuraOS Spotlight");

    const row = document.createElement("div");
    row.className = "input-row";
    inputEl = document.createElement("input");
    inputEl.type = "search";
    inputEl.placeholder = "Switch tab, collapse Tab Group, search bookmarks or history...";
    inputEl.setAttribute("aria-label", "Spotlight search");
    const esc = document.createElement("span");
    esc.className = "kbd";
    esc.textContent = "Esc";
    row.append(inputEl, esc);

    listEl = document.createElement("div");
    listEl.className = "list";
    listEl.setAttribute("role", "listbox");

    const footer = document.createElement("div");
    footer.className = "footer";
    countEl = document.createElement("span");
    countEl.textContent = "0 results";
    const hint = document.createElement("span");
    hint.textContent = "Arrow keys · Enter to jump";
    footer.append(countEl, hint);

    sheet.append(row, listEl, footer);
    overlay.appendChild(sheet);
    shadow.append(style, overlay);
    document.documentElement.appendChild(hostEl);

    inputEl.addEventListener("input", () => fetchResults(inputEl.value));
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (items.length) {
          selectedIdx = (selectedIdx + 1) % items.length;
          syncSelected();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (items.length) {
          selectedIdx = (selectedIdx - 1 + items.length) % items.length;
          syncSelected();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        const chosen = items[selectedIdx];
        if (chosen) {
          close();
          chosen.run();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    });
  }

  function syncSelected() {
    Array.from(listEl.querySelectorAll(".item")).forEach((node, idx) => {
      node.setAttribute("aria-selected", String(idx === selectedIdx));
      if (idx === selectedIdx) node.scrollIntoView({ block: "nearest" });
    });
  }

  function renderItems() {
    listEl.textContent = "";
    countEl.textContent = `${items.length} ${items.length === 1 ? "result" : "results"}`;
    items.forEach((it, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "item";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === selectedIdx));
      const t = document.createElement("span");
      t.className = "title";
      t.textContent = it.title;
      const s = document.createElement("span");
      s.className = "sub";
      s.textContent = it.sub;
      btn.append(t, s);
      btn.addEventListener("mouseenter", () => {
        selectedIdx = idx;
        syncSelected();
      });
      btn.addEventListener("click", () => {
        close();
        it.run();
      });
      listEl.appendChild(btn);
    });
  }

  function fetchResults(rawQuery) {
    const q = (rawQuery || "").trim().toLowerCase();
    chrome.runtime.sendMessage({ type: "AURA_GET_SPOTLIGHT_DATA", query: q }, (res) => {
      if (!res?.ok) return;
      const built = [];
      for (const g of res.groups || []) {
        const label = g.title || "Untitled Group";
        if (!q || label.toLowerCase().includes(q) || g.color.includes(q)) {
          built.push({
            title: `Tab Group: ${label}`,
            sub: `${g.collapsed ? "Expand" : "Collapse"} native ${g.color} group`,
            run: () => chrome.runtime.sendMessage({ type: "AURA_TOGGLE_GROUP", groupId: g.id, collapsed: !g.collapsed }),
          });
        }
      }
      for (const t of res.tabs || []) {
        if (!q || t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q)) {
          built.push({
            title: t.title,
            sub: `Open tab · ${t.url}`,
            run: () => chrome.runtime.sendMessage({ type: "AURA_FOCUS_TAB", tabId: t.id }),
          });
        }
      }
      for (const b of res.bookmarks || []) {
        built.push({
          title: b.title,
          sub: `Bookmark · ${b.url}`,
          run: () => chrome.runtime.sendMessage({ type: "AURA_OPEN_URL", url: b.url }),
        });
      }
      for (const h of res.history || []) {
        built.push({
          title: h.title,
          sub: `History · ${h.url}`,
          run: () => chrome.runtime.sendMessage({ type: "AURA_OPEN_URL", url: h.url }),
        });
      }
      items = built.slice(0, 18);
      selectedIdx = 0;
      renderItems();
    });
  }

  function open() {
    if (!prefs.spotlightEnabled || matchesDomainList(prefs.disabledDomains)) return;
    if (!hostEl) buildShadowDom();
    overlay.dataset.theme = resolveTheme();
    overlay.hidden = false;
    isOpen = true;
    inputEl.value = "";
    inputEl.focus();
    fetchResults("");
  }

  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    isOpen = false;
  }

  function toggle() {
    if (isOpen) close();
    else open();
  }

  chrome.runtime.sendMessage({ type: "AURA_GET_CONTENT_PREFS" }, (res) => {
    if (res?.ok) {
      prefs = res;
      applyOptionalScrollbarPolish();
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "AURA_TOGGLE_SPOTLIGHT") toggle();
  });

  if (globalThis.chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.aura_settings_v1?.newValue) return;
      const next = changes.aura_settings_v1.newValue;
      prefs = {
        spotlightEnabled: Boolean(next.spotlightEnabled),
        disabledDomains: Array.isArray(next.disabledDomains) ? next.disabledDomains : [],
        scrollbarDomains: Array.isArray(next.scrollbarDomains) ? next.scrollbarDomains : [],
        theme: next.theme || "system",
      };
      applyOptionalScrollbarPolish();
      if (overlay) {
        overlay.dataset.theme = resolveTheme();
      }
      if (isOpen && (!prefs.spotlightEnabled || matchesDomainList(prefs.disabledDomains))) {
        close();
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "Space") {
      if (!prefs.spotlightEnabled || matchesDomainList(prefs.disabledDomains)) return;
      e.preventDefault();
      toggle();
    } else if (isOpen && e.key === "Escape") {
      e.preventDefault();
      close();
    }
  });
})();
