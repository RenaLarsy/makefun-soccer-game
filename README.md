# Derby Under Lights

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/RenaLarsy/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/RenaLarsy/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side soccer game played under the floodlights: Ember City vs Harbor Rovers, a full 90-minute derby in two real minutes. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests, standard library only.

## How to play

- **Move** — WASD or arrow keys
- **Sprint** — hold Shift (drains stamina; tired legs are slower)
- **Pass** — Space passes to the best team-mate; click the pitch to play a through-ball there
- **Shoot** — hold X to charge, release to strike (a charged shot rises)
- **Switch player** — click a team-mate; control also passes to whoever is nearest the ball
- **Pause** — P · **Mute** — M · **Restart** — R at full time

## What is in the game

- A marked pitch with penalty boxes, centre circle, corner arcs and two goals with netting
- Two teams of five with readable kits, a goalkeeper on each side, and a ball that rolls, rises on shots, and leaves a trail at speed
- Passing, pressing, tackling, stamina, throw-ins, corners, goal kicks, half-time (teams swap ends) and a full-time result
- A scoreboard with the score, the match clock and the half; a crowd in the stands that jumps and cheers when the ball crosses the line, with confetti and a whistle
- Synthesised sound only (WebAudio): kicks, whistles and crowd noise — no audio files

## Layout

- `game/index.html` — the page; `game/src/` holds one file per job: `config.js` (numbers), `random.js` (seeded RNG), `audio.js` (synth), `input.js` (keyboard/mouse), `ball.js` (physics), `players.js` (movement, stamina, AI), `match.js` (clock, score, restarts), `render.js` (everything drawn), `main.js` (loop and screenshot scenes)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code: kickoff, open play, a goal, and full time
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=b8gkzp92&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
