# Sky Rush 60

**A 60-second reflex mini game built for event booths.** One screen, one minute,
zero tutorial: tap the sky orbs, chain combos, catch the gold, dodge the glitches.

![Sky Rush 60 start screen](start.png)

## Why it fits a booth

- **Instant to understand** — the start screen teaches the whole game in three lines;
  a passer-by can be playing within five seconds of touching the screen.
- **Exactly one minute per player** — a 60-second clock with a visible time bar keeps
  the queue moving and makes scores comparable between players.
- **Escalating pressure** — every 15 seconds orbs spawn faster, live shorter, and
  glitches appear more often, so the last quarter feels like a final round.
- **Big, readable feedback** — score / time / combo HUD, floating points, particle
  bursts, synthesized sound effects, and a rank + stats card at the end
  (Sky Rookie → Sky Champion) that players want to beat.
- **Runs anywhere** — pure HTML/CSS/JavaScript, no build step, no dependencies,
  no network needed. Mouse, touch, and stylus all work; the booth best score is
  kept on the device.

## How to play

| Orb | Effect |
| --- | --- |
| Sky orb (blue ring) | +10 points. Consecutive hits build a combo multiplier up to ×5. |
| Gold orb (star) | +50 points and +2 seconds. Small and short-lived. |
| Glitch (red shard) | −25 points and your combo resets. Don't touch it. |

Missing a tap also breaks your combo, so accuracy beats wild tapping.
Orbs show a shrinking ring so you can see how long each one will last.

## Run it

Open `index.html` in any modern browser — that's it. Or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

Hands-free preview for booth staff / judges: open `index.html?demo=1` and an
auto-player will demonstrate a full game.

## Built with

- HTML5 Canvas + vanilla JavaScript (`game.js`), CSS (`styles.css`)
- All artwork is drawn in code; all sound is synthesized with WebAudio.
  No third-party assets, logos, fonts, or music.
- JetBrains tooling: see [AI_SHOWCASE.md](AI_SHOWCASE.md).

## License

MIT — see [LICENSE](LICENSE).
