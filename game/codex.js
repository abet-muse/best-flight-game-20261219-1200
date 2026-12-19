// WAKE STORM — codex: the in-game manual. How to fly first, then the storm rule.
"use strict";
const CODEX_14 = [
  { section: "HOW TO FLY", title: "Controls", body: "W/S throttle · A/D bank and turn · ↑/↓ climb and descend · SHIFT full throttle · SPACE drop crate / take photo · R retry · ENTER confirm. Mouse clicks menus, upgrade cards and RETRY." },
  { section: "HOW TO FLY", title: "Takeoff, Stall, Recovery", body: "Below stall speed the nose drops and height bleeds. Lower the nose, gain speed past stall + 12, then climb. Heavy cargo raises stall speed; the MULE barely notices." },
  { section: "HOW TO FLY", title: "Landing Ends It", body: "Every sortie ends on the strip: 65 KT or under, flat, aligned. A hard arrival costs hull. Touching down is also the only way to end the storm outright — it breaks apart behind you." },
  { section: "THE STORM", title: "Your Wake Hunts You", body: "Every ring you thread feeds the storm in your wake, Lv1 to Lv4. Full throttle feeds it faster. At Lv3 it starts eating hull; at Lv4 the ETA counts down and then it has you." },
  { section: "THE STORM", title: "Starve It Below 110", body: "Below 110 KT the storm shrinks. Slow down to starve it — land to end it. The warning bar shows level, trend and ETA; the log calls every level change." },
  { section: "THE STORM", title: "Caught", body: "If the storm reaches you or hull hits zero, the sortie ends and the wreck is marked on the chart. It stays there — a landmark, and a warning, on every retry." },
  { section: "FUEL & HULL", title: "Fuel Discipline", body: "Full throttle burns +18%. Crates aboard raise burn further. Gliding with the throttle cut stretches the last units; the ALBATROSS tank is built for patient lines." },
  { section: "FUEL & HULL", title: "Hull Discipline", body: "Storm interior, gate scrapes, ring-edge clips and hard landings all cost hull. Wounded sorties start near 50% with a rough engine that will not take full throttle." },
  { section: "REGIONS", title: "Coast (Sorties 1–3)", body: "Sea breeze, harbour, patchwork fields. Learn rings, cargo and photo passes where mistakes are cheap." },
  { section: "REGIONS", title: "Canyon (Sorties 4–6)", body: "Funnel gusts and narrow gates. Turn discipline and gust correction; bring FALCON speed or MULE shell." },
  { section: "REGIONS", title: "Highlands (Sorties 7–9)", body: "Headwind aloft, downdraughts off the ridges, a cloud shelf. Climb and fuel budgeting — ALBATROSS country." },
  { section: "REGIONS", title: "Stormwall (Sorties 10–12)", body: "A standing front, shifting wind, hull drain inside it. Cross slow to starve it or fast to escape it; mid-speed is worst." },
  { section: "PROGRESSION", title: "Stars and Unlocks", body: "One star for landing, two for beating par, three for hull discipline. Clearing regions unlocks aircraft; finishing sortie 12 earns the STORMBIRD." },
  { section: "PROGRESSION", title: "The Upgrade Draft", body: "Win a sortie, draft 1 of 3 from the 18-upgrade pool (8 common, 6 rare, 4 epic). Upgrades change decisions — pacing, exposure, landing risk — not just numbers." },
];
function howToFly() {
  return [
    "W/S — throttle up / down        SHIFT — full throttle (feeds the storm, +18% fuel)",
    "A/D — bank left / right          ↑/↓ — climb / descend",
    "SPACE — drop crate · take photo  R — retry sortie     ENTER — confirm",
    "Thread rings, finish the mission, land at 65 KT or under. Below 110 KT the storm starves.",
  ];
}
function codexPage(index) {
  return CODEX_14[((index % CODEX_14.length) + CODEX_14.length) % CODEX_14.length];
}
