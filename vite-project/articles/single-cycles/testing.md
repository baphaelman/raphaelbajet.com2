# Single Cycles · Checking the article

[Back to the article guide](CLAUDE.md)

## Testing

- Screenshot a moment: `tools/render.sh NAME "[[0,'swaps',0],[1.0,'swaps',1]]" 1450 [W,H]` → `shots/NAME.png`, prints script errors and console warnings. `PRE="js"` runs code in `<head>` first, for example `document.documentElement.dataset.theme='dark';localStorage.setItem('slop-o-meter','on')`. Cards off the first screen don't show (the page isn't scrolled). To see one, make PRE add a style that hides every other `.step`. Headless runs few animation frames: good for layout and errors, not motion. For settled end states re-shoot the generated `shots/t_NAME.html` with Brave `--force-prefers-reduced-motion`.
- Animation end states: `python3 tools/drive.py NAME "PLAN" TARGET [SECONDS]`, e.g. `python3 tools/drive.py t "[[0,'buffer',0],[0.5,'tperm',0],[5,'tperm',1],[9,'tperm',2]]" "SWAPS[1]" 14 "opCorners(4)"` should print `near: true, corners: true, flyFrames: 0, turnNow: false` (5th arg: corners must match that move list). Smoke-test all scenes by looping it over every scene name.
- Back-and-forth stress: `python3 tools/stress.py "scramble:0,buffer:0,tperm:0,tperm:1,tperm:2,swaps:0,swaps:1,closed:0" 14 SEED` (random presses, many mid-animation; ~30 s a run). Must print all ok.
- Mid-animation values: `PROBE="[cur.rx, cur.ry]" python3 tools/drive.py ...` adds `probe` to the output. Headless screenshots of a drive file show the overlay only (WebGL canvas comes out blank).
- **All-visitors tally:** `api/tally.js` (Vercel function, Upstash Redis via the `KV_REST_API_URL`/`KV_REST_API_TOKEN` env vars) holds one hash; the page GETs it on load and POSTs batches (every 5 s, on page hide). The toggle in the tally head only shows once the GET works, so under `vite` (no `/api`) the tally stays browser-only. Test with `vercel dev`.
- Seed the front-page tally in a test copy by replacing `localStorage.getItem('sc-tally') || 'null'` with a JSON literal.
- Phone: pass `500,860`.
- Headless Brave sometimes hangs: run it with a kill-after loop (see how `drive.py` uses a timeout).
- `python3 tools/check_math.py` after touching any number.
- `node` is installed (for the edit server); there is no `timeout`; `pip install` was blocked (use numpy, already installed).
- Editor test without touching the file: copy the page into a temp folder and run `npx slop-editor edit <copy> --port 5190 --no-open` (from `vite-project/`, so it's the site's slop-editor). Headless dump-dom fires no rAF, so drive `requestAnimationFrame` from timers in a test copy.
