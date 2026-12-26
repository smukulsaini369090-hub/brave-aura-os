import { createIcon } from "./icons.js";
import { getFaviconUrl } from "./bridge.js";

function createDockGlyph(pin) {
  const fav = getFaviconUrl(pin.url, 64);
  if (!fav) {
    return createIcon(pin.icon || "globe", 20);
  }
  const img = document.createElement("img");
  img.className = "dock-favicon";
  img.src = fav;
  img.alt = "";
  img.loading = "lazy";
  img.addEventListener("error", () => {
    img.replaceWith(createIcon(pin.icon || "globe", 20));
  });
  return img;
}

/* True cosine-wave proximity magnification inside a single rAF loop.
   100% GPU-composited transform: translate3d() scale() — zero layout thrash. */
export function mountDock(
  container,
  {
    pins,
    openHostSet,
    autoHide,
    sidePanelOpen = false,
    utilitiesOpen = false,
    settingsOpen = false,
    onEditPin,
    onAddPin,
    onSidePanel,
    onUtilities,
    onSettings,
  }
) {
  container.textContent = "";
  const anchor = container.closest(".dock-anchor");
  if (anchor) anchor.classList.toggle("is-autohide", Boolean(autoHide));

  const interactiveItems = [];

  pins.forEach((pin, idx) => {
    const a = document.createElement("a");
    a.className = "dock-item";
    a.href = pin.url;
    a.rel = "noopener noreferrer";
    a.setAttribute("aria-label", `${pin.name} (right-click to edit)`);

    try {
      const host = new URL(pin.url).hostname;
      if (openHostSet && openHostSet.has(host)) {
        a.classList.add("is-active");
      }
    } catch {
      // ignore invalid hostname
    }

    if (onEditPin) {
      a.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        onEditPin(pin, idx, a);
      });
    }

    const tip = document.createElement("span");
    tip.className = "dock-tooltip";
    tip.textContent = pin.name;

    const sq = document.createElement("span");
    sq.className = "dock-squircle";
    sq.appendChild(createDockGlyph(pin));

    const dot = document.createElement("span");
    dot.className = "dock-item-dot";
    dot.setAttribute("aria-hidden", "true");

    a.appendChild(tip);
    a.appendChild(sq);
    a.appendChild(dot);
    container.appendChild(a);
    interactiveItems.push(a);
  });

  if (onAddPin) {
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "dock-item";
    addBtn.setAttribute("aria-label", "Add Dock Shortcut");

    const tip = document.createElement("span");
    tip.className = "dock-tooltip";
    tip.textContent = "Add Pin";

    const sq = document.createElement("span");
    sq.className = "dock-squircle";
    sq.appendChild(createIcon("plus", 20));

    const dot = document.createElement("span");
    dot.className = "dock-item-dot";
    dot.setAttribute("aria-hidden", "true");

    addBtn.append(tip, sq, dot);
    addBtn.addEventListener("click", () => onAddPin(addBtn));
    container.appendChild(addBtn);
    interactiveItems.push(addBtn);
  }

  const sep = document.createElement("span");
  sep.className = "dock-separator";
  sep.setAttribute("aria-hidden", "true");
  container.appendChild(sep);

  const controls = [
    { key: "sidepanel", label: "Side Panel", icon: "sidebar", active: sidePanelOpen, onClick: onSidePanel },
    { key: "utilities", label: "Utilities", icon: "grid", active: utilitiesOpen, onClick: onUtilities },
    { key: "settings", label: "Settings", icon: "settings", active: settingsOpen, onClick: onSettings },
  ];

  for (const ctrl of controls) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `dock-item${ctrl.active ? " is-active" : ""}`;
    btn.dataset.dockControl = ctrl.key;
    btn.setAttribute("aria-label", ctrl.label);
    btn.setAttribute("aria-pressed", String(Boolean(ctrl.active)));

    const tip = document.createElement("span");
    tip.className = "dock-tooltip";
    tip.textContent = ctrl.label;

    const sq = document.createElement("span");
    sq.className = "dock-squircle";
    sq.appendChild(createIcon(ctrl.icon, 20));

    const dot = document.createElement("span");
    dot.className = "dock-item-dot";
    dot.setAttribute("aria-hidden", "true");

    btn.appendChild(tip);
    btn.appendChild(sq);
    btn.appendChild(dot);
    btn.addEventListener("click", ctrl.onClick);
    container.appendChild(btn);
    interactiveItems.push(btn);
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion || container.dataset.magnifyBound === "1") {
    return;
  }
  container.dataset.magnifyBound = "1";

  let rafId = null;
  let pointerX = null;

  const RADIUS = 132;
  const MAX_SCALE = 1.42;
  const MAX_LIFT = 10;

  function applyWave() {
    rafId = null;
    const items = Array.from(container.querySelectorAll(".dock-item"));
    for (const item of items) {
      if (pointerX === null) {
        item.style.transform = "translate3d(0, 0, 0) scale(1)";
        continue;
      }
      const rect = item.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const dist = Math.abs(pointerX - center);
      if (dist >= RADIUS) {
        item.style.transform = "translate3d(0, 0, 0) scale(1)";
      } else {
        const wave = 0.5 * (1 + Math.cos((Math.PI * dist) / RADIUS));
        const scale = 1 + (MAX_SCALE - 1) * wave;
        const lift = -MAX_LIFT * wave;
        item.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
      }
    }
  }

  container.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    pointerX = e.clientX;
    if (rafId === null) rafId = requestAnimationFrame(applyWave);
  });

  container.addEventListener("pointerleave", () => {
    pointerX = null;
    if (rafId === null) rafId = requestAnimationFrame(applyWave);
  });
}
