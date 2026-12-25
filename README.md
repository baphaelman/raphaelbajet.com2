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

The screenshots in the Slop Zone's rooms are in `vite-project/public/slop/` (a dark one, and a `-light` one where the page has a light theme). Each project or item in `slopProjects.json` says how its picture is taken (its `shot`: the page to open, and how to wait for it), or why it's taken by hand (`manual`). The pictures and clips on the zone's Wall come from the link cards and from `npm run slop-tiles` (each entry's `tile`; see the top of `vite-project/scripts/slop-tile.mjs`).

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

Each project's commits, agents, sessions and agent hours (and its hours week by week) are counted in Raphael's local Analytics project (`~/.t3/projects/analytics`), which reads every coding agent's logs on this Mac. It writes `feed/slop-zone.json`: numbers only, public projects only. `vite-project/scripts/slop-stats.mjs` turns that into `src/slopStats.json`, the only part the published site reads, and adds the slop editor's version and the Good First Token PRs.

Every night a run in the Analytics project does this and pushes to `master`, touching only `slopStats.json`. By hand: `cd vite-project && npm run slop-stats`.

- A session is what a person started: each Claude Code transcript, each T3 thread (a delegated task or a fork included). A helper an agent spawns inside its own run adds an agent and its hours, not a session.
- Hours are the time inside turns, each agent's own, so helpers working in parallel add up. A pause over 30 minutes doesn't count.
