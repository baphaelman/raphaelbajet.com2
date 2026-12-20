# Personal Website
www.raphaelbajet.com

Where I post projects and what I'm working on, but also little things like crosswords or art. Take a gander!

## Editing the Slop Zone's text

The Slop Zone's words are in `vite-project/src/slopText.json`, tracked by the [slop editor](https://www.npmjs.com/package/slop-editor) (who wrote each word: me, an agent, or nobody). The rest of each project (colors, links, pictures) is in `vite-project/src/slopProjects.json`.

```sh
cd vite-project && npm run edit
```

opens the zone with the slop editor's **Edit text** button, which saves into `slopText.json`.

## Screenshots

The screenshots in the Slop Zone's rooms are in `vite-project/public/slop/` (a dark one, and a `-light` one where the page has a light theme). Each project or item in `slopProjects.json` says how its picture is taken (its `shot`: the page to open, and how to wait for it), or why it's taken by hand (`manual`). The drawings on the zone's Wall are code, in `vite-project/components/SlopSketch.jsx`.

```sh
cd vite-project && npm run slop-shots              # retake them all
cd vite-project && npm run slop-shots comma-pump   # or just some
```

It opens each page in a browser of its own (it starts the site itself, so nothing needs to be running), waits until the page stops moving, shoots it in dark and light, and lists the pictures that changed. Look at those before committing: put back any that came out worse with `git checkout <file>`.

## Preview links

Vercel builds every branch pushed to GitHub. After pushing:

```sh
cd vite-project && npm run preview-link              # waits for the build, prints its link
cd vite-project && npm run preview-link /slop       # the same, straight to the Slop Zone (or /slop/<room>)
```

It prints this commit's own link, and the branch's link (which always shows its latest push) when Vercel has one. They open in a browser logged in to Vercel.

## Slop Zone statistics

Each project's commits, agents, sessions and agent hours (and its hours week by week) are counted by `vite-project/scripts/slop-stats.mjs` into `src/slopStats.json`, the only part the published site reads. It runs before every commit (`.githooks/pre-commit`) and `npm run dev`, or on its own:

```sh
cd vite-project && npm run slop-stats                  # new and grown logs only
cd vite-project && SLOP_RESCAN=1 npm run slop-stats    # place every log still on disk again, after PROJECTS changes
cd vite-project && node --test scripts/agent-sessions.test.mjs   # the counting rules
```

It reads every coding agent's logs: Claude Code's transcripts (in `~/.claude` and the home of each Claude instance set up in T3), and from `scripts/agent-sessions.mjs` T3's threads for every other provider (its database, opened read-only), standalone Codex sessions (archives included) and Antigravity transcripts. A conversation T3 ran and the provider's own log of it count once.

- A session is what a person started: each Claude Code transcript, each T3 thread (a delegated task or a fork included). A helper an agent spawns inside its own run (a Claude Code subagent, a Codex helper) adds an agent and its hours, not a session.
- Hours are the time inside turns, each agent's own, so helpers working in parallel add up. A pause over 30 minutes doesn't count, and neither does the end of a turn that failed or was cancelled.
- Where work counts: its project's folder, else the paths in its tool calls (`PROJECTS` in `slop-stats.mjs`). Each agent gets one project; work with no clear project counts nowhere, and a helper with none takes its parent's.
- BART and Borrowed Light (the ray tracer book) are placed like projects, under `private`, so their work can't land in a project that shows. Whatever a private session starts stays private. They are never in `PROJECTS`, since every project there ships its numbers in the site.
- `scripts/slopSessions.json` keeps every agent ever counted, so numbers survive logs being cleaned up. It is committed, so it holds only hashed keys, days, hours and project ids: no messages, commands or folders.
