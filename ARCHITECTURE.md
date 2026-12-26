# Brave AuraOS — Architecture Contract

## 1. Scope & Constraints
- **Goal:** Transform Brave Desktop on Windows 11 into a calm, fast, high-craft **macOS HIG × iOS Liquid Glass × HarmonyOS Spatial Fluidity** workspace while keeping **100% of Brave's native Tab Groups** intact and upgrading how they are viewed, organized, searched, recolored, collapsed, and navigated.
- **Target Runtime:** Brave Desktop (Chromium x64, verified on `159.1.101.68`) on Windows 11 (build `26300`).
- **Cost & Privacy Ceiling:** `0` external APIs, `0` CDNs, `0` remote fonts, `0` telemetry, `0` build dependencies. Strict Manifest V3 CSP: `script-src 'self'; object-src 'self'`.
- **Non-Goals:** No fake `userChrome.css`, no Chromium binary patching, no silent edits to HMAC-protected `Secure Preferences`, no mandatory background daemon hooks.

## 2. Tradeoff Matrix
| Approach | Cold Paint | Risk / Breakage | Tab Groups | Bloat | Decision |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Windhawk + `brave-acrylic` only** | Native | Alpha PDB hook breakage on Brave updates | Preserved | Medium (background hook) | Optional Layer 4 companion only |
| **B. React + Vite + Tailwind MV3 bundle** | ~60-110ms | Bundler churn, large package | Preserved via API | Higher (`node_modules`) | Rejected |
| **C. Native Themes + Vanilla ES Modules MV3 + Procedural Canvas Glass** | **< 20ms** | **Zero breakage, MV3 compliant** | **100% preserved & enhanced** | **Zero deps, ~120 KB total** | **Winner** |

## 3. Manifest V3 Permissions Contract (Minimal & Justified)
| Permission | Exact Purpose |
| :--- | :--- |
| `tabs` | List, focus, close, mute, pin, create, move, group, and ungroup tabs in Tab Groups Command Center, Side Panel, and Spotlight. |
| `tabGroups` | Read, create, rename, recolor (9 official colors), collapse/expand, and subscribe to live native Tab Group events. |
| `sidePanel` | Provide persistent HarmonyOS Glass vertical workspace (`sidepanel.html`), toggleable via toolbar icon or `Alt+S`. |
| `bookmarks` | Search native bookmarks inside the unified Spotlight omnibar (`/` or `Ctrl+K`). |
| `history` *(optional)* | Opt-in via `optional_permissions`; requested only when you enable History Search inside Settings. |
| `topSites` | Sync Brave's native New Tab shortcut list (full-color cached favicons) into the AuraOS Liquid Glass Shortcuts Rail. |
| `storage` | Persist preferences, theme mode, dock pins, quick notes, pomodoro timer state, and per-domain Spotlight/scrollbar opt-out rules (`chrome.storage.local`). |
| `favicon` | Render cached local Chromium favicons via `_favicon/?pageUrl=...` inside extension pages with zero external requests. |

- **Shortcut Honesty Note:** Windows 11 reserves `Alt+Space` for the native window menu. `manifest.json` registers `Alt+Shift+Space` (and `Alt+S` for Side Panel) cleanly via `commands`, while the opt-in content script also listens for `Alt+Space` on webpages (respecting per-domain disable toggles).

## 4. Data & Storage Contracts
- **`chrome.storage.local` (`aura_settings_v1`):**
  - `theme`: `"system" | "dark" | "light"`
  - `wallpaper`: `"alpine" | "lagoon" | "dawn" | "slate" | "porcelain" | "custom"`
  - `dockAutoHide`: `boolean`
  - `showUtilities`: `boolean`
  - `clock24h`: `boolean`
  - `searchEngine`: `"brave" | "google" | "youtube" | "github" | "perplexity"`
  - `dockPins`: `Array<{ id: string, name: string, url: string, icon: string }>`
  - `quickNotes`: `string`
  - `spotlightEnabled`: `boolean`
  - `disabledDomains`: `string[]`
  - `scrollbarDomains`: `string[]`
- **IndexedDB (`aura-wallpapers` v1, store `blobs`):** Stores custom user-uploaded local wallpaper blob + computed average luminance (`0..1`) for automatic WCAG contrast scrim tuning.

## 5. Failure Modes & Security Boundaries
- **XSS Prevention:** Zero `innerHTML` with dynamic data; strict DOM creation + `textContent` + `createElementNS`.
- **URL Validation:** Only `http:` / `https:` (and `chrome:` / `brave:` tab activation through `chrome.tabs.update`, never `window.location` injection for `javascript:` / `data:`).
- **Shadow DOM Isolation:** Cross-page Spotlight (`spotlight-content.js`) mounts inside a `ShadowRoot` (`mode: "closed"`) with self-contained OKLCH CSS so host pages cannot break Spotlight and Spotlight cannot break host pages.
- **No Sensitive Profile Writes:** PowerShell scripts are strictly read-only inspection + non-destructive timestamped backups of user preferences (never touching `Cookies`, `Login Data`, or `os_crypt` keys).
- **Preview Fallback:** When opened outside `chrome-extension://` (e.g. headless Playwright audit), `bridge.js` falls back cleanly without throwing unhandled exceptions, while `tests/qa-audit.spec.js` injects realistic mock `chrome.*` APIs to test live interactive flows.
