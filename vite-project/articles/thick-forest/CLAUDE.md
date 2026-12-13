# The Thick Forest

The sequel to The Thin Forest (`../thin-forest/`), first written by an agent on 2026-12-01 from the user's brief: follow up on the forest article with the geometric solution, by Minkowski's theorem, to Pólya's question (trees with width: how far can you see?). Emphasize the visuals, both beautiful animation and arguments made in pictures: the user picked geometry on purpose.

The argument, screen by screen (`data-step`):

- **hero**, **recap**, **sweep** (Forest): trees of radius *r*; the √2 gaze that was clear among thin trees now ends at a near miss; turned all the way round, the gazes trace a star. How long can a spike be (Pólya, 1918)?
- **swap**, **mirror**, **area** (Plane): shrink the trees to points and widen the gaze to a strip 2*r* wide; it ends at the same spot throughout (a Minkowski sum: tree radius r(1−m) plus half-width rm). Run the strip backward: a rectangle 2*L* × 2*r*, symmetric, so a center in it means one in its front half. Its area is 4*rL*; area 4 can still miss (the open rectangles along a primitive (a, b), |(a, b)| long each way and 1/|(a, b)| wide each side).
- **minkowski**, **halve**, **fold**, **pair** (Proof): the theorem (convex, symmetric, area > 4 ⇒ a nonzero integer point), then its proof in pictures: halve the shape (area > 1), cut it along the grid and slide the pieces into one unit square (they overlap), and the overlap's point gives x, y with x − y an integer point, the midpoint of 2x and −2y.
- **apply**, **sharp**, **bound**, **names** (Forest): L past 1/r ⇒ area past 4 ⇒ no line of sight reaches past 1/r. Nearly exact: aim at (N, 1), the centers stand in rows 1/√(N²+1) apart, so trees just thinner than that let the gaze run √(N²+1). Every gaze at once inside the 1/r circle, for thinning trees. Then the three names for one question, replayed.

One file, `public/slop/play/thick-forest.html`: CSS, markup and inline JS, no libraries, no build step. It reuses The Thin Forest's page frame (scrolly, nav segments, zone pills, zoom buttons, the grounds and their waves, `--zone`), not its "Looking for" box.

## Stage

One canvas; **a scene per screen** (`SC.<step>`), drawn on a base layer (forest floor and trees as disks, or the plane's grid and points). Each scene is a function of its own time *t*: `look` (1 forest, 0 plane), `tr` (trees' radius), `cam` (`[R, cx, cy]`), `draw(a, t)`, `ro(t)` (the caption's lines), `rest` (the moment shown with reduced motion), `spin` (a click aims the gaze; otherwise a click replays the scene). Changing screen cross-fades scenes over `CROSS` ms, and look, tree radius and camera blend by the scenes' weights, so every transition is a slow ease. Timelines are `seg(t, a, b)` (eased progress between two ms marks); looping scenes take `t % period`.

- `firstContact(th, r)`: where a gaze along *th* first touches a tree of radius *r* (walks the ray a row at a time). `STAR(r)`: every gaze at once, sampled evenly and just either side of every tree's edge so no spike is missed; cached per *r* and warmed after load.
- The proof's shape is `KSH` (an ellipse, a = 2.2, b = 0.75, tilted 0.6 rad, area 5.18), the last of Minkowski's morphing shapes (`MS`, superellipses: ellipse, diamond, near-rectangle, squircle). Its pieces (`PIECES`), their overlaps (`OVER`) and the overlap's point `Z` are computed at load; `Z` is off the overlap's middle on purpose (at (½, ½), x = −y and 2x, −2y coincide). The tilt was picked so the biggest overlap is diagonal: x − y = (−1, −1).
- `spin`: the gaze (hero, bound) or the rectangle (apply) turns by itself, slowly; a click turns it there, and after 6 s it carries on from there.

## Text and authorship

Follows `../CLAUDE.md`. Groups in screen order: `hero`, `recap`, `sweep`, `swap`, `mirror`, `area`, `minkowski`, `halve`, `fold`, `pair`, `apply`, `sharp`, `bound`, `names`, `stage` (the caption's lines, with numbers filled by code; each has a `Slop.reveal` that goes to its screen). All AI text so far; data: Pólya (same words as The Thin Forest's) and Minkowski's name and year. Labels and symbols drawn on the canvas (x, y, 2x, −2y, x − y, 1/r, 1/√26, area 4, spike lengths) stay in code.

Edit mode, from `vite-project/`: `npx slop-editor edit public/slop/play/thick-forest.html`.

## Checks

`tools/render.sh STEP [W,H] [JS]` (from this folder): headless Brave screenshot of one screen into `shots/` (gitignored), with reduced motion forced (the scene at its `rest`). Brave needs to run outside Claude Code's sandbox. Its error check (`--dump-dom`) can hang until the 60 s alarm; to check the animations too, run the screen's `shots/t_<step>.html` without `--force-prefers-reduced-motion` and a long `--virtual-time-budget` (25000 runs every timeline), and look for `ERR` in the title. A screenshot with motion and `--virtual-time-budget=N` shows the scene about N ms in.

## Not yet

No Slop Zone card (`airticles.thick-forest`), and The Thin Forest's `thick` teaser doesn't link here yet.
