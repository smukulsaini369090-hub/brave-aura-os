export const STORAGE_KEY = "aura_settings_v1";
const DB_NAME = "aura-wallpapers";
const DB_STORE = "blobs";

export const DEFAULT_SHORTCUTS = [
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com", icon: "compass" },
  { id: "github", name: "GitHub", url: "https://github.com", icon: "code" },
  { id: "gmail", name: "Gmail", url: "https://mail.google.com", icon: "mail" },
  { id: "vercel", name: "Vercel", url: "https://vercel.com", icon: "layers" },
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com", icon: "play" },
  { id: "drive", name: "Google Drive", url: "https://drive.google.com", icon: "folder" },
  { id: "aistudio", name: "API keys", url: "https://aistudio.google.com/apikey", icon: "terminal" },
  { id: "typing", name: "Typing", url: "https://www.typing.com", icon: "book" },
  { id: "edclub", name: "edclub", url: "https://www.edclub.com", icon: "globe" },
  { id: "classroom", name: "Home", url: "https://classroom.google.com", icon: "book" },
  { id: "instagram", name: "Instagram", url: "https://www.instagram.com", icon: "image" },
  { id: "bravehelp", name: "Brave Help", url: "https://support.brave.com", icon: "globe" },
];

export const DEFAULT_DOCK_PINS = [
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com", icon: "compass" },
  { id: "github", name: "GitHub", url: "https://github.com", icon: "code" },
  { id: "gmail", name: "Gmail", url: "https://mail.google.com", icon: "mail" },
  { id: "vercel", name: "Vercel", url: "https://vercel.com", icon: "layers" },
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com", icon: "play" },
  { id: "drive", name: "Drive", url: "https://drive.google.com", icon: "folder" },
];

export const DEFAULT_SETTINGS = {
  theme: "dark",
  wallpaper: "alpine",
  dockAutoHide: false,
  showUtilities: false,
  syncTopSites: true,
  showBookmarkStrip: false,
  clock24h: false,
  searchEngine: "brave",
  dockPins: DEFAULT_DOCK_PINS.map((p) => ({ ...p })),
  quickNotes: "",
  spotlightEnabled: true,
  disabledDomains: [],
  scrollbarDomains: [],
};

export async function loadSettings() {
  try {
    if (globalThis.chrome?.storage?.local) {
      const data = await chrome.storage.local.get(STORAGE_KEY);
      return normalizeSettings(data[STORAGE_KEY]);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    return normalizeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeSettings(null);
  }
}

export async function saveSettings(next) {
  const safe = normalizeSettings(next);
  try {
    if (globalThis.chrome?.storage?.local) {
      await chrome.storage.local.set({ [STORAGE_KEY]: safe });
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
    }
  } catch {
    // Fallback silently if quota/storage unavailable.
  }
  return safe;
}

function normalizeSettings(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const validThemes = new Set(["system", "dark", "light"]);
  const validPapers = new Set(["alpine", "lagoon", "dawn", "slate", "porcelain", "custom"]);
  const validEngines = new Set(["brave", "google", "youtube", "github", "perplexity"]);

  return {
    theme: validThemes.has(src.theme) ? src.theme : DEFAULT_SETTINGS.theme,
    wallpaper: validPapers.has(src.wallpaper) ? src.wallpaper : DEFAULT_SETTINGS.wallpaper,
    dockAutoHide: Boolean(src.dockAutoHide),
    showUtilities: Boolean(src.showUtilities),
    syncTopSites: src.syncTopSites !== undefined ? Boolean(src.syncTopSites) : true,
    showBookmarkStrip: Boolean(src.showBookmarkStrip),
    clock24h: Boolean(src.clock24h),
    searchEngine: validEngines.has(src.searchEngine) ? src.searchEngine : DEFAULT_SETTINGS.searchEngine,
    dockPins: Array.isArray(src.dockPins)
      ? src.dockPins
          .filter((p) => p && typeof p.name === "string" && isSafeWebUrl(p.url))
          .slice(0, 12)
          .map((p) => ({
            id: typeof p.id === "string" ? p.id : `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: p.name.trim().slice(0, 24),
            url: p.url,
            icon: typeof p.icon === "string" ? p.icon : "globe",
          }))
      : DEFAULT_DOCK_PINS.map((p) => ({ ...p })),
    quickNotes: typeof src.quickNotes === "string" ? src.quickNotes.slice(0, 5000) : "",
    spotlightEnabled: src.spotlightEnabled !== undefined ? Boolean(src.spotlightEnabled) : true,
    disabledDomains: Array.isArray(src.disabledDomains)
      ? src.disabledDomains.filter((d) => typeof d === "string" && d.trim()).slice(0, 100)
      : [],
    scrollbarDomains: Array.isArray(src.scrollbarDomains)
      ? src.scrollbarDomains.filter((d) => typeof d === "string" && d.trim()).slice(0, 100)
      : [],
  };
}

export function isSafeWebUrl(raw) {
  if (typeof raw !== "string") return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeInputUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname || (!u.hostname.includes(".") && u.hostname !== "localhost")) return null;
    return u.href;
  } catch {
    return null;
  }
}

function openWallpaperDb() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("IndexedDB timeout")), 1500);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        resolve(req.result);
      };
      req.onerror = () => {
        clearTimeout(timer);
        reject(req.error);
      };
      req.onblocked = () => {
        clearTimeout(timer);
        reject(new Error("IndexedDB blocked"));
      };
    } catch (err) {
      clearTimeout(timer);
      reject(err);
    }
  });
}

export async function saveCustomWallpaper(blob, luminance) {
  const db = await openWallpaperDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readwrite");
    tx.objectStore(DB_STORE).put({ blob, luminance, savedAt: Date.now() }, "active");
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCustomWallpaper() {
  try {
    const db = await openWallpaperDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).get("active");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function clearCustomWallpaper() {
  try {
    const db = await openWallpaperDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).delete("active");
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function sampleImageLuminance(blob) {
  const bitmap = await createImageBitmap(blob);
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 48;
  sampleCanvas.height = 48;
  const ctx = sampleCanvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, 48, 48);
  bitmap.close();
  const { data } = ctx.getImageData(0, 0, 48, 48);
  let total = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    total += 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return total / pixels;
}
