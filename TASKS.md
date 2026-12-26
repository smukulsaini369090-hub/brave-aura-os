# Brave AuraOS — Execution Tasks

- [x] Task 1: Lock `ARCHITECTURE.md` and `TASKS.md` contracts.
  - Gate: Files exist and list minimal MV3 permissions + Tab Groups protection lock.
- [x] Task 2: Build Layer 1 (`01-brave-native-config/BRAVE-SETUP-GUIDE.md`, `verify-brave-env.ps1`, `rollback-brave-aura.ps1`).
  - Gate: PowerShell 5.1 AST parse check (`[System.Management.Automation.Language.Parser]::ParseFile`) reports 0 errors.
- [x] Task 3: Build Layer 2 (`02-brave-themes/aura-obsidian-dark/manifest.json`, `aura-porcelain-light/manifest.json`).
  - Gate: `ConvertFrom-Json` passes with valid MV3 theme color arrays and 9-color Tab Group contrast check.
- [x] Task 4: Build Layer 3 shared foundations (`manifest.json`, `background.js`, `styles/tokens.css`, `styles/motion.css`, `styles/components.css`, `styles/sidepanel.css`, `scripts/icons.js`, `scripts/storage.js`, `scripts/wallpapers.js`, `scripts/bridge.js`).
  - Gate: Zero hardcoded `#hex`/`rgb()` outside `tokens.css`; `node --check` passes on all `.js` files.
- [x] Task 5: Build Layer 3 UI surfaces (`newtab.html`, `sidepanel.html`, `scripts/spotlight-core.js`, `scripts/dock.js`, `scripts/newtab.js`, `scripts/sidepanel.js`, `scripts/spotlight-content.js`) + crisp PNG icons (`16/32/48/128`).
  - Gate: `node --check` passes on all JS modules, zero `innerHTML`/`eval`/`fetch`, valid MV3 manifest.
- [x] Task 6: Build Layer 4 (`04-windows11-companion/WINDOWS11-MACOS-COMPANION.md`) and QA suite (`tests/qa-audit.spec.js`).
  - Gate: `node --check tests/qa-audit.spec.js` passes.
- [x] Task 7: Run full static, contrast, PowerShell parser, and visual screenshot QA (`1440x900` dark, `1440x900` light, `390x844` Side Panel/narrow) after final edits.
  - Gate: Zero console/syntax/parse errors, zero horizontal overflow, clean visual proof.
