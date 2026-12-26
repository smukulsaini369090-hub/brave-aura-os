# Brave AuraOS (`v3.3.0`)

A lightweight, offline-first visual and workflow suite for **Brave Desktop (Chromium) on Windows 11**, inspired by macOS HIG, iOS Liquid Glass, and HarmonyOS motion physics. Built with **zero external dependencies**, **zero build steps**, and **100% preservation of Brave's native Tab Groups**.

- **Live Website (Vercel):** https://brave-aura-os.vercel.app/
- **GitHub Pages Mirror:** https://smukulsaini369090-hub.github.io/brave-aura-os/
- **Latest Release:** https://github.com/smukulsaini369090-hub/brave-aura-os/releases/tag/v3.3.0

![Brave AuraOS Obsidian Dark New Tab](docs/screenshots/newtab-dark.png)

| Porcelain Light New Tab | Glass Side Panel (`390×844`) |
| :---: | :---: |
| ![Brave AuraOS Porcelain Light](docs/screenshots/newtab-light.png) | ![Brave AuraOS Side Panel](docs/screenshots/sidepanel-dark.png) |

*Note: Headless preview screenshots show vector fallback globes for Top Sites. Inside Brave, cached full-color favicons load automatically via the local `_favicon/` MV3 endpoint.*

---

## Key Features

- **Native Tab Groups Preserved & Upgraded:** Live sync via `chrome.tabGroups` and `chrome.tabs` across all 9 official Chromium colors (`grey, blue, red, yellow, green, pink, purple, cyan, orange`). Create, rename (`Escape` cancels cleanly without saving), recolor (outside click / `Escape` closes), collapse/expand, add tabs, and jump straight to open tabs from the New Tab grid, Side Panel, or Spotlight.
- **Auto-Fit Zero-Scroll Display Engine:** Pure CSS `100dvh` responsive density adapts automatically to `1280×620`, `1366×630`, `1536×696` (1080p @ 125% DPI), `1440×900`, and `1920×920` — keeping Header, Top Sites, 4-column Tab Groups, balanced Bento Utilities (`Quick Notes`, inline `Focus Timer`, `2×2 Workspace Telemetry`), and Floating Dock inside one screen. With `8+` Tab Groups, only the Tab Groups grid scrolls internally.
- **True Toggle Controls Everywhere:** Dock `Side Panel`, Topbar `Side Panel`, and `Alt+S` toggle open and closed cleanly via a `chrome.runtime` named port + `getContexts()` + `window.close()` bridge. Includes live `.is-active` indicator dots, `aria-pressed` state, a Side Panel header `×` button, and real-time `chrome.storage.onChanged` sync across tabs, Side Panel, and webpages.
- **Floating Liquid Glass Dock:** Pointer-proximity cosine magnification in a single GPU-composited `requestAnimationFrame` loop (`transform` + `opacity` only), right-click pin editor, `+` add pin button, and optional auto-hide.
- **Unified Spotlight (`Ctrl+K` / `/` / `Alt+Shift+Space`):** Searches Tab Groups, open tabs, bookmarks, optional local history, direct URLs, and 5 web search engines (Brave, Google, YouTube, GitHub, Perplexity). Cross-page overlay mounts inside a closed `ShadowRoot` with per-domain opt-out.
- **3-Tier OKLCH Design Tokens:** Strict `Primitive -> Semantic -> Component` CSS variables in [`styles/tokens.css`](03-aura-extension/styles/tokens.css) with zero raw hex/RGB values or direct `--p-*` references in component stylesheets, plus `@supports` fallback, `prefers-reduced-motion`, `prefers-reduced-transparency`, and Windows High Contrast (`forced-colors`) support.
- **100% Local & Private:** Strict Manifest V3 CSP (`script-src 'self'; object-src 'self'`). Zero CDNs, zero remote fonts, zero `eval()`, zero `innerHTML`, zero telemetry, zero `fetch()`.

---

## Repository Structure

```text
brave-aura-os/
├── ARCHITECTURE.md                     # Technical contract & MV3 permissions matrix
├── TASKS.md                            # Verified implementation checklist
├── 01-brave-native-config/
│   ├── BRAVE-SETUP-GUIDE.md            # Mode A (Horizontal) & Mode B (Vertical Tabs) guide
│   ├── verify-brave-env.ps1            # Read-only env check + timestamped backup
│   ├── setup-auraos-admin.ps1          # Optional Windows 11 / Brave flags helper
│   └── rollback-brave-aura.ps1         # 1-command backup restore
├── 02-brave-themes/
│   ├── aura-obsidian-dark/             # Native Chromium dark theme (unpacked)
│   └── aura-porcelain-light/           # Native Chromium light theme (unpacked)
├── 03-aura-extension/                  # Flagship MV3 extension (v3.3.0, zero deps)
│   ├── manifest.json
│   ├── background.js
│   ├── newtab.html
│   ├── sidepanel.html
│   ├── icons/
│   ├── scripts/
│   └── styles/
├── 04-windows11-companion/
│   └── WINDOWS11-MACOS-COMPANION.md    # Optional OS-level glass & motion guide
├── docs/screenshots/
└── tests/                              # Optional Playwright QA harness
```

---

## Quick Start (Windows 11 + Brave Desktop)

1. **Clone this repository:**
   ```powershell
   git clone https://github.com/smukulsaini369090-hub/brave-aura-os.git
   cd brave-aura-os
   ```

2. **(Recommended) Back up existing Brave config first (Windows PowerShell 5.1):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File ".\01-brave-native-config\verify-brave-env.ps1" -CreateBackup
   ```

3. **Load a Theme + the Extension in Brave:**
   - Open `brave://extensions` and enable **Developer mode** (top right).
   - Click **Load unpacked** and select one theme:
     - Dark (default): `02-brave-themes\aura-obsidian-dark`
     - Light: `02-brave-themes\aura-porcelain-light`
   - Click **Load unpacked** again and select `03-aura-extension`.
   - Pin **AuraOS for Brave** to the toolbar and open a new tab (`Ctrl+T`).

4. **Configure native Brave layout & flags:**
   Follow [`01-brave-native-config/BRAVE-SETUP-GUIDE.md`](01-brave-native-config/BRAVE-SETUP-GUIDE.md) for **Mode A** (Horizontal Tabs + `#windows11-mica-titlebar` + `#brave-web-view-rounded-corners`) or **Mode B** (Vertical Tabs — includes the Mica titlebar alignment warning).

### Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+K` or `/` | Toggle Spotlight on New Tab |
| `Alt+S` | Toggle Glass Side Panel (open / close) |
| `Alt+Shift+Space` | Toggle Cross-Page Spotlight (also listens for `Alt+Space` on webpages) |
| `Escape` | Close Spotlight, Settings, Dock modal, Color Picker, or cancel Group Rename |

---

## Manifest V3 Permissions

| Permission | Purpose |
| :--- | :--- |
| `tabs` | List, focus, mute, close, group, and ungroup open tabs |
| `tabGroups` | Read, create, rename, recolor, and collapse/expand native Tab Groups |
| `sidePanel` | Open and manage the vertical AuraOS Side Panel |
| `bookmarks` | Search native bookmarks in Spotlight and optionally mirror Bookmarks Bar |
| `topSites` | Sync Brave's New Tab shortcuts into the Shortcuts Rail |
| `storage` | Store preferences, dock pins, quick notes, and domain opt-out rules locally |
| `favicon` | Display cached Chromium favicons via `_favicon/` with zero network calls |
| `history` *(optional)* | Requested only if you enable History Search inside AuraOS Settings |

---

## Verification & Rollback

- **JavaScript syntax check (PowerShell 5.1, Node.js required):**
  Check `03-aura-extension\manifest.json` with `ConvertFrom-Json` and verify ES module syntax via `node --check`.
- **Playwright QA suite:** See [`tests/qa-audit.spec.js`](tests/qa-audit.spec.js) (`cd tests`, `npm install`, `npx playwright test`).
- **Rollback:** Run `.\01-brave-native-config\rollback-brave-aura.ps1` and remove the unpacked theme/extension in `brave://extensions`.

---

## Security & Privacy Notes

- Never edits HMAC-protected `Secure Preferences` or reads cookies/passwords.
- PowerShell scripts save timestamped backups only inside `%LOCALAPPDATA%\BraveAuraOS-Backup\`.
- Wallpaper uploads stay inside local browser IndexedDB (`aura-wallpapers`).

## License

Released under the [MIT License](LICENSE).
