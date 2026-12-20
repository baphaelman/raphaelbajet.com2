# raphaelbajet.com

The site is a Vite + React app in `vite-project/`.

## Slop Zone text

Every word the Slop Zone shows lives in `vite-project/src/slopText.json`, in the slop editor's format (the `slop-editor` package on npm; full reference: https://github.com/baphaelman/slop-editor). Never write zone text into the JSX. Add it to the JSON and render it by path with `<Words path="..." />` (`components/SlopWords.jsx`), or with `Slop.words(path)` for alt text and labels. The build puts the JSON in the page as the `slop-text` block, so the HTML source never shows it.

- Structure (ids, colors, hrefs, icons, images, thumbs) goes in `vite-project/src/slopProjects.json`; words go in `slopText.json` under the project's id (a game or article goes under `<collection>.<item>`).
- A text is a plain string (an agent's words) or a list of pieces: strings (an agent's), `{"me": "..."}` (Raphael's), `{"ok": "..."}` (an agent's, approved) and `{"data": "..."}` (facts and quotes). Inline markup: `[label](url)`, `**bold**`, `*italic*`.
- Write new text as an agent's, and keep it terse. Only words Raphael dictates word for word go in as `{"me": ...}`. Never reword Raphael's words without asking, and never approve text (`ok`) unless asked.
- When editing the file, bump `version` and keep every `me` and `ok` piece word for word: the editor (`npm run edit`) may be open and saves the whole file.
- Paragraphs are `p1`, `p2`… in `what`, `how` and `role`; an empty section is `{"p1": ""}`.
- Facts that go out of date (a card's months, the slop editor's version, the Good First Token PRs and their count) are `{when}`, `{version}`, `{released}`, `{prs}`… placeholders, filled from `vite-project/src/slopStats.json`, which `scripts/slop-stats.mjs` writes before every commit (`.githooks/pre-commit`; turn it on in a fresh clone with `git config core.hooksPath .githooks`). Never type them into the text.
- Adding a project: give it an entry in `PROJECTS` in `vite-project/scripts/slop-stats.mjs` (its paths and repo, like the others), its `when` as `[{"data": "{when}"}]`, then run `SLOP_RESCAN=1 npm run slop-stats` from `vite-project/`.
- Never build UI for adding projects: Raphael adds them by asking an agent.

## Working on the site

- Every agent works on its own branch in its own worktree, made from `origin/master` under `~/worktrees/raphaelbajet.com/<branch>`, never in the main folder. The main folder stays on `master` (the live version) with nothing uncommitted. On 2026-12-20 it was found on a branch merged three weeks before, with four days of uncommitted work. That work is saved, unreviewed, on the local branch `saved/uncommitted-2026-12-16`: a Galleries card (Paper Programs) in place of Games (Paper Othello), a Single Cycles rewrite, and stats that count every coding agent.
- Show Raphael a change with a link, not a dev server. Push the branch, then run `npm run preview-link [/#slop-zone]` from `vite-project/`. It waits for Vercel's build and prints the link, which sits behind Vercel's login (Raphael is logged in). Keep branch names to 15 characters or fewer so the branch keeps one stable link. Use `npm run edit` only when Raphael wants to edit text in the zone's editor.
- Production deploys from `master`. `main` on GitHub is a leftover one commit behind: never merge into it. To ship, update `slop-editor` to latest, then merge into `master` from the main folder and push (the ship skill).
- Card and tile pictures: from `vite-project/`, `npm run slop-shots [id…]` retakes them from each entry's `shot` recipe in `slopProjects.json` (no server needed) and lists what changed. Open every changed picture before committing, and `git checkout` any that came out worse. A `shot` of `{"manual": "why"}` is taken by hand.
- The `website` skill (Claude, Codex and Antigravity) covers putting a project in the zone from any project's thread, interviewing Raphael for a card's "What did I do?" (their answers go in word for word as `me`), previews and shipping.

## Open (2026-12-20)

- Raphael wants the zone to stay a rift in the site, with everything inside open to change. Of three directions (Rooms, Map, Timeline), they picked Rooms. In Rooms, each project gets its own page and address in the zone (`/slop/<name>`), built from blocks (text, shots, video, PRs, agent work, the page itself playable inside the zone). The mockup is `vite-project/mockups/rooms.html` on branch `slop-rooms`, built by `mockups/build-rooms.mjs`. On 2026-12-20 Raphael chose the Wall front (a grid of screenshot tiles by kind) over Index and Magazine, saying "the pictures are good and necessary, especially as projects start filling up here" but were too large at 3 across. The mockup now shows 4, 5 or 6 across (V flips between them), with small shelves sharing a row. Their pick of size is pending. Raphael also wants real thumbnails on the Wall instead of screenshots ("not a whole corporate polished svg, but a more consistent style"); screenshots stay inside each room. Poster was dropped. Raphael found the first Sketch "too minimal" and the first Detail "too aggressive with the color" ("and shouldn't take EVERY part of the screenshot"). Raphael picked Sketch (2026-12-20): each project's own visual redrawn with one rough pen, its color for what matters, pencil grey for the rest, small mono labels. Every new project needs its sketch, drawn by the agent that adds it (`SKETCH` in `mockups/rooms.template.html`). Size: 4 across (picked 2026-12-20). In a room, the steps to the rooms either side and the next-room card carry those rooms' doodles and colors (Raphael asked, 2026-12-20).
- On 2026-12-12 Raphael wanted the AI-rticles in "a more accessible place than my slop zone". Per-room addresses are the proposed answer.
- Coming projects, placed in the mockup (`mockups/coming.json`, agent-drafted text) on 2026-12-20:
  - **Apex** (Machines): a Wankel rotary engine animation, live at https://baphaelman.github.io/apex/. Its home is `~/Desktop/Coding/apex` (moved there with its source on 2026-12-20 from a T3 scratch folder).
  - **BART · Fleet of the Future** (Machines): private. Its notes say no publishing, and Raphael emailed BART on 2026-12-20. Raphael said keep it off the live site (2026-12-20); keep it out of `slop-stats.mjs` too, since every project's numbers ship in the site's bundle.
  - **Borrowed Light** (Books): `~/Desktop/Coding/rust-raytracer-book`, not published (no remote, not on crates.io). Raphael: show it once it's published.
  - **Before the Download** (Archives): https://beforethedownload.org, which replaced Paper Programs (its old site redirects there), so the saved Galleries/Paper Programs card is out of date.
  - **Thick Trees** (AI-rticles): the draft whose preview is live at /slop/play/thick-forest.html.
  - **Lightbox** (Tools): public since 2026-12-20 as a fresh repo, https://github.com/baphaelman/lightbox-photos (MIT), after a security audit in a Lightbox thread; the original `lightbox` repo stays private. Its README screenshots use stock photos only; the mockup's room uses `docs/screenshots/grid.jpg`.
  - Not placed: Idea Archeologist (local research), Claude Charity (could be a line in Good First Token's room). Trivia was turned down (2026-11-23).

## AI-rticles

The interactive articles the Slop Zone opens are `vite-project/public/slop/play/<name>.html` (`comma-pump`, `single-cycles`, `everything-rhymes`, `thin-forest`, `thick-forest`). Those files are the articles: edit them there. Before working on one, read `vite-project/articles/CLAUDE.md` and `vite-project/articles/<name>/CLAUDE.md` (its notes, checks and tools). Edit their text with `npx slop-editor edit public/slop/play/<name>.html` from `vite-project/`.

## Changes to the slop editor itself

The site runs the `slop-editor` package from npm: the zone gets its `slop.js` and `slop.css` inlined by `vite.config.js`, and the AI-rticles link `/slop/slop.js` and `/slop/slop.css`, which it serves from `node_modules`. Change the editor in its own repo (`~/Desktop/Coding/slop-editor/`, https://github.com/baphaelman/slop-editor), release it, then `npm update slop-editor` here.
