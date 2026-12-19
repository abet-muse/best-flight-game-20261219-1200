// WAKE STORM — campaign ladder: 12 sorties across 4 regions, unlocks, stars, wreck marks.
// Every ring feeds the storm behind you; the ladder is the long game of outrunning your own wake.
"use strict";
const SORTIES_12 = [
  { n: 1,  name: "First Wake",       region: "coast",      mission: "ring_race",         rings: 6,  par: 150, plane: "kestrel",   stormStart: 1, brief: "Thread 6 shoreline rings, then land on the harbour strip." },
  { n: 2,  name: "Harbour Post",     region: "coast",      mission: "cargo_drop",        rings: 4,  par: 180, plane: "kestrel",   stormStart: 1, brief: "Drop 4 supply crates into the marked zones, then land." },
  { n: 3,  name: "Low Over the Fleet", region: "coast",    mission: "photo_pass",        rings: 5,  par: 190, plane: "kestrel",   stormStart: 1, brief: "Photograph 5 anchored ships inside the altitude band." },
  { n: 4,  name: "Gatekeeper",       region: "canyon",     mission: "canyon_gate",       rings: 8,  par: 170, plane: "falcon",    stormStart: 1, brief: "Thread 8 canyon gates before the timer dies." },
  { n: 5,  name: "Serpent Run",      region: "canyon",     mission: "ring_race",         rings: 9,  par: 180, plane: "falcon",    stormStart: 2, brief: "9 rings through the S-bends. Pace the throttle." },
  { n: 6,  name: "Bring Her Home",   region: "canyon",     mission: "wounded_return",    rings: 6,  par: 200, plane: "mule",      stormStart: 2, brief: "Shot-up airframe, 50% hull. Get her home gently." },
  { n: 7,  name: "Highlands Run",    region: "highlands",  mission: "ring_race",         rings: 12, par: 300, plane: "albatross", stormStart: 2, brief: "Thread 12 rings over the moor, land before your wake storm catches you." },
  { n: 8,  name: "Winter Stores",    region: "highlands",  mission: "cargo_drop",        rings: 7,  par: 240, plane: "mule",      stormStart: 2, brief: "7 crates to the snowed-in villages. Heavy burns fast." },
  { n: 9,  name: "The Long Pass",    region: "highlands",  mission: "canyon_gate",       rings: 10, par: 220, plane: "albatross", stormStart: 2, brief: "10 pass gates against the clock and the headwind." },
  { n: 10, name: "Limping Light",    region: "stormwall",  mission: "wounded_return",    rings: 7,  par: 230, plane: "mule",      stormStart: 3, brief: "Wounded at dusk under the front. Every scrape is priced." },
  { n: 11, name: "Through the Wall", region: "stormwall",  mission: "stormwall_crossing", rings: 9, par: 220, plane: "falcon",    stormStart: 3, brief: "Cross the standing front through 9 rings. Mid-speed is worst." },
  { n: 12, name: "Wake Storm",       region: "stormwall",  mission: "stormwall_crossing", rings: 12, par: 260, plane: "albatross", stormStart: 3, brief: "12 rings inside your own weather. Land to end it." },
];
const REGIONS_4 = [
  { id: "coast",     numeral: "I",   name: "COAST",     range: "1–3",   color: "#57d9a3", wind: "light sea breeze",        teaches: "throttle, turn, gentle landing" },
  { id: "canyon",    numeral: "II",  name: "CANYON",    range: "4–6",   color: "#ffb454", wind: "funnel gusts",            teaches: "turn discipline, altitude floor" },
  { id: "highlands", numeral: "III", name: "HIGHLANDS", range: "7–9",   color: "#7fd4ff", wind: "headwind, downdraughts",  teaches: "climb and fuel budgeting" },
  { id: "stormwall", numeral: "IV",  name: "STORMWALL", range: "10–12", color: "#ff6b5e", wind: "standing front, turbulence", teaches: "starve it below 110 KT" },
];
function sortieByNumber(n) { return SORTIES_12[Math.max(1, Math.min(12, n)) - 1]; }
function regionOf(sortie) { return REGIONS_4.find((r) => r.id === sortie.region); }

// ---- persistent progress: unlocked sortie, stars per sortie, wreck marks, owned upgrades ----
const SAVE_KEY = "wake-storm-progress-v1";
function freshProgress() {
  return { unlocked: 1, stars: {}, wrecks: [], upgrades: [], plane: "kestrel", cleared: false };
}
function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshProgress();
    const p = JSON.parse(raw);
    return Object.assign(freshProgress(), p);
  } catch (e) { return freshProgress(); }
}
function saveProgress(p) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(p)); } catch (e) { /* private mode: play on unsaved */ }
}
function unlockNextSortie(progress, finishedN, stars) {
  const prev = progress.stars[finishedN] || 0;
  if (stars > prev) progress.stars[finishedN] = stars;
  if (finishedN >= progress.unlocked && progress.unlocked < 12) progress.unlocked = finishedN + 1;
  if (finishedN === 12) progress.cleared = true;
  saveProgress(progress);
  return progress.unlocked;
}
function starsForSortie(sortie, result) {
  // 1 star: landed. 2: beat par time. 3: hull discipline (mission table varies the exact bar).
  let stars = 1;
  if (result.timeSec <= sortie.par) stars = 2;
  if (stars === 2 && result.hullPct >= 85 && result.stormPeak <= 3) stars = 3;
  return stars;
}
function ladderNodeState(progress, n) {
  if (progress.stars[n]) return "done";
  if (n === progress.unlocked) return "current";
  if (n < progress.unlocked) return "done";
  return "locked";
}
