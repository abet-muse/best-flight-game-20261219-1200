// WAKE STORM — landing judgement, wreck marks that persist, retry.
// Landing is the only full stop the storm respects; a wreck stays on the chart.
"use strict";
function judgeLanding(state) {
  // Called when the plane reaches the strip altitude with objectives complete.
  const aligned = Math.abs(state.x) <= 0.42;
  const soft = state.spdKt <= 65 && Math.abs(state.bankDeg) <= 10;
  if (!aligned) return { grade: "missed", hullDamage: 0 };
  if (soft) return { grade: "soft", hullDamage: 0 };
  const over = Math.max(0, state.spdKt - 65) + Math.max(0, Math.abs(state.bankDeg) - 10) * 1.6;
  return { grade: "hard", hullDamage: Math.round((8 + over * 0.55) * state.mods.hardLandingMul) };
}
function markWreckOnChart(progress, sortieN, cause) {
  progress.wrecks.push({ sortie: sortieN, cause, seed: (sortieN * 137 + progress.wrecks.length * 61) % 997 });
  if (progress.wrecks.length > 24) progress.wrecks.shift();
  saveProgress(progress);
}
function retrySortie(game) {
  const sortie = game.state.sortie;
  game.state = newFlightState(sortie, game.state.plane, game.state.mods, game.progress);
  pushLog(game.state, "↻ Sortie " + sortie.n + " again — your wreck is still on the chart", "info");
  pushLog(game.state, missionType(sortie.mission).goal, "info");
}
const LOSE_CAUSES = {
  storm:   { title: "STORM CAUGHT YOU", lesson: ["Lesson: ease off after the mid rings,", "the storm starves below 110 KT"] },
  fuel:    { title: "OUT OF FUEL",      lesson: ["Lesson: full throttle burns +18% —", "land first, then go back for rings"] },
  hard:    { title: "HARD LANDING",     lesson: ["Lesson: arrive at 65 KT or under,", "flat, aligned, patient"] },
  terrain: { title: "TERRAIN IMPACT",   lesson: ["Lesson: mind the altitude floor —", "pull up early, stall recovery costs height"] },
  cargo:   { title: "CARGO LOST",       lesson: ["Lesson: drop low and centred —", "crates are finite, zones are not"] },
  time:    { title: "OUT OF TIME",      lesson: ["Lesson: gates reward the fast line,", "but the storm taxes every second of it"] },
};
function endSortie(state, cause) {
  if (state.screen !== "fly") return;
  state.cause = cause;
  state.screen = "lose";
  markWreckOnChart(state.progress, state.sortie.n, cause);
}
function completeSortie(state) {
  const result = {
    timeSec: state.timeSec,
    hullPct: Math.round(state.hull / state.hullMax * 100),
    fuelPct: Math.round(state.fuel / state.fuelMax * 100),
    stormPeak: state.stormPeak,
  };
  state.stars = starsForSortie(state.sortie, result);
  state.result = result;
  unlockNextSortie(state.progress, state.sortie.n, state.stars);
  state.draft = draftRewards(mulberry32(state.sortie.n * 104729 + Math.round(state.score)), state.progress.upgrades);
  state.draftPick = 1;
  state.screen = "win";
}
