const SVG_NS = "http://www.w3.org/2000/svg";

const ICON_PATHS = {
  search: [
    ["circle", { cx: "11", cy: "11", r: "7" }],
    ["path", { d: "m20 20-3.5-3.5" }],
  ],
  plus: [
    ["path", { d: "M12 5v14" }],
    ["path", { d: "M5 12h14" }],
  ],
  close: [
    ["path", { d: "M18 6 6 18" }],
    ["path", { d: "m6 6 12 12" }],
  ],
  chevronDown: [["path", { d: "m6 9 6 6 6-6" }]],
  chevronRight: [["path", { d: "m9 18 6-6-6-6" }]],
  layers: [
    ["path", { d: "m12 3 9 4.5-9 4.5-9-4.5Z" }],
    ["path", { d: "m3 12 9 4.5 9-4.5" }],
    ["path", { d: "m3 16.5 9 4.5 9-4.5" }],
  ],
  folder: [
    ["path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" }],
  ],
  sun: [
    ["circle", { cx: "12", cy: "12", r: "4" }],
    ["path", { d: "M12 2v2" }],
    ["path", { d: "M12 20v2" }],
    ["path", { d: "m4.93 4.93 1.41 1.41" }],
    ["path", { d: "m17.66 17.66 1.41 1.41" }],
    ["path", { d: "M2 12h2" }],
    ["path", { d: "M20 12h2" }],
    ["path", { d: "m6.34 17.66-1.41 1.41" }],
    ["path", { d: "m19.07 4.93-1.41 1.41" }],
  ],
  moon: [["path", { d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" }]],
  monitor: [
    ["rect", { x: "3", y: "4", width: "18", height: "12", rx: "2" }],
    ["path", { d: "M8 20h8" }],
    ["path", { d: "M12 16v4" }],
  ],
  settings: [
    ["circle", { cx: "12", cy: "12", r: "3" }],
    ["path", { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 .92-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51.92H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" }],
  ],
  sidebar: [
    ["rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }],
    ["path", { d: "M9 4v16" }],
  ],
  timer: [
    ["circle", { cx: "12", cy: "13", r: "8" }],
    ["path", { d: "M12 9v4l2.5 2" }],
    ["path", { d: "M9 2h6" }],
  ],
  note: [
    ["path", { d: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" }],
    ["path", { d: "M14 3v5h5" }],
    ["path", { d: "M9 13h6" }],
    ["path", { d: "M9 17h4" }],
  ],
  activity: [
    ["path", { d: "M3 12h4l3-7 4 14 3-7h4" }],
  ],
  globe: [
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "M3 12h18" }],
    ["path", { d: "M12 3a14 14 0 0 1 0 18" }],
    ["path", { d: "M12 3a14 14 0 0 0 0 18" }],
  ],
  bookmark: [
    ["path", { d: "M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17l-6-4-6 4Z" }],
  ],
  clock: [
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "M12 7v5l3 2" }],
  ],
  volume: [
    ["path", { d: "M11 5 6 9H3v6h3l5 4Z" }],
    ["path", { d: "M15.5 8.5a5 5 0 0 1 0 7" }],
    ["path", { d: "M18.5 5.5a9 9 0 0 1 0 13" }],
  ],
  volumeOff: [
    ["path", { d: "M11 5 6 9H3v6h3l5 4Z" }],
    ["path", { d: "m16 9 5 6" }],
    ["path", { d: "m21 9-5 6" }],
  ],
  trash: [
    ["path", { d: "M4 7h16" }],
    ["path", { d: "M10 11v6" }],
    ["path", { d: "M14 11v6" }],
    ["path", { d: "M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" }],
    ["path", { d: "M9 7V4h6v3" }],
  ],
  edit: [
    ["path", { d: "M12 20h9" }],
    ["path", { d: "M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" }],
  ],
  image: [
    ["rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }],
    ["circle", { cx: "8.5", cy: "9.5", r: "1.5" }],
    ["path", { d: "m21 16-5-5-4 4-2-2-7 7" }],
  ],
  alert: [
    ["path", { d: "M12 3 2 20h20Z" }],
    ["path", { d: "M12 9v4" }],
    ["path", { d: "M12 17h.01" }],
  ],
  pin: [
    ["path", { d: "M12 17v5" }],
    ["path", { d: "M8 3h8l-1 6 3 4H6l3-4Z" }],
  ],
  palette: [
    ["path", { d: "M12 3a9 9 0 0 0 0 18h1.5a2.5 2.5 0 0 0 0-5H13a2 2 0 0 1-2-2c0-1 .8-2 2-2h3a5 5 0 0 0 0-9Z" }],
    ["circle", { cx: "7.5", cy: "10.5", r: "1" }],
    ["circle", { cx: "10.5", cy: "7.5", r: "1" }],
    ["circle", { cx: "15.5", cy: "7.5", r: "1" }],
  ],
  code: [
    ["path", { d: "m8 9-4 3 4 3" }],
    ["path", { d: "m16 9 4 3-4 3" }],
    ["path", { d: "m14 5-4 14" }],
  ],
  play: [["path", { d: "m7 4 13 8-13 8Z" }]],
  mail: [
    ["rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }],
    ["path", { d: "m3 7 9 6 9-6" }],
  ],
  message: [
    ["path", { d: "M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" }],
  ],
  book: [
    ["path", { d: "M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2Z" }],
    ["path", { d: "M8 7h6" }],
  ],
  compass: [
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "m15.5 8.5-2 5-5 2 2-5Z" }],
  ],
  terminal: [
    ["path", { d: "m4 17 6-5-6-5" }],
    ["path", { d: "M12 19h8" }],
  ],
  grid: [
    ["rect", { x: "3", y: "3", width: "7", height: "7", rx: "1.5" }],
    ["rect", { x: "14", y: "3", width: "7", height: "7", rx: "1.5" }],
    ["rect", { x: "3", y: "14", width: "7", height: "7", rx: "1.5" }],
    ["rect", { x: "14", y: "14", width: "7", height: "7", rx: "1.5" }],
  ],
  arrowRight: [
    ["path", { d: "M5 12h14" }],
    ["path", { d: "m13 6 6 6-6 6" }],
  ],
  ungroup: [
    ["rect", { x: "3", y: "3", width: "8", height: "8", rx: "1.5" }],
    ["rect", { x: "13", y: "13", width: "8", height: "8", rx: "1.5" }],
    ["path", { d: "M14 4h6v6" }],
    ["path", { d: "m10 14-6 6" }],
  ],
};

export function createIcon(name, size = 16, extraClass = "") {
  const svg = document.createElementNS(SVG_NS, "svg");
  const sizeClass = size >= 24 ? "icon-24" : size >= 20 ? "icon-20" : "icon-16";
  svg.setAttribute("class", `icon ${sizeClass}${extraClass ? ` ${extraClass}` : ""}`);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const nodes = ICON_PATHS[name] || ICON_PATHS.globe;
  for (const [tag, attrs] of nodes) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    svg.appendChild(el);
  }
  return svg;
}

export const DOCK_ICON_CHOICES = [
  "globe",
  "code",
  "play",
  "mail",
  "message",
  "compass",
  "book",
  "terminal",
];
