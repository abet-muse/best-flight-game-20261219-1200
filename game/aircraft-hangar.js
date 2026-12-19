// WAKE STORM — hangar: 5 aircraft with real trade-offs, 18 upgrades drafted 1-of-3 after a win.
// No airframe is strictly best: speed, tank, shell, turn and cargo pull against each other.
"use strict";
const AIRCRAFT_5 = [
  { id: "kestrel",   name: "KESTREL",   role: "trainer · forgiving",   topKt: 150, stallKt: 55, fuel: 100, hull: 100, turn: 28, burn: 9,  cargo: 120, stormResist: 0,    color: "#57d9a3", unlockAt: 1,  note: "Forgiving stall and turn; the baseline every card is read against." },
  { id: "albatross", name: "ALBATROSS", role: "long fuel · glider",    topKt: 145, stallKt: 52, fuel: 160, hull: 95,  turn: 22, burn: 8,  cargo: 100, stormResist: 0.05, color: "#7fd4ff", unlockAt: 4,  note: "Huge tank, best glide — starve the storm slow and far. Sluggish in canyons." },
  { id: "falcon",    name: "FALCON",    role: "fast · thirsty",        topKt: 210, stallKt: 72, fuel: 85,  hull: 80,  turn: 36, burn: 14, cargo: 40,  stormResist: 0,    color: "#ffb454", unlockAt: 5,  note: "Fastest through gates and the wall; full throttle feeds the storm and empties the tank." },
  { id: "mule",      name: "MULE",      role: "cargo · tough shell",   topKt: 130, stallKt: 60, fuel: 120, hull: 150, turn: 20, burn: 11, cargo: 400, stormResist: 0.15, color: "#e8d44d", unlockAt: 6,  note: "Hauls heavy crates without the burn penalty biting; shrugs off storm and hard landings." },
  { id: "stormbird", name: "STORMBIRD", role: "unlock: sortie 12",     topKt: 185, stallKt: 58, fuel: 130, hull: 115, turn: 32, burn: 10, cargo: 150, stormResist: 0.25, color: "#ff6b5e", unlockAt: 13, note: "Near-Falcon speed with real storm resistance — earned by clearing the campaign." },
];
const UPGRADES_18 = [
  { id: "u01", label: "+20 FUEL",      name: "Aux Tank",         rarity: "common", desc: "+20 fuel capacity. Take the long ring line.",        apply: (m) => { m.fuelBonus += 20; } },
  { id: "u02", label: "LEAN MIXTURE",  name: "Lean Mixture",     rarity: "common", desc: "Cruise burn −12%. Bursts still cost full price.",    apply: (m) => { m.cruiseBurnMul *= 0.88; } },
  { id: "u03", label: "STORM BAFFLE",  name: "Storm Baffles",    rarity: "common", desc: "Storm hull drain −25%. Crossing beats detouring.",   apply: (m) => { m.stormDrainMul *= 0.75; } },
  { id: "u04", label: "+20 HULL",      name: "Reinforced Skin",  rarity: "common", desc: "+20 hull. One extra scrape stays survivable.",       apply: (m) => { m.hullBonus += 20; } },
  { id: "u05", label: "WIDER WING",    name: "Wider Wing",       rarity: "common", desc: "Stall −8 KT, top speed −5 KT. Slow gets safer.",     apply: (m) => { m.stallDelta -= 8; m.topDelta -= 5; } },
  { id: "u06", label: "TURBOCHARGER",  name: "Turbocharger",     rarity: "common", desc: "Climb +25%, burn +5%. Go over ridges, pay in fuel.", apply: (m) => { m.climbMul *= 1.25; m.burnMul *= 1.05; } },
  { id: "u07", label: "GLIDER TIPS",   name: "Glider Tips",      rarity: "common", desc: "Engine-out glide stretches. Dry is a problem, not death.", apply: (m) => { m.glideMul *= 1.35; } },
  { id: "u08", label: "CARGO NETS",    name: "Cargo Nets",       rarity: "common", desc: "Cargo burn penalty −40%. Haul both crates at once.", apply: (m) => { m.cargoPenaltyMul *= 0.6; } },
  { id: "u09", label: "WAKE SAILS",    name: "Wake Sails",       rarity: "rare",   desc: "Rings cleared below 130 KT feed the storm −35%.",    apply: (m) => { m.slowRingFeedMul *= 0.65; } },
  { id: "u10", label: "RACING PROP",   name: "Racing Prop",      rarity: "rare",   desc: "Top speed +20 KT; full-throttle burn +10%.",         apply: (m) => { m.topDelta += 20; m.fullBurnMul *= 1.1; } },
  { id: "u11", label: "FEATHER GEAR",  name: "Feather Gear",     rarity: "rare",   desc: "Hard-landing hull damage −60%. Fast arrivals stop gambling.", apply: (m) => { m.hardLandingMul *= 0.4; } },
  { id: "u12", label: "PHOTO RIG",     name: "Photo Rig",        rarity: "rare",   desc: "Photo altitude band 40% wider.",                     apply: (m) => { m.photoBandMul *= 1.4; } },
  { id: "u13", label: "SLIPSTREAM FINS", name: "Slipstream Fins", rarity: "rare",  desc: "Turn rate +30% above 140 KT. Fast lines hold.",      apply: (m) => { m.fastTurnMul *= 1.3; } },
  { id: "u14", label: "RESERVE BLADDER", name: "Reserve Bladder", rarity: "rare",  desc: "At 0 fuel, +15 once — and the storm gains a level.", apply: (m) => { m.reserveFuel += 15; } },
  { id: "u15", label: "STORM ANCHOR",  name: "Storm Anchor",     rarity: "epic",   desc: "Storm starves below 130 KT instead of 110. Pacing flips.", apply: (m) => { m.starveKt = 130; } },
  { id: "u16", label: "RING DRINKER",  name: "Ring Drinker",     rarity: "epic",   desc: "Every ring +4 fuel, storm feed +50%. Greed vs survival.", apply: (m) => { m.ringFuel += 4; m.ringFeedMul *= 1.5; } },
  { id: "u17", label: "IRON MULE FRAME", name: "Iron Mule Frame", rarity: "epic",  desc: "+40 hull, cargo penalty gone, top speed −10 KT.",    apply: (m) => { m.hullBonus += 40; m.cargoPenaltyMul = 0; m.topDelta -= 10; } },
  { id: "u18", label: "DEAD-STICK MASTER", name: "Dead-Stick Master", rarity: "epic", desc: "Throttle cut: storm shrinks 2×, glide way up.",   apply: (m) => { m.deadStick = true; m.glideMul *= 1.5; } },
];
function aircraftById(id) { return AIRCRAFT_5.find((a) => a.id === id) || AIRCRAFT_5[0]; }
function aircraftUnlocked(progress, plane) {
  return progress.cleared && plane.id === "stormbird" ? true : progress.unlocked >= plane.unlockAt;
}
function baseModifiers() {
  return {
    fuelBonus: 0, hullBonus: 0, topDelta: 0, stallDelta: 0,
    burnMul: 1, cruiseBurnMul: 1, fullBurnMul: 1, climbMul: 1, glideMul: 1,
    stormDrainMul: 1, cargoPenaltyMul: 1, slowRingFeedMul: 1, ringFeedMul: 1,
    hardLandingMul: 1, photoBandMul: 1, fastTurnMul: 1,
    reserveFuel: 0, ringFuel: 0, starveKt: 110, deadStick: false,
  };
}
function modifiersFromUpgrades(ownedIds) {
  const m = baseModifiers();
  for (const id of ownedIds) {
    const u = UPGRADES_18.find((x) => x.id === id);
    if (u) u.apply(m);
  }
  return m;
}
// Win-screen draft: 3 distinct upgrades, seeded so a screenshot state is stable.
function draftRewards(rng, ownedIds) {
  const pool = UPGRADES_18.filter((u) => !ownedIds.includes(u.id));
  const picks = [];
  const bag = pool.slice();
  while (picks.length < 3 && bag.length) {
    const i = Math.floor(rng() * bag.length);
    picks.push(bag.splice(i, 1)[0]);
  }
  while (picks.length < 3) picks.push(UPGRADES_18[picks.length]);
  return picks;
}
function chooseUpgrade(progress, upgradeId) {
  if (!progress.upgrades.includes(upgradeId)) progress.upgrades.push(upgradeId);
  saveProgress(progress);
  return modifiersFromUpgrades(progress.upgrades);
}
