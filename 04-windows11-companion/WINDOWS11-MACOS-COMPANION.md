# Layer 4: Optional Windows 11 macOS × Glass Companion

> **Completely Optional & Independent:** AuraOS (Layers 1–3) works at full fidelity without installing anything below. Only enable these if you want system-wide Windows 11 window chrome transparency/blur and macOS-like minimize/window animations outside Brave's Chromium rendering surface.

## Option A: Lightweight Titlebar Backdrop (Lowest Risk)
- **Tool:** [MicaForEveryone/MicaForEveryone](https://github.com/MicaForEveryone/MicaForEveryone)
- **Effect:** Applies native Windows 11 Mica/Acrylic/Tabbed backdrop to standard Win32 titlebars without hooking Chromium internals.
- **Brave Rule:** Add a process rule for `brave` (`Mica` or `Mica Alt`) only when using **Mode A (Horizontal Tabs)**. Leave default if using Mode B Vertical Tabs to avoid caption-button artifacts.

## Option B: Deep Acrylic Glass Over Vertical Tabs & Menus (Advanced / Alpha)
- **Platform:** [ramensoftware/windhawk](https://github.com/ramensoftware/windhawk)
- **Mods:**
  1. **Translucent Windows** (from [ramensoftware/windhawk-mods](https://github.com/ramensoftware/windhawk-mods)) targeted at `brave.exe`
  2. **Brave Acrylic** ([bardelyne/brave-acrylic](https://github.com/bardelyne/brave-acrylic)) — exposes Windows 11 Acrylic through Brave's frame, toolbar, address bar, Vertical Tabs panel, and native context menus.
- **Stability & Security Caveat:**
  - `brave-acrylic` is **alpha** software for x64 Windows 11 and fetches a remote symbol cache mapped to Brave/Chromium PDB builds.
  - Brave updates (e.g., `159.1.101.68` → newer builds) can temporarily disable the effect or cause glitches until symbol caches update.
  - Disable the mod in Windhawk immediately if any visual artifact appears after a Brave update; Tab Groups and profile data remain unaffected.

## Option C: Windows 11 Rounded Corners & Taskbar Cohesion
- **Windows 11 Settings:** Ensure **Settings → Personalization → Colors → Transparency effects** is **ON** and **Settings → Accessibility → Visual effects → Animation effects** is **ON**.
- **Taskbar:** Align taskbar icons to **Center** with **Automatically hide the taskbar** optional so AuraOS's floating bottom Dock mirrors macOS cleanly on New Tab pages.
- **Window Animations:** Optional Windhawk mods (such as taskbar styler / window animation tweaks) can refine desktop cohesion; keep only one window-animation mod active at a time to avoid DWM jitter.
