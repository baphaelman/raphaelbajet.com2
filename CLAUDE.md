# raphaelbajet.com

The site is a Vite + React app in `vite-project/`.

## Slop Zone text

Every word the Slop Zone shows lives in `vite-project/src/slopText.json`, in the slop editor's format (the `slop-editor` package on npm; full reference: https://github.com/baphaelman/slop-editor). Never write zone text into the JSX. Add it to the JSON and render it by path with `<Words path="..." />` (`components/SlopWords.jsx`), or with `Slop.words(path)` for alt text and labels. The build puts the JSON in the page as the `slop-text` block, so the HTML source never shows it.

- Structure (ids, slugs, colors, hrefs, icons, images, shot recipes, the live-hero flag) goes in `vite-project/src/slopProjects.json`; words go in `slopText.json` under the project's id (a game or article goes under `<collection>.<item>`). The zone's own words (buttons, counts, "Agent work") are under `ui`.
- A text is a plain string (an agent's words) or a list of pieces: strings (an agent's), `{"me": "..."}` (Raphael's), `{"ok": "..."}` (an agent's, approved) and `{"data": "..."}` (facts and quotes). Inline markup: `[label](url)`, `**bold**`, `*italic*`.
- Write new text as an agent's, and keep it terse. Only words Raphael dictates word for word go in as `{"me": ...}`. Never reword Raphael's words without asking, and never approve text (`ok`) unless asked.
- When editing the file, bump `version` and keep every `me` and `ok` piece word for word: the editor (`npm run edit`) may be open and saves the whole file.
- Paragraphs are `p1`, `p2`… in `what`, `how` and `role`; an empty section is `{"p1": ""}`.
- Facts that go out of date (a card's months, the slop editor's version, the Good First Token PRs and their count) are `{when}`, `{version}`, `{released}`, `{prs}`… placeholders, filled from `vite-project/src/slopStats.json`, which a nightly run updates and ships by itself (README, "Slop Zone statistics"). Never type them into the text, and leave `slopStats.json` alone on your branch unless you add a project, so it can't conflict with the nightly run.
- Adding a project: see "Rooms" below for every part; for the stats, give it an entry in `~/.t3/projects/analytics/projects.mjs` (its paths and repos, like the others, and `public: true`), its `when` as `[{"data": "{when}"}]`, run `node --no-warnings collect.mjs --rescan` there (about 2.5 min), then `npm run slop-stats` from `vite-project/`. Every project marked `public` there ships its numbers in the site's bundle: never mark a private or unpublished one.
- Never build UI for adding projects: Raphael adds them by asking an agent.

## Working on the site

- Every agent works on its own branch in its own worktree, made from `origin/master` under `~/worktrees/raphaelbajet.com/<branch>`, never in the main folder. The main folder stays on `master` (the live version) with nothing uncommitted. On 2026-12-20 it was found on a branch merged three weeks before, with four days of uncommitted work. That work is saved on the local branch `saved/uncommitted-2026-12-16`. Its stats that count every coding agent were reviewed, fixed and taken on 2026-12-20 (branch `slop-agents`); the rest, a Galleries card (Paper Programs) in place of Games (Paper Othello) and a Single Cycles rewrite, is still unreviewed there.
- Show Raphael a change with a link, not a dev server. Push the branch, then run `npm run preview-link [/slop]` from `vite-project/`. It waits for Vercel's build and prints the link, which sits behind Vercel's login (Raphael is logged in). Keep branch names to 15 characters or fewer so the branch keeps one stable link. Use `npm run edit` only when Raphael wants to edit text in the zone's editor.
- Production deploys from `master`. `main` on GitHub is a leftover one commit behind: never merge into it. To ship, update `slop-editor` to latest, then merge into `master` from the main folder and push (the ship skill).
- Room screenshots: from `vite-project/`, `npm run slop-shots [id…]` retakes them from each entry's `shot` recipe in `slopProjects.json` (no server needed) and lists what changed. Open every changed picture before committing, and `git checkout` any that came out worse. A `shot` of `{"manual": "why"}` is taken by hand.
- The `website` skill (Claude, Codex and Antigravity) covers putting a project in the zone from any project's thread, interviewing Raphael for a card's "What did I do?" (their answers go in word for word as `me`), previews and shipping.

## Link previews

Link cards are approved for production. Every public URL needs its own preview in the initial HTML, including rooms and their play links. A room and its playable versions share the same artwork. The React UI stays unchanged.

- `npm run build` runs `scripts/link-cards.mjs` and `scripts/card-art.mjs` through Vite. Room titles, taglines, image descriptions and art come from the existing room data. Give a new room an image or poster and imageAlt, or a custom rendering. Add other new routes to the build and the matching rewrite in `vercel.json`. The build checks all output HTML files.
- Vercel previews require login. Check the built HTML and the images in `dist/share/` before release. After shipping check the public addresses, including deep links, with the shared link preview checker.

## Night Run (`/night-run`)

A standalone page in `vite-project/public/night-run/` with its own preview tags: a 30-second BART parody film, credited and marked unofficial. Raphael chose this home on 2026-12-23. It covers this film only. Below the film is how it was made. Its numbers come from the film thread in T3 (35 messages from Raphael, about 16 agent hours, 38 hours elapsed) and exclude building the train model. Play opens fullscreen (Raphael asked). The visuals are free to reuse with credit; the song and BART's logo are excluded. The page is linked from nowhere else on the site yet.

## Rooms: how the Slop Zone works

Raphael picked this design on 2026-12-20 (Rooms over Map and Timeline; the Wall front over Index and Magazine; Sketch thumbnails over Detail and Poster; 4 across). It was built from the approved mockup and went live the same day; the mockup is gone, everything in it is in the site.

- **The rift stays.** The zone opens over the home page from the tear in Projects (`components/SlopRupture.jsx`, whose look is unchanged) and is driven by the address: `/slop` is the Wall, `/slop/<slug>` a room, `/slop/<slug>/play` its page playing inside the zone. Links, reloads, Back and Forward all work, and the old `/#slop-zone` redirects to `/slop`. `src/App.jsx` routes `slop/*` under `/` so one Home stays mounted under the zone. Opened straight from an address, the home page sits on Projects, so leaving seals the zone back into the tear.
- **The Wall** (`components/SlopZone.jsx`): Raphael's intro, the color key and the Slop-o-meter, "Top Slop", then a shelf per kind (a project's `category`, or a collection's `title`), each as wide as its rooms so small shelves share a row: 4 across, 3 under 1000px, 2 on phones. A tile is the room's sketch, title, tagline (two lines), when · agent hours, and a badge from `<base>.badge` (Thick Trees: "Preview").
- **Sketches**: `components/SlopSketch.jsx`, `SKETCH[<id>]`, one rough pen: the project's color for what matters, pencil grey for the rest, small mono labels. Their labels are zone words, under `<base>.sketch` (`l1`, `l2`…): plain strings for an agent's words, `{"data": …}` for names and numbers. Every new room needs its sketch, drawn by the agent that adds it. The steps to the rooms either side and the "Next room" card show those rooms' sketches and colors (Raphael asked, 2026-12-20).
- **A room**: eyebrow (kind in the room's color; for an item, its collection's tagline beside it), title, tagline, when · status, labels as chips, buttons (Play it here **P**, the item's `open` link, then every link), the hero, the story beside "Agent work" (four numbers and agent hours per week, from `weeks` in `slopStats.json`), the slop editor's own meter where `demo` is set, and the next room.
- **Slugs**: a room's address is its id, or `slug` in `slopProjects.json` (`thin-forest` is `thin-trees`, `thick-forest` is `thick-trees`). Never `play` and never a name with a dot: `/slop/play/…` and `/slop/*.jpg` are files.
- **What plays**: an item's `href`, or a project's `web` link. Same-site pages (`/slop/play/…`) get the keys straight away, and Esc in them comes back to the room, unless the entry has `"keepsEscape": true` (Paper Othello uses Esc itself). Other sites keep the back button top right.
- **Live heroes** (`"hero": "live"`): for a page that animates on load without a click, the hero is the page itself, drawn at 1440×810 and scaled down, over its screenshot until it has loaded; not clickable inside (a click or P plays it); viewers with reduced motion get the screenshot. Checked 2026-12-20: Apex, Thick Trees, Thin Trees and Single Cycles animate on load; The Comma Pump, Everything Rhymes and the other sites sit still until clicked, so they keep their screenshot. AlgoRhythms keeps its clip (gapless loop audio).
- **Keys** (AZERTY: letters and arrows only): on the Wall, arrows move to the nearest tile and Enter opens; in a room, ← → step rooms and P plays; Esc goes up one level (play → room → Wall → out). One click opens anything.
- **Edit mode** (`npm run edit`, at `/slop`): the editor reaches every text; for one in another room (or only on the Wall, or only while playing) it goes there (`Slop.reveal`). Empty "What did I do?" paragraphs show as still to write.
- **Adding a room**: its structure in `slopProjects.json` (color, links, `image` with a `shot` recipe, `hero: "live"` if it animates on load, `slug` if its id shouldn't be its address); its words in `slopText.json` (title, `category` or its collection, `when`, `status`, tagline, what/how/role, link labels, imageAlt, sketch labels); its `SKETCH`; its entry in the Analytics project and its numbers ("Adding a project" above); then `npm run slop-shots <id>`.

## Open (2026-12-20)

- Rooms went live on 2026-12-20: Raphael saw the preview and said "ship it", accepting these calls made while building that weren't in the mockup: "Top Slop · What's sloppenin?" (Raphael's words) kept as a line above the shelves; a collection's tagline (Raphael's) beside the eyebrow in its rooms, since the Wall no longer shows it; the item's own link ("Read ↗") and every project link kept as buttons beside Play it here, so no text drops off the page; Slop Editor's fourth link labelled "Playground" (it had no label); the zone's buttons and counts are AI text under `ui`, so they turn purple with the colors on; Good First Token's PR states marked by a dot in the room's color, not green (green means approved here). No hint bar (the mockup's was a mockup aid).
- Agent numbers count every coding agent since 2026-12-20 (README, "Slop Zone statistics"). Not asked yet: a task one agent delegates to another through T3 counts as a session, like any Claude Code transcript; counted as a helper instead, AlgoRhythms would show 45 sessions, not 227 (Before the Download 17, not 42).
- On 2026-12-12 Raphael wanted the AI-rticles in "a more accessible place than my slop zone". Each now has its own address (`/slop/thin-trees`…).
- Projects, 2026-12-20:
  - In the zone: **Apex** (Machines), https://baphaelman.github.io/apex/, home `~/Desktop/Coding/apex` (first built in a T3 scratch folder; its public site is cloned at `studio/pages`). **Before the Download** (Archives), https://beforethedownload.org, which replaced Paper Programs (its old site redirects there), so the saved Galleries/Paper Programs card is out of date. **Thick Trees** (AI-rticles, "Preview"), /slop/play/thick-forest.html. **Lightbox** (Tools): public since 2026-12-20 as a fresh repo, https://github.com/baphaelman/lightbox-photos (MIT), after a security audit in a Lightbox thread; the original `lightbox` repo stays private; its screenshot is the public README's `docs/screenshots/grid.jpg` (stock photos only).
  - **BART · Fleet of the Future**: private. Its notes say no publishing, and Raphael emailed BART on 2026-12-20. Raphael said keep it off the live site (2026-12-20), and out of its numbers (`secret` in the Analytics project's `projects.mjs`).
  - **Borrowed Light** (Books): `~/Desktop/Coding/rust-raytracer-book`, not published (no remote, not on crates.io). Raphael: show it once it's published; until then it is `secret` in the Analytics project's `projects.mjs`; make it `public` then.
  - Not placed: Idea Archeologist (local research), Claude Charity (could be a line in Good First Token's room). Trivia was turned down (2026-11-23).

## AI-rticles

The interactive articles the Slop Zone opens are `vite-project/public/slop/play/<name>.html` (`comma-pump`, `single-cycles`, `everything-rhymes`, `thin-forest`, `thick-forest`). Those files are the articles: edit them there. Before working on one, read `vite-project/articles/CLAUDE.md` and `vite-project/articles/<name>/CLAUDE.md` (its notes, checks and tools). Edit their text with `npx slop-editor edit public/slop/play/<name>.html` from `vite-project/`.

## Changes to the slop editor itself

The site runs the `slop-editor` package from npm: the zone gets its `slop.js` and `slop.css` inlined by `vite.config.js`, and the AI-rticles link `/slop/slop.js` and `/slop/slop.css`, which it serves from `node_modules`. Change the editor in its own repo (`~/Desktop/Coding/slop-editor/`, https://github.com/baphaelman/slop-editor), release it, then `npm update slop-editor` here.
