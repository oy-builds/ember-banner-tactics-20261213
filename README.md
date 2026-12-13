[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/oy-builds/ember-banner-tactics-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/oy-builds/ember-banner-tactics-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# ⚑ Ember Banner Tactics

A complete, original turn-based tactics campaign that plays offline in a
desktop browser from static files — no build step, no network requests, no
libraries. Lead five banner-sworn fighters through three battles against
the ash-host, on maps that end.

![Cover: mid-battle at the Ember Ford](screenshots/1-cover.jpg)

## The campaign

1. **The Ember Ford** — ashwater splits the field; the road bridge is fast
   and exposed, the woods and ruins are your armour.
2. **The Ashen Orchard** — cinderwood rows break every sightline and ember
   vents scorch anyone who ends a turn on them.
3. **Bannerfall Keep** — ruin cover, archer hills, and a captain holding
   the Banner Stone at the gate.

Win a battle and the squad mends and marches on; lose the whole squad and
the banner falls. Every map is a rout: defeat the enemy force to end it.

## Your squad

| Unit | Role | Ability |
|---|---|---|
| **K** Banner Knight | armoured anchor, melee | **Shieldwall** — +3 DEF to self and adjacent allies |
| **R** Longbow Ranger | range 2–4 kiter | **Piercing Shot** — ignores cover and guard, range 2–5 |
| **M** Ember Mage | fragile artillery | **Ember Nova** — splash damage to every neighbour |
| **✚** Field Medic | healer with a sling | **Mend** — restore 10 HP within 3 tiles |
| **S** Spear Rider | fastest unit, move 7 | **Charge** — +5 damage and pushback after a 3+ tile approach |

The ash-host fields ash brutes, cinder archers, hex acolytes (they drain
life and wither your ATK), and ember raiders who circle wide for your
back line. Their AI scores every reachable tile for expected damage,
kills, its own cover, and a taste for soft targets — your medic and mage
are hunted first.

## Terrain is the second army

- **Cinderwood** — cost 2, +25 cover, −1 damage taken
- **Broken Ruin** — cost 2, +20 cover, −2 damage taken
- **Signal Hill** — cost 2, high ground: +1 range, +2 damage, +10 cover
- **Ember Vent** — burns for 3 at the end of your turn (bait brutes onto them)
- **Ashwater** — impassable; **Old Road** — fast and exposed
- **Banner Stone** — +10 cover, −1 damage for whoever holds it

Every strike previews its damage, hit chance, each named modifier, and
the counterattack before you commit — and the battle log explains every
miss ("31 vs 75% — Broken Ruin cover −20%"), so no roll is ever a mystery.
Defenders counterattack when you strike from inside their range.

## Controls

- **Click** a unit, then a blue tile to move (the number is terrain cost);
  red brackets mark strike targets; hover any enemy for the exact preview
- **1** attack · **2** ability · **U** undo move · **E** end turn ·
  **Tab** cycle units · **arrows/WASD + Enter** full keyboard play ·
  **R** restart battle · **Esc** cancel targeting
- Sound is synthesized in WebAudio; everything is drawn in canvas code

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server. Screenshots stage through
`?shot=cover|ability|enemy|victory` (see `shots.json`).

Hand-in program (Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` via the vendored `vendor/makefun-game.ts`.

## Source layout

- `game/src/config.js` — terrain, unit classes, the three encounters
- `game/src/state.js` — battle state, seeded RNG, phase upkeep
- `game/src/rules.js` — movement ranges, previews, combat, abilities, win/lose
- `game/src/ai.js` — ash-host planning (expected damage, kills, cover, soft targets)
- `game/src/render.js` — terrain, unit silhouettes, overlays, HUD, log
- `game/src/main.js` — input, buttons, turn sequencing, animation loop
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — staged screenshot scenes

## License

MIT — see [LICENSE](LICENSE).
