// Design tokens as literals, for places that can't read CSS variables
// (email clients, SVG attributes in charts). Keep in sync with app/globals.css.
export const tokens = {
  ink: "#121417",
  muted: "#4A4F57",
  canvas: "#F5F6F8",
  surface: "#FFFFFF",
  hairline: "#EEF0F3",
  drop: "#00752A",
  target: "#A3360A",
  targetLine: "#C2410C",
  targetSoft: "#F9ECE7",
  placeholder: "#8A8E94",
  chartFill: "#EFEFEF", // the area under the price line
  font: 'Geist, -apple-system, "Segoe UI", system-ui, sans-serif',
} as const;
