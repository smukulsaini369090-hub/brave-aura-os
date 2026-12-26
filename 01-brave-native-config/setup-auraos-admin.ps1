[CmdletBinding()]
param(
    [switch]$SkipMica,
    [switch]$SkipLaunch,
    [switch]$AnalyzeOnly
)

$ErrorActionPreference = "Stop"
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$SuiteRoot = Split-Path -Parent $PSScriptRoot
$ExtDir = Join-Path $SuiteRoot "03-aura-extension"
$DarkThemeDir = Join-Path $SuiteRoot "02-brave-themes\aura-obsidian-dark"
$UserData = Join-Path $env:LOCALAPPDATA "BraveSoftware\Brave-Browser\User Data"
$LocalStatePath = Join-Path $UserData "Local State"
$PrefsPath = Join-Path $UserData "Default\Preferences"
$BackupRoot = Join-Path $env:LOCALAPPDATA "BraveAuraOS-Backup"

function Write-Step($Label, $Detail, $Color = "Cyan") {
    Write-Host ("[{0}] {1}" -f $Label, $Detail) -ForegroundColor $Color
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Brave AuraOS v2.0.2 - Analyze & Safe Auto-Configurator  " -ForegroundColor Cyan
Write-Host "  (Windows PS $($PSVersionTable.PSVersion) | Tab Groups 100% Protected)" -ForegroundColor DarkCyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Verify Admin status (informational — script works for HKCU/LocalAppData safely)
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
$isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
Write-Step "ADMIN" ("Elevated=" + $isAdmin) $(if ($isAdmin) { "Green" } else { "Yellow" })

# 2. Verify AuraOS v2.0.2 files
if (-not (Test-Path -LiteralPath (Join-Path $ExtDir "manifest.json")) -or -not (Test-Path -LiteralPath (Join-Path $DarkThemeDir "manifest.json"))) {
    throw "AuraOS files missing under $SuiteRoot"
}
$extManifest = Get-Content -LiteralPath (Join-Path $ExtDir "manifest.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$themeManifest = Get-Content -LiteralPath (Join-Path $DarkThemeDir "manifest.json") -Raw -Encoding UTF8 | ConvertFrom-Json
Write-Step "FILES" ("Extension v$($extManifest.version) & Theme '$($themeManifest.name)' v$($themeManifest.version) verified.") "Green"

# 3. Check & enforce Windows 11 Dark Mode + Transparency Effects (current user)
$persPath = "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Themes\Personalize"
if (Test-Path -LiteralPath $persPath) {
    $pers = Get-ItemProperty -LiteralPath $persPath
    $winChanges = @()
    if ($pers.AppsUseLightTheme -ne 0) {
        if (-not $AnalyzeOnly) { Set-ItemProperty -LiteralPath $persPath -Name "AppsUseLightTheme" -Value 0 -Type DWord }
        $winChanges += "AppsUseLightTheme->0 (Dark)"
    }
    if ($pers.SystemUsesLightTheme -ne 0) {
        if (-not $AnalyzeOnly) { Set-ItemProperty -LiteralPath $persPath -Name "SystemUsesLightTheme" -Value 0 -Type DWord }
        $winChanges += "SystemUsesLightTheme->0 (Dark)"
    }
    if ($pers.EnableTransparency -ne 1) {
        if (-not $AnalyzeOnly) { Set-ItemProperty -LiteralPath $persPath -Name "EnableTransparency" -Value 1 -Type DWord }
        $winChanges += "EnableTransparency->1 (On)"
    }
    if ($winChanges.Count -eq 0) {
        Write-Step "WIN11" "Already optimal: Dark Mode + Transparency ON." "Green"
    } else {
        $tag = if ($AnalyzeOnly) { "Would update: " } else { "Updated: " }
        Write-Step "WIN11" ($tag + ($winChanges -join ", ")) "Yellow"
    }
}

# 4. Read-only analysis of Brave Local State & Preferences (never touches cookies/passwords/Tab Groups)
if (-not (Test-Path -LiteralPath $LocalStatePath)) {
    throw "Brave Local State not found at $LocalStatePath"
}
$localState = [System.IO.File]::ReadAllText($LocalStatePath, $Utf8NoBom) | ConvertFrom-Json
$existingFlags = @()
if ($localState.browser -and $localState.browser.enabled_labs_experiments) {
    $existingFlags = @($localState.browser.enabled_labs_experiments)
}
Write-Step "FLAGS" ("Current: " + $(if ($existingFlags.Count) { $existingFlags -join ", " } else { "(none)" })) "Gray"

$desiredFlags = @("brave-web-view-rounded-corners@1")
if (-not $SkipMica) {
    $desiredFlags += "windows11-mica-titlebar@1"
}

$missingFlags = @()
foreach ($flag in $desiredFlags) {
    $prefix = ($flag -split "@")[0] + "@"
    $already = $existingFlags | Where-Object { $_ -like "$prefix*" }
    if (-not $already) {
        $missingFlags += $flag
    }
}

if ($missingFlags.Count -eq 0) {
    Write-Step "FLAGS" "All recommended Mode-A flags already enabled." "Green"
} else {
    Write-Step "FLAGS" ("Missing flags to add: " + ($missingFlags -join ", ")) "Yellow"
}

if (Test-Path -LiteralPath $PrefsPath) {
    $prefs = [System.IO.File]::ReadAllText($PrefsPath, $Utf8NoBom) | ConvertFrom-Json
    $bmBar = $prefs.bookmark_bar.show_on_all_tabs
    $vert = $prefs.brave.tabs.vertical_tabs_enabled
    $themeId = $prefs.extensions.theme.id
    Write-Step "BRAVE" "BookmarksBar=$bmBar | VerticalTabs=$vert | ActiveThemeId=$themeId" "Gray"
}

if ($AnalyzeOnly) {
    Write-Host ""
    Write-Step "DONE" "AnalyzeOnly mode finished. Zero files modified." "Cyan"
    exit 0
}

# 5. Ensure Brave is closed gracefully BEFORE backup & Local State edit (protects Tab Groups!)
$braveProcs = @(Get-Process -Name "brave" -ErrorAction SilentlyContinue)
if ($braveProcs.Count -gt 0) {
    Write-Host ""
    Write-Host "Brave is currently running ($($braveProcs.Count) processes)." -ForegroundColor Yellow
    Write-Host "Please close Brave normally (Alt+F4 / Exit) so your Tab Groups save cleanly and Local State is not overwritten." -ForegroundColor Yellow
    Read-Host "Press ENTER once Brave is completely closed"
    $stillRunning = @(Get-Process -Name "brave" -ErrorAction SilentlyContinue)
    if ($stillRunning.Count -gt 0) {
        throw "Brave is still running ($($stillRunning.Count) processes). Aborting safely with zero changes to Brave files."
    }
}

# 6. Create non-destructive backup of Local State & Preferences
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupDir = Join-Path $BackupRoot $stamp
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
Copy-Item -LiteralPath $LocalStatePath -Destination (Join-Path $backupDir "LocalState.bak") -Force
if (Test-Path -LiteralPath $PrefsPath) {
    Copy-Item -LiteralPath $PrefsPath -Destination (Join-Path $backupDir "Preferences.bak") -Force
}
$meta = [ordered]@{
    createdAt = (Get-Date).ToString("o")
    addedFlags = $missingFlags
    note = "Safe backup created before AuraOS v2.0.2 flag setup. Sessions/Tabs and Tab Groups untouched."
}
[System.IO.File]::WriteAllText((Join-Path $backupDir "backup-meta.json"), ($meta | ConvertTo-Json -Depth 3), $Utf8NoBom)
Write-Step "BACKUP" "Saved snapshot to $backupDir" "Green"

# 7. Safely append missing flags to Local State (UTF-8 no BOM; preserves existing flags like parallel downloading!)
if ($missingFlags.Count -gt 0) {
    $mergedFlags = @($existingFlags) + @($missingFlags)
    if (-not $localState.browser) {
        $localState | Add-Member -NotePropertyName "browser" -NotePropertyValue ([PSCustomObject]@{})
    }
    if ($localState.browser.PSObject.Properties["enabled_labs_experiments"]) {
        $localState.browser.enabled_labs_experiments = $mergedFlags
    } else {
        $localState.browser | Add-Member -NotePropertyName "enabled_labs_experiments" -NotePropertyValue $mergedFlags
    }
    $updatedJson = $localState | ConvertTo-Json -Depth 100 -Compress
    [System.IO.File]::WriteAllText($LocalStatePath, $updatedJson, $Utf8NoBom)
    Write-Step "APPLIED" ("Enabled flags: " + ($mergedFlags -join ", ")) "Green"
} else {
    Write-Step "APPLIED" "Local State flags already up to date (zero edits needed)." "Green"
}

# 8. Open Explorer folder + copy Dark Theme path for fast 1-paste Load unpacked
try {
    Set-Clipboard -Value $DarkThemeDir
    Write-Step "CLIP" "Copied Dark Theme path to clipboard!" "Green"
} catch {
    Write-Step "CLIP" "Clipboard unavailable; copy path below manually." "Yellow"
}

# 9. Relaunch Brave cleanly (zero URL args so session restore & Tab Groups stay 100% intact)
if (-not $SkipLaunch) {
    $braveCandidates = @(
        (Join-Path $env:LOCALAPPDATA "BraveSoftware\Brave-Browser\Application\brave.exe"),
        (Join-Path $env:ProgramFiles "BraveSoftware\Brave-Browser\Application\brave.exe")
    )
    foreach ($cand in $braveCandidates) {
        if (Test-Path -LiteralPath $cand) {
            Start-Process -FilePath $cand
            Write-Step "LAUNCH" "Brave started cleanly (Tab Groups & session preserved)." "Green"
            break
        }
    }
}

Write-Host ""
Write-Host "=== Final 15-Second Manual Step (Required by Chromium Security) ===" -ForegroundColor Cyan
Write-Host "Brave protects installed extensions/themes with Secure Preferences HMAC checks,"
Write-Host "so scripts must NOT bypass it. Inside Brave, open:  brave://extensions"
Write-Host "  1. Remove 'AuraOS Porcelain Light' (if loaded)."
Write-Host "  2. Load unpacked -> paste clipboard (Ctrl+V):"
Write-Host "       $DarkThemeDir" -ForegroundColor White
Write-Host "  3. On 'AuraOS for Brave' click Reload (or Load unpacked):"
Write-Host "       $ExtDir" -ForegroundColor White
Write-Host "  4. Confirm version shows 2.0.2, then open a New Tab (Ctrl+T)."
Write-Host ""
Write-Host "Rollback anytime (close Brave first):" -ForegroundColor DarkGray
Write-Host "  powershell -ExecutionPolicy Bypass -File `"$PSScriptRoot\rollback-brave-aura.ps1`"" -ForegroundColor DarkGray
Write-Host ""
