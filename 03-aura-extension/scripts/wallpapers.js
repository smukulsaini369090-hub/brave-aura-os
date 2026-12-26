/* Procedural Atmospheric Wallpaper Renderer
   macOS Sequoia / iOS Liquid Glass inspired horizon & alpine lightscapes.
   Zero external downloads; renders crisp layered vectors in < 10ms. */

export const WALLPAPER_PRESETS = [
  { id: "alpine", label: "Obsidian Alpine" },
  { id: "lagoon", label: "Midnight Lagoon" },
  { id: "dawn", label: "Nordic Dawn" },
  { id: "slate", label: "Graphite Mist" },
  { id: "porcelain", label: "Apple Porcelain" },
  { id: "custom", label: "Custom Image" },
];

const PALETTES = {
  alpine: {
    sky: ["#0c1322", "#172742", "#26466b", "#4c7296"],
    sun: { x: 0.68, y: 0.28, r: 0.56, core: "rgba(182, 214, 248, 0.36)", edge: "rgba(182, 214, 248, 0)" },
    haze: "rgba(128, 172, 216, 0.14)",
    ridges: [
      { y: 0.54, amp: 0.09, freq: 1.8, phase: 0.3, top: "#1e324c", bot: "#111b2c" },
      { y: 0.63, amp: 0.085, freq: 2.3, phase: 1.9, top: "#18283e", bot: "#0d1624" },
      { y: 0.73, amp: 0.075, freq: 2.9, phase: 3.1, top: "#121d2d", bot: "#090f19" },
      { y: 0.84, amp: 0.055, freq: 3.4, phase: 0.9, top: "#0d1420", bot: "#070b12" },
    ],
    lightMode: false,
  },
  lagoon: {
    sky: ["#06141a", "#0b2530", "#134654", "#2f7a88"],
    sun: { x: 0.32, y: 0.24, r: 0.58, core: "rgba(138, 224, 232, 0.32)", edge: "rgba(138, 224, 232, 0)" },
    haze: "rgba(104, 196, 206, 0.12)",
    ridges: [
      { y: 0.58, amp: 0.06, freq: 1.5, phase: 1.1, top: "#113d49", bot: "#0a2229" },
      { y: 0.68, amp: 0.05, freq: 2.1, phase: 2.7, top: "#0d2e38", bot: "#07181f" },
      { y: 0.78, amp: 0.04, freq: 2.6, phase: 0.2, top: "#092129", bot: "#051116" },
      { y: 0.88, amp: 0.025, freq: 3.2, phase: 1.8, top: "#06151b", bot: "#040b0f" },
    ],
    lightMode: false,
  },
  dawn: {
    sky: ["#161b2e", "#2d344e", "#6f6b84", "#d9a98c"],
    sun: { x: 0.50, y: 0.52, r: 0.55, core: "rgba(252, 212, 174, 0.42)", edge: "rgba(252, 212, 174, 0)" },
    haze: "rgba(244, 198, 168, 0.14)",
    ridges: [
      { y: 0.58, amp: 0.08, freq: 1.9, phase: 0.6, top: "#424159", bot: "#252638" },
      { y: 0.68, amp: 0.075, freq: 2.4, phase: 2.3, top: "#2e2f44", bot: "#181a28" },
      { y: 0.79, amp: 0.06, freq: 3.0, phase: 1.4, top: "#1c1f2e", bot: "#0e101a" },
      { y: 0.89, amp: 0.04, freq: 3.6, phase: 4.0, top: "#12141e", bot: "#090a11" },
    ],
    lightMode: false,
  },
  slate: {
    sky: ["#111318", "#1a1e26", "#262c37", "#363e4c"],
    sun: { x: 0.74, y: 0.18, r: 0.62, core: "rgba(210, 220, 236, 0.18)", edge: "rgba(210, 220, 236, 0)" },
    haze: "rgba(186, 196, 214, 0.07)",
    ridges: [
      { y: 0.56, amp: 0.06, freq: 1.6, phase: 2.0, top: "#262b35", bot: "#191d24" },
      { y: 0.69, amp: 0.055, freq: 2.2, phase: 0.7, top: "#1d2129", bot: "#13161c" },
      { y: 0.82, amp: 0.04, freq: 2.8, phase: 3.5, top: "#15181f", bot: "#0d0f14" },
    ],
    lightMode: false,
  },
  porcelain: {
    sky: ["#edf1f7", "#e4ebf4", "#d6e2f0", "#f4ece4"],
    sun: { x: 0.66, y: 0.24, r: 0.6, core: "rgba(255, 255, 255, 0.75)", edge: "rgba(255, 255, 255, 0)" },
    haze: "rgba(255, 255, 255, 0.34)",
    ridges: [
      { y: 0.58, amp: 0.07, freq: 1.7, phase: 0.9, top: "#dce5f0", bot: "#c9d6e6" },
      { y: 0.70, amp: 0.065, freq: 2.3, phase: 2.8, top: "#ccd8e7", bot: "#b9c8dc" },
      { y: 0.82, amp: 0.05, freq: 2.9, phase: 1.1, top: "#becee1", bot: "#a9bdd6" },
    ],
    lightMode: true,
  },
};

export function renderProceduralWallpaper(canvas, presetId, resolvedTheme) {
  if (!canvas) return;
  const effectiveId =
    presetId === "porcelain" || (resolvedTheme === "light" && presetId === "alpine")
      ? presetId === "porcelain"
        ? "porcelain"
        : "porcelain"
      : PALETTES[presetId]
        ? presetId
        : "alpine";

  const pal = PALETTES[effectiveId];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, Math.floor(window.innerWidth * dpr));
  const h = Math.max(320, Math.floor(window.innerHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Base sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, w * 0.25, h);
  pal.sky.forEach((stop, i) => {
    skyGrad.addColorStop(i / (pal.sky.length - 1), stop);
  });
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft solar / skylight scatter disc
  const sunX = w * pal.sun.x;
  const sunY = h * pal.sun.y;
  const sunR = Math.max(w, h) * pal.sun.r;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
  sunGrad.addColorStop(0, pal.sun.core);
  sunGrad.addColorStop(1, pal.sun.edge);
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  // Flowing atmospheric horizon bands (subtle optical glass ribbon)
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.beginPath();
    const bandY = h * (0.34 + i * 0.14);
    ctx.moveTo(0, bandY);
    for (let x = 0; x <= w; x += Math.max(16, w / 48)) {
      const nx = x / w;
      const y =
        bandY +
        Math.sin(nx * Math.PI * (1.8 + i * 0.7) + i * 1.4) * h * 0.045 +
        Math.cos(nx * Math.PI * 3.1 + i) * h * 0.015;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, bandY + h * 0.16);
    ctx.lineTo(0, bandY + h * 0.16);
    ctx.closePath();
    const hg = ctx.createLinearGradient(0, bandY - h * 0.05, 0, bandY + h * 0.15);
    hg.addColorStop(0, "rgba(255, 255, 255, 0)");
    hg.addColorStop(0.45, pal.haze);
    hg.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.restore();
  }

  // Multi-plane mountain / dune contour layers with atmospheric perspective
  for (let idx = 0; idx < pal.ridges.length; idx++) {
    const r = pal.ridges[idx];
    ctx.beginPath();
    ctx.moveTo(0, h);
    const steps = 64;
    for (let s = 0; s <= steps; s++) {
      const nx = s / steps;
      const x = nx * w;
      const y =
        h * r.y +
        Math.sin(nx * Math.PI * r.freq + r.phase) * h * r.amp +
        Math.sin(nx * Math.PI * (r.freq * 2.15) + r.phase * 1.7) * h * (r.amp * 0.28) +
        Math.cos(nx * Math.PI * 0.9 + idx) * h * 0.018;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const rg = ctx.createLinearGradient(0, h * (r.y - r.amp), 0, h);
    rg.addColorStop(0, r.top);
    rg.addColorStop(1, r.bot);
    ctx.fillStyle = rg;
    ctx.fill();

    // Subtle crest specular highlight line
    ctx.strokeStyle = pal.lightMode ? "rgba(255,255,255,0.45)" : "rgba(210,230,255,0.10)";
    ctx.lineWidth = Math.max(1, dpr * 0.8);
    ctx.stroke();
  }
}
