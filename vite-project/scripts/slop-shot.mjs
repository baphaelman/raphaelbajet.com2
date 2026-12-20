// Takes the Slop Zone's screenshots, the same way for every one: a 1440×810 window (16:9, a tile's shape, so nothing
// gets cropped), at 2×, once in dark and once in light, taken when the page is at rest, saved as public/slop/NAME.jpg
// and NAME-light.jpg at 1600×900.
//
//   npm run slop-shots [ID…]                       retake every shot that has a recipe (or only those ids)
//   node scripts/slop-shot.mjs PAGE NAME [--slop] [--still] [--ready 'JS'] [--after MS] [--base URL]
//   node scripts/slop-shot.mjs slop/play/comma-pump.html comma-pump --slop
//   node scripts/slop-shot.mjs https://baphaelman.github.io/rhyme-xray/ rhyme-xray
//
// Recipes live in src/slopProjects.json, next to each card's or item's `image` (whose name they save under):
// `"shot": { "url": ..., "slop"?: true, "still"?: true, "ready"?: ..., "after"?: ... }`, or `"shot": { "manual": "why" }` for a shot
// a URL can't give back (someone's own data, a panel opened by hand). `npm run slop-shots` prints which images
// changed; look at them before committing, and `git checkout` any that came out worse.
//
// PAGE is a path on this site (slop/play/comma-pump.html) or a whole URL (a live app). For a path, the script starts
// its own Vite server and stops it after, so nothing has to be running; --base points it at one that is instead.
// Shooting a local copy also keeps the shots out of the live site's counts (Single Cycles' all-visitors tally).
//
// --slop turns on an AI-rticle's Slop-o-meter first (the slop editor's switch, kept in localStorage), so the shot
// shows who wrote each word.
//
// "At rest" is two frames half a second apart coming out the same. A page that never stops moving (Single Cycles'
// cube keeps turning) needs --ready, a JS expression that's true once it's showing what it should, and --after, how
// long to wait past that. A page whose animation pauses fools the at-rest check (Thin Trees' gaze stops between
// directions, sometimes before its distance shows): --still asks it for reduced motion, so it jumps to where its
// animations end and holds there.
//
// The browser is Playwright's WebKit (playwright-core, a dev dependency; its Chromium can't play H.264). If it's
// missing, `npx playwright-core install webkit` downloads it.
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webkit } from 'playwright-core';

const SITE = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(SITE, 'public/slop');
const PROJECTS = join(SITE, 'src/slopProjects.json');

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : undefined);
const flag = (name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0;
const recipes = flag('--recipes');
const slop = flag('--slop');
const still = flag('--still');
const ready = option('--ready');
const after = Number(option('--after') ?? 0);
const base = option('--base');
const USAGE = "usage: npm run slop-shots [ID…]\n   or: node scripts/slop-shot.mjs PAGE NAME [--slop] [--still] [--ready 'JS'] [--after MS] [--base URL]";

// a Vite server for this site, started the first time a path needs one
let server = null;
async function siteURL() {
    if (base) return base.replace(/\/$/, '');
    if (!server) {
        const { createServer } = await import('vite');
        // a port of its own, past the 5173… that `npm run dev` and `npm run edit` take
        server = await createServer({ root: SITE, logLevel: 'error', clearScreen: false, server: { port: 5190 } });
        await server.listen();
    }
    return server.resolvedUrls.local[0].replace(/\/$/, '');
}
const fullURL = async (page) => (/^https?:\/\//.test(page) ? page : `${await siteURL()}/${page.replace(/^\//, '')}`);

const scratch = mkdtempSync(join(tmpdir(), 'slop-shot-'));

// Shoots one page in dark and light. Returns the two images' paths, and any script errors the page threw
async function shoot(browser, page, name, { slop = false, still = false, ready, after = 0 } = {}) {
    const url = await fullURL(page);
    const errors = [];
    const files = [];
    for (const scheme of ['dark', 'light']) {
        const context = await browser.newContext({
            viewport: { width: 1440, height: 810 },
            deviceScaleFactor: 2,
            colorScheme: scheme,
            reducedMotion: still ? 'reduce' : 'no-preference',
        });
        const tab = await context.newPage();
        tab.on('pageerror', (e) => errors.push(`${scheme}: ${e}`));
        if (slop) await tab.addInitScript(() => localStorage.setItem('slop-o-meter', 'on'));
        await tab.goto(url);
        if (ready) {
            await tab.waitForFunction(ready, null, { timeout: 240000, polling: 200 });
        } else {
            await tab.waitForTimeout(1500);
            let last = await tab.screenshot();
            for (let i = 0; ; i++) {
                await tab.waitForTimeout(500);
                const now = await tab.screenshot();
                if (now.equals(last)) break;
                if (i === 40) { console.warn(`  ${name} ${scheme}: still moving after 20 s, shooting anyway`); break; }
                last = now;
            }
        }
        await tab.waitForTimeout(after);
        const png = join(scratch, `${name}-${scheme}.png`);
        await tab.screenshot({ path: png });
        const jpg = join(OUT, `${name}${scheme === 'light' ? '-light' : ''}.jpg`);
        execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '86', '--resampleWidth', '1600', png, '--out', jpg], { stdio: 'ignore' });
        files.push(jpg);
        await context.close();
    }
    return { files, errors };
}

// Every card and collection item in the zone, with the name its image is saved under
function entries() {
    const list = [];
    for (const project of JSON.parse(readFileSync(PROJECTS, 'utf8')).projects) {
        for (const entry of [project, ...(project.items ?? [])]) {
            if (!entry.image && !entry.shot) continue;
            const name = entry.image?.match(/^\/slop\/([\w-]+)\.jpg$/)?.[1];
            list.push({ id: entry.id, name, shot: entry.shot, image: entry.image, imageLight: entry.imageLight });
        }
    }
    return list;
}

// How much of an image changed: the share of its pixels that moved by more than a little. Text that shifts by a
// fraction of a pixel between two runs comes out well under 1%; a different scene or layout, far more
async function changedShare(browser, before, after) {
    const tab = await browser.newPage();
    try {
        return await tab.evaluate(async (sources) => {
            const [a, b] = await Promise.all(sources.map((src) => new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = src;
            })));
            if (a.width !== b.width || a.height !== b.height) return 1;
            const pixels = (img) => {
                const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
                const context = canvas.getContext('2d');
                context.drawImage(img, 0, 0);
                return context.getImageData(0, 0, img.width, img.height).data;
            };
            const [p, q] = [pixels(a), pixels(b)];
            let moved = 0;
            for (let i = 0; i < p.length; i += 4) {
                if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 24) moved++;
            }
            return moved / (p.length / 4);
        }, [before, after].map((jpg) => `data:image/jpeg;base64,${jpg.toString('base64')}`));
    } finally {
        await tab.close();
    }
}

async function retakeAll(ids) {
    const all = entries();
    const unknown = ids.filter((id) => !all.some((entry) => entry.id === id));
    if (unknown.length) throw new Error(`no card or item with the id ${unknown.join(', ')} in src/slopProjects.json`);
    const chosen = ids.length ? all.filter((entry) => ids.includes(entry.id)) : all;
    const todo = [];
    for (const entry of chosen) {
        if (!entry.shot) console.log(`${entry.id}: no recipe (add a "shot" next to its image in src/slopProjects.json)`);
        else if (entry.shot.manual) console.log(`${entry.id}: taken by hand, ${entry.shot.manual}`);
        else if (!entry.name) console.log(`${entry.id}: its image isn't /slop/NAME.jpg, so there's nowhere to save the shot`);
        else todo.push(entry);
    }
    const changed = [];
    const failed = [];
    const browser = await webkit.launch();
    try {
        for (const entry of todo) {
            const { url, slop, still, ready, after } = entry.shot;
            const before = [entry.name, `${entry.name}-light`].map((file) => join(OUT, `${file}.jpg`)).map((file) => (existsSync(file) ? readFileSync(file) : null));
            try {
                const { files, errors } = await shoot(browser, url, entry.name, { slop, still, ready, after });
                for (const [i, file] of files.entries()) {
                    const now = readFileSync(file);
                    let state = 'new';
                    if (before[i]?.equals(now)) state = 'unchanged';
                    else if (before[i]) state = `changed (${(100 * (await changedShare(browser, before[i], now))).toFixed(1)}% of pixels)`;
                    if (state !== 'unchanged') changed.push(`${relative(SITE, file)}, ${state}`);
                    console.log(`${entry.id}: ${relative(SITE, file)} ${state}`);
                }
                if (!entry.imageLight) console.log(`  ${entry.id} has no imageLight: its card shows the dark shot in light mode too`);
                if (errors.length) console.warn(`  page errors:\n  ${errors.join('\n  ')}`);
            } catch (e) {
                failed.push(entry.id);
                console.error(`${entry.id}: failed, ${e.message.split('\n')[0]}`);
            }
        }
    } finally {
        await browser.close();
    }
    // a page that draws something random (Single Cycles' scramble) changes every time
    console.log(changed.length ? `\nChanged, look at each before committing (git checkout the ones that came out worse):\n${changed.join('\n')}` : '\nNo image changed.');
    if (failed.length) {
        console.error(`Failed: ${failed.join(', ')}`);
        process.exitCode = 1;
    }
}

async function retakeOne(page, name) {
    const browser = await webkit.launch();
    try {
        const { files, errors } = await shoot(browser, page, name, { slop, still, ready, after });
        files.forEach((file) => console.log(file));
        if (errors.length) console.warn('page errors:\n' + errors.join('\n'));
    } finally {
        await browser.close();
    }
}

try {
    if (recipes) await retakeAll(args);
    else if (args.length === 2) await retakeOne(...args);
    else {
        console.error(USAGE);
        process.exitCode = 1;
    }
} catch (e) {
    console.error(e.message);
    process.exitCode = 1;
} finally {
    await server?.close();
}
