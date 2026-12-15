# When the Mountain Calls: The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Collapse-body/when-the-mountain-calls-ascii/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Collapse-body/when-the-mountain-calls-ascii/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike. One `@` adventurer crosses a seeded
mountain pass of **nine connected regions**, one keyboard turn at a time. Each
seed sets a single quest — recover the Sun Relic, break the Pass Curse, or drive
out the Pass Beast. A true clue cairn points the way, the gear you find gets you
past the danger, and the pass is **changed when you turn back through it**:
bridges washed out, streams flooded, pines burned to ash, wolves denning in
regions you cleared. Death ends the run.

## The tactical choice

Ordinary encounters are the game. When a foe blocks you it shows its **intent**
("Club swing for 3 if it lands") and you pick one of four tradeoffs, costs
spelled out:

1. **Strike** — damage now, then the intent lands. High scree `^` gives +1
   strike but leaves you exposed; a stream `~` ruins your footing.
2. **Use gear** — the bell routs beasts, the lantern blinds, boots kick foes
   down scree, oil burns, rope snares. The right gear ends a fight unwounded;
   the wrong loadout leaves this option locked.
3. **Bargain** — pay salt `$` or a herb `+`; the foe leaves and often drops a
   gift. Keeps every HP, spends your supplies.
4. **Retreat** — give up ground; take a wound unless you wear iron-shod boots.

Terrain, gear and supplies change which answer is right — never a hidden dice roll.

## How to play

Open `game/index.html` in a desktop browser (offline, no network), or run
`node serve.ts` and open http://localhost:8080.

- Move: arrow keys / WASD / vi-keys (one turn per press)
- Encounter choices: `1` strike, `2` gear, `3` bargain, `4` retreat
- `H` eat a herb (heal 4) · `.` wait · `R` restart seed · `N` new seed
- `?seed=97` in the URL replays the same mountain, quest and clue
- Cross east through `>` gates to Region 9, settle the quest, then walk home
  west to Region 1 through the changed pass

The side panel always names the seed, region (1–9), quest, true clue, HP and
gear, so the map and the goal read at a glance.

## Source layout

- `game/src/rng.js` — seeded randomness and seed labels
- `game/src/config.js` — board, palette, glyph legend
- `game/src/world.js` — nine-region pass, quest/clue/gear placement, return changes
- `game/src/encounters.js` — foe intents and the four-choice resolution
- `game/src/render.js` — ASCII map, panel, encounter box, overlays
- `game/src/input.js` — keyboard mapping
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=…`)
- `game/src/main.js` — turn rules, movement, gates, quest settlement
- `main.ts` / `serve.ts` — Make.fun hand-in (dossier) and local static server

## Credits

Art: original ASCII glyphs drawn in code; no external assets, fonts or libraries.
Code is MIT licensed (see `LICENSE`).
