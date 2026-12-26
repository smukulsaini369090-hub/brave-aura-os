import { createIcon } from "./icons.js";
import {
  SEARCH_ENGINES,
  fetchWorkspaceSnapshot,
  focusTab,
  searchBookmarks,
  searchHistory,
  updateTabGroup,
} from "./bridge.js";
import { normalizeInputUrl } from "./storage.js";

export function createSpotlightController({
  backdrop,
  input,
  resultsEl,
  countEl,
  getEngineId,
  onAfterAction,
}) {
  let active = false;
  let selectedIndex = 0;
  let items = [];
  let lastTrigger = null;
  let debounceTimer = null;

  function open(initialQuery = "", trigger = null) {
    active = true;
    lastTrigger = trigger || document.activeElement;
    backdrop.hidden = false;
    input.value = initialQuery;
    input.focus();
    selectedIndex = 0;
    runSearch(initialQuery);
  }

  function close() {
    if (!active) return;
    active = false;
    backdrop.hidden = true;
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
    lastTrigger = null;
  }

  function renderLoading() {
    resultsEl.textContent = "";
    for (let i = 0; i < 4; i++) {
      const bar = document.createElement("div");
      bar.className = "skeleton-bar skeleton-spotlight-row";
      resultsEl.appendChild(bar);
    }
    countEl.textContent = "Searching...";
  }

  async function runSearch(rawQuery) {
    const q = (rawQuery || "").trim().toLowerCase();
    renderLoading();

    try {
      const [snap, bookmarks, history] = await Promise.all([
        fetchWorkspaceSnapshot(),
        q ? searchBookmarks(q) : Promise.resolve([]),
        q ? searchHistory(q) : Promise.resolve([]),
      ]);

      if (!active) return;

      const built = [];

      // Native Tab Groups
      const matchingGroups = snap.groups.filter((g) => {
        if (!q) return true;
        return (g.title || "Untitled Group").toLowerCase().includes(q) || g.color.includes(q);
      });
      for (const g of matchingGroups.slice(0, 6)) {
        const memberCount = snap.tabs.filter((t) => t.groupId === g.id).length;
        built.push({
          section: "Tab Groups",
          icon: "layers",
          title: g.title || "Untitled Group",
          subtitle: `${memberCount} ${memberCount === 1 ? "tab" : "tabs"} · ${g.collapsed ? "Expand" : "Collapse"} group`,
          badge: g.color,
          run: async () => {
            await updateTabGroup(g.id, { collapsed: !g.collapsed });
            if (onAfterAction) onAfterAction(`Group ${g.collapsed ? "expanded" : "collapsed"}`);
          },
        });
      }

      // Open Tabs
      const matchingTabs = snap.tabs.filter((t) => {
        if (!q) return true;
        return t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q);
      });
      for (const t of matchingTabs.slice(0, 8)) {
        built.push({
          section: "Open Tabs",
          icon: "globe",
          title: t.title,
          subtitle: t.url,
          run: async () => {
            await focusTab(t.id);
          },
        });
      }

      // Bookmarks
      for (const bm of bookmarks) {
        built.push({
          section: "Bookmarks",
          icon: "bookmark",
          title: bm.title,
          subtitle: bm.url,
          run: () => window.location.assign(bm.url),
        });
      }

      // History
      for (const h of history) {
        built.push({
          section: "History",
          icon: "clock",
          title: h.title,
          subtitle: h.url,
          run: () => window.location.assign(h.url),
        });
      }

      // Web Search or Direct URL
      if (q) {
        const directUrl = !q.includes(" ") && q.includes(".") ? normalizeInputUrl(rawQuery) : null;
        if (directUrl) {
          built.push({
            section: "Navigate",
            icon: "arrowRight",
            title: `Open ${directUrl}`,
            subtitle: "Direct URL navigation",
            run: () => window.location.assign(directUrl),
          });
        }
        const engineId = getEngineId();
        const engine = SEARCH_ENGINES.find((e) => e.id === engineId) || SEARCH_ENGINES[0];
        built.push({
          section: "Web Search",
          icon: "search",
          title: `Search ${engine.label} for "${rawQuery.trim()}"`,
          subtitle: engine.url.replace(/^https?:\/\//, ""),
          run: () => window.location.assign(engine.url + encodeURIComponent(rawQuery.trim())),
        });
      }

      items = built;
      selectedIndex = 0;
      renderResults();
    } catch {
      resultsEl.textContent = "";
      const err = document.createElement("div");
      err.className = "state-card";
      const title = document.createElement("p");
      title.className = "state-title";
      title.textContent = "Spotlight could not load browser items.";
      const desc = document.createElement("p");
      desc.className = "state-desc";
      desc.textContent = "Verify AuraOS permissions in brave://extensions and retry.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "btn btn-secondary btn-sm";
      retry.textContent = "Retry Search";
      retry.addEventListener("click", () => runSearch(input.value));
      err.append(title, desc, retry);
      resultsEl.appendChild(err);
      countEl.textContent = "Error";
    }
  }

  function renderResults() {
    resultsEl.textContent = "";
    countEl.textContent = `${items.length} ${items.length === 1 ? "result" : "results"}`;

    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "state-card";
      empty.appendChild(createIcon("search", 24));
      const p = document.createElement("p");
      p.className = "state-desc";
      p.textContent = "Type to search open tabs, native Tab Groups, bookmarks, history, or the web.";
      empty.appendChild(p);
      resultsEl.appendChild(empty);
      return;
    }

    let currentSection = "";
    items.forEach((item, idx) => {
      if (item.section !== currentSection) {
        currentSection = item.section;
        const label = document.createElement("p");
        label.className = "spotlight-group-label";
        label.textContent = currentSection;
        resultsEl.appendChild(label);
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spotlight-item";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === selectedIndex));
      if (item.badge) {
        btn.dataset.groupColor = item.badge;
        const dot = document.createElement("span");
        dot.className = "group-dot";
        dot.setAttribute("aria-hidden", "true");
        btn.appendChild(dot);
      } else {
        btn.appendChild(createIcon(item.icon, 16));
      }

      const meta = document.createElement("span");
      meta.className = "spotlight-item-meta";
      const title = document.createElement("span");
      title.className = "spotlight-item-title";
      title.textContent = item.title;
      const sub = document.createElement("span");
      sub.className = "spotlight-item-sub";
      sub.textContent = item.subtitle;
      meta.append(title, sub);
      btn.appendChild(meta);

      btn.addEventListener("mouseenter", () => {
        selectedIndex = idx;
        syncSelection();
      });
      btn.addEventListener("click", async () => {
        close();
        await item.run();
      });

      resultsEl.appendChild(btn);
    });
  }

  function syncSelection() {
    const nodes = resultsEl.querySelectorAll(".spotlight-item");
    nodes.forEach((node, idx) => {
      const selected = idx === selectedIndex;
      node.setAttribute("aria-selected", String(selected));
      if (selected) node.scrollIntoView({ block: "nearest" });
    });
  }

  input.addEventListener("input", () => {
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => runSearch(input.value), 80);
  });

  input.addEventListener("keydown", async (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (items.length > 0) {
        selectedIndex = (selectedIndex + 1) % items.length;
        syncSelection();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length > 0) {
        selectedIndex = (selectedIndex - 1 + items.length) % items.length;
        syncSelection();
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = items[selectedIndex];
      if (chosen) {
        close();
        await chosen.run();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  });

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });

  document.addEventListener("keydown", (e) => {
    if (!active) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "Tab") {
      const sheet = backdrop.querySelector(".spotlight-sheet") || backdrop;
      const focusables = Array.from(
        sheet.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href]')
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });

  return {
    open,
    close,
    toggle: (initialQuery = "", trigger = null) => {
      if (active) close();
      else open(initialQuery, trigger);
    },
    isOpen: () => active,
  };
}
