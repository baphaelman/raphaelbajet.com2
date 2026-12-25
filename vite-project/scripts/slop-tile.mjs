// Makes the pictures and clips on the Slop Zone's Wall (components/SlopTile.jsx), from each entry's `tile` recipe in
// src/slopProjects.json:
//
//   npm run slop-tiles [ID…] [--sheet DIR] [--draft]    remake every one that has a recipe (or only those ids)
//
// A tile's still is its project's link card, src/cards/ID.* (scripts/sync-cards.mjs), unless there's a close-up,
// src/tiles/ID.jpg (1200×630), which this takes. A game's or an article's close-up is its link card too. The clip that plays over the still is public/slop/tiles/ID.mp4 (720×378, silent, a
// loop). --sheet also saves a contact sheet of each clip's frames in DIR, to look at them all at once. --draft
// records 4 frames a second, to try a recipe out in seconds: run it again without before committing.
//
// A recipe is one of:
//   { "url", "box": [x, y, width], … }   recorded from the page: `box` is the part of a 1440×810 window to show, in the
//                                        tile's shape. Optional: "ready" (a JS expression to wait for), "css" (to hide
//                                        controls), "act" (JS run once, before `from`), "each" (JS run before every
//                                        frame, with `t`, the clip's time in ms), "from" (ms to skip first), "seconds",
//                                        "still" (ms into the clip for the close-up, or false to leave the card),
//                                        "slow" (ms of real time per frame, for a page's worker), "window" ([width,
//                                        height]), "storage" (localStorage to start with), "stage": true (an
//                                        AI-rticle: only its stage, filling the window)
//   { "video", "from", "seconds", "crop" }   cut from a video (`~` works); "crop" is ffmpeg's, "fps" is the video's
//                                        own rate if it isn't 30, and "cuts" ([[from, to], …], with "fps") joins parts
//                                        of it in place of "from"
//   { "picture", "box": [x, y, width] }      a still only, cut from a picture in public/
//   { "manual": "why" }                      made by hand
// "loop" (seconds, 0.5 unless given) is how long the end dissolves into the start; 0 for a clip that already meets itself.
//
// The page's clock is stopped and moved one frame at a time, so a clip never drops a frame however slow the page draws.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { webkit } from 'playwright-core';

const SITE = fileURLToPath(new URL('..', import.meta.url));
const STILLS = join(SITE, 'src/tiles');
const CLIPS = join(SITE, 'public/slop/tiles');
const SHAPE = 630 / 1200;

const args = process.argv.slice(2);
const at = args.indexOf('--sheet');
const sheets = at >= 0 ? args.splice(at, 2)[1] : null;
const draft = args.includes('--draft') && args.splice(args.indexOf('--draft'), 1).length > 0;
const FPS = draft ? 4 : 30;
const ffmpeg = (...options) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...options], { stdio: ['ignore', 'inherit', 'inherit'] });

const STAGE = `.stage-col { position: fixed !important; inset: 0; z-index: 99; } .stage { height: 100vh !important; padding: 0 !important; }
.stage-inner { border: 0 !important; border-radius: 0 !important; } .nav, .subnav, .worlds, .zoomer, .readout, .cap, .cta, .cta-sub, .tally, .pipbar { display: none !important; }`;

let server = null;
async function siteURL() {
    if (!server) {
        const { createServer } = await import('vite');
        server = await createServer({ root: SITE, logLevel: 'error', clearScreen: false, server: { port: 5191 } });
        await server.listen();
    }
    return server.resolvedUrls.local[0].replace(/\/$/, '');
}

// frames in, a loop out: the last `loop` seconds dissolve into the first ones, so the end meets the start
function encode(input, seconds, loop, filters, out, fps = FPS) {
    const size = 'scale=720:378:flags=lanczos,setsar=1,format=yuv420p';
    const base = [...filters, `fps=${fps}`].join(',');
    const graph = loop
        ? `[0:v]${base},split[a][b];[a]trim=${loop}:${seconds + loop},setpts=PTS-STARTPTS[main];[b]trim=0:${loop},setpts=PTS-STARTPTS[head];`
            + `[main][head]xfade=transition=fade:duration=${loop}:offset=${seconds - loop},${size}[v]`
        : `[0:v]${base},trim=0:${seconds},setpts=PTS-STARTPTS,${size}[v]`;
    ffmpeg(...input, '-filter_complex', graph, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '25',
        '-movflags', '+faststart', out);
}

async function record(browser, id, recipe, scratch) {
    const { url, box: [left, top, width] = [0, 0, recipe.window?.[0] ?? 960], ready, css, act, each, from = 0, seconds = 0, still = 0, slow, loop = 0.5, stage, storage = {} } = recipe;
    const window = recipe.window ?? (stage ? [960, 504] : [1440, 810]);
    const context = await browser.newContext({
        viewport: { width: window[0], height: window[1] }, deviceScaleFactor: Math.max(2, Math.ceil(1200 / width)), colorScheme: 'dark',
    });
    const tab = await context.newPage();
    tab.on('pageerror', (e) => console.warn(`  ${id}: ${e}`));
    // the same "random" every time, so a recipe gives the same clip twice
    await tab.addInitScript((items) => {
        let seed = 20261224;
        Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
        for (const [key, value] of Object.entries(items)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    }, storage);
    await tab.clock.install();
    await tab.goto(/^https?:/.test(url) ? url : `${await siteURL()}/${url.replace(/^\//, '')}`);
    if (stage) await tab.addStyleTag({ content: STAGE });
    if (css) await tab.addStyleTag({ content: css });
    if (ready) await tab.waitForFunction(ready, null, { timeout: 60000, polling: 200 });
    await tab.waitForTimeout(500);
    await tab.clock.pauseAt(await tab.evaluate(() => Date.now() + 1000));
    // the clock moves timers and frames; CSS transitions and animations are moved along with it here
    const tick = async (ms) => {
        await tab.clock.runFor(ms);
        await tab.evaluate((step) => {
            const seen = (globalThis.__tileSeen ??= new WeakSet());
            for (const a of document.getAnimations()) {
                if (!seen.has(a)) { a.pause(); a.currentTime = 0; seen.add(a); }
                const end = a.effect?.getComputedTiming().endTime ?? 0;
                if ((a.currentTime ?? 0) + step >= end) a.finish();
                else a.currentTime = (a.currentTime ?? 0) + step;
            }
        }, ms);
    };
    const step = (n) => Math.round((n + 1) * 1000 / FPS) - Math.round(n * 1000 / FPS);
    if (act) await tab.evaluate(act);
    for (let n = 0; n * 1000 / FPS < from; n++) {
        await tick(step(n));
        if (slow) await tab.waitForTimeout(slow);
    }
    const clip = { x: left, y: top, width, height: width * SHAPE };
    const total = Math.max(1, Math.round((seconds + (seconds ? loop : 0)) * FPS));
    const stillAt = still === false ? -1 : Math.min(total - 1, Math.round(still * FPS / 1000));
    for (let n = 0; n < total; n++) {
        if (each) await tab.evaluate(`((t) => { ${each} })(${n * 1000 / FPS})`);
        const png = await tab.screenshot({ clip, path: join(scratch, `${String(n).padStart(4, '0')}.png`) });
        if (n === stillAt) await sharp(png).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toFile(join(STILLS, `${id}.jpg`));
        await tick(step(n));
        if (slow) await tab.waitForTimeout(slow);
    }
    await context.close();
    if (seconds) encode(['-framerate', String(FPS), '-i', join(scratch, '%04d.png')], seconds, loop, [], join(CLIPS, `${id}.mp4`));
}

const { projects } = JSON.parse(readFileSync(join(SITE, 'src/slopProjects.json'), 'utf8'));
const entries = projects.flatMap((project) => project.items ?? [project]);
const unknown = args.filter((id) => !entries.some((entry) => entry.id === id));
if (unknown.length) throw new Error(`no project or item with the id ${unknown.join(', ')} in src/slopProjects.json`);
for (const dir of [STILLS, CLIPS, sheets].filter(Boolean)) mkdirSync(dir, { recursive: true });

const browser = await webkit.launch();
try {
    for (const { id, tile } of entries) {
        if (args.length ? !args.includes(id) : !tile) continue;
        if (!tile) { console.log(`${id}: no recipe; its tile is its link card`); continue; }
        if (tile.manual) { console.log(`${id}: made by hand, ${tile.manual}`); continue; }
        const scratch = mkdtempSync(join(tmpdir(), 'slop-tile-'));
        const mp4 = join(CLIPS, `${id}.mp4`);
        try {
            if (tile.url) await record(browser, id, tile, scratch);
            if (tile.video) {
                const { video, from = 0, seconds, crop, cuts, fps, loop = 0.5 } = tile;
                const parts = cuts && [`select='${cuts.map(([a, b]) => `gte(t,${a - 0.01})*lt(t,${b - 0.01})`).join('+')}'`, `setpts=N/${fps}/TB`];
                const file = video.startsWith('~') ? join(homedir(), video.slice(1)) : join(SITE, 'public', video);
                encode(['-ss', String(from), '-i', file], seconds, loop, [...(parts ?? []), ...(crop ? [`crop=${crop}`] : [])], mp4, fps);
            }
            if (tile.picture) {
                const [left, top, width] = tile.box;
                await sharp(join(SITE, 'public', tile.picture)).extract({ left, top, width, height: Math.round(width * SHAPE) })
                    .resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toFile(join(STILLS, `${id}.jpg`));
            }
            const made = !tile.picture && (tile.video || tile.seconds) && existsSync(mp4);
            console.log(`${id}: ${made ? `${tile.seconds} s clip, ${Math.round(statSync(mp4).size / 1000)} KB` : 'a still'}`);
            if (sheets && made) ffmpeg('-i', mp4, '-vf', 'fps=2,scale=360:-1,tile=4x4:padding=6', '-frames:v', '1', join(sheets, `${id}.png`));
        } catch (e) {
            console.error(`${id}: failed, ${e.message}`);
            process.exitCode = 1;
        } finally {
            rmSync(scratch, { recursive: true, force: true });
        }
    }
} finally {
    await browser.close();
    await server?.close();
}
