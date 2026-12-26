export const TAB_GROUP_COLORS = [
  "grey",
  "blue",
  "red",
  "yellow",
  "green",
  "pink",
  "purple",
  "cyan",
  "orange",
];

export const SEARCH_ENGINES = [
  { id: "brave", label: "Brave", url: "https://search.brave.com/search?q=" },
  { id: "google", label: "Google", url: "https://www.google.com/search?q=" },
  { id: "youtube", label: "YouTube", url: "https://www.youtube.com/results?search_query=" },
  { id: "github", label: "GitHub", url: "https://github.com/search?q=" },
  { id: "perplexity", label: "Perplexity", url: "https://www.perplexity.ai/search?q=" },
];

export function hasExtensionTabApis() {
  return Boolean(globalThis.chrome?.tabs?.query && globalThis.chrome?.tabGroups?.query);
}

function cleanSiteLabel(rawTitle, url) {
  let label = (rawTitle || "").trim();
  // Strip leading unread badge counts like "(15) YouTube" or "(9+) Instagram"
  label = label.replace(/^\(\d+\+?\)\s*/, "");
  // Keep primary name before " | ", " - ", " — ", " – ", or " • "
  label = label.split(/\s+(?:\||-|—|–|•)\s+/)[0].trim();
  label = label.replace(/\s+Center$/i, "").replace(/\s+Lessons$/i, "").trim();
  if (!label) {
    try {
      label = new URL(url).hostname.replace(/^www\./, "").split(".")[0];
    } catch {
      label = "Site";
    }
  }
  return label.slice(0, 18);
}

export async function fetchTopSites() {
  if (!globalThis.chrome?.topSites?.get) return [];
  try {
    const sites = await chrome.topSites.get();
    return sites
      .filter((s) => s?.url && (s.url.startsWith("https:") || s.url.startsWith("http:")))
      .slice(0, 12)
      .map((s, idx) => ({
        id: `ts-${idx}`,
        name: cleanSiteLabel(s.title, s.url),
        url: s.url,
        icon: "globe",
      }));
  } catch {
    return [];
  }
}

export async function fetchBookmarkBarItems() {
  if (!globalThis.chrome?.bookmarks?.getTree) return [];
  try {
    const tree = await chrome.bookmarks.getTree();
    const roots = tree[0]?.children || [];
    const bar = roots.find((n) => n.id === "1") || roots[0];
    const children = bar?.children || [];
    return children
      .filter((c) => c?.url && (c.url.startsWith("https:") || c.url.startsWith("http:")))
      .slice(0, 10)
      .map((c) => ({
        id: c.id,
        title: (c.title || new URL(c.url).hostname).trim(),
        url: c.url,
      }));
  } catch {
    return [];
  }
}

export function getFaviconUrl(pageUrl, size = 64) {
  if (!pageUrl || typeof pageUrl !== "string") return "";
  if (globalThis.chrome?.runtime?.getURL && (pageUrl.startsWith("https:") || pageUrl.startsWith("http:"))) {
    return `${chrome.runtime.getURL("_favicon/")}?pageUrl=${encodeURIComponent(pageUrl)}&size=${size}`;
  }
  return "";
}

export async function fetchWorkspaceSnapshot() {
  if (!hasExtensionTabApis()) {
    return { isExtension: false, tabs: [], groups: [] };
  }
  const groupQuery =
    globalThis.chrome?.windows?.WINDOW_ID_CURRENT !== undefined
      ? { windowId: chrome.windows.WINDOW_ID_CURRENT }
      : {};
  const [tabs, groups] = await Promise.all([
    chrome.tabs.query({ currentWindow: true }),
    chrome.tabGroups.query(groupQuery),
  ]);
  return {
    isExtension: true,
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
      index: t.index,
    })),
    groups: groups.map((g) => ({
      id: g.id,
      title: g.title || "",
      color: TAB_GROUP_COLORS.includes(g.color) ? g.color : "grey",
      collapsed: Boolean(g.collapsed),
      windowId: g.windowId,
    })),
  };
}

export async function searchBookmarks(query) {
  if (!globalThis.chrome?.bookmarks?.search || !query) return [];
  const results = await chrome.bookmarks.search(query).catch(() => []);
  return results
    .filter((b) => b.url && (b.url.startsWith("https:") || b.url.startsWith("http:")))
    .slice(0, 8)
    .map((b) => ({ id: b.id, title: b.title || b.url, url: b.url }));
}

export async function hasHistoryPermission() {
  if (!globalThis.chrome?.permissions?.contains) return false;
  try {
    return await chrome.permissions.contains({ permissions: ["history"] });
  } catch {
    return false;
  }
}

export async function requestHistoryPermission() {
  if (!globalThis.chrome?.permissions?.request) return false;
  try {
    return await chrome.permissions.request({ permissions: ["history"] });
  } catch {
    return false;
  }
}

export async function searchHistory(query) {
  if (!globalThis.chrome?.history?.search || !query) return [];
  if (globalThis.chrome?.permissions?.contains) {
    const granted = await hasHistoryPermission();
    if (!granted) return [];
  }
  const results = await chrome.history
    .search({ text: query, maxResults: 8, startTime: 0 })
    .catch(() => []);
  return results
    .filter((h) => h.url && (h.url.startsWith("https:") || h.url.startsWith("http:")))
    .slice(0, 6)
    .map((h) => ({ id: h.id, title: h.title || h.url, url: h.url }));
}

export async function focusTab(tabId) {
  if (!globalThis.chrome?.tabs?.update) return;
  const tab = await chrome.tabs.update(tabId, { active: true });
  if (tab?.windowId !== undefined && chrome.windows?.update) {
    await chrome.windows.update(tab.windowId, { focused: true });
  }
}

export async function closeTab(tabId) {
  if (!globalThis.chrome?.tabs?.remove) return;
  await chrome.tabs.remove(tabId);
}

export async function toggleMuteTab(tabId, muted) {
  if (!globalThis.chrome?.tabs?.update) return;
  await chrome.tabs.update(tabId, { muted: Boolean(muted) });
}

export async function updateTabGroup(groupId, props) {
  if (!globalThis.chrome?.tabGroups?.update) return;
  const clean = {};
  if (typeof props.title === "string") clean.title = props.title.trim().slice(0, 40);
  if (TAB_GROUP_COLORS.includes(props.color)) clean.color = props.color;
  if (typeof props.collapsed === "boolean") clean.collapsed = props.collapsed;
  await chrome.tabGroups.update(groupId, clean);
}

export async function createTabInGroup(groupId) {
  if (!globalThis.chrome?.tabs?.create || !globalThis.chrome?.tabs?.group) return;
  const tab = await chrome.tabs.create({ active: true });
  if (tab?.id !== undefined) {
    await chrome.tabs.group({ groupId, tabIds: [tab.id] });
  }
}

export async function createGroupFromTab(tabId, title = "New Group", color = "blue") {
  if (!globalThis.chrome?.tabs?.group || !globalThis.chrome?.tabGroups?.update) return null;
  let targetId = tabId;
  if (typeof targetId !== "number") {
    const active = await chrome.tabs.query({ active: true, currentWindow: true });
    targetId = active[0]?.id;
  }
  if (typeof targetId !== "number") {
    const created = await chrome.tabs.create({ active: false });
    targetId = created?.id;
  }
  if (typeof targetId !== "number") return null;
  const groupId = await chrome.tabs.group({ tabIds: [targetId] });
  await chrome.tabGroups.update(groupId, {
    title: title.trim().slice(0, 40),
    color: TAB_GROUP_COLORS.includes(color) ? color : "blue",
  });
  return groupId;
}

export async function moveTabToGroup(tabId, groupId) {
  if (!globalThis.chrome?.tabs?.group || !globalThis.chrome?.tabs?.ungroup) return;
  if (groupId === -1) {
    await chrome.tabs.ungroup([tabId]);
  } else {
    await chrome.tabs.group({ groupId, tabIds: [tabId] });
  }
}

export async function openSidePanelSafe() {
  if (!globalThis.chrome?.sidePanel?.open || !globalThis.chrome?.windows?.getCurrent) return false;
  try {
    const win = await chrome.windows.getCurrent();
    if (win?.id !== undefined) {
      await chrome.sidePanel.open({ windowId: win.id });
      return true;
    }
  } catch {
    // Ignore unsupported context.
  }
  return false;
}

export async function isSidePanelOpenSafe(windowId) {
  if (globalThis.chrome?.runtime?.getContexts && typeof windowId === "number") {
    try {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: ["SIDE_PANEL"],
        windowIds: [windowId],
      });
      if (Array.isArray(contexts)) return contexts.length > 0;
    } catch {
      // Fall through to message ping.
    }
  }
  if (globalThis.chrome?.runtime?.sendMessage) {
    try {
      const res = await chrome.runtime.sendMessage({ type: "AURA_QUERY_SIDEPANEL", windowId });
      return Boolean(res?.open);
    } catch {
      return false;
    }
  }
  return false;
}

export function toggleSidePanelWithGesture(windowId, currentlyOpen) {
  if (!globalThis.chrome?.runtime?.sendMessage && !globalThis.chrome?.sidePanel?.open) {
    return Promise.resolve({ ok: false, open: false });
  }
  const targetWindowId =
    typeof windowId === "number"
      ? windowId
      : globalThis.chrome?.windows?.WINDOW_ID_CURRENT;

  if (currentlyOpen) {
    if (globalThis.chrome?.runtime?.sendMessage) {
      try {
        const res = chrome.runtime.sendMessage({ type: "AURA_CLOSE_SIDEPANEL", windowId: targetWindowId });
        if (res && typeof res.catch === "function") res.catch(() => {});
      } catch {
        // Side panel may already be closed.
      }
    }
    return Promise.resolve({ ok: true, open: false });
  }

  // Call sidePanel.open synchronously inside the user gesture (no prior await!).
  if (globalThis.chrome?.sidePanel?.open && typeof targetWindowId === "number") {
    return chrome.sidePanel
      .open({ windowId: targetWindowId })
      .then(() => ({ ok: true, open: true }))
      .catch(() => ({ ok: false, open: false }));
  }
  return Promise.resolve({ ok: false, open: false });
}

export function subscribeWorkspaceEvents(onChange) {
  if (!hasExtensionTabApis()) return () => {};
  let timer = null;
  const notify = () => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(onChange, 40);
  };

  const tabEvents = [
    chrome.tabs.onCreated,
    chrome.tabs.onUpdated,
    chrome.tabs.onMoved,
    chrome.tabs.onRemoved,
    chrome.tabs.onActivated,
    chrome.tabs.onAttached,
    chrome.tabs.onDetached,
  ].filter(Boolean);

  const groupEvents = [
    chrome.tabGroups.onCreated,
    chrome.tabGroups.onUpdated,
    chrome.tabGroups.onRemoved,
    chrome.tabGroups.onMoved,
  ].filter(Boolean);

  for (const ev of [...tabEvents, ...groupEvents]) {
    ev.addListener(notify);
  }

  return () => {
    if (timer !== null) clearTimeout(timer);
    for (const ev of [...tabEvents, ...groupEvents]) {
      ev.removeListener(notify);
    }
  };
}
