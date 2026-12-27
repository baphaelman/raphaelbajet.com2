# Single Cycles · How the article works

[Back to the article guide](CLAUDE.md)

## Files

| Path | What |
|---|---|
| `../../public/slop/play/single-cycles.html` | The whole page. |
| `tools/render.sh` | (renders a copy with slop-editor inlined from `node_modules`, via `../page.py`) Headless Brave screenshot of any scene/build at any moment + script-error check. |
| `tools/stress.py` | Random ←/→ presses over a run of stops (via `drive.py`), checks edges, corners, no flying. |
| `tools/drive.py` | Runs the frame loop synchronously in simulated time and reports the end state (cube pose vs a target, corners, leftover turns, any "flying" fallback). Use it to test animations headless can't finish. |
| `tools/edge_search.py` | Edge-only face-turn search (numpy meet-in-the-middle) used to find the scramble sequences. |
| `tools/check_math.py` | Exact fractions + Monte Carlo for the four numbers. |
| `shots/` | Scratch render output (safe to delete by hand). |

## The math (don't change numbers without re-running `check_math.py`)

Edges only: 12! permutations × 2^11 flip patterns, uniform (corners absorb parity).

| | Question | Exact | ≈ |
|---|---|---|---|
| The answer | buffer (UR) cycle covers every misplaced edge, solved cube excluded = no cycle break | 9864101/43545600 | 22.65% ≈ e/12 |
| The answer | same, and no flipped edge outside it = no break, no flip algorithm | 2042156287/14863564800 | 13.74% ≈ √e/12 |
| First attempt | one cycle anywhere, ignoring flips, solved cube counted | 103447/414720 | 24.94% |
| First attempt | same, counting flips | 4279796117/29727129600 | 14.40% |

The page teaches: the buffer's cycle length is uniform on 1..12 (telescoping "moves on / back to UR" table), and the single-cycle term 1/(k·(12−k)!) (×1/2^(12−k) with flips). The "first attempt" numbers are framed as the user's original, mistaken question (a cycle anywhere), which Claude corrected while building the page.

## Story and slides (19 steps, 4 chapters)

`CHAPTERS` (pills under the progress bar) → first scene of each:
1. **Blindfolded Rubik's Cubing** — `hero` (front page), `pieces` ("The Cube"; b0 outlines a center, edge and corner in their colors, hover for every piece of a kind; b1 outlines the three edge slots nearest the camera in yellow), `homes` (outlines `UF` and `DR` in pink, `NAMES_MARK`, and its `UF`/`DR` chips take the same pink), `scramble` ("Scrambling": `R` on the cube, its arrows drawing out with the turn (`drawTurn`, `turnD`)), `flatten` ("Flatten it", opening with the user's justification: the cube shrinks to the top-left corner and each slot's node peels off it onto the ring, which is the main picture from here (`split` + `peel`; `peeling` switches `splitGeo` to the corner layout)), `chain` ("Turn by turn": 7 builds, one per remaining turn of `DEMO_MOVES` (`SC_AT`; `U' L` share one; the search's `F2` is played as `F F` so each turn is one 4-cycle); every turn, both ways, is carried on the ring (`makeRingTurns` → `carryPlan` + `drawCarry`, from the user's sketch, 2026-11-28): the old cycles stay, the turn's 4-cycle is previewed as dashed tracks with no arrowheads (dashes moving the way the pieces will go), the cube holds meanwhile, then the four pieces lift and travel along the tracks in step with the cube turn (`trackMove`), each dragging its arrow home (homes never move, so only those tails move; joins and splits just happen), then the arrows take their new cycles' colors. A jump over several builds plays at twice the speed, no preview hold, recoloring as the pieces move. The shadow/gray-turn version (`SHADOW_LEAD`, `moveArr`, `first`) was replaced. The cycles go 4 → 7 → 5+2 → 9 → 6+5 (split) → 9 (joined) → 6+5 → 9 → 4+3; the buffer's cycle stays blue, a split-off cycle is orange), `buffer`, `tperm` ("One swap, up close": the real first swap UR ↔ DF, 3 builds: corners color in + setup `D' L2` / T-perm / setup undone), `swaps` (picks up at `SWAPS[1]`, 2 builds: FL, UB), `closed`, `break`. (`rewind`, which proved every scramble is a set of cycles by rewinding the solve, was cut on 2026-11-25: "Scrambling" now shows it forwards.)
2. **The Question** — `ring` ("Back to the ring": flattening is introduced on "Flatten it"; this one fades from the solved cube to `DEMO` as a ring, with the question in a box at the bottom; b1 shows the 8-edge single cycle), `flips` ("First, a wrinkle").
3. **The Answer** — `uniform` ("The buffer's cycle": arrow fan + 1/12 table + live histogram strip, 4 builds), `cuber` ("The answers", ring steps through buffer-cycle lengths).
4. **My First Attempt** — `attempt` (single cycle that skips UR), `count`, `term` ("First answer"), `flipcount`, `full`, `lab` (live simulation of all four), then the `#after` section (tables).

Slide titles in the text above are the code's scene names and older titles. The user retitled some slides ("The Cube", "Names", "Scrambling"), and the block has the current ones.

## Architecture

**Layout.** Text cards (`.step > .card`) left; sticky `.stage` right (on top, 50vh, on phones ≤900px). Stage layers toggled by `.on`: `L-cube` (WebGL canvas + SVG overlay `#ov`), `L-chart`, `L-cancel` (fan + table + histogram strip), `L-lab`. Only the current step's card is visible (`.step.cur .card`). Build pips are bottom-centre (`#pipbar`); slide number + chapters top. The page scroll bar is hidden on purpose.

**Slides.** `S[scene] = {n, f(build, elapsedSec) → spec}`; defaults in `DEF`. Spec fields: `layer`, `state`, `morph` (0 cube → 1 ring), `view {rx, ry}`, `spin`, `labels`, `glow` (+`glowCol`), `focus`, `arrows` (`true` | `'buffer'` | pairs), `tags`, `caption`, `via: 'swaps'`, `chartMode`, `tri`, `poses`, `buf` (UR marker), `slotMark` (names or `'near3'`), `cornerCol`/`cornerSet` (T-perm slide), `fly` (in-place flips), `split`/`tally`/`dimHome`/`heroDone` (front page), `fan` (uniform), `marks` (colored outlines: `{edge}` follows a piece, `{cell: [x, y, z]}` stays put), `track` (pieces marked wherever they go, even mid-turn: a pink outline of the piece's own faces, drawn like the buffer's yellow slot outline (`drawQuads`/`pieceQuads`); `PARTNER`, the edge that starts in DF, on buffer/tperm/swaps). `cornerCol` is 0/1 or a list of corner indices (`TP_CORNERS`: only the two corners the T-perm swaps are colored).

**Edge state.** `{p, fl}` by slot in ring order `POS = UR, UF, UL, UB, FR, FL, BL, BR, DR, DF, DL, DB` (0 = buffer). `p[i]` = home of the piece in slot i; arrows `i → p[i]`. Named states: `SOLVED`, `DEMO` (UR→DF→FL→UB + UF→DR→BR; the second cycle chosen to project cleanly on the cube), `SWAPS`, `BREAK`, `ONE8`, `F1`, `F2`, `TRI`, `CYC4`, `CUB`, `SKIP5`, `OP_SET`, `OP_TP`.

**Cube transitions — no flying pieces.** A change of `spec.state` on the visible cube is exactly one of:
- **Face turns** (`TURNS[key(A)+'>'+key(B)] = {path, from, to}`, `makePath`, `pathSteps`): real layer turns; edges rotate with the layer, corners/centres (`cubies`) follow via `turnNow` and are committed per turn. Paths play either way from any fractional position; pressing ←/→ mid-way reverses or continues from exactly where the cube is; a target off the path but reachable from its end finishes the current turn and plays one merged, reversible path (`pathSegment`). Paths: `OP_PATH`, one line for the opening slides: solved → `DEMO` (`R F2 D L' R' U' L D'`, from `tools/edge_search.py`) → `OP_SET` (setup `D' L2`, DF's edge to UL) → `OP_TP` (T-perm) → `SWAPS[1]` (setup undone = the Old Pochmann swap UR ↔ DF). `OP_AT` holds those five indices; every pair is in `TURNS`, so any target among them is reached by turning along the one path (DEMO→OP_SET has `lead: 0.9` s so the corners color in first). The page warns in the console if the path misses or revisits one of the five states. Plus the front page's scramble chain.
- **Queue, never fly.** If something is playing that can't be turned around onto the new target, `startTransition` sets `pend` to a route (`route()`: BFS over `PATHS` + `TURNS`) and the frame loop plays those hops when the animation lands. Swap steps are never appended to a face-turn animation (that used to crash reversing). The flying fallback (`fly: true` step) is only for unrelated states; `drive.py` counts it as `flyFrames`.
- **Old Pochmann swap demos** (`PATHS`, `via: 'swaps'`): swaps/closed/break; pieces swap directly (`interp`). Checked before face turns.
- **In-place flip** (`fly: true`, flips slide) or **pose demo** (`poses`, flipcount).
- Otherwise a **fade** (`xf`): fade out, snap, fade in. Also used for cube↔ring changes that alter the state.
Corners move physically and are only reset on a snap: `setCubies(spec.cornerSet)` takes the move list from solved (`opCorners(i)` = `OP_PATH` up to `OP_AT[i]`; set on scramble (`OP_MOVES` up to `SC_AT[b]`), buffer, tperm, swaps, closed, break so a fade lands them where the turns would have).

**Turn timing — two standard speeds** (`turnTiming`): `kind: 'scramble'` (front page: 0.05 s/turn, slower ends ×1.5, fast middle ×0.5, smooth easing; `RV`) and `kind: 'present'` (every face-turn sequence in the slides: `PRES` × 0.05 s per turn, **evenly timed**, smooth easing). Every new cube sequence in a slide must use `'present'`. Speeds (the user's pick): `PRES = 8` for slides, `PRES_TP = 3` for the T-perm's 14 moves only, `PRES_SC = 12` for the scramble's first turn (`R`, "Scrambling") (per-move `path.mul`). "Turn by turn"'s turns take `CARRY.turn` seconds (default 1.2) there, via a copy of `OP_PATH` in `carryPlan`; anywhere else (e.g. a jump from "The Cube" to "The buffer") they keep `PRES_SC`.
**Tune panel** (`#tune`, bottom-left of the stage on "Turn by turn"; only on localhost / 127.0.0.1 or with `?tune`, so readers never see it): a slider for `CARRY.turn` (cube and ring), the recolor mode (`CARRY.mode`: `trace` = every new cycle traced from its first slot, the new color running along each arrow with a bright tip and ripples; `changed` = only cycles with an arrow whose color changes; `shift` = arrows change hue in place, `color-mix` in oklch, no trace), and "replay this turn" (`replayReq`; picking a mode replays too). Kept per browser in localStorage `sc-carry`. Once the user picks, bake the values in as defaults and consider dropping the panel. The scramble's checkpoints (`SC_AT`) are in `TURNS` with `OP_AT` (`OP_STOPS`). Before a slide's turn sequence starts there's a `UI_CLEAR` (0.3 s) hold, and while it turns the overlay's labels/tags/glows are hidden (`turning` in the frame loop); arrows reappear when the pieces land.

**Ring (flattened view).** Same state drawn as 12 nodes (piece colours) with arrows. Ring state changes are choreographed by `makeRingAnim` (old arrows retract, pieces travel straight across lifted with a shadow (`ringMove`), then each cycle is traced arrow by arrow from its first slot, UR if in it, with ripples). Ring arrows are smooth quadratic bends; arrowheads sit near the middle but move off crossings (`arrowGeo`). A glow takes its cycle's colour.

**Front page (`hero`).** `split`: cube one side, ring beside/below (`splitGeo`, `applySplit` via `camera.setViewOffset`). Starts solved for `HERO_DELAY` s each visit, then each scramble is 18 random face turns on top of the last (fresh `Math.random` chain per visit, `newHeroChain`). The ring doesn't follow each turn: `makeRingSpread` moves every piece once over the scramble's duration, then traces cycles. Only the ring shows arrows. Home edges dim (`dimHome`) once settled. Running tally (`TALLY`, localStorage `sc-tally`, per browser, persists across visits) as one bar split by 1/2/3/4+ cycles, plus "no cycle break" vs exact 22.65%. Spins slowly horizontally (`spin: true`). The only other self-moving view is "The buffer", which tilts slowly up/down (16 s); all other slides hold still unless dragged.

**Navigation.** `stops` = every (step, build) + the after section. ←/→ (↑/↓, Space, PageUp/Down, stage keycaps, progress segments, chapter pills) glide-scroll (sine ease); the stage switches to the target stop at once so animation and text move together. Back-run: the first ← steps one build back; consecutive ← jump to the previous slide's last build. Wheel/touch cancels a glide.
