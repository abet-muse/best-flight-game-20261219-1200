// WAKE STORM — screens and main loop: title ladder and hangar, win upgrade draft,
// lose retry and wreck, plus the live chase scene they all share.
"use strict";
const VIEW_W = 1536, VIEW_H = 960;
const game = {
  progress: null, screen: "title", menuIndex: 0, state: null,
  codexIndex: 0, buttons: [], keys: {}, shot: null, lastTs: 0,
};
const MENU_ITEMS = [
  { id: "campaign", label: "▶ CAMPAIGN", sub: "12-sortie ladder" },
  { id: "quick", label: "QUICK SORTIE", sub: "any region, any plane" },
  { id: "hangar", label: "HANGAR", sub: "5 aircraft · 18 upgrades" },
  { id: "codex", label: "CODEX", sub: "storms, rings, landings" },
  { id: "howto", label: "HOW TO FLY", sub: "throttle · turn · land" },
];

// ---------- flight scene (live play and the cover shot share this renderer) ----------
function drawFlightScene(ctx, state, view) {
  drawTerrainForRegion(ctx, state.sortie.region, view.seed, view.horizon);
  drawWakeStorm(ctx, view.stormX, view.stormY, view.stormR, stormLevel(state), view.phase, mulberry32(view.seed * 7 + 1));
  if (view.pastRings) {
    const ghosts = [[470, 560, 18, 0.35], [620, 505, 24, 0.45], [830, 478, 32, 0.55]];
    for (const g of ghosts) {
      ctx.strokeStyle = "rgba(255,180,84," + g[3] + ")"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(g[0], g[1], g[2], 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (view.runway) drawRunway(ctx, view.runway.cx, view.runway.topY, view.runway.topHalf, view.runway.botY, view.runway.botHalf);
  if (view.ring) {
    const obj = state.objectives[state.objIndex];
    drawObjectiveRing(ctx, view.ring.x, view.ring.y, view.ring.r, obj ? obj.kind : "ring", view.ring.label, view.phase);
  }
  if (view.popup) {
    ctx.font = "bold 34px " + HUD.sans; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(10,18,32,0.85)";
    ctx.strokeText(view.popup.text, view.popup.x, view.popup.y);
    ctx.fillStyle = HUD.amber; ctx.fillText(view.popup.text, view.popup.x, view.popup.y);
  }
  // ground shadow reads as altitude
  ctx.fillStyle = "rgba(10,24,20,0.28)";
  ctx.beginPath();
  ctx.ellipse(view.planeX + 30, view.planeY + view.span * 0.19, view.span * 0.46, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  if (view.vortices) {
    const rad = view.bank * Math.PI / 180, half = view.span / 2;
    const lt = { x: view.planeX - Math.cos(rad) * half, y: view.planeY - Math.sin(rad) * half - 10 };
    const rt = { x: view.planeX + Math.cos(rad) * half, y: view.planeY + Math.sin(rad) * half + 10 };
    drawWingtipVortices(ctx, lt, rt, { x: view.stormX + view.stormR * 0.82, y: view.stormY + 40 }, 1);
  }
  drawAircraftChase(ctx, view.planeX, view.planeY, view.span, view.bank, state.plane, {
    gearDown: view.gearDown, sparks: view.sparks,
    throttleGlow: state.stormEnded ? 0 : clamp((state.throttle - 0.55) / 0.45, 0, 1),
  });
  if (view.pathMarker) {
    ctx.strokeStyle = HUD.cyan; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(905, 545, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(905 - 34, 545); ctx.lineTo(905 - 18, 545);
    ctx.moveTo(905 + 18, 545); ctx.lineTo(905 + 34, 545); ctx.stroke();
    // bank scale arc above the nose, pointer leaned into the turn
    ctx.strokeStyle = "rgba(127,212,255,0.8)"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(view.planeX, view.planeY - 58, 70, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.18 + i * 0.16);
      ctx.beginPath();
      ctx.moveTo(view.planeX + Math.cos(a) * 62, view.planeY - 58 + Math.sin(a) * 62);
      ctx.lineTo(view.planeX + Math.cos(a) * 78, view.planeY - 58 + Math.sin(a) * 78);
      ctx.stroke();
    }
    const pa = Math.PI * 1.5 + view.bank * Math.PI / 180;
    ctx.strokeStyle = HUD.amber; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(view.planeX + Math.cos(pa) * 56, view.planeY - 58 + Math.sin(pa) * 56);
    ctx.lineTo(view.planeX + Math.cos(pa) * 84, view.planeY - 58 + Math.sin(pa) * 84);
    ctx.stroke();
  }
  drawSpeedLines(ctx, state.spdKt, view.seed, { x0: view.planeX - view.span / 2, x1: view.planeX + view.span / 2, y0: view.planeY - 150, y1: view.planeY + 130 });
}
function liveView(state) {
  const obj = state.objectives[state.objIndex];
  const done = state.objDone >= state.sortie.rings;
  const ringDist = obj ? Math.max(0, obj.dist - state.dist) : 0;
  return {
    seed: state.sortie.n * 3 + 7, horizon: 430, phase: state.phase,
    stormX: 250 - stormLevel(state) * 8, stormY: 510, stormR: 120 + state.storm * 42,
    planeX: 660 + state.x * 190, planeY: clamp(700 - (state.altFt - 1600) / 26, 470, 720),
    span: 540, bank: state.bankDeg, gearDown: done && state.altFt < 900, sparks: false,
    pastRings: state.objDone > 0, vortices: state.storm > 1.4, pathMarker: true,
    ring: obj && !done ? {
      x: clamp(1110 + (obj.x - state.x) * 430, 700, 1260),
      y: clamp(470 - (obj.alt - state.altFt) / 9, 300, 640),
      r: clamp(150 - ringDist / 14, 52, 118),
      label: missionType(state.sortie.mission).hud + " " + (state.objDone + 1),
    } : null,
    runway: done ? { cx: 1120 - state.x * 190, topY: 645, topHalf: 58, botY: 792, botHalf: 118 } : { cx: 1120, topY: 645, topHalf: 58, botY: 792, botHalf: 118 },
    popup: state.popup && state.timeSec - state.popup.at < 1.4 ? { text: state.popup.text, x: 1015, y: 396 } : null,
  };
}

// ---------- title screen: menu / campaign ladder / hangar ----------
function titleScreenLadderAndHangar(ctx) {
  const progress = game.progress;
  drawTerrainForRegion(ctx, "highlands", 11, 640);
  ctx.fillStyle = "rgba(8,16,34,0.34)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  hudText(ctx, "WAKE STORM", 768, 42, 104, HUD.white, "center");
  hudText(ctx, "12 sorties · 5 aircraft · 4 regions · your wake hunts you", 768, 158, 40, HUD.amber, "center");
  // menu column
  panel(ctx, 60, 240, 410, 520);
  MENU_ITEMS.forEach((item, i) => {
    const y = 272 + i * 96;
    if (i === game.menuIndex) {
      ctx.fillStyle = HUD.amber; roundRect(ctx, 84, y - 8, 362, 84, 14); ctx.fill();
    }
    hudText(ctx, item.label, 108, y, 40, i === game.menuIndex ? "#14213a" : HUD.white);
    hudText(ctx, item.sub, 108, y + 44, 27, i === game.menuIndex ? "#3a4a66" : HUD.cyan, "left", false, false);
    addButton(84, y - 8, 362, 84, () => selectMenu(i));
  });
  // ladder column
  panel(ctx, 510, 240, 520, 520);
  hudText(ctx, "CAMPAIGN LADDER", 540, 262, 38, HUD.amber);
  REGIONS_4.forEach((region, ri) => {
    const y = 326 + ri * 104;
    const sorties = SORTIES_12.filter((s) => s.region === region.id);
    sorties.forEach((s, j) => {
      const cx = 580 + j * 120, cy = y + 8;
      if (j < 2) {
        ctx.strokeStyle = "rgba(169,194,220,0.55)"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(cx + 36, cy); ctx.lineTo(cx + 84, cy); ctx.stroke();
      }
      const st = ladderNodeState(progress, s.n);
      ctx.fillStyle = st === "done" ? region.color : st === "current" ? HUD.amber : "#22314e";
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = st === "locked" ? HUD.dim : "#0a162a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.stroke();
      hudText(ctx, String(s.n), cx, cy - 19, 36, st === "locked" ? HUD.white : "#14213a", "center", true);
      if (progress.wrecks.some((w) => w.sortie === s.n)) {
        ctx.fillStyle = HUD.red;
        ctx.beginPath(); ctx.arc(cx + 26, cy - 26, 12, 0, Math.PI * 2); ctx.fill();
        hudText(ctx, "✕", cx + 26, cy - 37, 18, "#fff", "center");
      }
      if (st !== "locked") addButton(cx - 36, cy - 36, 72, 72, () => startSortie(s.n));
    });
    const isCurrent = sorties.some((s) => ladderNodeState(progress, s.n) === "current");
    hudText(ctx, region.numeral + " " + region.name + (isCurrent ? "  ◀ YOU" : ""), 540, y + 52, 27, isCurrent ? HUD.amber : region.color);
    hudText(ctx, region.range, 1010, y + 54, 25, HUD.dim, "right");
  });
  // hangar column
  panel(ctx, 1070, 240, 406, 520);
  hudText(ctx, "HANGAR", 1098, 262, 38, HUD.amber);
  AIRCRAFT_5.forEach((plane, i) => {
    const y = 322 + i * 86;
    const unlocked = aircraftUnlocked(progress, plane);
    drawAircraftChase(ctx, 1152, y + 26, 84, 0, plane, {});
    hudText(ctx, plane.name, 1226, y - 6, 30, unlocked ? HUD.white : HUD.red);
    hudText(ctx, unlocked ? plane.role : "unlock: " + (plane.id === "stormbird" ? "sortie 12" : "sortie " + plane.unlockAt), 1226, y + 32, 23, HUD.cyan, "left", false, false);
    if (unlocked) addButton(1086, y - 12, 374, 80, () => { progress.plane = plane.id; saveProgress(progress); game.screen = "hangar"; });
  });
  panel(ctx, 60, 790, 1416, 132);
  hudText(ctx, "Every ring feeds the storm. Slow down to starve it — land to end it.", 768, 812, 34, HUD.white, "center");
  hudText(ctx, "ALT · SPD · HDG instruments | fuel & hull decisions | keyboard + mouse", 768, 864, 30, HUD.cyan, "center");
}

// ---------- win screen: stats, upgrade draft, next sortie ----------
function winScreenUpgradeDraft(ctx, state) {
  const view = {
    seed: 4, horizon: 560, phase: 0.7,
    stormX: 180, stormY: 470, stormR: 130,
    planeX: 768, planeY: 712, span: 380, bank: 0, gearDown: true, sparks: false,
    pastRings: false, vortices: false, pathMarker: false, ring: null, popup: null,
    runway: { cx: 768, topY: 648, topHalf: 68, botY: 792, botHalf: 156 },
  };
  drawFlightScene(ctx, state, view);
  drawHud(ctx, state, "compact");
  panel(ctx, 360, 148, 816, 424);
  hudText(ctx, "SORTIE COMPLETE ✓", 768, 164, 72, HUD.green, "center");
  const region = regionOf(state.sortie);
  hudText(ctx, "Landed ahead of your storm — " + region.name.charAt(0) + region.name.slice(1).toLowerCase() + " " + state.sortie.n + " cleared", 700, 254, 27, HUD.white, "center");
  hudText(ctx, "★".repeat(state.stars) + "☆".repeat(3 - state.stars), 1080, 250, 36, HUD.amber, "center");
  const stats = [
    ["RINGS", state.objDone + "/" + state.sortie.rings], ["TIME", fmtClock(state.timeSec)],
    ["FUEL LEFT", Math.round(state.fuel / state.fuelMax * 100) + "%"], ["HULL", Math.round(state.hull / state.hullMax * 100) + "%"],
    ["BEST COMBO", "×" + state.bestCombo], ["SCORE", fmtInt(state.score)],
  ];
  stats.forEach((s, i) => {
    const cx = 528 + (i % 3) * 240, y = 312 + Math.floor(i / 3) * 92;
    hudText(ctx, s[0], cx, y, 28, HUD.cyan, "center");
    hudText(ctx, s[1], cx, y + 34, 54, HUD.white, "center", true);
  });
  hudText(ctx, "CHOOSE 1 UPGRADE", 768, 492, 34, HUD.amber, "center");
  state.draft.forEach((u, i) => {
    const cx = 528 + i * 240;
    const picked = state.draftPick === i;
    ctx.fillStyle = picked ? "rgba(255,180,84,0.22)" : "rgba(20,34,58,0.9)";
    roundRect(ctx, cx - 112, 532, 224, 34, 10); ctx.fill();
    ctx.strokeStyle = picked ? HUD.amber : HUD.line; ctx.lineWidth = picked ? 4 : 2.4;
    roundRect(ctx, cx - 112, 532, 224, 34, 10); ctx.stroke();
    hudText(ctx, u.label, cx, 537, 24, picked ? HUD.amber : HUD.white, "center");
    addButton(cx - 112, 528, 224, 44, () => pickUpgrade(i));
  });
  const next = sortieByNumber(Math.min(12, state.sortie.n + 1));
  const nextLabel = state.sortie.n >= 12 ? "CAMPAIGN CLEAR — STORMBIRD EARNED ▶"
    : "NEXT: SORTIE " + next.n + " · " + next.name.toUpperCase() + " — " + missionType(next.mission).name.toUpperCase() + " ▶";
  panel(ctx, 460, 584, 616, 56, state.draftLocked ? HUD.amber : HUD.line);
  hudText(ctx, nextLabel, 768, 596, 30, state.draftLocked ? HUD.amber : HUD.white, "center");
  addButton(460, 584, 616, 56, () => advanceAfterWin());
}

// ---------- lose screen: cause, attribution stats, lesson, retry, wreck ----------
function loseScreenRetryAndWreck(ctx, state) {
  const view = {
    seed: 9, horizon: 600, phase: 1.9,
    stormX: 430, stormY: 330, stormR: 310,
    planeX: 850, planeY: 610, span: 380, bank: 70, gearDown: false, sparks: true,
    pastRings: false, vortices: true, pathMarker: false, ring: null, popup: null,
    runway: { cx: 1180, topY: 640, topHalf: 70, botY: 792, botHalf: 140 },
  };
  drawTerrainForRegion(ctx, state.sortie.region, 9, 600);
  ctx.fillStyle = "rgba(24,30,48,0.42)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawWakeStorm(ctx, view.stormX, view.stormY, view.stormR, 4, view.phase, mulberry32(64));
  drawRunway(ctx, view.runway.cx, view.runway.topY, view.runway.topHalf, view.runway.botY, view.runway.botHalf);
  drawWingtipVortices(ctx, { x: 760, y: 520 }, { x: 940, y: 700 }, { x: 700, y: 380 }, 0.8);
  drawAircraftChase(ctx, view.planeX, view.planeY, view.span, view.bank, state.plane, { sparks: true, throttleGlow: 1 });
  drawSpeedLines(ctx, state.spdKt, 9, { x0: 700, x1: 1000, y0: 470, y1: 750 });
  drawHud(ctx, state, "compact");
  const cause = LOSE_CAUSES[state.cause] || LOSE_CAUSES.storm;
  panel(ctx, 880, 148, 610, 440, HUD.red);
  hudText(ctx, cause.title, 1185, 170, 54, HUD.red, "center");
  const region = regionOf(state.sortie);
  hudText(ctx, "Hull " + Math.max(0, Math.round(state.hull / state.hullMax * 100)) + "% · forced down in the " + region.name.toLowerCase(), 1185, 240, 30, HUD.white, "center");
  const fullPct = state.timeSec > 0 ? Math.round(state.fullThrottleSec / state.timeSec * 100) : 0;
  const rows = [
    "Rings threaded      " + state.objDone + "/" + state.sortie.rings,
    "Storm peak          Lv" + state.stormPeak,
    "Full-throttle time  " + fullPct + "%",
  ];
  rows.forEach((r, i) => hudText(ctx, r, 930, 292 + i * 44, 30, HUD.white, "left", true, false));
  cause.lesson.forEach((l, i) => hudText(ctx, l, 930, 428 + i * 40, 29, HUD.amber, "left", false, false));
  ctx.fillStyle = HUD.amber; roundRect(ctx, 960, 512, 450, 58, 14); ctx.fill();
  hudText(ctx, "↻ RETRY SORTIE " + state.sortie.n, 1185, 522, 38, "#14213a", "center");
  addButton(960, 512, 450, 58, () => retrySortie(game));
  panel(ctx, 28, 676, 672, 110);
  hudText(ctx, "WRECK MARKED ON CHART — it stays there.", 52, 694, 30, HUD.amber);
  hudText(ctx, "Next attempt: your wreck is a landmark (and a warning).", 52, 736, 26, HUD.white, "left", false, false);
}

// ---------- hangar / codex / how-to screens ----------
function hangarScreen(ctx) {
  drawTerrainForRegion(ctx, "coast", 5, 640);
  ctx.fillStyle = "rgba(8,16,34,0.45)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  hudText(ctx, "HANGAR — 5 AIRCRAFT · 18 UPGRADES", 768, 52, 56, HUD.white, "center");
  hudText(ctx, "Owned upgrades: " + (game.progress.upgrades.length ? game.progress.upgrades.map((id) => (UPGRADES_18.find((u) => u.id === id) || {}).name).join(" · ") : "none yet — win a sortie to draft"), 768, 126, 27, HUD.cyan, "center");
  AIRCRAFT_5.forEach((plane, i) => {
    const x = 48 + i * 292, unlocked = aircraftUnlocked(game.progress, plane);
    const selected = game.progress.plane === plane.id;
    panel(ctx, x, 190, 272, 560, selected ? HUD.amber : HUD.line);
    drawAircraftChase(ctx, x + 136, 320, 210, 0, plane, {});
    hudText(ctx, plane.name, x + 136, 420, 34, unlocked ? HUD.white : HUD.red, "center");
    hudText(ctx, plane.role, x + 136, 464, 23, HUD.cyan, "center", false, false);
    const rows = [["TOP", plane.topKt + " KT"], ["STALL", plane.stallKt + " KT"], ["FUEL", String(plane.fuel)], ["HULL", String(plane.hull)], ["TURN", plane.turn + "°/s"], ["CARGO", plane.cargo + " kg"]];
    rows.forEach((r, j) => {
      hudText(ctx, r[0], x + 30, 516 + j * 34, 24, HUD.dim);
      hudText(ctx, r[1], x + 242, 516 + j * 34, 24, HUD.white, "right", true);
    });
    hudText(ctx, unlocked ? (selected ? "▶ SELECTED" : "click to select") : "locked", x + 136, 726, 24, selected ? HUD.amber : HUD.dim, "center");
    if (unlocked) addButton(x, 190, 272, 560, () => { game.progress.plane = plane.id; saveProgress(game.progress); });
  });
  backButton(ctx);
}
function codexScreen(ctx) {
  drawTerrainForRegion(ctx, "stormwall", 6, 640);
  ctx.fillStyle = "rgba(8,16,34,0.55)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  hudText(ctx, "CODEX — 14 ENTRIES", 768, 52, 56, HUD.white, "center");
  panel(ctx, 120, 150, 1296, 620);
  CODEX_14.forEach((entry, i) => {
    const col = i < 7 ? 0 : 1, row = i % 7;
    const x = 170 + col * 640, y = 190 + row * 80;
    if (i === game.codexIndex) { ctx.fillStyle = "rgba(255,180,84,0.2)"; roundRect(ctx, x - 18, y - 10, 600, 66, 12); ctx.fill(); }
    hudText(ctx, entry.section, x, y, 22, HUD.cyan);
    hudText(ctx, entry.title, x, y + 28, 30, i === game.codexIndex ? HUD.amber : HUD.white);
    addButton(x - 18, y - 10, 600, 66, () => { game.codexIndex = i; });
  });
  panel(ctx, 120, 790, 1296, 120);
  wrapText(ctx, codexPage(game.codexIndex).body, 160, 816, 1216, 28, HUD.white);
  backButton(ctx);
}
function howToScreen(ctx) {
  drawTerrainForRegion(ctx, "highlands", 8, 560);
  ctx.fillStyle = "rgba(8,16,34,0.45)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  hudText(ctx, "HOW TO FLY", 768, 64, 72, HUD.white, "center");
  hudText(ctx, "throttle · turn · land", 768, 152, 36, HUD.amber, "center");
  panel(ctx, 220, 240, 1096, 420);
  howToFly().forEach((line, i) => hudText(ctx, line, 768, 292 + i * 72, 31, HUD.white, "center", true, false));
  hudText(ctx, "Every ring feeds the storm. Slow down to starve it — land to end it.", 768, 700, 34, HUD.amber, "center");
  backButton(ctx);
}
function wrapText(ctx, text, x, y, maxW, size, color) {
  ctx.font = size + "px " + HUD.sans; ctx.textAlign = "left"; ctx.textBaseline = "top";
  const words = text.split(" ");
  let line = "", ly = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { hudText(ctx, line, x, ly, size, color, "left", false, false); line = ""; ly += size + 8; }
    line += w + " ";
  }
  if (line) hudText(ctx, line, x, ly, size, color, "left", false, false);
}
function backButton(ctx) {
  panel(ctx, 60, 850, 240, 64);
  hudText(ctx, "← TITLE", 180, 866, 32, HUD.white, "center");
  addButton(60, 850, 240, 64, () => { game.screen = "title"; });
}

// ---------- game flow ----------
function addButton(x, y, w, h, fn) { game.buttons.push({ x, y, w, h, fn }); }
function selectMenu(i) {
  game.menuIndex = i;
  const id = MENU_ITEMS[i].id;
  if (id === "campaign") startSortie(Math.min(12, game.progress.unlocked));
  else if (id === "quick") startSortie(1 + Math.floor(Math.random() * Math.min(12, game.progress.unlocked)));
  else game.screen = id;
}
function startSortie(n) {
  const sortie = sortieByNumber(n);
  let plane = aircraftById(game.progress.plane);
  if (!aircraftUnlocked(game.progress, plane)) plane = aircraftById(sortie.plane);
  const mods = modifiersFromUpgrades(game.progress.upgrades);
  game.state = newFlightState(sortie, plane, mods, game.progress);
  game.screen = "fly";
  pushLog(game.state, missionType(sortie.mission).goal, "info");
  pushLog(game.state, "Storm Lv" + sortie.stormStart + " behind you — pace the throttle", "warn");
}
function pickUpgrade(i) {
  const state = game.state;
  state.draftPick = i;
  if (!state.draftLocked) {
    state.draftLocked = true;
    chooseUpgrade(game.progress, state.draft[i].id);
    state.mods = modifiersFromUpgrades(game.progress.upgrades);
  }
}
function advanceAfterWin() {
  const state = game.state;
  if (!state.draftLocked) { pickUpgrade(state.draftPick); return; }
  if (state.sortie.n >= 12) { game.screen = "title"; return; }
  startSortie(state.sortie.n + 1);
}

function updateFlight(state, input, dt) {
  state.phase += dt * (0.4 + stormLevel(state) * 0.22);
  throttleAndTurnDiscipline(state, input, dt);
  updateWakeStorm(state, dt);
  if (state.screen !== "fly") return;
  if (state.sortie.mission === "stormwall_crossing" && state.objDone < state.sortie.rings) {
    state.hull -= 0.4 * state.mods.stormDrainMul * (1 - state.plane.stormResist) * dt;
  }
  if (state.timerLeft !== null) {
    state.timerLeft -= dt;
    if (state.timerLeft <= 0) { endSortie(state, "time"); return; }
  }
  const obj = state.objectives[state.objIndex];
  if (obj && state.dist >= obj.dist) {
    if (obj.kind === "ring" || obj.kind === "gate") resolveObjective(state, obj, judgeObjective(state, obj));
    else if (state.dist >= obj.dist + 650) resolveObjective(state, obj, "miss");
  }
  if (input.action && !state.actionHeld) missionAction(state);
  state.actionHeld = !!input.action;
  if (state.hull <= 0) { endSortie(state, state.storm >= 3 ? "storm" : "terrain"); return; }
  if (state.altFt <= 0) groundContact(state);
}
function resolveObjective(state, obj, verdict) {
  const label = missionType(state.sortie.mission).hud + " " + (state.objDone + 1);
  if (verdict === "miss") {
    state.combo = 0;
    obj.dist = state.objectives[state.objectives.length - 1].dist + 1500;
    state.objectives.push(state.objectives.splice(state.objIndex, 1)[0]);
    pushLog(state, "✕ Missed " + label.toLowerCase() + " — it resets ahead, storm still hungry", "warn");
    return;
  }
  obj.done = true;
  state.objIndex++;
  state.objDone++;
  if (verdict === "centre") {
    state.combo++;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const pts = 400 + (state.combo - 1) * 50;
    state.score += pts;
    state.popup = { text: "+" + pts, at: state.timeSec };
    pushLog(state, "✓ " + label + " +" + pts + " COMBO ×" + state.combo, "good");
  } else {
    state.combo = 0;
    state.score += 200;
    state.popup = { text: "+200", at: state.timeSec };
    pushLog(state, "△ Clipped the edge +200 — combo broken, storm eats the spray", "warn");
  }
  if (state.mods.ringFuel) state.fuel = Math.min(state.fuelMax, state.fuel + state.mods.ringFuel);
  feedStormOnRing(state, verdict === "centre");
  if (state.objDone >= state.sortie.rings) {
    pushLog(state, "✓ Mission complete — strip ahead, slow to 65 KT and land", "good");
  }
}
function missionAction(state) {
  const obj = state.objectives[state.objIndex];
  if (!obj || Math.abs(obj.dist - state.dist) > 650) return;
  if (obj.kind === "zone") {
    if (state.crates <= 0) return;
    state.crates--;
    const verdict = judgeObjective(state, obj);
    if (verdict === "miss" && state.crates < state.sortie.rings - state.objDone) { endSortie(state, "cargo"); return; }
    resolveObjective(state, obj, verdict);
  } else if (obj.kind === "subject") {
    const verdict = judgeObjective(state, obj);
    if (verdict === "miss") {
      pushLog(state, state.altFt > obj.alt ? "✕ Photo too high — band is 800–1,600 FT" : "✕ Photo too low — climb into the band", "warn");
      return;
    }
    resolveObjective(state, obj, verdict);
  }
}
function groundContact(state) {
  const done = state.objDone >= state.sortie.rings;
  if (!done) {
    if (state.fuel <= 0) { endSortie(state, "fuel"); return; }
    state.hull -= 12;
    state.altFt = 380; state.spdKt = Math.max(state.spdKt, stallSpeedKt(state) + 18);
    pushLog(state, "⚠ Ground scrape −12 hull — finish the mission, then land", "warn");
    if (state.hull <= 0) endSortie(state, "terrain");
    return;
  }
  const landing = judgeLanding(state);
  if (landing.grade === "missed") {
    state.hull -= 6; state.altFt = 320;
    pushLog(state, "⚠ Missed the strip — go around, align, try again", "warn");
    if (state.hull <= 0) endSortie(state, "terrain");
    return;
  }
  state.hull -= landing.hullDamage;
  state.landed = true;
  if (state.hull <= 0) { endSortie(state, "hard"); return; }
  if (landing.grade === "hard") pushLog(state, "△ Hard landing −" + landing.hullDamage + " hull", "warn");
  endStormByLanding(state);
  state.score += Math.round(state.hull) * 4 + Math.round(state.fuel) * 3;
  completeSortie(state);
}

// ---------- deterministic screenshot states (?shot=cover|title|win|lose&seed=N) ----------
function shotStateForScreenshot(kind, seed) {
  const progress = freshProgress();
  progress.unlocked = 7;
  for (let n = 1; n <= 6; n++) progress.stars[n] = 2;
  progress.plane = "albatross";
  game.progress = progress;
  const sortie = sortieByNumber(7);
  const plane = aircraftById("albatross");
  const state = newFlightState(sortie, plane, baseModifiers(), progress);
  game.state = state;
  if (kind === "title") { game.screen = "title"; game.menuIndex = 0; return; }
  game.screen = "fly";
  if (kind === "cover") {
    Object.assign(state, { altFt: 2840, spdKt: 142, hdg: 87, throttle: 1, bankDeg: -9, objDone: 7, objIndex: 7, combo: 4, bestCombo: 4, score: 3980, storm: 3.4, stormPeak: 3, timeSec: 168, fullThrottleSec: 96 });
    state.fuel = state.fuelMax * 0.62; state.hull = state.hullMax * 0.78;
    state.log = [
      { text: "✓ Ring 7 +400 COMBO ×4", tone: "good" },
      { text: "▲ Storm grew Lv2 → Lv3", tone: "warn" },
      { text: "⚠ Full throttle: fuel +18%", tone: "warn" },
    ];
  } else if (kind === "win") {
    Object.assign(state, { altFt: 120, spdKt: 58, hdg: 90, throttle: 0.18, bankDeg: 0, objDone: 12, objIndex: 12, combo: 6, bestCombo: 6, score: 8420, storm: 3.2, stormPeak: 3, stormEnded: true, timeSec: 277, stars: 2, draftPick: 1, draftLocked: true });
    state.fuel = state.fuelMax * 0.31; state.hull = state.hullMax * 0.74;
    state.draft = ["u01", "u03", "u04"].map((id) => UPGRADES_18.find((u) => u.id === id));
    state.screen = "win";
  } else if (kind === "lose") {
    Object.assign(state, { altFt: 640, spdKt: 144, hdg: 112, throttle: 1, bankDeg: 70, objDone: 9, objIndex: 9, combo: 0, bestCombo: 5, score: 4610, storm: 4.2, stormPeak: 4, catchTimer: 0, timeSec: 203, fullThrottleSec: 144, cause: "storm" });
    state.fuel = state.fuelMax * 0.09; state.hull = state.hullMax * 0.12;
    progress.wrecks = [{ sortie: 7, cause: "storm", seed: 137 }];
    state.screen = "lose";
  }
  state.phase = kind === "cover" ? 1.25 : kind === "win" ? 0.7 : 1.9;
  void seed;
}
function drawCoverShot(ctx, state) {
  const view = {
    seed: 7, horizon: 430, phase: state.phase,
    stormX: 250, stormY: 510, stormR: 212,
    planeX: 660, planeY: 665, span: 540, bank: -9, gearDown: false, sparks: false,
    pastRings: true, vortices: true, pathMarker: true,
    ring: { x: 1110, y: 470, r: 96, label: "NEXT RING 8" },
    runway: { cx: 1120, topY: 645, topHalf: 58, botY: 792, botHalf: 118 },
    popup: { text: "+400", x: 1015, y: 396 },
  };
  drawFlightScene(ctx, state, view);
  drawHud(ctx, state, "full");
}

// ---------- render + input ----------
function render(ctx) {
  game.buttons = [];
  if (game.shot === "cover") { drawCoverShot(ctx, game.state); return; }
  if (game.screen === "title") { titleScreenLadderAndHangar(ctx); return; }
  if (game.screen === "hangar") { hangarScreen(ctx); return; }
  if (game.screen === "codex") { codexScreen(ctx); return; }
  if (game.screen === "howto") { howToScreen(ctx); return; }
  const state = game.state;
  if (!state) { titleScreenLadderAndHangar(ctx); return; }
  if (state.screen === "win") { winScreenUpgradeDraft(ctx, state); return; }
  if (state.screen === "lose") { loseScreenRetryAndWreck(ctx, state); return; }
  drawFlightScene(ctx, state, liveView(state));
  drawHud(ctx, state, "full");
  if (state.timerLeft !== null) {
    panel(ctx, 618, 158, 300, 64, state.timerLeft < 30 ? HUD.red : HUD.line);
    hudText(ctx, "GATE TIMER " + fmtClock(state.timerLeft), 768, 174, 32, state.timerLeft < 30 ? HUD.red : HUD.white, "center", true);
  }
  if (state.sortie.mission === "cargo_drop") {
    hudText(ctx, "CRATES " + state.crates + " · SPACE drops", 768, 900, 28, HUD.cyan, "center");
  }
}
function readInput() {
  const k = game.keys;
  return {
    throttleUp: !!(k["KeyW"]), throttleDown: !!(k["KeyS"]),
    climb: !!(k["ArrowUp"]), descend: !!(k["ArrowDown"]),
    left: !!(k["KeyA"] || k["ArrowLeft"]), right: !!(k["KeyD"] || k["ArrowRight"]),
    full: !!(k["ShiftLeft"] || k["ShiftRight"]), action: !!(k["Space"]),
  };
}
function frame(ts) {
  const ctx = game.ctx;
  const dt = Math.min(0.05, game.lastTs ? (ts - game.lastTs) / 1000 : 0.016);
  game.lastTs = ts;
  if (!game.shot && game.screen === "fly" && game.state && game.state.screen === "fly") {
    updateFlight(game.state, readInput(), dt);
  }
  render(ctx);
  if (!game.shot) requestAnimationFrame(frame);
}
function onKeyDown(e) {
  game.keys[e.code] = true;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (game.shot) return;
  if (game.screen === "title") {
    if (e.code === "ArrowUp" || e.code === "KeyW") game.menuIndex = (game.menuIndex + 4) % 5;
    if (e.code === "ArrowDown" || e.code === "KeyS") game.menuIndex = (game.menuIndex + 1) % 5;
    if (e.code === "Enter") selectMenu(game.menuIndex);
  } else if (game.screen === "hangar" || game.screen === "codex" || game.screen === "howto") {
    if (e.code === "Escape" || e.code === "Enter") game.screen = "title";
    if (game.screen === "codex" && e.code === "ArrowDown") game.codexIndex = (game.codexIndex + 1) % 14;
    if (game.screen === "codex" && e.code === "ArrowUp") game.codexIndex = (game.codexIndex + 13) % 14;
  } else if (game.screen === "fly" && game.state) {
    const state = game.state;
    if (state.screen === "lose" && (e.code === "KeyR" || e.code === "Enter")) retrySortie(game);
    else if (state.screen === "win") {
      if (e.code === "ArrowLeft") state.draftPick = (state.draftPick + 2) % 3;
      if (e.code === "ArrowRight") state.draftPick = (state.draftPick + 1) % 3;
      if (e.code === "Enter") advanceAfterWin();
    } else if (state.screen === "fly" && e.code === "KeyR") retrySortie(game);
    if (e.code === "Escape") game.screen = "title";
  }
}
function boot() {
  const canvas = document.getElementById("game");
  canvas.width = VIEW_W; canvas.height = VIEW_H;
  game.ctx = canvas.getContext("2d");
  const params = new URLSearchParams(location.search);
  const shot = params.get("shot");
  if (shot && ["cover", "title", "win", "lose"].includes(shot)) {
    game.shot = shot;
    shotStateForScreenshot(shot, Number(params.get("seed") || 0));
    render(game.ctx);
    document.title = "WAKE STORM — " + shot;
    return;
  }
  game.progress = loadProgress();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", (e) => { game.keys[e.code] = false; });
  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * VIEW_W;
    const y = (e.clientY - rect.top) / rect.height * VIEW_H;
    for (let i = game.buttons.length - 1; i >= 0; i--) {
      const b = game.buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); break; }
    }
  });
  requestAnimationFrame(frame);
}
window.WAKE_STORM = { game, startSortie, updateFlight, retrySortie, shotStateForScreenshot, render };
document.addEventListener("DOMContentLoaded", boot);
