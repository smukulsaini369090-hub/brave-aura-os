import { createIcon } from "./icons.js";
import { STORAGE_KEY, loadSettings } from "./storage.js";
import {
  TAB_GROUP_COLORS,
  closeTab,
  createGroupFromTab,
  createTabInGroup,
  fetchWorkspaceSnapshot,
  focusTab,
  getFaviconUrl,
  hasExtensionTabApis,
  moveTabToGroup,
  subscribeWorkspaceEvents,
  toggleMuteTab,
  updateTabGroup,
} from "./bridge.js";

const els = {
  root: document.documentElement,
  brandIcon: document.getElementById("sp-brand-icon"),
  searchIcon: document.getElementById("sp-search-icon"),
  closeBtn: document.getElementById("sp-close-btn"),
  closeIcon: document.getElementById("sp-close-icon"),
  totalBadge: document.getElementById("sp-total-badge"),
  filterInput: document.getElementById("sp-filter-input"),
  newGroupBtn: document.getElementById("sp-new-group-btn"),
  collapseAllBtn: document.getElementById("sp-collapse-all-btn"),
  content: document.getElementById("sp-content"),
  toast: document.getElementById("toast"),
  toastMessage: document.getElementById("toast-message"),
  toastUndoBtn: document.getElementById("toast-undo-btn"),
};

let snapshot = { isExtension: false, tabs: [], groups: [] };
let draggingTabId = null;
let toastTimer = null;
let allCollapsed = false;
let panelWindowId = null;
let lifecyclePort = null;

function applyThemeFromMode(themeMode) {
  const darkPref = window.matchMedia("(prefers-color-scheme: dark)").matches;
  els.root.dataset.resolvedTheme =
    themeMode === "light" || themeMode === "dark"
      ? themeMode
      : darkPref
        ? "dark"
        : "light";
}

function sendSafe(msg) {
  if (!globalThis.chrome?.runtime?.sendMessage) return;
  try {
    const res = chrome.runtime.sendMessage(msg);
    if (res && typeof res.catch === "function") res.catch(() => {});
  } catch {
    // Ignore when no extension receiver is active.
  }
}

function closeSelf() {
  if (panelWindowId !== null) {
    sendSafe({ type: "AURA_SIDEPANEL_STATE", windowId: panelWindowId, open: false });
  }
  window.close();
}

function showToast(msg) {
  els.toastMessage.textContent = msg;
  els.toastUndoBtn.hidden = true;
  els.toast.hidden = false;
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2400);
}

function createFavicon(tab) {
  const src = tab.favIconUrl || getFaviconUrl(tab.url, 32);
  if (!src) {
    const span = document.createElement("span");
    span.className = "tab-fallback-icon";
    span.appendChild(createIcon("globe", 16));
    return span;
  }
  const img = document.createElement("img");
  img.className = "tab-favicon";
  img.src = src;
  img.alt = "";
  img.addEventListener("error", () => {
    const span = document.createElement("span");
    span.className = "tab-fallback-icon";
    span.appendChild(createIcon("globe", 16));
    img.replaceWith(span);
  });
  return img;
}

function buildTabRow(tab) {
  const li = document.createElement("li");
  li.className = `sp-tab-item${tab.active ? " is-active" : ""}${tab.audible ? " is-audible" : ""}`;
  li.draggable = hasExtensionTabApis();

  li.addEventListener("dragstart", (e) => {
    draggingTabId = tab.id;
    li.classList.add("is-dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(tab.id));
    }
  });

  li.addEventListener("dragend", () => {
    draggingTabId = null;
    li.classList.remove("is-dragging");
    document.querySelectorAll(".is-drop-target").forEach((n) => n.classList.remove("is-drop-target"));
  });

  const mainBtn = document.createElement("button");
  mainBtn.type = "button";
  mainBtn.className = "sp-tab-main";
  mainBtn.appendChild(createFavicon(tab));
  const title = document.createElement("span");
  title.className = "tab-row-title";
  title.textContent = tab.title;
  mainBtn.appendChild(title);
  mainBtn.addEventListener("click", () => focusTab(tab.id));

  const actions = document.createElement("div");
  actions.className = "sp-tab-actions";

  if (tab.audible || tab.muted) {
    const muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "btn btn-ghost btn-icon";
    muteBtn.setAttribute("aria-label", tab.muted ? `Unmute ${tab.title}` : `Mute ${tab.title}`);
    muteBtn.appendChild(createIcon(tab.muted ? "volumeOff" : "volume", 16));
    muteBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await toggleMuteTab(tab.id, !tab.muted);
      refresh();
    });
    actions.appendChild(muteBtn);
  }

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "btn btn-destructive btn-icon";
  closeBtn.setAttribute("aria-label", `Close ${tab.title}`);
  closeBtn.appendChild(createIcon("close", 16));
  closeBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    await closeTab(tab.id);
    refresh();
  });
  actions.appendChild(closeBtn);

  li.append(mainBtn, actions);
  return li;
}

function attachDropTarget(el, targetGroupId) {
  el.addEventListener("dragover", (e) => {
    if (draggingTabId === null) return;
    e.preventDefault();
    el.classList.add("is-drop-target");
  });
  el.addEventListener("dragleave", () => {
    el.classList.remove("is-drop-target");
  });
  el.addEventListener("drop", async (e) => {
    e.preventDefault();
    el.classList.remove("is-drop-target");
    if (draggingTabId === null) return;
    const id = draggingTabId;
    draggingTabId = null;
    await moveTabToGroup(id, targetGroupId);
    showToast(targetGroupId === -1 ? "Removed tab from group" : "Moved tab to group");
    refresh();
  });
}

function render() {
  const q = els.filterInput.value.trim().toLowerCase();
  els.totalBadge.textContent = String(snapshot.tabs.length);
  els.content.textContent = "";

  if (!snapshot.isExtension) {
    const empty = document.createElement("div");
    empty.className = "glass-surface state-card";
    empty.appendChild(createIcon("sidebar", 24));
    const title = document.createElement("p");
    title.className = "state-title";
    title.textContent = "Side Panel ready for Brave";
    const desc = document.createElement("p");
    desc.className = "state-desc";
    desc.textContent = "Load 03-aura-extension in brave://extensions and press Alt+S to manage pinned tabs and native Tab Groups here.";
    empty.append(title, desc);
    els.content.appendChild(empty);
    return;
  }

  const filterTab = (t) => !q || t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q);
  const pinned = snapshot.tabs.filter((t) => t.pinned && filterTab(t));

  if (pinned.length > 0) {
    const sec = document.createElement("section");
    sec.className = "sp-section";
    const lbl = document.createElement("h2");
    lbl.className = "sp-section-label";
    lbl.textContent = "Pinned";
    const grid = document.createElement("div");
    grid.className = "sp-pinned-grid";
    for (const t of pinned) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `sp-pin-tile${t.active ? " is-active" : ""}`;
      tile.setAttribute("aria-label", t.title);
      tile.title = t.title;
      tile.appendChild(createFavicon(t));
      tile.addEventListener("click", () => focusTab(t.id));
      grid.appendChild(tile);
    }
    sec.append(lbl, grid);
    els.content.appendChild(sec);
  }

  // Tab Groups
  const visibleGroups = snapshot.groups.filter((g) => {
    const members = snapshot.tabs.filter((t) => t.groupId === g.id && filterTab(t));
    return !q || (g.title || "Untitled Group").toLowerCase().includes(q) || members.length > 0;
  });

  const groupSection = document.createElement("section");
  groupSection.className = "sp-section";
  const glabel = document.createElement("h2");
  glabel.className = "sp-section-label";
  glabel.textContent = q
    ? `Tab Groups (${visibleGroups.length} of ${snapshot.groups.length})`
    : `Tab Groups (${snapshot.groups.length})`;
  groupSection.appendChild(glabel);

  if (snapshot.groups.length === 0) {
    const empty = document.createElement("div");
    empty.className = "glass-surface state-card";
    empty.appendChild(createIcon("layers", 20));
    const desc = document.createElement("p");
    desc.className = "state-desc";
    desc.textContent = "No active Tab Groups yet. Use Group Current Tab above to start organizing.";
    empty.appendChild(desc);
    groupSection.appendChild(empty);
  } else if (visibleGroups.length === 0) {
    const empty = document.createElement("div");
    empty.className = "glass-surface state-card";
    const desc = document.createElement("p");
    desc.className = "state-desc";
    desc.textContent = "No Tab Groups match that filter.";
    empty.appendChild(desc);
    groupSection.appendChild(empty);
  } else {
    for (const g of visibleGroups) {
      const members = snapshot.tabs.filter((t) => t.groupId === g.id && filterTab(t));

      const box = document.createElement("article");
      box.className = "glass-surface sp-group";
      box.dataset.groupColor = g.color;
      attachDropTarget(box, g.id);

      const header = document.createElement("div");
      header.className = "group-header";

      const dotBtn = document.createElement("span");
      dotBtn.className = "group-dot";
      dotBtn.setAttribute("aria-hidden", "true");

      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "group-title-btn";
      titleBtn.textContent = g.title || "Untitled Group";
      titleBtn.setAttribute("aria-expanded", String(!g.collapsed));
      titleBtn.addEventListener("click", async () => {
        await updateTabGroup(g.id, { collapsed: !g.collapsed });
        refresh();
      });

      const count = document.createElement("span");
      count.className = "group-count";
      count.textContent = String(members.length);

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn btn-ghost btn-icon";
      addBtn.setAttribute("aria-label", `New tab in ${g.title || "group"}`);
      addBtn.appendChild(createIcon("plus", 16));
      addBtn.addEventListener("click", async () => {
        await createTabInGroup(g.id);
        refresh();
      });

      header.append(dotBtn, titleBtn, count, addBtn);
      box.appendChild(header);

      if (!g.collapsed || q) {
        const list = document.createElement("ul");
        list.className = "sp-tab-list";
        for (const t of members) {
          list.appendChild(buildTabRow(t));
        }
        box.appendChild(list);
      }

      groupSection.appendChild(box);
    }
  }
  els.content.appendChild(groupSection);

  // Ungrouped Tabs
  const ungrouped = snapshot.tabs.filter((t) => !t.pinned && t.groupId === -1 && filterTab(t));
  if (!q || ungrouped.length > 0) {
    const ugSection = document.createElement("section");
    ugSection.className = "sp-section";
    const ulabel = document.createElement("h2");
    ulabel.className = "sp-section-label";
    ulabel.textContent = `Ungrouped (${ungrouped.length})`;
    ugSection.appendChild(ulabel);

    const ugZone = document.createElement("div");
    ugZone.className = "sp-ungroup-zone";
    attachDropTarget(ugZone, -1);

    if (ungrouped.length === 0) {
      const p = document.createElement("p");
      p.className = "state-desc";
      p.textContent = "Drop a grouped tab here to ungroup it.";
      ugZone.appendChild(p);
    } else {
      const list = document.createElement("ul");
      list.className = "sp-tab-list";
      for (const t of ungrouped) {
        list.appendChild(buildTabRow(t));
      }
      ugZone.appendChild(list);
    }
    ugSection.appendChild(ugZone);
    els.content.appendChild(ugSection);
  }
}

async function refresh() {
  try {
    snapshot = await fetchWorkspaceSnapshot();
    allCollapsed = snapshot.groups.length > 0 && snapshot.groups.every((g) => g.collapsed);
    els.collapseAllBtn.textContent = allCollapsed ? "Expand All" : "Collapse All";
    els.collapseAllBtn.disabled = snapshot.groups.length === 0;
    render();
  } catch {
    els.content.textContent = "";
    const err = document.createElement("div");
    err.className = "glass-surface state-card";
    err.appendChild(createIcon("alert", 24));
    const p = document.createElement("p");
    p.className = "state-desc";
    p.textContent = "Could not load open tabs. Click below to retry.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn-secondary btn-sm";
    retry.textContent = "Retry Sync";
    retry.addEventListener("click", refresh);
    err.append(p, retry);
    els.content.appendChild(err);
  }
}

async function init() {
  els.brandIcon.appendChild(createIcon("layers", 20));
  els.searchIcon.appendChild(createIcon("search", 16));
  els.closeIcon.appendChild(createIcon("close", 16));
  els.newGroupBtn.prepend(createIcon("plus", 16));

  els.closeBtn.addEventListener("click", closeSelf);

  const settings = await loadSettings();
  applyThemeFromMode(settings.theme);

  if (globalThis.chrome?.windows?.getCurrent) {
    try {
      const win = await chrome.windows.getCurrent();
      if (typeof win?.id === "number") panelWindowId = win.id;
    } catch {
      panelWindowId = null;
    }
  }

  if (globalThis.chrome?.runtime?.connect) {
    try {
      lifecyclePort = chrome.runtime.connect({ name: "aura-sidepanel" });
      lifecyclePort.onMessage.addListener((msg) => {
        if (msg?.type === "AURA_CLOSE_SELF") closeSelf();
      });
      lifecyclePort.postMessage({ type: "AURA_SP_HELLO", windowId: panelWindowId });
    } catch {
      lifecyclePort = null;
    }
  }

  if (panelWindowId !== null) {
    sendSafe({ type: "AURA_SIDEPANEL_STATE", windowId: panelWindowId, open: true });
  }

  if (globalThis.chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || typeof msg.type !== "string") return false;
      if (msg.type === "AURA_CLOSE_SIDEPANEL") {
        if (msg.windowId === undefined || msg.windowId === panelWindowId) {
          sendResponse({ ok: true, closed: true });
          closeSelf();
          return false;
        }
      } else if (msg.type === "AURA_QUERY_SIDEPANEL") {
        if (msg.windowId === undefined || msg.windowId === panelWindowId) {
          sendResponse({ ok: true, open: true, windowId: panelWindowId });
          return false;
        }
      }
      return false;
    });
  }

  window.addEventListener("pagehide", () => {
    if (panelWindowId !== null) {
      sendSafe({ type: "AURA_SIDEPANEL_STATE", windowId: panelWindowId, open: false });
    }
  });

  if (globalThis.chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes[STORAGE_KEY]?.newValue?.theme) {
        applyThemeFromMode(changes[STORAGE_KEY].newValue.theme);
      }
    });
  }

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", async () => {
    const latest = await loadSettings();
    if (latest.theme === "system") applyThemeFromMode("system");
  });

  els.filterInput.addEventListener("input", render);
  els.newGroupBtn.addEventListener("click", async () => {
    if (!hasExtensionTabApis()) {
      showToast("Load extension in Brave first");
      return;
    }
    const color = TAB_GROUP_COLORS[snapshot.groups.length % TAB_GROUP_COLORS.length];
    await createGroupFromTab(undefined, `Group ${snapshot.groups.length + 1}`, color);
    showToast("Grouped current tab");
    refresh();
  });

  els.collapseAllBtn.addEventListener("click", async () => {
    const nextCollapsed = !allCollapsed;
    for (const g of snapshot.groups) {
      await updateTabGroup(g.id, { collapsed: nextCollapsed });
    }
    refresh();
  });

  await refresh();
  subscribeWorkspaceEvents(refresh);
}

init();
