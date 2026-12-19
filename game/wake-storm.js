// WAKE STORM — the storm is one state variable with a temper.
// Rings feed it, full throttle feeds it, slow flight starves it, landing ends it.
"use strict";
const STORM_LEVELS_4 = [
  { lv: 1, name: "stirring",  hullDrain: 0,    feedOnRing: 0.30 },
  { lv: 2, name: "gathering", hullDrain: 0,    feedOnRing: 0.32 },
  { lv: 3, name: "hunting",   hullDrain: 0.55, feedOnRing: 0.34 },
  { lv: 4, name: "upon you",  hullDrain: 1.25, feedOnRing: 0.36 },
];
function stormLevel(state) {
  return Math.max(1, Math.min(4, Math.floor(state.storm)));
}
function stormEtaSec(state) {
  if (state.stormEnded) return null;
  if (state.storm >= 4) return Math.max(0, state.catchTimer);
  // Seconds until it would catch you at the current feeding rate — the HUD countdown.
  return Math.max(0, Math.round((4.6 - state.storm) * 35));
}
function feedStormOnRing(state, clean) {
  const band = STORM_LEVELS_4[stormLevel(state) - 1];
  let feed = band.feedOnRing * state.mods.ringFeedMul;
  if (state.spdKt < 130) feed *= state.mods.slowRingFeedMul;
  if (!clean) feed *= 1.6;                       // ring-edge clip: it eats the spray
  const before = stormLevel(state);
  state.storm = Math.min(4.6, state.storm + feed);
  const after = stormLevel(state);
  if (after > before) pushLog(state, "▲ Storm grew Lv" + before + " → Lv" + after, "warn");
  return after > before;
}
function starveStormBelow110kt(state, dt) {
  const threshold = state.mods.starveKt;
  if (state.spdKt < threshold && !state.stormEnded) {
    const rate = state.mods.deadStick && state.throttle <= 0.02 ? 0.11 : 0.055;
    state.storm = Math.max(1, state.storm - rate * dt);
    return true;
  }
  return false;
}
function updateWakeStorm(state, dt) {
  if (state.stormEnded) return;
  if (state.throttle >= 0.98) state.storm = Math.min(4.6, state.storm + 0.02 * dt);  // pinned throttle feeds it
  starveStormBelow110kt(state, dt);
  const lv = stormLevel(state);
  state.stormPeak = Math.max(state.stormPeak, lv);
  if (lv >= 3) {
    const drain = STORM_LEVELS_4[lv - 1].hullDrain * state.mods.stormDrainMul * (1 - state.plane.stormResist);
    state.hull -= drain * dt;
  }
  if (state.storm >= 4) {
    state.catchTimer -= dt;
    if (state.catchTimer <= 0) endSortie(state, "storm");
  } else {
    state.catchTimer = 20;
  }
}
function endStormByLanding(state) {
  state.stormEnded = true;
  pushLog(state, "✓ Wheels down — the storm breaks apart", "good");
}

// ---- rendering: spiral vortex, debris ring, wake arcs feeding in from the wingtips ----
function drawWakeStorm(ctx, cx, cy, radius, level, phase, rng) {
  const g = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, radius);
  g.addColorStop(0, "rgba(38,44,66,0.96)");
  g.addColorStop(0.55, "rgba(52,60,86,0.88)");
  g.addColorStop(1, "rgba(70,80,110,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
  // spiral arms
  for (let arm = 0; arm < 3; arm++) {
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.04) {
      const ang = phase + arm * (Math.PI * 2 / 3) + t * 4.6;
      const r = radius * (0.12 + 0.82 * t);
      const px = cx + Math.cos(ang) * r, py = cy + Math.sin(ang) * r * 0.92;
      if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "rgba(190,205,235," + (0.34 - arm * 0.07) + ")";
    ctx.lineWidth = 13 - arm * 3;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  // dark core + lit rim
  ctx.fillStyle = "rgba(16,20,34,0.95)";
  ctx.beginPath(); ctx.arc(cx, cy, radius * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,107,94,0.55)";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, radius * 0.17, phase, phase + 2.2); ctx.stroke();
  // debris ring: seeded shards orbiting the rim
  ctx.fillStyle = "rgba(220,228,245,0.8)";
  const shards = 26 + level * 8;
  for (let i = 0; i < shards; i++) {
    const a = rng() * Math.PI * 2 + phase * (0.6 + rng() * 0.5);
    const r = radius * (0.72 + rng() * 0.4);
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.92;
    const s = 3 + rng() * 7;
    ctx.save(); ctx.translate(px, py); ctx.rotate(a + rng());
    ctx.fillRect(-s / 2, -1.6, s, 3.2);
    ctx.restore();
  }
  // rain streaks under the cell
  ctx.strokeStyle = "rgba(150,180,225,0.35)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 18; i++) {
    const px = cx - radius * 0.7 + rng() * radius * 1.4;
    const py = cy + radius * (0.45 + rng() * 0.5);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 14, py + 44); ctx.stroke();
  }
}
function drawWingtipVortices(ctx, leftTip, rightTip, stormEdge, strength) {
  if (strength <= 0) return;
  const trails = [
    { from: leftTip, to: stormEdge, width: 15 },
    { from: rightTip, to: { x: stormEdge.x + 130, y: stormEdge.y + 90 }, width: 10 },
  ];
  for (const tr of trails) {
    for (let seg = 0; seg < 6; seg++) {
      const t0 = seg / 6, t1 = (seg + 1) / 6;
      const curl = Math.sin(t0 * Math.PI * 2.2) * 26 * t0;
      const x0 = tr.from.x + (tr.to.x - tr.from.x) * t0;
      const y0 = tr.from.y + (tr.to.y - tr.from.y) * t0 + curl;
      const x1 = tr.from.x + (tr.to.x - tr.from.x) * t1;
      const y1 = tr.from.y + (tr.to.y - tr.from.y) * t1 + Math.sin(t1 * Math.PI * 2.2) * 26 * t1;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.strokeStyle = "rgba(225,240,255," + (0.78 - t0 * 0.5) * strength + ")";
      ctx.lineWidth = tr.width * (1 - t0 * 0.72);
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }
}
