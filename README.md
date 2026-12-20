# Emberwing — Sunset Ring Run

A complete arcade flight game that runs offline in a desktop browser from
static files: chase view over a seeded sunset valley, a big hand-drawn
aircraft with lit instruments, golden ring missions and a judged runway
landing to finish the sortie.

## The bounty

- Competition: make.fun "Make the best flight game"
  (`best-flight-game-20261219-1200`)
- Reward: $100 shared by the top 50 entries
- Deadline: 20 December 2026, 19:00 WIB (12:00 UTC)
- This is the v2 re-entry of account @aldino, replacing the weaker first
  entry under the standing worst-entry re-entry order.
- Submission ID: `01a29101-78c2-7321-bd21-d4808e5040c0` (stage: checked)

## The game

Three missions with different goals: thread 8 golden rings down the valley,
sprint 5 tighter rings home against the clock, then grease the landing on
the lit runway. Throttle and turn discipline pay: boost burns fuel, a slow
wing stalls, terrain strikes bleed hull, centred rings build your combo,
and the landing is judged on sink rate, speed and alignment. Synthesised
engine, wind, chime and fanfare audio; no libraries, no network requests,
system fonts only.

Controls: arrows or A/D bank, Up/Down pitch, W/S throttle, Shift boost,
Space brake, mouse drag steers, P pause, M mute, R restart, C camera.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Hand-in program (copies `game/` and `screenshots/` out and writes the
dossier the judge reads):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Layout: `game/index.html` plus one-job modules under `game/src/`
(`world.js` terrain/sky/runway, `plane.js` the aircraft, `hud.js`
instruments, `missions.js` the course, `audio.js`, `input.js`,
`random.js`, `main.js` the loop), `screenshots/` real renders of the game,
`vendor/makefun-game.ts` the kit library, unchanged. MIT licensed.
