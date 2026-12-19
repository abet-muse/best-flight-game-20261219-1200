// WAKE STORM — six mission types with different goals, not one loop in six costumes.
// Shared law: every sortie ends by landing on the strip (landing ends the storm);
// every objective cleared feeds the storm; below 110 KT starves it.
"use strict";
const MISSION_TYPES_6 = [
  { id: "ring_race",          name: "Ring Race",          hud: "NEXT RING",   goal: "Clear every ring in order, then land.",                 decision: "throttle pacing vs storm growth" },
  { id: "cargo_drop",         name: "Cargo Drop",         hud: "DROP ZONE",   goal: "Drop each crate inside its zone (SPACE), then land.",   decision: "weight, fuel and drop timing" },
  { id: "photo_pass",         name: "Photo Pass",         hud: "PHOTO BAND",  goal: "Photograph each subject in the altitude band (SPACE).", decision: "altitude discipline over speed" },
  { id: "canyon_gate",        name: "Canyon Gates",       hud: "GATE",        goal: "Thread every gate before the timer ends, then land.",   decision: "turn discipline under time pressure" },
  { id: "wounded_return",     name: "Wounded Return",     hud: "GET HER HOME", goal: "Start damaged; clear the exit rings, land gently.",    decision: "hull triage — every risk priced in shell" },
  { id: "stormwall_crossing", name: "Stormwall Crossing", hud: "THROUGH THE WALL", goal: "Cross the front through every ring, land beyond it.", decision: "speed choice as survival choice" },
];
function missionType(id) { return MISSION_TYPES_6.find((m) => m.id === id) || MISSION_TYPES_6[0]; }

// Objective layout: points along the course (distance m, lateral x -1..1, altitude ft).
// Seeded so a sortie flies the same line on retry — learn the route, beat your wake.
function buildObjectives(sortie, rng) {
  const pts = [];
  let x = 0, alt = 2400;
  for (let i = 0; i < sortie.rings; i++) {
    x = clamp(x + (rng() - 0.5) * 1.1, -0.85, 0.85);
    alt = clamp(alt + (rng() - 0.5) * 1600, 900, 3600);
    if (sortie.mission === "photo_pass") alt = 1200;            // band centre
    if (sortie.mission === "cargo_drop") alt = 700;             // low drop runs
    pts.push({ dist: 1400 + i * 1500, x, alt, done: false, kind: objectiveKind(sortie.mission) });
  }
  return pts;
}
function objectiveKind(mission) {
  if (mission === "cargo_drop") return "zone";
  if (mission === "photo_pass") return "subject";
  if (mission === "canyon_gate") return "gate";
  return "ring";
}
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// Per-type judgement when the plane crosses an objective plane / presses SPACE.
function ringRace(state, obj) { return threadCheck(state, obj, 0.34); }
function canyonGateRun(state, obj) { return threadCheck(state, obj, 0.26); }   // gates are narrower
function stormwallCrossing(state, obj) { return threadCheck(state, obj, 0.34); }
function woundedReturn(state, obj) { return threadCheck(state, obj, 0.38); }   // exit rings are kind
function threadCheck(state, obj, radius) {
  const dx = state.x - obj.x;
  const dAlt = (state.altFt - obj.alt) / 2600;
  const d = Math.hypot(dx, dAlt);
  if (d <= radius * 0.55) return "centre";   // clean centre: combo grows
  if (d <= radius) return "edge";           // clip: combo breaks, storm eats extra
  return "miss";
}
function cargoDrop(state, obj) {
  if (Math.abs(state.x - obj.x) <= 0.22 && state.altFt <= 1900) return "centre";
  if (Math.abs(state.x - obj.x) <= 0.42 && state.altFt <= 2600) return "edge";
  return "miss";
}
function photoPass(state, obj, bandMul) {
  const half = 420 * (bandMul || 1);
  if (Math.abs(state.altFt - obj.alt) <= half && Math.abs(state.x - obj.x) <= 0.5) return "centre";
  return "miss";
}
function judgeObjective(state, obj) {
  switch (state.sortie.mission) {
    case "canyon_gate": return canyonGateRun(state, obj);
    case "stormwall_crossing": return stormwallCrossing(state, obj);
    case "wounded_return": return woundedReturn(state, obj);
    case "cargo_drop": return cargoDrop(state, obj);
    case "photo_pass": return photoPass(state, obj, state.mods.photoBandMul);
    default: return ringRace(state, obj);
  }
}
function missionBriefLines(sortie) {
  const m = missionType(sortie.mission);
  return [sortie.brief, m.name + " — " + m.decision + "."];
}
