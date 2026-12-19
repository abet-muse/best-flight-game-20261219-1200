[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200) [![rank](https://make.fun/badge/best-flight-game-20261219-1200/abet-muse/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200) [![reward](https://make.fun/badge/best-flight-game-20261219-1200/abet-muse/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

# WAKE STORM

12 sorties · 5 aircraft · 4 regions · your wake hunts you

Every ring you thread feeds the storm growing in your wake. Full throttle
feeds it faster (and burns +18% fuel); flying below 110 KT starves it;
landing on the strip ends it outright. **Every ring feeds the storm.
Slow down to starve it — land to end it.**

- **Campaign ladder**: 12 sorties across Coast, Canyon, Highlands and
  Stormwall, each region teaching one discipline — throttle and turn,
  gate timing, fuel budgeting, storm starvation. Stars for landing,
  beating par, and hull discipline; wrecks stay marked on the chart.
- **Six mission types**: ring race, cargo drop (weight raises burn and
  stall), photo pass (altitude band), canyon gates (timer), wounded
  return (50% hull, rough engine), stormwall crossing (hull drains
  inside the front). Every sortie ends by landing; the goal changes.
- **Hangar**: 5 aircraft with real trade-offs — KESTREL trainer,
  ALBATROSS long-fuel glider, FALCON fast and thirsty, MULE cargo shell,
  STORMBIRD earned by clearing the campaign.
- **18 upgrades**, drafted 1-of-3 after every win: aux tanks and storm
  baffles, wake sails that make slow rings cheap, a storm anchor that
  moves the starvation line to 130 KT, a ring drinker that trades storm
  feed for fuel. Upgrades change decisions, not just numbers.
- **Instruments that matter**: ALT · SPD · HDG · RINGS, fuel and hull
  gauges, flight log, chart with your wreck marks, and a storm warning
  bar with level, trend and ETA. Quick sortie, codex (14 entries) and
  how-to-fly round out the title screen.

## How to fly

| Key | Action |
|---|---|
| W / S | throttle up / down |
| A / D (or ← / →) | bank and turn |
| ↑ / ↓ | climb / descend |
| SHIFT | full throttle (feeds the storm, +18% fuel) |
| SPACE | drop crate · take photo |
| R | retry sortie |
| ENTER | confirm |
| Mouse | menus, ladder nodes, upgrade cards, RETRY |

Thread the objectives, then slow to 65 KT or under, flat and aligned,
and land. Below stall speed the nose drops — lower it, gain speed,
then climb. If the storm reaches Lv4 the ETA counts down; if it catches
you, the wreck is marked on the chart and stays there.

## Run locally

Open `game/index.html` in a desktop browser (plain static files, no
network, no build step). Deterministic screenshot states:
`game/index.html?shot=cover&seed=7` (also `title`, `win`, `lose`).

Hand in with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes
`out/dossier.json` for the judge.
