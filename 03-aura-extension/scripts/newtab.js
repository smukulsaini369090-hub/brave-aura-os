import { createIcon, DOCK_ICON_CHOICES } from "./icons.js";
import {
  DEFAULT_DOCK_PINS,
  DEFAULT_SHORTCUTS,
  STORAGE_KEY,
  clearCustomWallpaper,
  loadCustomWallpaper,
  loadSettings,
  normalizeInputUrl,
  sampleImageLuminance,
  saveCustomWallpaper,
  saveSettings,
} from "./storage.js";
import { WALLPAPER_PRESETS, renderProceduralWallpaper } from "./wallpapers.js";
import {
  SEARCH_ENGINES,
  TAB_GROUP_COLORS,
  closeTab,
  createGroupFromTab,
  createTabInGroup,
  fetchBookmarkBarItems,
  fetchTopSites,
  fetchWorkspaceSnapshot,
  focusTab,
  getFaviconUrl,
  hasExtensionTabApis,
  hasHistoryPermission,
  isSidePanelOpenSafe,
  requestHistoryPermission,
  subscribeWorkspaceEvents,
  toggleSidePanelWithGesture,
  updateTabGroup,
} from "./bridge.js";
import { mountDock } from "./dock.js";
import { createSpotlightController } from "./spotlight-core.js";

let settings = null;
let snapshot = { isExtension: false, tabs: [], groups: [] };
let activeColorPickerGroupId = null;
let renamingGroupId = null;
let clockTimer = null;
let toastTimer = null;
let lastUndoAction = null;
let pomoSeconds = 25 * 60;
let pomoInterval = null;
let customWallpaperUrl = null;
let customLuminance = 0.2;
let lastSettingsTrigger = null;
let lastDockTrigger = null;
let editingDockIndex = -1;
let currentWindowId = null;
let isSidePanelOpen = false;

const mediaDark = window.matchMedia("(prefers-color-scheme: dark)");

const els = {
  root: document.documentElement,
  wallpaperCanvas: document.getElementById("wallpaper-canvas"),
  wallpaperImage: document.getElementById("wallpaper-image"),
  statTabsCount: document.getElementById("stat-tabs-count"),
  statGroupsCount: document.getElementById("stat-groups-count"),
  themeSegmented: document.getElementById("theme-segmented"),
  themeThumb: document.getElementById("theme-thumb"),
  openSidePanelBtn: document.getElementById("open-sidepanel-btn"),
  heroDate: document.getElementById("hero-date"),
  heroClock: document.getElementById("hero-clock"),
  heroGreeting: document.getElementById("hero-greeting"),
  heroFocusPill: document.getElementById("hero-focus-pill"),
  heroFocusText: document.getElementById("hero-focus-text"),
  omnibarForm: document.getElementById("omnibar-form"),
  omnibarLeadingIcon: document.getElementById("omnibar-leading-icon"),
  omnibarInput: document.getElementById("omnibar-input"),
  openSpotlightBtn: document.getElementById("open-spotlight-btn"),
  engineStrip: document.getElementById("engine-strip"),
  bookmarkStrip: document.getElementById("bookmark-strip"),
  shortcutsRail: document.getElementById("shortcuts-rail"),
  groupsCountBadge: document.getElementById("groups-count-badge"),
  groupsGrid: document.getElementById("groups-grid"),
  toggleUtilitiesBtn: document.getElementById("toggle-utilities-btn"),
  createGroupBtn: document.getElementById("create-group-btn"),
  bentoUtilities: document.getElementById("bento-utilities"),
  notesHeading: document.getElementById("notes-heading"),
  quickNotesInput: document.getElementById("quick-notes-input"),
  pomoHeading: document.getElementById("pomo-heading"),
  pomoDisplay: document.getElementById("pomo-display"),
  pomoToggleBtn: document.getElementById("pomo-toggle-btn"),
  pomoResetBtn: document.getElementById("pomo-reset-btn"),
  telemetryHeading: document.getElementById("telemetry-heading"),
  metricOpenTabs: document.getElementById("metric-open-tabs"),
  metricGroupCount: document.getElementById("metric-group-count"),
  metricPinnedTabs: document.getElementById("metric-pinned-tabs"),
  metricAudibleTabs: document.getElementById("metric-audible-tabs"),
  dockCapsule: document.getElementById("dock-capsule"),
  spotlightBackdrop: document.getElementById("spotlight-backdrop"),
  spotlightSearchIcon: document.getElementById("spotlight-search-icon"),
  spotlightInput: document.getElementById("spotlight-input"),
  spotlightCloseBtn: document.getElementById("spotlight-close-btn"),
  spotlightResults: document.getElementById("spotlight-results"),
  spotlightCount: document.getElementById("spotlight-count"),
  settingsBackdrop: document.getElementById("settings-backdrop"),
  settingsDialog: document.getElementById("settings-dialog"),
  settingsCloseBtn: document.getElementById("settings-close-btn"),
  settingsCloseIcon: document.getElementById("settings-close-icon"),
  wallpaperGrid: document.getElementById("wallpaper-grid"),
  wallpaperFileInput: document.getElementById("wallpaper-file-input"),
  wallpaperClearBtn: document.getElementById("wallpaper-clear-btn"),
  wallpaperError: document.getElementById("wallpaper-error"),
  swTopSites: document.getElementById("sw-topsites"),
  swBookmarkStrip: document.getElementById("sw-bookmark-strip"),
  swClock24h: document.getElementById("sw-clock24h"),
  swDockAutohide: document.getElementById("sw-dock-autohide"),
  swUtilities: document.getElementById("sw-utilities"),
  swSpotlight: document.getElementById("sw-spotlight"),
  swHistoryPerm: document.getElementById("sw-history-perm"),
  dockModalBackdrop: document.getElementById("dock-modal-backdrop"),
  dockModalDialog: document.getElementById("dock-modal-dialog"),
  dockModalTitle: document.getElementById("dock-modal-title"),
  dockModalCloseBtn: document.getElementById("dock-modal-close-btn"),
  dockModalCloseIcon: document.getElementById("dock-modal-close-icon"),
  dockModalForm: document.getElementById("dock-modal-form"),
  dockModalName: document.getElementById("dock-modal-name"),
  dockModalUrl: document.getElementById("dock-modal-url"),
  dockModalError: document.getElementById("dock-modal-error"),
  dockModalDeleteBtn: document.getElementById("dock-modal-delete-btn"),
  dockModalCancelBtn: document.getElementById("dock-modal-cancel-btn"),
  disabledDomainsInput: document.getElementById("disabled-domains-input"),
  scrollbarDomainsInput: document.getElementById("scrollbar-domains-input"),
  resetPinsBtn: document.getElementById("reset-pins-btn"),
  toast: document.getElementById("toast"),
  toastMessage: document.getElementById("toast-message"),
  toastUndoBtn: document.getElementById("toast-undo-btn"),
};

function resolveTheme(mode) {
  if (mode === "dark" || mode === "light") return mode;
  return mediaDark.matches ? "dark" : "light";
}

function showToast(message, onUndo = null) {
  els.toastMessage.textContent = message;
  lastUndoAction = onUndo;
  els.toastUndoBtn.hidden = !onUndo;
  els.toast.hidden = false;
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
    lastUndoAction = null;
  }, onUndo ? 5500 : 2800);
}

function syncSegmentedThumb() {
  const buttons = Array.from(els.themeSegmented.querySelectorAll(".segmented-btn"));
  const activeIdx = Math.max(0, buttons.findIndex((b) => b.dataset.theme === settings.theme));
  buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === activeIdx)));
  const activeBtn = buttons[activeIdx];
  if (activeBtn) {
    els.themeThumb.style.width = `${activeBtn.offsetWidth}px`;
    els.themeThumb.style.transform = `translate3d(${activeBtn.offsetLeft - 4}px, 0, 0)`;
  }
}

function applyThemeAndWallpaper() {
  const resolved = resolveTheme(settings.theme);
  els.root.dataset.resolvedTheme = resolved;
  syncSegmentedThumb();

  if (settings.wallpaper === "custom" && customWallpaperUrl) {
    els.wallpaperImage.src = customWallpaperUrl;
    els.wallpaperImage.hidden = false;
    els.wallpaperCanvas.hidden = true;
    const isBrightImage = customLuminance > 0.56;
    const scrimOpacity = resolved === "dark" ? (isBrightImage ? 0.58 : 0.28) : (isBrightImage ? 0.16 : 0.52);
    const tone = resolved === "dark" ? "oklch(0.10 0.01 258" : "oklch(0.98 0.004 250";
    els.root.style.setProperty("--c-paper-dynamic-scrim", `${tone} / ${scrimOpacity})`);
  } else {
    els.wallpaperImage.hidden = true;
    els.wallpaperCanvas.hidden = false;
    els.root.style.removeProperty("--c-paper-dynamic-scrim");
    renderProceduralWallpaper(els.wallpaperCanvas, settings.wallpaper, resolved);
  }
}

function mountStaticIcons() {
  els.omnibarLeadingIcon.appendChild(createIcon("search", 20));
  els.spotlightSearchIcon.appendChild(createIcon("search", 20));
  els.settingsCloseIcon.appendChild(createIcon("close", 16));
  els.dockModalCloseIcon.appendChild(createIcon("close", 16));
  els.notesHeading.prepend(createIcon("note", 16));
  els.pomoHeading.prepend(createIcon("timer", 16));
  els.telemetryHeading.prepend(createIcon("activity", 16));
  els.createGroupBtn.prepend(createIcon("plus", 16));
  els.openSidePanelBtn.prepend(createIcon("sidebar", 16));
}

function updateClock() {
  const now = new Date();
  const h24 = now.getHours();
  const displayHour = settings.clock24h ? h24 : ((h24 + 11) % 12) + 1;
  els.heroClock.textContent = `${String(displayHour).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  els.heroDate.textContent = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  els.heroGreeting.textContent =
    h24 >= 5 && h24 < 12
      ? "Good morning"
      : h24 >= 12 && h24 < 17
        ? "Good afternoon"
        : h24 >= 17 && h24 < 22
          ? "Good evening"
          : "Quiet night focus";

  if (clockTimer !== null) clearTimeout(clockTimer);
  const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();
  clockTimer = setTimeout(updateClock, Math.max(250, msToNextMinute));
}

function formatTimer(totalSec) {
  const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function renderPomodoro() {
  const text = formatTimer(pomoSeconds);
  els.pomoDisplay.textContent = text;
  els.heroFocusText.textContent = pomoInterval ? `${text} Running` : `${text} Focus`;
  els.heroFocusPill.setAttribute("aria-pressed", String(Boolean(pomoInterval)));
  els.pomoToggleBtn.textContent = pomoInterval ? "Pause Focus" : "Start Focus";
}

function renderEngines() {
  els.engineStrip.textContent = "";
  for (const eng of SEARCH_ENGINES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "engine-chip";
    btn.textContent = eng.label;
    btn.setAttribute("aria-pressed", String(settings.searchEngine === eng.id));
    btn.addEventListener("click", async () => {
      settings = await saveSettings({ ...settings, searchEngine: eng.id });
      renderEngines();
      const cur = SEARCH_ENGINES.find((e) => e.id === eng.id);
      if (cur) els.omnibarInput.placeholder = `Search ${cur.label} or press Ctrl+K for Spotlight...`;
    });
    els.engineStrip.appendChild(btn);
  }
}

function createFaviconNode(tab) {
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
  img.loading = "lazy";
  img.addEventListener("error", () => {
    const span = document.createElement("span");
    span.className = "tab-fallback-icon";
    span.appendChild(createIcon("globe", 16));
    img.replaceWith(span);
  });
  return img;
}

function bindSpotlightPointerLight(el) {
  let raf = null;
  let px = 0;
  let py = 0;
  el.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const rect = el.getBoundingClientRect();
    px = e.clientX - rect.left;
    py = e.clientY - rect.top;
    if (raf === null) {
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--mx", `${px.toFixed(0)}px`);
        el.style.setProperty("--my", `${py.toFixed(0)}px`);
        raf = null;
      });
    }
  });
}

function renderLoadingGroups() {
  els.groupsGrid.textContent = "";
  for (let i = 0; i < 3; i++) {
    const card = document.createElement("div");
    card.className = "glass-surface group-card";
    for (let j = 0; j < 3; j++) {
      const bar = document.createElement("div");
      bar.className = j === 0 ? "skeleton-bar skeleton-header" : "skeleton-bar skeleton-row";
      card.appendChild(bar);
    }
    els.groupsGrid.appendChild(card);
  }
}

function renderGroupsAndMetrics() {
  const { tabs, groups, isExtension } = snapshot;
  const pinnedCount = tabs.filter((t) => t.pinned).length;
  const audibleCount = tabs.filter((t) => t.audible).length;

  els.statTabsCount.textContent = String(tabs.length);
  els.statGroupsCount.textContent = String(groups.length);
  els.groupsCountBadge.textContent = String(groups.length);
  els.metricOpenTabs.textContent = String(tabs.length);
  els.metricGroupCount.textContent = String(groups.length);
  els.metricPinnedTabs.textContent = String(pinnedCount);
  els.metricAudibleTabs.textContent = String(audibleCount);

  els.groupsGrid.textContent = "";

  if (!isExtension) {
    const card = document.createElement("div");
    card.className = "glass-surface state-card";
    const iconWrap = document.createElement("span");
    iconWrap.className = "state-icon-wrap";
    iconWrap.appendChild(createIcon("layers", 24));
    const copy = document.createElement("div");
    copy.className = "state-copy";
    const title = document.createElement("h3");
    title.className = "state-title";
    title.textContent = "Load AuraOS inside Brave to sync live Tab Groups";
    const desc = document.createElement("p");
    desc.className = "state-desc";
    desc.textContent = "Open brave://extensions, enable Developer Mode, and load 03-aura-extension unpacked. Every native Tab Group will appear here in real time.";
    copy.append(title, desc);
    card.append(iconWrap, copy);
    els.groupsGrid.appendChild(card);
    return;
  }

  if (groups.length === 0) {
    const card = document.createElement("div");
    card.className = "glass-surface state-card";
    const iconWrap = document.createElement("span");
    iconWrap.className = "state-icon-wrap";
    iconWrap.appendChild(createIcon("layers", 24));
    const copy = document.createElement("div");
    copy.className = "state-copy";
    const title = document.createElement("h3");
    title.className = "state-title";
    title.textContent = "No native Tab Groups open yet";
    const desc = document.createElement("p");
    desc.className = "state-desc";
    desc.textContent = "Create your first color-coded group to organize research, dev docs, and daily tabs without leaving Brave's native tab strip.";
    copy.append(title, desc);
    const cta = document.createElement("button");
    cta.type = "button";
    cta.className = "btn btn-primary btn-sm";
    cta.append(createIcon("plus", 16), document.createTextNode("Create First Tab Group"));
    cta.addEventListener("click", handleCreateGroup);
    card.append(iconWrap, copy, cta);
    els.groupsGrid.appendChild(card);
    return;
  }

  for (const g of groups) {
    const members = tabs.filter((t) => t.groupId === g.id);
    const card = document.createElement("article");
    card.className = "glass-surface glass-spotlight group-card";
    card.dataset.groupColor = g.color;
    bindSpotlightPointerLight(card);

    const header = document.createElement("div");
    header.className = "group-header";

    const colorBtn = document.createElement("button");
    colorBtn.type = "button";
    colorBtn.className = "group-color-btn";
    colorBtn.setAttribute("aria-label", `Change color for ${g.title || "Untitled Group"}`);
    const dot = document.createElement("span");
    dot.className = "group-dot";
    colorBtn.appendChild(dot);
    colorBtn.addEventListener("click", () => {
      activeColorPickerGroupId = activeColorPickerGroupId === g.id ? null : g.id;
      renderGroupsAndMetrics();
    });
    header.appendChild(colorBtn);

    if (renamingGroupId === g.id) {
      const input = document.createElement("input");
      input.type = "text";
      input.className = "group-rename-input";
      input.value = g.title;
      input.maxLength = 40;
      input.setAttribute("aria-label", "Rename Tab Group");
      let settled = false;
      const commit = async () => {
        if (settled) return;
        settled = true;
        renamingGroupId = null;
        await updateTabGroup(g.id, { title: input.value });
        showToast("Group renamed");
        refreshWorkspace();
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          settled = true;
          renamingGroupId = null;
          renderGroupsAndMetrics();
        }
      });
      input.addEventListener("blur", commit, { once: true });
      header.appendChild(input);
      requestAnimationFrame(() => {
        input.focus();
        input.select();
      });
    } else {
      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "group-title-btn";
      titleBtn.textContent = g.title || "Untitled Group";
      titleBtn.title = "Click to rename group";
      titleBtn.addEventListener("click", () => {
        renamingGroupId = g.id;
        renderGroupsAndMetrics();
      });
      header.appendChild(titleBtn);
    }

    const count = document.createElement("span");
    count.className = "group-count";
    count.textContent = String(members.length);
    header.appendChild(count);

    const ctrls = document.createElement("div");
    ctrls.className = "group-controls";

    const addTabBtn = document.createElement("button");
    addTabBtn.type = "button";
    addTabBtn.className = "btn btn-ghost btn-icon";
    addTabBtn.setAttribute("aria-label", `New tab in ${g.title || "group"}`);
    addTabBtn.appendChild(createIcon("plus", 16));
    addTabBtn.addEventListener("click", async () => {
      await createTabInGroup(g.id);
      refreshWorkspace();
    });

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "btn btn-ghost btn-icon";
    toggleBtn.setAttribute("aria-expanded", String(!g.collapsed));
    toggleBtn.setAttribute("aria-label", `${g.collapsed ? "Expand" : "Collapse"} ${g.title || "group"}`);
    toggleBtn.appendChild(createIcon(g.collapsed ? "chevronRight" : "chevronDown", 16));
    toggleBtn.addEventListener("click", async () => {
      await updateTabGroup(g.id, { collapsed: !g.collapsed });
      refreshWorkspace();
    });

    const closeGroupBtn = document.createElement("button");
    closeGroupBtn.type = "button";
    closeGroupBtn.className = "btn btn-destructive btn-icon";
    closeGroupBtn.setAttribute("aria-label", `Close ${g.title || "group"}`);
    closeGroupBtn.appendChild(createIcon("close", 16));
    closeGroupBtn.addEventListener("click", async () => {
      const savedTabs = members.map((m) => m.url).filter((u) => u && u.startsWith("http"));
      const savedTitle = g.title;
      const savedColor = g.color;
      for (const m of members) {
        await closeTab(m.id);
      }
      refreshWorkspace();
      showToast(`Closed ${savedTitle || "Tab Group"}`, savedTabs.length ? async () => {
        const createdIds = [];
        for (const url of savedTabs) {
          const t = await chrome.tabs.create({ url, active: false });
          if (t?.id !== undefined) createdIds.push(t.id);
        }
        if (createdIds.length > 0) {
          const gid = await chrome.tabs.group({ tabIds: createdIds });
          await chrome.tabGroups.update(gid, { title: savedTitle, color: savedColor });
          refreshWorkspace();
        }
      } : null);
    });

    ctrls.append(addTabBtn, toggleBtn, closeGroupBtn);
    header.appendChild(ctrls);
    card.appendChild(header);

    if (activeColorPickerGroupId === g.id) {
      const pop = document.createElement("div");
      pop.className = "color-palette-popover";
      pop.setAttribute("role", "group");
      pop.setAttribute("aria-label", "Choose Tab Group color");
      for (const color of TAB_GROUP_COLORS) {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "color-swatch";
        sw.dataset.groupColor = color;
        sw.setAttribute("aria-label", color);
        sw.setAttribute("aria-pressed", String(g.color === color));
        sw.addEventListener("click", async () => {
          activeColorPickerGroupId = null;
          await updateTabGroup(g.id, { color });
          showToast(`Group color set to ${color}`);
          refreshWorkspace();
        });
        pop.appendChild(sw);
      }
      card.appendChild(pop);
    }

    if (!g.collapsed) {
      const list = document.createElement("ul");
      list.className = "group-tab-list";
      for (const t of members.slice(0, 6)) {
        const li = document.createElement("li");
        const rowBtn = document.createElement("button");
        rowBtn.type = "button";
        rowBtn.className = "group-tab-row";
        rowBtn.appendChild(createFaviconNode(t));
        const span = document.createElement("span");
        span.className = "tab-row-title";
        span.textContent = t.title;
        rowBtn.appendChild(span);
        rowBtn.addEventListener("click", () => focusTab(t.id));
        li.appendChild(rowBtn);
        list.appendChild(li);
      }
      card.appendChild(list);
    }

    els.groupsGrid.appendChild(card);
  }
}

function syncControlStates() {
  const settingsOpen = !els.settingsBackdrop.hidden;
  els.openSidePanelBtn.setAttribute("aria-pressed", String(isSidePanelOpen));
  els.toggleUtilitiesBtn.setAttribute("aria-pressed", String(settings.showUtilities));
  els.swUtilities.setAttribute("aria-checked", String(settings.showUtilities));

  const map = {
    sidepanel: isSidePanelOpen,
    utilities: Boolean(settings.showUtilities),
    settings: settingsOpen,
  };
  els.dockCapsule.querySelectorAll("[data-dock-control]").forEach((btn) => {
    const active = Boolean(map[btn.dataset.dockControl]);
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function handleToggleSidePanel() {
  const wasOpen = isSidePanelOpen;
  toggleSidePanelWithGesture(currentWindowId, wasOpen).then((res) => {
    if (!res.ok && !wasOpen) {
      showToast("Press Alt+S or click the toolbar icon to open Side Panel");
      isSidePanelOpen = false;
      syncControlStates();
      return;
    }
    isSidePanelOpen = res.open;
    syncControlStates();
  });
  // Optimistically flip dock indicator immediately on close so feedback is instant.
  if (wasOpen) {
    isSidePanelOpen = false;
    syncControlStates();
  }
}

function renderDock() {
  const hostSet = new Set();
  for (const t of snapshot.tabs) {
    try {
      hostSet.add(new URL(t.url).hostname);
    } catch {
      // ignore non-web URLs
    }
  }
  mountDock(els.dockCapsule, {
    pins: settings.dockPins,
    openHostSet: hostSet,
    autoHide: settings.dockAutoHide,
    sidePanelOpen: isSidePanelOpen,
    utilitiesOpen: Boolean(settings.showUtilities),
    settingsOpen: !els.settingsBackdrop.hidden,
    onEditPin: (pin, idx, trigger) => openDockModal(pin, idx, trigger),
    onAddPin: (trigger) => openDockModal(null, -1, trigger),
    onSidePanel: handleToggleSidePanel,
    onUtilities: async () => {
      settings = await saveSettings({ ...settings, showUtilities: !settings.showUtilities });
      syncUtilitiesVisibility();
    },
    onSettings: toggleSettings,
  });
}

function openDockModal(pin, idx, trigger) {
  editingDockIndex = typeof idx === "number" ? idx : -1;
  lastDockTrigger = trigger || document.activeElement;
  els.dockModalTitle.textContent = pin ? "Edit Dock Shortcut" : "Add Dock Shortcut";
  els.dockModalName.value = pin ? pin.name : "";
  els.dockModalUrl.value = pin ? pin.url : "";
  els.dockModalDeleteBtn.hidden = !pin;
  els.dockModalError.hidden = true;
  els.dockModalBackdrop.hidden = false;
  els.dockModalName.focus();
}

function closeDockModal() {
  els.dockModalBackdrop.hidden = true;
  editingDockIndex = -1;
  if (lastDockTrigger && typeof lastDockTrigger.focus === "function") {
    lastDockTrigger.focus();
  }
  lastDockTrigger = null;
}

function syncUtilitiesVisibility() {
  els.bentoUtilities.hidden = !settings.showUtilities;
  syncControlStates();
}

async function handleCreateGroup() {
  if (!hasExtensionTabApis()) {
    showToast("Load AuraOS in Brave to create live Tab Groups");
    return;
  }
  const color = TAB_GROUP_COLORS[snapshot.groups.length % TAB_GROUP_COLORS.length];
  await createGroupFromTab(undefined, `Workspace ${snapshot.groups.length + 1}`, color);
  showToast("Created new Tab Group");
  refreshWorkspace();
}

async function refreshWorkspace() {
  try {
    snapshot = await fetchWorkspaceSnapshot();
    renderGroupsAndMetrics();
    renderDock();
  } catch {
    els.groupsGrid.textContent = "";
    const card = document.createElement("div");
    card.className = "glass-surface state-card";
    const iconWrap = document.createElement("span");
    iconWrap.className = "state-icon-wrap is-error";
    iconWrap.appendChild(createIcon("alert", 24));
    const title = document.createElement("h3");
    title.className = "state-title";
    title.textContent = "Could not read open Tab Groups.";
    const desc = document.createElement("p");
    desc.className = "state-desc";
    desc.textContent = "Brave may be reloading tabs. Try again in a moment.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn-secondary btn-sm";
    retry.textContent = "Retry Sync";
    retry.addEventListener("click", refreshWorkspace);
    card.append(iconWrap, title, desc, retry);
    els.groupsGrid.appendChild(card);
  }
}

async function renderShortcutsAndBookmarks() {
  // 1. Real-color 12-icon Top Sites rail (exact screenshot order as fallback or when disabled)
  let sites = DEFAULT_SHORTCUTS;
  if (settings.syncTopSites) {
    const liveSites = await fetchTopSites();
    if (liveSites.length > 0) sites = liveSites;
  }

  els.shortcutsRail.textContent = "";
  for (const site of sites) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.className = "shortcut-tile";
    a.href = site.url;
    a.rel = "noopener noreferrer";
    a.title = site.name;

    const sq = document.createElement("span");
    sq.className = "shortcut-squircle";
    const fav = getFaviconUrl(site.url, 64);
    if (fav) {
      const img = document.createElement("img");
      img.className = "shortcut-favicon";
      img.src = fav;
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => {
        img.replaceWith(createIcon(site.icon || "globe", 24));
      });
      sq.appendChild(img);
    } else {
      sq.appendChild(createIcon(site.icon || "globe", 24));
    }

    const label = document.createElement("span");
    label.className = "shortcut-label";
    label.textContent = site.name;

    a.append(sq, label);
    li.appendChild(a);
    els.shortcutsRail.appendChild(li);
  }

  // 2. Optional Bookmarks Bar Strip inside New Tab
  els.bookmarkStrip.hidden = !settings.showBookmarkStrip;
  els.bookmarkStrip.textContent = "";
  if (settings.showBookmarkStrip) {
    const items = await fetchBookmarkBarItems();
    const list = items.length > 0
      ? items
      : [
          { title: "Google Gemini", url: "https://gemini.google.com" },
          { title: "YOUTUBE", url: "https://www.youtube.com" },
          { title: "GMAIL", url: "https://mail.google.com" },
          { title: "Google Drive", url: "https://drive.google.com" },
          { title: "MDN Web Docs", url: "https://developer.mozilla.org" },
        ];
    for (const bm of list) {
      const a = document.createElement("a");
      a.className = "bookmark-pill";
      a.href = bm.url;
      a.rel = "noopener noreferrer";
      a.appendChild(createFaviconNode({ url: bm.url, favIconUrl: "" }));
      const span = document.createElement("span");
      span.textContent = bm.title;
      a.appendChild(span);
      els.bookmarkStrip.appendChild(a);
    }
  }
}

function renderSettingsControls() {
  els.swTopSites.setAttribute("aria-checked", String(settings.syncTopSites));
  els.swBookmarkStrip.setAttribute("aria-checked", String(settings.showBookmarkStrip));
  els.swClock24h.setAttribute("aria-checked", String(settings.clock24h));
  els.swDockAutohide.setAttribute("aria-checked", String(settings.dockAutoHide));
  els.swUtilities.setAttribute("aria-checked", String(settings.showUtilities));
  els.swSpotlight.setAttribute("aria-checked", String(settings.spotlightEnabled));
  hasHistoryPermission().then((granted) => {
    els.swHistoryPerm.setAttribute("aria-checked", String(granted));
  });
  els.disabledDomainsInput.value = settings.disabledDomains.join(", ");
  els.scrollbarDomainsInput.value = settings.scrollbarDomains.join(", ");

  els.wallpaperGrid.textContent = "";
  for (const preset of WALLPAPER_PRESETS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "wallpaper-choice";
    btn.textContent = preset.label;
    btn.setAttribute("aria-pressed", String(settings.wallpaper === preset.id));
    btn.addEventListener("click", async () => {
      if (preset.id === "custom" && !customWallpaperUrl) {
        els.wallpaperFileInput.click();
        return;
      }
      settings = await saveSettings({ ...settings, wallpaper: preset.id });
      applyThemeAndWallpaper();
      renderSettingsControls();
    });
    els.wallpaperGrid.appendChild(btn);
  }
}

function openSettings() {
  lastSettingsTrigger = document.activeElement;
  els.wallpaperError.hidden = true;
  renderSettingsControls();
  els.settingsBackdrop.hidden = false;
  syncControlStates();
  els.settingsCloseBtn.focus();
}

function closeSettings() {
  els.settingsBackdrop.hidden = true;
  syncControlStates();
  if (lastSettingsTrigger && typeof lastSettingsTrigger.focus === "function") {
    lastSettingsTrigger.focus();
  }
  lastSettingsTrigger = null;
}

function toggleSettings() {
  if (els.settingsBackdrop.hidden) openSettings();
  else closeSettings();
}

const spotlight = createSpotlightController({
  backdrop: els.spotlightBackdrop,
  input: els.spotlightInput,
  resultsEl: els.spotlightResults,
  countEl: els.spotlightCount,
  getEngineId: () => settings.searchEngine,
  onAfterAction: (msg) => {
    showToast(msg);
    refreshWorkspace();
  },
});

function parseDomainList(value) {
  return value
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => Boolean(s) && !s.includes(" "));
}

function bindEvents() {
  els.themeSegmented.querySelectorAll(".segmented-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      settings = await saveSettings({ ...settings, theme: btn.dataset.theme });
      applyThemeAndWallpaper();
    });
  });

  mediaDark.addEventListener("change", () => {
    if (settings.theme === "system") applyThemeAndWallpaper();
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (resizeTimer !== null) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      syncSegmentedThumb();
      if (settings.wallpaper !== "custom") {
        renderProceduralWallpaper(els.wallpaperCanvas, settings.wallpaper, resolveTheme(settings.theme));
      }
    }, 90);
  });

  els.openSidePanelBtn.addEventListener("click", handleToggleSidePanel);

  els.omnibarForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = els.omnibarInput.value.trim();
    if (!raw) {
      spotlight.toggle("", els.omnibarInput);
      return;
    }
    const direct = !raw.includes(" ") && raw.includes(".") ? normalizeInputUrl(raw) : null;
    if (direct) {
      window.location.assign(direct);
      return;
    }
    const engine = SEARCH_ENGINES.find((x) => x.id === settings.searchEngine) || SEARCH_ENGINES[0];
    window.location.assign(engine.url + encodeURIComponent(raw));
  });

  els.openSpotlightBtn.addEventListener("click", () => spotlight.toggle("", els.openSpotlightBtn));
  els.spotlightCloseBtn.addEventListener("click", () => spotlight.close());
  els.createGroupBtn.addEventListener("click", handleCreateGroup);

  els.toggleUtilitiesBtn.addEventListener("click", async () => {
    settings = await saveSettings({ ...settings, showUtilities: !settings.showUtilities });
    syncUtilitiesVisibility();
  });

  let notesTimer = null;
  els.quickNotesInput.addEventListener("input", () => {
    if (notesTimer !== null) clearTimeout(notesTimer);
    notesTimer = setTimeout(async () => {
      settings = await saveSettings({ ...settings, quickNotes: els.quickNotesInput.value });
    }, 250);
  });

  const togglePomodoro = () => {
    if (pomoInterval) {
      clearInterval(pomoInterval);
      pomoInterval = null;
    } else {
      pomoInterval = setInterval(() => {
        if (pomoSeconds > 0) {
          pomoSeconds -= 1;
        } else {
          clearInterval(pomoInterval);
          pomoInterval = null;
          showToast("Focus session complete");
        }
        renderPomodoro();
      }, 1000);
    }
    renderPomodoro();
  };

  els.pomoToggleBtn.addEventListener("click", togglePomodoro);
  els.heroFocusPill.addEventListener("click", togglePomodoro);
  els.pomoResetBtn.addEventListener("click", () => {
    if (pomoInterval) {
      clearInterval(pomoInterval);
      pomoInterval = null;
    }
    pomoSeconds = 25 * 60;
    renderPomodoro();
  });

  els.settingsCloseBtn.addEventListener("click", closeSettings);
  els.settingsBackdrop.addEventListener("click", (e) => {
    if (e.target === els.settingsBackdrop) closeSettings();
  });

  els.swTopSites.addEventListener("click", async () => {
    settings = await saveSettings({ ...settings, syncTopSites: !settings.syncTopSites });
    await renderShortcutsAndBookmarks();
    renderSettingsControls();
  });

  els.swBookmarkStrip.addEventListener("click", async () => {
    settings = await saveSettings({ ...settings, showBookmarkStrip: !settings.showBookmarkStrip });
    await renderShortcutsAndBookmarks();
    renderSettingsControls();
  });

  els.swClock24h.addEventListener("click", async () => {
    settings = await saveSettings({ ...settings, clock24h: !settings.clock24h });
    updateClock();
    renderSettingsControls();
  });

  els.swDockAutohide.addEventListener("click", async () => {
    settings = await saveSettings({ ...settings, dockAutoHide: !settings.dockAutoHide });
    renderDock();
    renderSettingsControls();
  });

  els.swUtilities.addEventListener("click", async () => {
    settings = await saveSettings({ ...settings, showUtilities: !settings.showUtilities });
    syncUtilitiesVisibility();
    renderSettingsControls();
  });

  els.swSpotlight.addEventListener("click", async () => {
    settings = await saveSettings({ ...settings, spotlightEnabled: !settings.spotlightEnabled });
    renderSettingsControls();
  });

  els.swHistoryPerm.addEventListener("click", async () => {
    const currentlyGranted = await hasHistoryPermission();
    if (currentlyGranted) {
      if (globalThis.chrome?.permissions?.remove) {
        await chrome.permissions.remove({ permissions: ["history"] }).catch(() => {});
      }
      showToast("History search disabled");
    } else {
      const ok = await requestHistoryPermission();
      showToast(ok ? "History search enabled in Spotlight" : "History permission not granted");
    }
    renderSettingsControls();
  });

  els.dockModalCloseBtn.addEventListener("click", closeDockModal);
  els.dockModalCancelBtn.addEventListener("click", closeDockModal);
  els.dockModalBackdrop.addEventListener("click", (e) => {
    if (e.target === els.dockModalBackdrop) closeDockModal();
  });

  els.dockModalForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = els.dockModalName.value.trim();
    const url = normalizeInputUrl(els.dockModalUrl.value);
    if (!name) {
      els.dockModalError.textContent = "Enter a name for this shortcut.";
      els.dockModalError.hidden = false;
      els.dockModalName.focus();
      return;
    }
    if (!url) {
      els.dockModalError.textContent = "Enter a valid http or https address (for example, github.com).";
      els.dockModalError.hidden = false;
      els.dockModalUrl.focus();
      return;
    }
    const nextPins = settings.dockPins.slice();
    if (editingDockIndex >= 0 && nextPins[editingDockIndex]) {
      nextPins[editingDockIndex] = { ...nextPins[editingDockIndex], name: name.slice(0, 24), url };
      settings = await saveSettings({ ...settings, dockPins: nextPins });
      showToast(`Updated ${name}`);
    } else {
      if (nextPins.length >= 12) {
        els.dockModalError.textContent = "Maximum of 12 dock shortcuts reached.";
        els.dockModalError.hidden = false;
        return;
      }
      const icon = DOCK_ICON_CHOICES[nextPins.length % DOCK_ICON_CHOICES.length];
      nextPins.push({ id: `p-${Date.now()}`, name: name.slice(0, 24), url, icon });
      settings = await saveSettings({ ...settings, dockPins: nextPins });
      showToast(`Pinned ${name} to Dock`);
    }
    renderDock();
    closeDockModal();
  });

  els.dockModalDeleteBtn.addEventListener("click", async () => {
    if (editingDockIndex < 0) return;
    const removed = settings.dockPins[editingDockIndex];
    const nextPins = settings.dockPins.slice();
    nextPins.splice(editingDockIndex, 1);
    settings = await saveSettings({ ...settings, dockPins: nextPins });
    renderDock();
    closeDockModal();
    if (removed) showToast(`Removed ${removed.name} from Dock`);
  });

  els.disabledDomainsInput.addEventListener("change", async () => {
    settings = await saveSettings({ ...settings, disabledDomains: parseDomainList(els.disabledDomainsInput.value) });
    showToast("Saved Spotlight domain rules");
  });

  els.scrollbarDomainsInput.addEventListener("change", async () => {
    settings = await saveSettings({ ...settings, scrollbarDomains: parseDomainList(els.scrollbarDomainsInput.value) });
    showToast("Saved scrollbar domain rules");
  });

  els.wallpaperFileInput.addEventListener("change", async () => {
    const file = els.wallpaperFileInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) {
      els.wallpaperError.textContent = "Choose an image file under 12 MB.";
      els.wallpaperError.hidden = false;
      return;
    }
    try {
      const lum = await sampleImageLuminance(file);
      await saveCustomWallpaper(file, lum);
      if (customWallpaperUrl) URL.revokeObjectURL(customWallpaperUrl);
      customWallpaperUrl = URL.createObjectURL(file);
      customLuminance = lum;
      settings = await saveSettings({ ...settings, wallpaper: "custom" });
      els.wallpaperError.hidden = true;
      applyThemeAndWallpaper();
      renderSettingsControls();
      showToast("Custom wallpaper applied");
    } catch {
      els.wallpaperError.textContent = "Could not load that image. Try PNG, JPG, or WebP.";
      els.wallpaperError.hidden = false;
    }
  });

  els.wallpaperClearBtn.addEventListener("click", async () => {
    await clearCustomWallpaper();
    if (customWallpaperUrl) URL.revokeObjectURL(customWallpaperUrl);
    customWallpaperUrl = null;
    settings = await saveSettings({ ...settings, wallpaper: "alpine" });
    applyThemeAndWallpaper();
    renderSettingsControls();
    showToast("Wallpaper reset to Obsidian Alpine");
  });

  els.resetPinsBtn.addEventListener("click", async () => {
    settings = await saveSettings({ ...settings, dockPins: DEFAULT_DOCK_PINS.map((p) => ({ ...p })) });
    renderDock();
    showToast("Dock pins restored");
  });

  els.toastUndoBtn.addEventListener("click", async () => {
    const fn = lastUndoAction;
    lastUndoAction = null;
    els.toast.hidden = true;
    if (fn) await fn();
  });

  document.addEventListener("keydown", (e) => {
    if (!els.dockModalBackdrop.hidden) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeDockModal();
        return;
      }
      if (e.key === "Tab") {
        const focusables = Array.from(
          els.dockModalDialog.querySelectorAll('button:not([disabled]), input:not([disabled])')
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
      return;
    }

    if (!els.settingsBackdrop.hidden) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSettings();
        return;
      }
      if (e.key === "Tab") {
        const focusables = Array.from(
          els.settingsDialog.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]')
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
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (spotlight.isOpen()) spotlight.close();
      else spotlight.open("", document.activeElement);
      return;
    }

    if (e.key === "Escape" && activeColorPickerGroupId !== null && !spotlight.isOpen()) {
      e.preventDefault();
      activeColorPickerGroupId = null;
      renderGroupsAndMetrics();
      return;
    }

    const tag = document.activeElement ? document.activeElement.tagName : "";
    const isTyping = tag === "INPUT" || tag === "TEXTAREA";
    if (e.key === "/" && !isTyping && !spotlight.isOpen()) {
      e.preventDefault();
      spotlight.open("", document.activeElement);
    }
  });

  document.addEventListener("pointerdown", (e) => {
    if (activeColorPickerGroupId === null) return;
    const target = e.target;
    if (target instanceof Element && target.closest(".color-palette-popover, .group-color-btn")) return;
    activeColorPickerGroupId = null;
    renderGroupsAndMetrics();
  });

  if (globalThis.chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg?.type === "AURA_SIDEPANEL_STATE") {
        if (currentWindowId === null || msg.windowId === undefined || msg.windowId === currentWindowId) {
          isSidePanelOpen = Boolean(msg.open);
          syncControlStates();
        }
      }
    });
  }

  const syncSidePanelStatus = async () => {
    if (currentWindowId === null) return;
    isSidePanelOpen = await isSidePanelOpenSafe(currentWindowId);
    syncControlStates();
  };

  window.addEventListener("focus", syncSidePanelStatus);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncSidePanelStatus();
  });

  if (globalThis.chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes[STORAGE_KEY]?.newValue) return;
      const next = { ...settings, ...changes[STORAGE_KEY].newValue };
      const prev = settings;
      settings = next;
      if (prev.theme !== next.theme || prev.wallpaper !== next.wallpaper) applyThemeAndWallpaper();
      if (prev.clock24h !== next.clock24h) updateClock();
      if (prev.showUtilities !== next.showUtilities) syncUtilitiesVisibility();
      if (prev.dockAutoHide !== next.dockAutoHide || JSON.stringify(prev.dockPins) !== JSON.stringify(next.dockPins)) renderDock();
      if (prev.syncTopSites !== next.syncTopSites || prev.showBookmarkStrip !== next.showBookmarkStrip) renderShortcutsAndBookmarks();
      if (prev.searchEngine !== next.searchEngine) renderEngines();
      if (prev.quickNotes !== next.quickNotes && document.activeElement !== els.quickNotesInput) {
        els.quickNotesInput.value = next.quickNotes;
      }
    });
  }
}

async function init() {
  mountStaticIcons();
  renderLoadingGroups();
  settings = await loadSettings();
  els.quickNotesInput.value = settings.quickNotes;

  if (globalThis.chrome?.windows?.getCurrent) {
    try {
      const win = await chrome.windows.getCurrent();
      if (typeof win?.id === "number") currentWindowId = win.id;
    } catch {
      currentWindowId = null;
    }
  }
  if (currentWindowId !== null) {
    isSidePanelOpen = await isSidePanelOpenSafe(currentWindowId);
  }

  applyThemeAndWallpaper();
  updateClock();
  renderPomodoro();
  renderEngines();
  renderShortcutsAndBookmarks();
  syncUtilitiesVisibility();
  bindEvents();
  await refreshWorkspace();
  subscribeWorkspaceEvents(refreshWorkspace);

  // Load custom IndexedDB wallpaper lazily so it never blocks cold paint.
  if (settings.wallpaper === "custom") {
    loadCustomWallpaper().then((customRecord) => {
      if (customRecord?.blob) {
        customWallpaperUrl = URL.createObjectURL(customRecord.blob);
        customLuminance = typeof customRecord.luminance === "number" ? customRecord.luminance : 0.2;
        applyThemeAndWallpaper();
      } else {
        settings = { ...settings, wallpaper: "alpine" };
        applyThemeAndWallpaper();
      }
    });
  }
}

init();
