// WAKE STORM — flight model: throttle and turn discipline, stall and recovery, fuel and hull.
// Speed is a decision here: fast feeds the storm, slow starves it, stalling drops you.
"use strict";
function newFlightState(sortie, plane, mods, progress) {
  const rng = mulberry32(sortie.n * 7919 + 13);
  const wounded = sortie.mission === "wounded_return";
  return {
    screen: "fly", sortie, plane, mods, progress,
    x: 0, altFt: 2400, dist: 0, hdg: 87,
    spdKt: 118, throttle: 0.62, bankDeg: 0, pitch: 0,
    fuel: plane.fuel + mods.fuelBonus, fuelMax: plane.fuel + mods.fuelBonus,
    hull: wounded ? Math.round((plane.hull + mods.hullBonus) * 0.5) : plane.hull + mods.hullBonus,
    hullMax: plane.hull + mods.hullBonus,
    storm: sortie.stormStart + 0.15, stormPeak: sortie.stormStart, stormEnded: false, catchTimer: 20,
    objectives: buildObjectives(sortie, rng), objIndex: 0, objDone: 0,
    crates: sortie.mission === "cargo_drop" ? sortie.rings + 3 : 0,
    combo: 0, bestCombo: 0, score: 0, timeSec: 0, fullThrottleSec: 0,
    log: [], popup: null, phase: 0, landed: false, cause: null,
    reserveUsed: false, warnedLowFuel: false, timerLeft: sortie.mission === "canyon_gate" ? sortie.par : null,
  };
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pushLog(state, text, tone) {
  state.log.push({ text, tone: tone || "info" });
  if (state.log.length > 3) state.log.shift();
}
function topSpeedKt(state) { return state.plane.topKt + state.mods.topDelta; }
function stallSpeedKt(state) {
  const cargoPenalty = state.crates > 0 && state.plane.cargo < 200 ? 6 : 0;
  return state.plane.stallKt + state.mods.stallDelta + cargoPenalty;
}

function throttleAndTurnDiscipline(state, input, dt) {
  const cap = state.sortie.mission === "wounded_return" ? 0.85 : 1;   // rough engine
  if (input.throttleUp) state.throttle = clamp(state.throttle + dt * 0.55, 0, cap);
  if (input.throttleDown) state.throttle = clamp(state.throttle - dt * 0.65, 0, cap);
  if (input.full) state.throttle = cap;
  const targetBank = (input.left ? -32 : 0) + (input.right ? 32 : 0);
  state.bankDeg += (targetBank - state.bankDeg) * Math.min(1, dt * 4.5);
  const turnMul = state.spdKt > 140 ? state.mods.fastTurnMul : 1;
  state.hdg = (state.hdg + state.bankDeg * 0.028 * state.plane.turn * turnMul * dt + 360) % 360;
  state.x = clamp(state.x + Math.sin(state.bankDeg * Math.PI / 180) * dt * 0.85, -1.25, 1.25);
  // speed chases the throttle setting; pitch trades speed for altitude
  const want = stallSpeedKt(state) * 0.7 + state.throttle * (topSpeedKt(state) - stallSpeedKt(state) * 0.7);
  const accel = state.fuel > 0 ? 12 : -9;
  state.spdKt += clamp(want - state.spdKt, -accel * dt * 1.6, accel * dt);
  state.pitch = (input.climb ? 1 : 0) + (input.descend ? -1 : 0);
  const climbRate = state.pitch * 780 * state.mods.climbMul * (state.spdKt / 120);
  state.altFt += climbRate * dt;
  state.spdKt -= state.pitch * 7 * dt;
  state.dist += state.spdKt * 0.514 * dt * 2.2;   // course metres, arcade-scaled
  state.timeSec += dt;
  if (state.throttle >= 0.98) state.fullThrottleSec += dt;
  burnFuel(state, dt);
  stallAndRecovery(state, dt);
}
function burnFuel(state, dt) {
  if (state.fuel <= 0) return;
  let perMin = state.plane.burn * state.mods.burnMul;
  if (state.throttle >= 0.98) perMin *= 1.18 * state.mods.fullBurnMul;      // full throttle: +18%
  else perMin *= state.mods.cruiseBurnMul;
  if (state.crates > 0) perMin *= 1 + 0.22 * state.mods.cargoPenaltyMul * (state.plane.cargo < 200 ? 1 : 0.25);
  state.fuel = Math.max(0, state.fuel - perMin / 60 * dt * (0.35 + state.throttle));
  if (state.fuel <= state.fuelMax * 0.2 && !state.warnedLowFuel) {
    state.warnedLowFuel = true;
    pushLog(state, "⚠ Fuel 20% — the strip is the only petrol station", "warn");
  }
  if (state.fuel <= 0 && state.mods.reserveFuel > 0 && !state.reserveUsed) {
    state.reserveUsed = true;
    state.fuel = state.mods.reserveFuel;
    state.storm = Math.min(4.6, state.storm + 1);
    pushLog(state, "⚠ Reserve bladder fed the engine — and the storm +1 Lv", "warn");
  }
}
function stallAndRecovery(state, dt) {
  const stall = stallSpeedKt(state);
  if (state.spdKt < stall) {
    state.altFt -= (stall - state.spdKt) * 9 * dt * (2 - state.mods.glideMul * 0.5);
    if (!state.stallWarned) { state.stallWarned = true; pushLog(state, "⚠ Stall — nose down, gain speed, then climb", "warn"); }
  } else if (state.spdKt > stall + 12) {
    state.stallWarned = false;
  }
  state.altFt = clamp(state.altFt, 0, 5200);
}

// ---- the aircraft: rear three-quarter chase view, banked, lit from upper left ----
function drawAircraftChase(ctx, cx, cy, span, bankDeg, plane, opts) {
  const o = opts || {};
  const s = span / 540;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bankDeg * Math.PI / 180);
  ctx.scale(s, s);
  const body = "#dfe7f2", shade = "#93a7c4", dark = "#3c4c68", accent = plane.color;
  // ground shadow is drawn by the scene; here: tailplane, wings, fuselage, fin, pods
  poly(ctx, [[-104, 52], [104, 52], [86, 74], [-86, 74]], shade);                       // tailplane
  poly(ctx, [[-270, 4], [-46, -54], [-40, 14], [-246, 30]], body);                     // left wing, swept + tapered
  poly(ctx, [[270, 26], [46, -42], [40, 24], [246, 50]], "#c9d6ea");                   // right wing, slightly lower
  poly(ctx, [[-246, 30], [-40, 14], [-40, 28], [-238, 40]], shade);                    // left wing underside
  poly(ctx, [[246, 50], [40, 24], [40, 38], [238, 60]], "#7d92b4");                    // right underside, darker
  // aileron differential: left up, right down — visible control input
  if (Math.abs(bankDeg) > 3) {
    poly(ctx, [[-262, -16], [-176, -26], [-172, -8], [-254, 2]], "#ffb454");
    poly(ctx, [[262, 12], [176, -2], [172, 20], [254, 32]], "#ff8a3d");
  }
  // engine pods
  for (const px of [-140, 140]) {
    ctx.fillStyle = dark;
    roundRect(ctx, px - 20, -6, 40, 62, 16); ctx.fill();
    ctx.fillStyle = "#141c2c";
    ctx.beginPath(); ctx.ellipse(px, 52, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (o.throttleGlow) {
      ctx.fillStyle = "rgba(255,150,60,0.95)";
      ctx.beginPath(); ctx.ellipse(px, 52, 8, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      const cone = ctx.createLinearGradient(0, 56, 0, 56 + 52 * o.throttleGlow);
      cone.addColorStop(0, "rgba(255,140,50,0.55)");
      cone.addColorStop(1, "rgba(255,140,50,0)");
      ctx.fillStyle = cone;
      poly(ctx, [[px - 11, 56], [px + 11, 56], [px + 3, 56 + 52 * o.throttleGlow], [px - 3, 56 + 52 * o.throttleGlow]], null);
    }
  }
  // fuselage: foreshortened body, nose ellipse ahead, canopy glint upper-left
  const fus = ctx.createLinearGradient(-48, 0, 48, 0);
  fus.addColorStop(0, "#f4f8ff"); fus.addColorStop(0.55, body); fus.addColorStop(1, shade);
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(-34, -88); ctx.quadraticCurveTo(0, -116, 34, -88);
  ctx.quadraticCurveTo(48, -10, 40, 58); ctx.quadraticCurveTo(0, 78, -40, 58);
  ctx.quadraticCurveTo(-48, -10, -34, -88);
  ctx.fill();
  ctx.fillStyle = "#22314e";
  ctx.beginPath(); ctx.ellipse(-4, -72, 24, 30, -0.12, 0, Math.PI * 2); ctx.fill();     // canopy
  ctx.fillStyle = "rgba(170,225,255,0.85)";
  ctx.beginPath(); ctx.ellipse(-13, -84, 9, 13, -0.4, 0, Math.PI * 2); ctx.fill();      // glint
  ctx.fillStyle = accent;
  ctx.fillRect(-40, 34, 80, 10);                                                        // cheatline
  // vertical fin: accent only on the top 40%, never a flag
  poly(ctx, [[-8, -34], [10, -128], [34, -128], [26, -30]], body);
  poly(ctx, [[3, -92], [10, -128], [34, -128], [31, -92]], "#e23b2e");
  ctx.fillStyle = "#fff";
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(plane.name.slice(0, 2), 17, -102);
  if (o.gearDown) {
    ctx.strokeStyle = dark; ctx.lineWidth = 7; ctx.lineCap = "round";
    for (const gx of [-86, 86]) {
      ctx.beginPath(); ctx.moveTo(gx, 34); ctx.lineTo(gx, 76); ctx.stroke();
      ctx.fillStyle = "#141c2c";
      ctx.beginPath(); ctx.ellipse(gx, 84, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 62); ctx.lineTo(0, 92); ctx.stroke();
    ctx.fillStyle = "#141c2c";
    ctx.beginPath(); ctx.ellipse(0, 99, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (o.sparks) {
    const rng = mulberry32(99);
    ctx.strokeStyle = "rgba(255,190,80,0.95)"; ctx.lineWidth = 3.4;
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2, r0 = 60 + rng() * 130;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.6);
      ctx.lineTo(Math.cos(a) * (r0 + 26 + rng() * 30), Math.sin(a) * (r0 + 30) * 0.6 + 12);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[1] ? pts[0][1] : 0);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } else ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
