// WAKE STORM — instruments: altitude, speed, heading, rings; fuel and hull gauges;
// mission banner, flight log, chart and the storm warning bar. One deep-blue system.
"use strict";
const HUD = {
  panel: "rgba(10,22,42,0.88)", line: "#2e7fa8", cyan: "#7fd4ff", amber: "#ffb454",
  green: "#57d9a3", red: "#ff6b5e", white: "#f4f8ff", dim: "#a9c2dc",
  mono: "ui-monospace, Menlo, Consolas, monospace", sans: "system-ui, sans-serif",
};
function panel(ctx, x, y, w, h, stroke) {
  ctx.fillStyle = HUD.panel;
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = stroke || HUD.line; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
}
function hudText(ctx, text, x, y, size, color, align, mono, bold) {
  ctx.font = (bold === false ? "" : "bold ") + size + "px " + (mono ? HUD.mono : HUD.sans);
  ctx.textAlign = align || "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function fmtInt(n) { return Math.round(n).toLocaleString("en-US"); }
function fmtClock(sec) {
  const s = Math.max(0, Math.round(sec));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

function altitudeSpeedHeading(ctx, state) {
  const cells = [
    { label: "ALT", value: fmtInt(state.altFt) + " FT", color: HUD.white },
    { label: "SPD", value: Math.round(state.spdKt) + " KT", color: state.spdKt < state.mods.starveKt ? HUD.green : HUD.white },
    { label: "HDG", value: String(Math.round(state.hdg) % 360).padStart(3, "0") + "°", color: HUD.white },
    { label: "RINGS", value: state.objDone + "/" + state.sortie.rings, color: HUD.amber },
  ];
  cells.forEach((c, i) => {
    const x = 28 + i * 375;
    panel(ctx, x, 24, 353, 114);
    hudText(ctx, c.label, x + 24, 36, 28, i === 3 ? HUD.amber : HUD.cyan);
    hudText(ctx, c.value, x + 24, 68, 50, c.color, "left", true);
  });
}
function fuelAndHullGauges(ctx, state) {
  panel(ctx, 28, 796, 592, 136);
  const rows = [
    { label: "FUEL", pct: state.fuel / state.fuelMax * 100, color: HUD.amber, y: 822 },
    { label: "HULL", pct: state.hull / state.hullMax * 100, color: HUD.green, y: 878 },
  ];
  for (const r of rows) {
    const pct = clamp(r.pct, 0, 100);
    const danger = (r.label === "FUEL" && pct <= 20) || (r.label === "HULL" && pct <= 25);
    hudText(ctx, r.label, 52, r.y, 32, danger ? HUD.red : r.color);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    roundRect(ctx, 180, r.y + 2, 320, 32, 8); ctx.fill();
    ctx.fillStyle = danger ? HUD.red : r.color;
    if (pct > 0) { roundRect(ctx, 180, r.y + 2, 320 * pct / 100, 32, 8); ctx.fill(); }
    hudText(ctx, Math.round(pct) + "%", 516, r.y, 34, danger ? HUD.red : r.color, "left", true);
  }
}
function stormWarningBar(ctx, state) {
  const lv = stormLevel(state);
  const eta = stormEtaSec(state);
  panel(ctx, 916, 796, 592, 136, lv >= 4 && !state.stormEnded ? HUD.red : HUD.line);
  hudText(ctx, "WAKE STORM", 940, 818, 34, HUD.red);
  const mark = state.stormEnded ? "✕" : lv >= 4 ? "●" : state.spdKt < state.mods.starveKt ? "▼" : "▲";
  hudText(ctx, "Lv" + lv + " " + mark, 1210, 814, 40, state.stormEnded ? HUD.dim : HUD.red, "left", true);
  let action = "OUTRUN IT OR SLOW DOWN";
  if (state.stormEnded) action = "STORM ENDED — YOU LANDED IT";
  else if (state.spdKt < state.mods.starveKt) action = "STARVING IT — HOLD <" + state.mods.starveKt + " KT";
  else if (lv >= 4) action = "IT HAS YOU — LAND OR LOSE THE HULL";
  hudText(ctx, action, 940, 870, 25, HUD.white);
  hudText(ctx, "ETA " + (eta === null ? "—" : fmtClock(eta)), 1484, 868, 30, HUD.red, "right", true);
}
function missionBanner(ctx, state) {
  panel(ctx, 28, 158, 572, 124);
  hudText(ctx, "SORTIE " + state.sortie.n + " · " + state.sortie.name.toUpperCase(), 52, 176, 26, HUD.amber);
  hudText(ctx, state.plane.name, 576, 178, 22, HUD.cyan, "right");
  const words = missionBriefLines(state.sortie)[0].split(" ");
  let line1 = "", line2 = "";
  for (const w of words) {
    if ((line1 + " " + w).trim().length <= 40 && !line2) line1 = (line1 + " " + w).trim();
    else line2 = (line2 + " " + w).trim();
  }
  hudText(ctx, line1, 52, 214, 26, HUD.white, "left", false, false);
  hudText(ctx, line2 || missionType(state.sortie.mission).name, 52, 246, 26, HUD.white, "left", false, false);
}
function flightLog(ctx, state) {
  panel(ctx, 936, 158, 572, 142);
  hudText(ctx, "FLIGHT LOG", 960, 170, 28, HUD.cyan);
  state.log.slice(-3).forEach((line, i) => {
    const color = line.tone === "good" ? HUD.green : line.tone === "warn" ? "#ffd76a" : HUD.white;
    hudText(ctx, line.text, 960, 206 + i * 30, 25, color, "left", false, false);
  });
}
function chartMap(ctx, state) {
  panel(ctx, 1260, 470, 248, 248);
  const rng = mulberry32(state.sortie.n * 31 + 5);
  // route polyline with ring dots, storm blob behind, wreck marks that stay
  const pts = [];
  for (let i = 0; i < 7; i++) pts.push([1296 + rng() * 176, 656 - i * 26 - rng() * 12]);
  ctx.strokeStyle = HUD.amber; ctx.lineWidth = 3.4;
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
  ctx.stroke();
  pts.forEach((p, i) => {
    ctx.strokeStyle = i < state.objDone ? HUD.green : HUD.amber; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, Math.PI * 2); ctx.stroke();
  });
  const sp = pts[Math.max(0, Math.min(6, state.objDone - 1))] || pts[0];
  ctx.fillStyle = "rgba(255,107,94,0.9)";
  ctx.beginPath(); ctx.arc(sp[0] - 26, sp[1] + 16, 15, 0, Math.PI * 2); ctx.fill();
  hudText(ctx, "✕", sp[0] - 26, sp[1] + 4, 20, "#fff", "center");
  for (const w of state.progress.wrecks.filter((x) => x.sortie === state.sortie.n)) {
    hudText(ctx, "✕", 1300 + (w.seed % 150), 520 + (w.seed % 110), 22, HUD.red, "center");
  }
  hudText(ctx, "CHART · SORTIE " + state.sortie.n, 1384, 678, 24, HUD.cyan, "center");
}
function drawHud(ctx, state, mode) {
  if (mode === "off") return;
  altitudeSpeedHeading(ctx, state);
  fuelAndHullGauges(ctx, state);
  stormWarningBar(ctx, state);
  if (mode === "full") {
    missionBanner(ctx, state);
    flightLog(ctx, state);
    chartMap(ctx, state);
  }
}
