// WAKE STORM — four regions of procedural terrain, one chase camera.
// Coast water and fields, canyon strata, highland moor and pine, stormwall slate.
"use strict";
const REGION_SKIES = {
  coast:     { top: "#2e6fb8", mid: "#7fc4e8", low: "#dceef2", ground: "#5d9c5a", field: ["#7cb668", "#c9b96a", "#4e8a52", "#a8c46a"], ridge: "#4a7a8c", snow: false, water: "#2e8fb8" },
  canyon:    { top: "#2a5fa8", mid: "#8fc8e8", low: "#f2e2c4", ground: "#b0764a", field: ["#c98a56", "#a8643e", "#d9a868", "#8f5636"], ridge: "#9c5f3a", snow: false, water: "#3e7a8c" },
  highlands: { top: "#2c5a96", mid: "#7fb2d9", low: "#e6eef0", ground: "#5f7f5e", field: ["#6f9468", "#93a86a", "#4e7052", "#b3b078"], ridge: "#54687e", snow: true,  water: "#4a86a8" },
  stormwall: { top: "#232c44", mid: "#45536e", low: "#8b98ac", ground: "#3e4c42", field: ["#46584a", "#55654e", "#38463e", "#5d6b52"], ridge: "#2c3648", snow: true,  water: "#26384c" },
};
function coastTerrain(ctx, seed, horizon) { drawRegionScene(ctx, "coast", seed, horizon); }
function canyonTerrain(ctx, seed, horizon) { drawRegionScene(ctx, "canyon", seed, horizon); }
function highlandsTerrain(ctx, seed, horizon) { drawRegionScene(ctx, "highlands", seed, horizon); }
function stormwallTerrain(ctx, seed, horizon) { drawRegionScene(ctx, "stormwall", seed, horizon); }
function drawTerrainForRegion(ctx, regionId, seed, horizon) {
  ({ coast: coastTerrain, canyon: canyonTerrain, highlands: highlandsTerrain, stormwall: stormwallTerrain })[regionId](ctx, seed, horizon);
}

function drawRegionScene(ctx, regionId, seed, horizon) {
  const W = 1536, H = 960, pal = REGION_SKIES[regionId];
  const rng = mulberry32(seed * 131 + 7);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, pal.top); sky.addColorStop(0.62, pal.mid); sky.addColorStop(1, pal.low);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 2);
  // sun + cloud shelf
  const sun = ctx.createRadialGradient(1240, 150, 8, 1240, 150, 190);
  sun.addColorStop(0, "rgba(255,246,210,0.95)"); sun.addColorStop(0.25, "rgba(255,236,180,0.45)"); sun.addColorStop(1, "rgba(255,236,180,0)");
  ctx.fillStyle = sun; ctx.fillRect(1020, 0, 460, 380);
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  for (let i = 0; i < 7; i++) {
    const cx = rng() * W, cy = 90 + rng() * (horizon - 190), w = 130 + rng() * 240;
    for (let b = 0; b < 4; b++) {
      ctx.beginPath();
      ctx.ellipse(cx + (b - 1.5) * w * 0.24, cy + rng() * 16 - 8, w * (0.3 - b * 0.03), 20 + rng() * 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // far ridge with snow caps, then near ridge
  drawRidge(ctx, rng, horizon - 58, 120, pal.ridge, pal.snow, 0.55);
  drawRidge(ctx, rng, horizon - 6, 84, shade(pal.ridge, -18), pal.snow, 0.85);
  // ground: perspective patchwork fields converging to the vanishing point
  ctx.fillStyle = pal.ground; ctx.fillRect(0, horizon, W, H - horizon);
  const vx = 1120;
  for (let row = 0; row < 7; row++) {
    const y0 = horizon + Math.pow(row / 7, 1.7) * (H - horizon);
    const y1 = horizon + Math.pow((row + 1) / 7, 1.7) * (H - horizon);
    for (let col = -3; col < 9; col++) {
      const spread = (y) => (col - 3.2) * (140 + (y - horizon) * 1.15);
      ctx.fillStyle = pal.field[Math.floor(rng() * pal.field.length)];
      ctx.beginPath();
      ctx.moveTo(vx + spread(y0), y0); ctx.lineTo(vx + spread(y0) + 130 + (y0 - horizon), y0);
      ctx.lineTo(vx + spread(y1) + 130 + (y1 - horizon), y1); ctx.lineTo(vx + spread(y1), y1);
      ctx.closePath(); ctx.fill();
    }
  }
  if (regionId === "coast" || regionId === "stormwall") {
    // water band on the left with a lit shoreline
    const wg = ctx.createLinearGradient(0, horizon, 0, H);
    wg.addColorStop(0, pal.water); wg.addColorStop(1, shade(pal.water, -30));
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 26); ctx.lineTo(560, horizon + 8); ctx.lineTo(300, H); ctx.lineTo(0, H);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(560, horizon + 8); ctx.lineTo(300, H); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2.4;
    for (let i = 0; i < 12; i++) {
      const y = horizon + 40 + rng() * (H - horizon - 80);
      const x = rng() * 260;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 + rng() * 70, y); ctx.stroke();
    }
  }
  if (regionId === "canyon") {
    // strata walls closing in from both sides
    for (const side of [0, 1]) {
      for (let band = 0; band < 5; band++) {
        ctx.fillStyle = ["#c98a56", "#a8643e", "#d9a868", "#8f5636", "#b0764a"][band];
        const inset = band * 34;
        ctx.beginPath();
        if (side === 0) { ctx.moveTo(0, horizon - 120 + inset); ctx.lineTo(330 - inset, horizon + 60); ctx.lineTo(210 - inset, H); ctx.lineTo(0, H); }
        else { ctx.moveTo(W, horizon - 120 + inset); ctx.lineTo(W - 300 + inset, horizon + 60); ctx.lineTo(W - 180 + inset, H); ctx.lineTo(W, H); }
        ctx.closePath(); ctx.fill();
      }
    }
  }
  // pine speckle on the near ground (highlands/coast)
  if (regionId === "highlands" || regionId === "coast") {
    ctx.fillStyle = "rgba(28,66,40,0.85)";
    for (let i = 0; i < 90; i++) {
      const y = horizon + 60 + Math.pow(rng(), 1.6) * (H - horizon - 90);
      const x = rng() * W, s = 4 + (y - horizon) / 46;
      ctx.beginPath();
      ctx.moveTo(x, y - s * 2.4); ctx.lineTo(x - s, y); ctx.lineTo(x + s, y);
      ctx.closePath(); ctx.fill();
    }
  }
}
function drawRidge(ctx, rng, baseY, amp, color, snow, alpha) {
  const pts = [];
  for (let x = -40; x <= 1580; x += 90) pts.push([x, baseY - rng() * amp]);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-40, baseY + 90);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(1580, baseY + 90); ctx.closePath(); ctx.fill();
  if (snow) {
    ctx.fillStyle = "rgba(248,252,255,0.95)";
    for (let i = 1; i < pts.length - 1; i++) {
      if (pts[i][1] < pts[i - 1][1] && pts[i][1] < pts[i + 1][1]) {
        const [x, y] = pts[i];
        ctx.beginPath();
        ctx.moveTo(x - 34, y + 30); ctx.lineTo(x, y); ctx.lineTo(x + 34, y + 30);
        ctx.lineTo(x + 12, y + 20); ctx.lineTo(x, y + 28); ctx.lineTo(x - 14, y + 19);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return "rgb(" + r + "," + g + "," + b + ")";
}

// ---- runway + objective ring: the criterion-1 evidence pair, always in frame ahead ----
function drawRunway(ctx, cx, topY, topHalf, botY, botHalf) {
  poly(ctx, [[cx - topHalf, topY], [cx + topHalf, topY], [cx + botHalf, botY], [cx - botHalf, botY]], "#39424f");
  poly(ctx, [[cx - topHalf, topY], [cx - topHalf + 7, topY], [cx - botHalf + 12, botY], [cx - botHalf, botY]], "#f2f5f8");
  poly(ctx, [[cx + topHalf - 7, topY], [cx + topHalf, topY], [cx + botHalf, botY], [cx + botHalf - 12, botY]], "#f2f5f8");
  // threshold piano keys
  ctx.fillStyle = "#f2f5f8";
  for (let i = -2; i <= 2; i++) {
    const tx = cx + i * topHalf * 0.34;
    poly(ctx, [[tx - 5, topY + 6], [tx + 5, topY + 6], [tx + 8, topY + 34], [tx - 8, topY + 34]], null);
  }
  // centreline dashes, growing with perspective
  ctx.fillStyle = "#ffd76a";
  for (let i = 0; i < 5; i++) {
    const t = i / 5, y = topY + 48 + t * (botY - topY - 70), len = 14 + t * 22, w = 4 + t * 5;
    ctx.fillRect(cx - w / 2, y, w, len);
  }
  // edge lights
  for (let i = 0; i < 5; i++) {
    const t = i / 4, y = topY + t * (botY - topY);
    const half = topHalf + (botHalf - topHalf) * t, r = 3.5 + t * 3.5;
    ctx.fillStyle = "#ffe9a8";
    for (const sx of [cx - half - 9, cx + half + 9]) {
      ctx.beginPath(); ctx.arc(sx, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}
function drawObjectiveRing(ctx, cx, cy, r, kind, label, phase) {
  if (kind === "zone") {
    // drop zone: ground target ellipse with corner flags
    ctx.strokeStyle = "#57d9a3"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.9, r * 1.25, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(87,217,163,0.6)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.9, r * 0.66, r * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#57d9a3";
    ctx.beginPath(); ctx.arc(cx, cy + r * 0.9, 8, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "subject") {
    // ship subject with altitude-band brackets
    ctx.strokeStyle = "#7fd4ff"; ctx.lineWidth = 5; ctx.setLineDash([14, 10]);
    ctx.strokeRect(cx - r * 1.15, cy - r * 0.72, r * 2.3, r * 1.44);
    ctx.setLineDash([]);
    poly(ctx, [[cx - r * 0.8, cy + r * 0.34], [cx + r * 0.8, cy + r * 0.34], [cx + r * 0.55, cy + r * 0.58], [cx - r * 0.55, cy + r * 0.58]], "#22314e");
    ctx.fillStyle = "#e8eef6"; ctx.fillRect(cx - r * 0.3, cy - r * 0.08, r * 0.6, r * 0.42);
    ctx.fillStyle = "#e23b2e"; ctx.fillRect(cx - 3, cy - r * 0.52, 6, r * 0.46);
  } else {
    // ring / gate: amber torus with a lit upper-left arc and chevrons
    ctx.strokeStyle = "rgba(120,70,10,0.85)"; ctx.lineWidth = 19;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffb454"; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffe2ae"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.95, Math.PI * 1.62); ctx.stroke();
    ctx.fillStyle = "#ffb454";
    for (let i = 0; i < 4; i++) {
      const a = phase + i * Math.PI / 2;
      const px = cx + Math.cos(a) * (r + 22), py = cy + Math.sin(a) * (r + 22);
      ctx.save(); ctx.translate(px, py); ctx.rotate(a + Math.PI / 2);
      poly(ctx, [[-11, 7], [0, -9], [11, 7]], null);
      ctx.restore();
    }
  }
  if (label) {
    ctx.font = "bold 34px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(10,18,32,0.85)";
    ctx.strokeText(label, cx, cy - r - 30);
    ctx.fillStyle = "#ffb454";
    ctx.fillText(label, cx, cy - r - 30);
  }
}
function drawSpeedLines(ctx, spdKt, seed, avoid) {
  const count = spdKt < 110 ? 3 : spdKt < 160 ? 18 : 26;
  const rng = mulberry32(seed * 17 + 3);
  ctx.lineCap = "round";
  let drawn = 0, guard = 0;
  while (drawn < count && guard++ < 300) {
    const edge = rng();
    let x, y;
    if (edge < 0.4) { x = rng() * 1536; y = 150 + rng() * 120; }
    else if (edge < 0.7) { x = rng() * 300; y = 300 + rng() * 460; }
    else { x = 1240 + rng() * 280; y = 300 + rng() * 460; }
    if (avoid && x > avoid.x0 && x < avoid.x1 && y > avoid.y0 && y < avoid.y1) continue;
    const dx = 1120 - x, dy = 600 - y, len = Math.hypot(dx, dy) || 1;
    const L = 60 + rng() * 90;
    ctx.strokeStyle = "rgba(240,248,255," + (0.38 + rng() * 0.24) + ")";
    ctx.lineWidth = 4 + rng() * 2.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx / len * L, y + dy / len * L); ctx.stroke();
    drawn++;
  }
  return drawn;
}
