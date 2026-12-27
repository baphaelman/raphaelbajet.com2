# The Thin Forest

A scroll- and arrow-key-driven explainer, first written by an agent on 2026-11-28, rebuilt on 2026-11-30 from the user's brief: the article is about mathematics as a whole. Poincaré's "Mathematics is the art of giving the same name to different things" opens it. One thing is sought, and each zone gives it a new name, by substitution, until the last name (an irrational number) gives it away: √2, carried back to the forest.

One file, `public/slop/play/thin-forest.html`: CSS, markup and inline JS, no build step. One library: KaTeX (cdnjs), for math typed in the text, `$…$` inline and `$$…$$` on its own line (the user's call, 2026-12-03: Almost Every Direction's LaTeX showed raw). A MutationObserver typesets any slop text with a `$` once the editor has filled it, with the editor open too; a text goes back to its raw `$…$` while it's typed into (pointerdown or focus, with `slop-live`) and in the editor's Markdown view, and is typeset again on blur. It uses `katex.renderToString`, not `katex.render` or auto-render: the page has no doctype, so it's in quirks mode, where those refuse to run (2026-12-03).

## Before editing

Work in [the article](../../public/slop/play/thin-forest.html). Read the section for what you are changing.

- [Screens and explorations](screens.md) follows the question from a clear line of sight in the forest to a slope on the plane and an irrational number in math. Reveal √2 on the second step. The return journey has its own chain, from √2 to 54.7° north of east. The near misses tour pauses on leaving and resumes on return. See [exploration outlines](EXPLORATIONS.md) for the arguments.
- [Stage and motion](stage.md) covers the single canvas, the gaze and zoom, the readout and the transitions between zones. Keep the easing slow and the line, marks and readout in sync. Check motion in real time.
- [Text, layout and authorship](authorship.md) and the [shared article rules](../CLAUDE.md) govern edits. Preserve the author’s wording and approvals (`me` and `ok`). Check for pending edits before saving. Use [the layout page](layout/thin-forest-layout.html) for working together.
- Keep one “Looking for” box from the question through the chain. Each formulation fits on one line. The last step of a renaming shows the new formulation under the previous one. The hero and the screens after the chain have no box.

## Navigation

A card taller than the window (the coda's, on a short window): landing on a screen with steps already scrolls on until its foot is in view, as far as the screen's start allows (`fitTop()`, up to 60% at its start, 80% at its end), so a Further panel comes in where it stays (the user's call, 2026-12-03: the text moving up for it looked bad); its last step scrolls on only if it wasn't landed on that way.

Steps work as in Single Cycles (the user's call, 2026-12-02). → plays the screen's next step, or moves on to the next screen at its start, where everything plays as it did the first time. The first ← undoes one step. Every ← after that (`backRun`, until a →, a segment click, a wheel or a touch) goes back a whole screen, landing on its last step, all done (the renamed box, the coda's second beat, the tour's end). `go(i, end)` lands at 40% (start) or 60% (end) of the screen, both inside the band where scrolling leaves its steps alone (36%–64%). `navTo` is where a move under way is going: presses count from there, and the screen it lands on knows whether to arrive done. Scrolled to by hand, a screen arrives done if it's reached from below.

## Checks

`tools/render.sh STEP [W,H] [JS]` (from this folder): headless Brave screenshot of one screen into `shots/` (gitignored), plus a script-error check (an exploration's screen, e.g. `nmRecords`, opens with its `?x=`). Headless can't scroll, so it keeps only that screen's step, and it forces reduced motion so the gaze has finished turning. Headless windows are at least 500 px wide. Animations can't be judged there (reduced motion, virtual time stalls CSS transitions): `node tools/shoot.mjs URL OUTPREFIX "JS" "ms,ms,…"` drives headless Brave in real time over the DevTools protocol and screenshots at those times (colors off), on a `shots/t_<step>.html` page from `render.sh`.

## In the Slop Zone

Card `airticles.thin-forest` (structure in `src/slopProjects.json`, words in `src/slopText.json`, `when` from `slop-stats`). Its images, `public/slop/thin-forest.jpg` and `-light.jpg`, are `tools/render.sh hero 1600,900` (the light one with `"document.documentElement.dataset.theme='light'"`), converted with `sips -s format jpeg -s formatOptions 82`.
