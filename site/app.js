(() => {
  "use strict";

  const THEME_KEY = "aura_site_theme";
  const mediaDark = window.matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const bgCanvas = document.getElementById("bg-canvas");
  const segmented = document.getElementById("theme-segmented");
  const thumb = document.getElementById("theme-thumb");
  const toastEl = document.getElementById("toast");

  let themeMode = "dark";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "system" || saved === "dark" || saved === "light") themeMode = saved;
  } catch {
    themeMode = "dark";
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer !== null) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  function resolveTheme(mode) {
    if (mode === "dark" || mode === "light") return mode;
    return mediaDark.matches ? "dark" : "light";
  }

  function renderAmbientBackdrop(resolved) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    bgCanvas.width = Math.max(1, Math.round(w * dpr));
    bgCanvas.height = Math.max(1, Math.round(h * dpr));
    const ctx = bgCanvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const base = ctx.createLinearGradient(0, 0, w, h);
    if (resolved === "light") {
      base.addColorStop(0, "oklch(0.985 0.004 250)");
      base.addColorStop(0.55, "oklch(0.955 0.010 245)");
      base.addColorStop(1, "oklch(0.972 0.008 220)");
    } else {
      base.addColorStop(0, "oklch(0.130 0.012 258)");
      base.addColorStop(0.45, "oklch(0.165 0.018 250)");
      base.addColorStop(1, "oklch(0.115 0.012 260)");
    }
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Subtle atmospheric horizon glow matching Obsidian Alpine / Apple Porcelain
    const glow = ctx.createRadialGradient(w * 0.78, h * 0.14, 0, w * 0.78, h * 0.14, Math.max(w, h) * 0.65);
    if (resolved === "light") {
      glow.addColorStop(0, "oklch(0.870 0.045 242 / 0.45)");
      glow.addColorStop(1, "oklch(0.985 0.002 250 / 0)");
    } else {
      glow.addColorStop(0, "oklch(0.420 0.085 242 / 0.30)");
      glow.addColorStop(1, "oklch(0.130 0.010 258 / 0)");
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Layered calm contour curves
    const waves = [
      { y: 0.68, amp: 28, freq: 1.8, alpha: resolved === "light" ? 0.055 : 0.075 },
      { y: 0.80, amp: 22, freq: 2.3, alpha: resolved === "light" ? 0.07 : 0.10 },
    ];
    for (const wave of waves) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const y = h * wave.y + Math.sin((x / w) * Math.PI * wave.freq) * wave.amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = resolved === "light"
        ? `oklch(0.55 0.06 248 / ${wave.alpha})`
        : `oklch(0.08 0.01 258 / ${wave.alpha + 0.25})`;
      ctx.fill();
    }
  }

  function syncSegmentedThumb() {
    const btns = Array.from(segmented.querySelectorAll(".segmented-btn"));
    const idx = Math.max(0, btns.findIndex((b) => b.dataset.theme === themeMode));
    btns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === idx)));
    const active = btns[idx];
    if (active) {
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.transform = `translate3d(${active.offsetLeft - 4}px, 0, 0)`;
    }
  }

  function applyTheme() {
    const resolved = resolveTheme(themeMode);
    root.dataset.resolvedTheme = resolved;
    syncSegmentedThumb();
    renderAmbientBackdrop(resolved);
  }

  segmented.querySelectorAll(".segmented-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      themeMode = btn.dataset.theme;
      try {
        localStorage.setItem(THEME_KEY, themeMode);
      } catch {
        // Ignore private browsing quota errors.
      }
      applyTheme();
    });
  });

  mediaDark.addEventListener("change", () => {
    if (themeMode === "system") applyTheme();
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (resizeTimer !== null) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      syncSegmentedThumb();
      renderAmbientBackdrop(resolveTheme(themeMode));
    }, 90);
  });

  // Directional pointer rim light on glass cards
  document.querySelectorAll(".glass-spotlight").forEach((card) => {
    let raf = null;
    let px = 0;
    let py = 0;
    card.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const rect = card.getBoundingClientRect();
      px = e.clientX - rect.left;
      py = e.clientY - rect.top;
      if (raf === null) {
        raf = requestAnimationFrame(() => {
          card.style.setProperty("--mx", `${px.toFixed(0)}px`);
          card.style.setProperty("--my", `${py.toFixed(0)}px`);
          raf = null;
        });
      }
    });
  });

  // Screenshot stage switcher (tabs + arrow keys)
  const VIEWS = {
    dark: {
      src: "assets/newtab-dark.png",
      width: 1536,
      height: 696,
      url: "brave://newtab · 1536×696 · Utilities ON",
      portrait: false,
      alt: "Brave AuraOS Obsidian Dark New Tab showing 4 Tab Groups in one row, compact Utilities strip, and Floating Dock",
      caption:
        "Obsidian Dark (1536×696, 1080p at 125% Windows scaling) — 4 Tab Groups in one row, inline Focus Timer, 2×2 Telemetry, and Dock visible with zero page scroll. Headless preview uses fallback globes; live Brave loads cached full-color favicons.",
    },
    light: {
      src: "assets/newtab-light.png",
      width: 1536,
      height: 763,
      url: "brave://newtab · 1536×763 · Porcelain Light",
      portrait: false,
      alt: "Brave AuraOS Porcelain Light New Tab showing 4 color-coded Tab Groups and frosted Floating Dock",
      caption:
        "Porcelain Light (1536×763) — quiet warm-cool neutral elevation, calibrated light-mode ink contrast, and legible Tab Group pills across all 9 Chromium colors.",
    },
    sidepanel: {
      src: "assets/sidepanel-dark.png",
      width: 390,
      height: 844,
      url: "sidepanel.html · 390×844 · Toggle via Alt+S",
      portrait: true,
      alt: "Brave AuraOS vertical glass Side Panel showing pinned tabs, collapsible Tab Groups, and header Close button",
      caption:
        "Glass Side Panel (390×844) — vertical drag-and-drop Tab Groups workspace with mute/close actions, filter bar, header Close button, and live theme sync.",
    },
  };

  const tabList = Array.from(document.querySelectorAll(".preview-tab"));
  const stagePanel = document.getElementById("stage-panel");
  const stageMedia = document.getElementById("stage-media");
  const stageImg = document.getElementById("stage-img");
  const stageUrl = document.getElementById("stage-url");
  const stageCaption = document.getElementById("stage-caption");

  function selectView(key) {
    const view = VIEWS[key];
    if (!view) return;
    tabList.forEach((btn) => {
      const selected = btn.dataset.view === key;
      btn.setAttribute("aria-selected", String(selected));
      btn.tabIndex = selected ? 0 : -1;
      if (selected) stagePanel.setAttribute("aria-labelledby", btn.id);
    });
    stageMedia.classList.add("is-swapping");
    setTimeout(() => {
      stageImg.src = view.src;
      stageImg.width = view.width;
      stageImg.height = view.height;
      stageImg.alt = view.alt;
      stageMedia.classList.toggle("is-portrait", view.portrait);
      stageUrl.textContent = view.url;
      stageCaption.textContent = view.caption;
      stageMedia.classList.remove("is-swapping");
    }, 90);
  }

  tabList.forEach((btn, idx) => {
    btn.tabIndex = idx === 0 ? 0 : -1;
    btn.addEventListener("click", () => selectView(btn.dataset.view));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const delta = e.key === "ArrowRight" ? 1 : -1;
        const next = tabList[(idx + delta + tabList.length) % tabList.length];
        next.focus();
        selectView(next.dataset.view);
      }
    });
  });

  // Interactive 9-color Tab Groups Playground
  const demoCard = document.getElementById("demo-group-card");
  const demoTitle = document.getElementById("demo-group-title");
  const demoInput = document.getElementById("demo-group-input");
  const demoCount = document.getElementById("demo-group-count");
  const demoAddTab = document.getElementById("demo-add-tab");
  const demoCollapse = document.getElementById("demo-collapse-btn");
  const demoChevron = document.getElementById("demo-chevron");
  const demoList = document.getElementById("demo-tab-list");
  const demoStatus = document.getElementById("demo-status");
  const swatches = Array.from(document.querySelectorAll(".swatch"));

  const SAMPLE_TABS = [
    "Brave Shields Docs",
    "W3C CSS Color 4 Spec",
    "Windows 11 Mica Guide",
  ];

  swatches.forEach((sw) => {
    sw.addEventListener("click", () => {
      const color = sw.dataset.color;
      demoCard.dataset.groupColor = color;
      swatches.forEach((b) => b.setAttribute("aria-pressed", String(b === sw)));
      demoStatus.textContent = `Group color set to ${color}.`;
    });
  });

  demoCollapse.addEventListener("click", () => {
    const collapsed = !demoList.hidden;
    demoList.hidden = collapsed;
    demoChevron.classList.toggle("is-collapsed", collapsed);
    demoCollapse.setAttribute("aria-expanded", String(!collapsed));
    demoCollapse.setAttribute("aria-label", collapsed ? "Expand sample Tab Group" : "Collapse sample Tab Group");
    demoStatus.textContent = collapsed ? "Group collapsed." : "Group expanded.";
  });

  demoAddTab.addEventListener("click", () => {
    const current = demoList.children.length;
    if (current >= 6) {
      demoStatus.textContent = "Preview limit reached (6 sample tabs).";
      return;
    }
    const label = SAMPLE_TABS[current - 3] || `Workspace Tab ${current + 1}`;
    const li = document.createElement("li");
    li.className = "pg-tab-row";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon icon-16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "9");
    svg.appendChild(circle);
    const span = document.createElement("span");
    span.textContent = label;
    li.append(svg, span);
    demoList.appendChild(li);
    demoList.hidden = false;
    demoChevron.classList.remove("is-collapsed");
    demoCollapse.setAttribute("aria-expanded", "true");
    demoCount.textContent = String(demoList.children.length);
    demoStatus.textContent = `Added "${label}" (${demoList.children.length} tabs).`;
  });

  let renameSettled = true;
  function beginRename() {
    renameSettled = false;
    demoInput.value = demoTitle.textContent.trim();
    demoTitle.hidden = true;
    demoInput.hidden = false;
    demoInput.focus();
    demoInput.select();
  }

  function finishRename(save) {
    if (renameSettled) return;
    renameSettled = true;
    const next = demoInput.value.trim();
    if (save && next) {
      demoTitle.textContent = next.slice(0, 32);
      demoStatus.textContent = `Renamed group to "${demoTitle.textContent}".`;
    } else if (!save) {
      demoStatus.textContent = "Rename cancelled.";
    }
    demoInput.hidden = true;
    demoTitle.hidden = false;
    demoTitle.focus();
  }

  demoTitle.addEventListener("click", beginRename);
  demoInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      finishRename(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      finishRename(false);
    }
  });
  demoInput.addEventListener("blur", () => finishRename(true));

  // Layer 1 Mode A / Mode B toggle
  const modeBtns = Array.from(document.querySelectorAll(".mode-btn"));
  const modeDetail = document.getElementById("mode-detail");
  const MODES = {
    a: "Horizontal tabs with Bookmarks Bar on New Tab only, plus #windows11-mica-titlebar and #brave-web-view-rounded-corners enabled cleanly on Windows 11.",
    b: "Vertical tabs with expand-on-hover and rounded web view enabled. Leave #windows11-mica-titlebar on Default to avoid Windows 11 caption button misalignment.",
  };

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      modeDetail.textContent = MODES[btn.dataset.mode] || MODES.a;
    });
  });

  // 1-click Copy buttons
  document.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      const text = target.textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = "Copied";
        showToast("Copied command to clipboard");
        setTimeout(() => {
          btn.textContent = orig;
        }, 1600);
      } catch {
        showToast("Select the command text to copy");
      }
    });
  });

  applyTheme();
})();
