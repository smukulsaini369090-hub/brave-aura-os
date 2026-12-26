import { DEFAULT_SETTINGS, STORAGE_KEY } from "./scripts/storage.js";

const VALID_GROUP_COLORS = new Set([
  "grey",
  "blue",
  "red",
  "yellow",
  "green",
  "pink",
  "purple",
  "cyan",
  "orange",
]);

function isSafeOpenUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

async function getSettings() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return { ...DEFAULT_SETTINGS, ...(data[STORAGE_KEY] || {}) };
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    if (chrome.sidePanel?.setPanelBehavior) {
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    }
    const current = await chrome.storage.local.get(STORAGE_KEY);
    if (!current[STORAGE_KEY]) {
      await chrome.storage.local.set({ [STORAGE_KEY]: DEFAULT_SETTINGS });
    }
  } catch {
    // Non-fatal on browsers without optional API behavior.
  }
});

const sidePanelPorts = new Map();

function sendSafe(msg) {
  try {
    const res = chrome.runtime.sendMessage(msg);
    if (res && typeof res.catch === "function") res.catch(() => {});
  } catch {
    // Ignore when no receiver is listening.
  }
}

function broadcastSidePanelState(windowId, open) {
  sendSafe({ type: "AURA_SIDEPANEL_STATE", windowId, open: Boolean(open) });
}

async function isSidePanelOpenInWindow(windowId) {
  if (typeof windowId === "number" && sidePanelPorts.has(windowId)) {
    return true;
  }
  if (globalThis.chrome?.runtime?.getContexts && typeof windowId === "number") {
    try {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: ["SIDE_PANEL"],
        windowIds: [windowId],
      });
      if (Array.isArray(contexts) && contexts.length > 0) return true;
    } catch {
      // Fallback to port map only.
    }
  }
  return false;
}

function requestCloseSidePanelInWindow(windowId) {
  const port = typeof windowId === "number" ? sidePanelPorts.get(windowId) : null;
  if (port) {
    try {
      port.postMessage({ type: "AURA_CLOSE_SELF" });
      return true;
    } catch {
      sidePanelPorts.delete(windowId);
    }
  }
  sendSafe({ type: "AURA_CLOSE_SIDEPANEL", windowId });
  return true;
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "aura-sidepanel") return;
  let trackedWindowId = null;

  port.onMessage.addListener((msg) => {
    if (msg?.type === "AURA_SP_HELLO" && typeof msg.windowId === "number") {
      trackedWindowId = msg.windowId;
      sidePanelPorts.set(trackedWindowId, port);
      broadcastSidePanelState(trackedWindowId, true);
    }
  });

  port.onDisconnect.addListener(() => {
    if (trackedWindowId !== null && sidePanelPorts.get(trackedWindowId) === port) {
      sidePanelPorts.delete(trackedWindowId);
      broadcastSidePanelState(trackedWindowId, false);
    }
  });
});

chrome.commands.onCommand.addListener(async (command) => {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab) return;

  if (command === "toggle-sidepanel") {
    try {
      const openNow = await isSidePanelOpenInWindow(activeTab.windowId);
      if (openNow) {
        requestCloseSidePanelInWindow(activeTab.windowId);
      } else {
        await chrome.sidePanel.open({ windowId: activeTab.windowId });
      }
    } catch {
      // Side panel may be unsupported in current window type.
    }
  } else if (command === "open-spotlight") {
    if (activeTab.id !== undefined) {
      chrome.tabs.sendMessage(activeTab.id, { type: "AURA_TOGGLE_SPOTLIGHT" }).catch(() => {});
    }
  }
});

async function buildSnapshot(windowId) {
  const tabQuery =
    typeof windowId === "number" ? { windowId } : { currentWindow: true };
  const groupQuery =
    typeof windowId === "number"
      ? { windowId }
      : globalThis.chrome?.windows?.WINDOW_ID_CURRENT !== undefined
        ? { windowId: chrome.windows.WINDOW_ID_CURRENT }
        : {};
  const [tabs, groups, settings] = await Promise.all([
    chrome.tabs.query(tabQuery),
    chrome.tabGroups.query(groupQuery),
    getSettings(),
  ]);
  return {
    tabs: tabs.map((t) => ({
      id: t.id,
      title: t.title || "Untitled tab",
      url: t.url || "",
      favIconUrl:
        t.favIconUrl && (t.favIconUrl.startsWith("https:") || t.favIconUrl.startsWith("http:") || t.favIconUrl.startsWith("data:image/"))
          ? t.favIconUrl
          : "",
      active: Boolean(t.active),
      pinned: Boolean(t.pinned),
      audible: Boolean(t.audible),
      muted: Boolean(t.mutedInfo?.muted),
      groupId: typeof t.groupId === "number" ? t.groupId : -1,
      windowId: t.windowId,
    })),
    groups: groups.map((g) => ({
      id: g.id,
      title: g.title || "",
      color: VALID_GROUP_COLORS.has(g.color) ? g.color : "grey",
      collapsed: Boolean(g.collapsed),
      windowId: g.windowId,
    })),
    theme: settings.theme,
  };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== "string") return false;

  (async () => {
    try {
      const windowId = sender?.tab?.windowId;
      switch (msg.type) {
        case "AURA_GET_SPOTLIGHT_DATA": {
          const query = typeof msg.query === "string" ? msg.query.trim().toLowerCase() : "";
          const snap = await buildSnapshot(windowId);
          let bookmarks = [];
          let historyItems = [];
          if (query.length >= 1) {
            const hasHistory =
              Boolean(chrome.history?.search) &&
              (!chrome.permissions?.contains ||
                (await chrome.permissions.contains({ permissions: ["history"] }).catch(() => false)));
            const [bms, hist] = await Promise.all([
              chrome.bookmarks.search(query).catch(() => []),
              hasHistory
                ? chrome.history.search({ text: query, maxResults: 8, startTime: 0 }).catch(() => [])
                : Promise.resolve([]),
            ]);
            bookmarks = bms
              .filter((b) => isSafeOpenUrl(b.url))
              .slice(0, 8)
              .map((b) => ({ id: b.id, title: b.title || b.url, url: b.url }));
            historyItems = hist
              .filter((h) => isSafeOpenUrl(h.url))
              .slice(0, 6)
              .map((h) => ({ id: h.id, title: h.title || h.url, url: h.url }));
          }
          sendResponse({ ok: true, ...snap, bookmarks, history: historyItems });
          return;
        }
        case "AURA_FOCUS_TAB": {
          if (typeof msg.tabId !== "number") throw new Error("Invalid tab id");
          const tab = await chrome.tabs.update(msg.tabId, { active: true });
          if (tab?.windowId !== undefined) {
            await chrome.windows.update(tab.windowId, { focused: true });
          }
          sendResponse({ ok: true });
          return;
        }
        case "AURA_TOGGLE_GROUP": {
          if (typeof msg.groupId !== "number") throw new Error("Invalid group id");
          await chrome.tabGroups.update(msg.groupId, { collapsed: Boolean(msg.collapsed) });
          sendResponse({ ok: true });
          return;
        }
        case "AURA_OPEN_URL": {
          if (!isSafeOpenUrl(msg.url)) throw new Error("Unsupported URL scheme");
          await chrome.tabs.create({ url: msg.url, active: true });
          sendResponse({ ok: true });
          return;
        }
        case "AURA_OPEN_SIDEPANEL": {
          if (typeof windowId === "number") {
            await chrome.sidePanel.open({ windowId });
          }
          sendResponse({ ok: true });
          return;
        }
        case "AURA_CREATE_GROUP": {
          const activeTabs = await chrome.tabs.query({ active: true, currentWindow: true });
          const targetId = typeof msg.tabId === "number" ? msg.tabId : activeTabs[0]?.id;
          if (typeof targetId !== "number") throw new Error("No active tab available");
          const groupId = await chrome.tabs.group({ tabIds: [targetId] });
          const safeColor = VALID_GROUP_COLORS.has(msg.color) ? msg.color : "blue";
          await chrome.tabGroups.update(groupId, {
            title: typeof msg.title === "string" ? msg.title.trim().slice(0, 40) : "New Group",
            color: safeColor,
          });
          sendResponse({ ok: true, groupId });
          return;
        }
        case "AURA_GET_CONTENT_PREFS": {
          const settings = await getSettings();
          sendResponse({
            ok: true,
            spotlightEnabled: Boolean(settings.spotlightEnabled),
            disabledDomains: Array.isArray(settings.disabledDomains) ? settings.disabledDomains : [],
            scrollbarDomains: Array.isArray(settings.scrollbarDomains) ? settings.scrollbarDomains : [],
            theme: settings.theme,
          });
          return;
        }
        default:
          sendResponse({ ok: false, error: "Unknown action" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : "Action failed" });
    }
  })();

  return true;
});
