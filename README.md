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
