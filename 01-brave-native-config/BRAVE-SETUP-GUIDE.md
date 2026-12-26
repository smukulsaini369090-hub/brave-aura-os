# Layer 1: Native Brave Setup Guide (Windows 11 + Tab Groups Protected)

Every toggle below preserves **100% of Brave's native Tab Groups** (`grey, blue, red, yellow, green, pink, purple, cyan, orange` badges, naming, collapse/expand, and drag-to-group).

## Step 0 — Run Non-Destructive Backup & Environment Check
Open Windows PowerShell 5.1 and run:
```powershell
powershell -ExecutionPolicy Bypass -File ".\01-brave-native-config\verify-brave-env.ps1" -CreateBackup
```
This reads your Brave version, Windows 11 transparency state, and profile folder presence, and optionally saves a timestamped copy of `Preferences` and `Local State` into `%LOCALAPPDATA%\BraveAuraOS-Backup\` (never reads or outputs cookies, passwords, or encryption keys).

---

## Step 1 — Load Layer 2 Theme + Layer 3 Extension
1. Open Brave and navigate to `brave://extensions`.
2. Turn **ON** **Developer mode** (top-right).
3. Click **Load unpacked** and select **one** theme:
   - **Dark (default):** `02-brave-themes\aura-obsidian-dark`
   - **Light:** `02-brave-themes\aura-porcelain-light`
4. Click **Load unpacked** again and select:
   - `03-aura-extension`
5. Pin **AuraOS for Brave** from the puzzle-piece menu so the **Side Panel** opens in one click (or press `Alt+S`).

---

## Step 2 — Choose Your Native Layout Mode

### Mode A: macOS Safari Compact (Horizontal Tabs + Tab Groups + Mica Glass)
1. `brave://settings/appearance`:
   - **Use vertical tabs:** **OFF**
   - **Show bookmarks bar:** **Only on the New Tab page**
   - **Use wide address bar:** **OFF** (keeps balanced Safari-like centering)
   - **Show tab search button:** **ON** (quick native Tab Group search)
   - **Tab hover preview cards:** **Preview images**
   - **Auto-show Tab Groups in bookmarks bar:** **ON** (if you save Tab Groups)
2. `brave://flags`:
   - Search **`#windows11-mica-titlebar`** → **Enabled** (works cleanly with Horizontal Tabs in Mode A!)
   - Search **`#brave-web-view-rounded-corners`** → **Enabled** (clean rounded viewport card parity)
   - Click **Relaunch**.

### Mode B: HarmonyOS / Arc Spatial (Vertical Tabs + Auto-Expand + Tab Groups)
1. `brave://settings/appearance`:
   - **Use vertical tabs:** **ON**
   - **Show on the:** **Left** (or **Right** if preferred)
   - **Expand vertical tabs on hover:** **ON**
   - **Hide completely when minimized:** **OFF** (keeps color-coded Tab Group bars visible as a tactile rail)
   - **Show title bar:** **OFF** (reclaims vertical height)
   - **Show bookmarks bar:** **Only on the New Tab page**
2. `brave://flags`:
   - Search **`#brave-web-view-rounded-corners`** → **Enabled**
   - **IMPORTANT (`#windows11-mica-titlebar` conflict warning):** Leave **`#windows11-mica-titlebar`** on **Default / Disabled** in **Mode B**. On Windows 11 Chromium builds, enabling native Mica alongside Brave's Vertical Tabs + hidden titlebar can misalign window caption buttons (minimize/maximize/close) or leave a solid opaque strip behind collapsed tab groups. If you want true acrylic glass behind Vertical Tabs, use the optional Layer 4 companion (`04-windows11-companion/WINDOWS11-MACOS-COMPANION.md`).
   - Click **Relaunch**.

---

## Step 3 — Toolbar Declutter Checklist (`brave://settings/appearance`)
Hide visual clutter while keeping core workflow controls razor-clean:

| Control | Setting | Reason |
| :--- | :--- | :--- |
| Brave Rewards icon | **OFF** | Declutters omnibox |
| Brave Wallet icon | **OFF** | Declutters toolbar |
| Brave Leo AI button | **OFF** | Optional; keep ON only if you use Leo daily |
| Brave VPN button | **OFF** | Declutters toolbar |
| Brave News (NTP) | **OFF** | Replaced by AuraOS workstation |
| **Brave Shields** | **KEEP ON** | Core privacy control |
| **Tab Groups (Saved)** | **KEEP ON** | Core Tab Groups workflow |
| **Sidebar toggle** | **KEEP ON** | Fast access to AuraOS Side Panel |
| **Extensions puzzle** | **KEEP ON** | Quick extension management |
| **Profile avatar** | **KEEP ON** | Profile switching |

---

## Step 4 — Verify Native Brave Shields (`brave://settings/shields`)
- **Trackers & ads blocking:** Aggressive (or Standard if a site breaks)
- **Upgrade connections to HTTPS:** Standard or Strict
- **Block scripts:** OFF globally (enable per-site only)
- **Block fingerprinting:** Standard

---

## Step 5 — Verify Tab Groups Protection
Confirm all of the following still work identically:
- Right-click any tab → **Add tab to new group** / **Move tab to another group**
- Click a group header dot to **collapse / expand**
- Rename & recolor any of the 9 native colors (`grey, blue, red, yellow, green, pink, purple, cyan, orange`)
- Open AuraOS New Tab or press `Alt+S` (Side Panel) and verify live changes reflect immediately.

---

## Step 6 — 1-Command Rollback
See `01-brave-native-config/rollback-brave-aura.ps1` (removes extensions via `brave://extensions` and optionally restores your backed-up `Preferences` / `Local State` when Brave is closed).
