# Single Cycles — interactive article

A scroll- and arrow-key-driven explainer: how often does a scrambled Rubik's Cube need no cycle break in a blindfolded (Old Pochmann) edge solve? It began as a rebuild of the user's site article (`components/Articles/ArticleOne.jsx`) and has since diverged a lot (it now leads with the corrected "cuber's" answer). Not ported back to the React site.

- **Live pages:** the site, at `/slop/play/single-cycles.html` (opened from the Slop Zone; it's live once committed to master), and https://claude.ai/artifact/5Lin65kjYuha9nyuLvbxs8 (private Artifact owned by the user, republished on 2026-11-25, version 39, with `capabilities: {}`).
- **Source of truth:** `public/slop/play/single-cycles.html` (one file: CSS, markup, inline JS; three.js r128 from cdnjs). No build step. It lived in `~/Desktop/Coding/AIrticles/single-cycles` until 2026-11-24. The file starts at `<title>`; browsers and the Artifact host wrap it in the doctype/head skeleton. This folder holds its notes and tools; run the tools from here.

## Publishing (read this first)

1. Only publish when the user asks. The live page has no editor, so there's nothing to fold in from it.
2. The site: commit `public/slop/play/single-cycles.html`. The Artifact: the page links `/slop/slop.js`, which an Artifact doesn't have, so publish a copy with the code inlined (`python3 ../page.py single-cycles > shots/publish.html`), with `url` set to the live link and `capabilities: {}`. Publishing without `url` creates a new, separate artifact. Don't.
3. **"(del)" (the user's standing convention):** any text in the `#slop-text` block that contains "(del)" means delete that element from the page, and treat any words after "(del)" as an instruction to carry out. Check for them before each publish. Delete the elements and their block entries, do what the words say, and tell the user what each one was and what was done.

## Before editing

- [Files, math, slides and animation](architecture.md) explains how [the article](../../public/slop/play/single-cycles.html) works. Check the math before changing any numbers and run `python3 tools/check_math.py` afterward. Move between cube states with real face turns or a fade. Never fly pieces between states.
- Read the [shared article rules](../CLAUDE.md) and [text and authorship notes](authorship.md) before editing words. Preserve the user’s wording and approvals (`me` and `ok`). Keep the existing handling of formulas, labels and text that reveals a build.
- Follow the [testing instructions](testing.md). Use `tools/drive.py` to check end states and `tools/stress.py` for rapid reversals. Check motion in Brave with WebGL enabled. Simulated frames cover the logic only. Check keyboard, touch and narrow layouts.

## The user's preferences (keep these)

- American spelling everywhere (center, color, gray, traveled, memorize).
- Smooth, deliberate animation; no jump cuts, no pieces passing through the cube, nothing cut off. No flying pieces between cube states (see above). Cube motion between slides is real face turns or a fade.
- One press = one stage action; stage animation and text scroll start together. Text glides are slow and sine-eased. Only the current card is visible.
- UI (labels, tags, glows) clears before a cube turn sequence between slides and returns after.
- Slides' cube turns are evenly timed (no fast middle); the front page keeps its fast-middle rhythm and its own speed.
- Don't rotate the whole cube between slides. Shared view `V_HOME` for "The Cube"/"Names".
- UR (buffer) is marked by a yellow glow outline on the slot (cube) / ring round the node, from "The buffer" on. Outlines (buffer and tracked pieces) show dashed where a face is turned away, i.e. through the cube.
- Color-coded slot labels (`slotName`: UL = white U, orange L; white/yellow letters get a thin dark outline for the light stage) appear only on the front page's ring, which labels all 12 slots. The user removed them from cube views; other labels stay plain.
- Highlights never overlap: the pink tracked outline fades out as its piece reaches UR (where the yellow buffer outline is) and back in as it leaves.
- The user tried a slow `U'` with a rising camera on "The Cube" b1 and asked to revert it: b1 is the near-three yellow edge outlines, no turn, no camera move.
- Card text for a later build: `data-from="b"` on the element fades it in at that build (`pieces.p3`).
- The user tried a camera that followed the setup turns and asked to undo it: keep the view still on "One swap, up close". "The Cube" b0 outlines one center (pink), edge (yellow, the buffer's) and corner (blue) (`marks`, `PIECE`); the words centers/edges/corners in its first paragraph take those colors (`markChips`, `.kw`; the Slop-o-meter's colors win while on, the user's call). Hovering one of those words, or a piece on the cube (`cubeKind`, raycast; a drag keeps the kind it started on until it ends), outlines every piece of that kind and hides the other kinds' outlines and tags. b1: `slotMark: 'near3'` (follows dragging).
- Dimmed pieces are a flat gray (`DIM_GRAY`), like the corners; centers never dim.
- Highlights take their cycle's colour (orange for the second cycle; orange on "a wrinkle").
- Arrowheads mid-line, kept off crossings; ring arrows smooth.
- Every time cycles are drawn on the ring they're traced from a node (UR if in the cycle).
- Arrows point from a piece to its home everywhere, the scramble included. Cycles *split* and *join*; "break" is kept for the solver's cycle break (itself a swap that joins two cycles).
- The single-cycle example shouldn't look too clean, but no central pile-up.
- Say explicitly that sorting by cycle length is a choice and is what makes counting easy.
- Lead with the real (cuber's) answer; the "first attempt" numbers are framed as the user's original mistake. Front page shows only 22.65% / 13.74%.
- √e uses `mpadded height="0.7em"` inside `msqrt` and `math.sq` (Chrome spacing).

## Open threads

- Not ported to the React site. Real-device mobile and real-browser smoothness are only checked by the user, not headless.
