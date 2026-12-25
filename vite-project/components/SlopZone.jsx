import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Words from '/components/SlopWords.jsx';
import TilePicture from '/components/SlopTile.jsx';
import Slop, { textAt, readable, keysOf, SlopMeter, slopList } from '/components/slop.js';
import slopStats from '/src/slopStats.json';

// `npm run edit` (vite --mode edit): the slop editor, how much of the text is mine, and the parts still to write
const EDITING = import.meta.env.MODE === 'edit';

// Rooms (approved 2026-12-20): the zone's front is the Wall, every room's picture on a shelf by kind, and each project,
// game and article is a room with its own address, /slop/<slug> (its id, or `slug` in src/slopProjects.json). Its page
// plays inside the zone at /slop/<slug>/play. The address is the state: links, reloads, Back and Forward all work.
//
// Each room's words are in src/slopText.json under its id (a game's or an article's under its section's, then its
// own), and the rest (its color, addresses, pictures) in src/slopProjects.json. Its labels are label1, label2…; its
// links' labels link1, link2…, in the order of `links`; each part of its story is paragraphs p1, p2… The zone's own words
// (buttons, counts) are under `ui`.
export const ZONE = '/slop';
export const inZone = (pathname) => pathname === ZONE || pathname.startsWith(`${ZONE}/`);
const roomPath = (room) => `${ZONE}/${room.slug}`;
const playPath = (room) => `${roomPath(room)}/play`;
const ADDRESS = 'raphaelbajet.com';

const LABEL = /^label\d+$/;
const PARAGRAPH = /^p\d+$/;
const labelPaths = (base) => keysOf(base, LABEL).map((key) => `${base}.${key}`);

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sameOrigin = (href) => new URL(href, window.location.href).origin === window.location.origin;

// Every room, in the Wall's order, on its shelf: a project's shelf is its category (the first project of a category
// names it), and a section of games or articles is a shelf of its own, named by its title
export function roomsOf(projects) {
    const shelves = [];
    projects.forEach((project) => {
        const list = project.items
            ? project.items.map((item) => ({ entry: item, base: `${project.id}.${item.id}`, color: item.color ?? project.color, collection: project }))
            : [{ entry: project, base: project.id, color: project.color }];
        list.forEach((room) => {
            const key = room.collection ? `collection:${room.collection.id}` : `kind:${readable(`${room.base}.category`).trim().toLowerCase()}`;
            let shelf = shelves.find((s) => s.key === key);
            if (!shelf) {
                shelf = { key, label: room.collection ? `${room.collection.id}.title` : `${room.base}.category`, rooms: [] };
                shelves.push(shelf);
            }
            shelf.rooms.push(Object.assign(room, {
                id: room.entry.id,
                slug: room.entry.slug ?? room.entry.id,
                // what plays inside the zone: an item's page, or a project's site (or the address in `play`)
                play: room.entry.play ?? room.entry.href ?? room.entry.links?.find((link) => link.icon === 'web')?.href,
                site: room.entry.href ?? room.entry.links?.find((link) => link.icon === 'web')?.href, // on its own
                kind: room.collection ? `${room.collection.id}.title` : `${room.base}.category`,
            }));
        });
    });
    return { shelves, rooms: shelves.flatMap((shelf) => shelf.rooms) };
}

// where the address is: the Wall, a room, or a room's page playing
function where(pathname, rooms) {
    const [slug, play] = pathname.slice(ZONE.length).split('/').filter(Boolean);
    const room = slug ? rooms.find((r) => r.slug === slug) : undefined;
    return { room, play: Boolean(room?.play && play === 'play'), lost: Boolean(slug && !room) };
}

// the clip's controls, drawn in currentColor
const CLIP_ICONS = {
    play: <path d="M8 5.5v13l10.5-6.5z" className="slop-icon-solid" />,
    pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" className="slop-icon-solid" />,
    muted: (
        <>
            <path d="M3.5 9.5h3.8L12 5.5v13l-4.7-4H3.5z" className="slop-icon-solid" />
            <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" className="slop-icon-line" />
        </>
    ),
    sound: (
        <>
            <path d="M3.5 9.5h3.8L12 5.5v13l-4.7-4H3.5z" className="slop-icon-solid" />
            <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4" className="slop-icon-line" />
        </>
    ),
};

// A clip that loops while it's on screen, muted until the viewer asks for sound, with a bar along the bottom that
// fills up to the loop. It loads only once it's scrolled to; it doesn't start by itself for viewers who turn motion
// off, or come back on after the viewer pauses it.
// A video's own sound skips when it starts over, so a clip with an `audio` file exactly one loop long plays that
// through Web Audio instead, which loops without a gap, and the picture keeps time with it
function Clip({ entry, base }) {
    const ref = useRef(null);
    const fillRef = useRef(null);
    const held = useRef(reducedMotion());
    const audio = useRef(null); // { context, buffer, heard } once the viewer first turns the sound on
    const [playing, setPlaying] = useState(false);
    const [sound, setSound] = useState(false);
    const [ready, setReady] = useState(false); // the loop's sound is decoded
    const [videoSound, setVideoSound] = useState(!entry.audio); // no loop file, or it wouldn't load

    useEffect(() => {
        ref.current.muted = !(sound && videoSound);
    }, [sound, videoSound]);

    useEffect(() => { // the loop plays from where the picture is, so what you hear lines up with what you see
        if (!playing || !sound || !ready) return;
        const { context, buffer } = audio.current;
        const video = ref.current;
        const latency = context.outputLatency || context.baseLatency || 0;
        const from = (video.currentTime + latency) % buffer.duration;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(context.destination);
        source.start(0, from);
        audio.current.heard = { from: from - latency, at: context.currentTime };
        return () => {
            source.stop();
            source.disconnect();
            audio.current.heard = null;
            video.playbackRate = 1;
        };
    }, [playing, sound, ready]);

    useEffect(() => () => audio.current?.context.close(), []);

    // the picture follows the sound: a little faster or slower when it drifts, or a jump when it's far off
    function follow(video) {
        const heard = audio.current?.heard;
        if (!heard || audio.current.context.state !== 'running') return;
        const { context, buffer } = audio.current;
        const length = buffer.duration;
        const now = (((heard.from + context.currentTime - heard.at) % length) + length) % length;
        const ahead = ((now - video.currentTime + 1.5 * length) % length) - length / 2; // the short way round the loop
        if (Math.abs(ahead) > 0.25) video.currentTime = now;
        const rate = Math.abs(ahead) > 0.25 ? 1 : 1 + Math.max(-0.1, Math.min(0.1, ahead * 2));
        if (Math.abs(video.playbackRate - rate) > 0.01) video.playbackRate = rate;
    }

    useEffect(() => {
        const video = ref.current;
        const observer = new IntersectionObserver(([seen]) => {
            if (!seen.isIntersecting) video.pause();
            else if (!held.current) video.play().catch(() => {});
        }, { threshold: 0.25 });
        observer.observe(video);
        return () => observer.disconnect();
    }, []);

    useEffect(() => { // the bar follows the clip every frame while it plays
        if (!playing) return;
        const video = ref.current;
        let frame;
        const draw = () => {
            if (video.duration) fillRef.current.style.transform = `scaleX(${video.currentTime / video.duration})`;
            follow(video);
            frame = requestAnimationFrame(draw);
        };
        draw();
        return () => cancelAnimationFrame(frame);
    }, [playing]);

    function togglePlay() {
        const video = ref.current;
        held.current = !video.paused;
        if (video.paused) video.play().catch(() => {});
        else video.pause();
    }

    function toggleSound() {
        setSound(!sound);
        if (sound || videoSound) return;
        if (audio.current) audio.current.context.resume();
        else loadSound();
    }

    // the first time the sound goes on. The context opens during that click, so the browser lets it play
    function loadSound() {
        let context;
        try {
            context = new AudioContext({ sampleRate: 48000 });
        } catch {
            setVideoSound(true);
            return;
        }
        audio.current = { context };
        fetch(entry.audio)
            .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(res.statusText))))
            .then((data) => context.decodeAudioData(data))
            .then((buffer) => {
                audio.current.buffer = buffer;
                setReady(true);
            })
            .catch(() => setVideoSound(true));
    }

    return (
        <div className="slop-clip">
            <video
                ref={ref}
                src={entry.video}
                poster={entry.poster}
                muted
                loop
                playsInline
                preload="none"
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onClick={togglePlay}
                aria-label={Slop.words(`${base}.imageAlt`)}
            />
            <div className="slop-clip-controls">
                <button className="slop-clip-button" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">{CLIP_ICONS[playing ? 'pause' : 'play']}</svg>
                </button>
                <button
                    className={`slop-clip-button slop-clip-sound${sound ? '' : ' slop-clip-muted'}`}
                    onClick={toggleSound}
                    aria-label="Sound"
                    aria-pressed={sound}
                    title={sound ? 'Mute' : 'Turn the sound on'}
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">{CLIP_ICONS[sound ? 'sound' : 'muted']}</svg>
                </button>
            </div>
            <div className="slop-clip-progress" aria-hidden="true"><span ref={fillRef} /></div>
        </div>
    );
}

// A screenshot in the viewer's color scheme: dark unless their system asks for light
function Shot({ entry, base }) {
    return (
        <picture>
            {entry.imageLight && <source srcSet={entry.imageLight} media="(prefers-color-scheme: light)" />}
            <img src={entry.image} alt={Slop.words(`${base}.imageAlt`)} />
        </picture>
    );
}

// The project itself, running in the room's big picture as soon as the room opens, ready to use: there's nothing to
// press, just the wait, with its screenshot and "Loading" over it until it's there. It's drawn at the size its
// screenshot was taken at and scaled to fit, so nothing jumps. P (`full`) grows this same frame to fill the zone, and
// Esc shrinks it back: it's never loaded twice, so it stays where you had it
const PAGE = { width: 1440, height: 810 };
const WIDE = '(min-width: 760px)'; // under this, 1440 pixels scaled to fit is too small to use: a tap opens it full

function useWide() {
    const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
    useEffect(() => {
        const query = window.matchMedia(WIDE);
        const change = () => setWide(query.matches);
        query.addEventListener('change', change);
        return () => query.removeEventListener('change', change);
    }, []);
    return wide;
}

function Running({ room, full, onEscape }) {
    const box = useRef(null);
    const frame = useRef(null);
    const [scale, setScale] = useState(0);
    const [src, setSrc] = useState(null);
    const [loaded, setLoaded] = useState(false);
    const [on, setOn] = useState(false);
    const escape = useRef(onEscape);
    escape.current = onEscape;

    // the page starts once this one is loaded and its frame laid out: started any earlier (a room opened by its
    // address), it can find itself with no size yet, and a page that draws with WebGL fails to set up
    useEffect(() => {
        if (!scale) return undefined;
        let wait;
        const start = () => {
            wait = requestAnimationFrame(() => {
                wait = requestAnimationFrame(() => setSrc(room.play));
            });
        };
        if (document.readyState === 'complete') start();
        else window.addEventListener('load', start, { once: true });
        return () => {
            cancelAnimationFrame(wait);
            window.removeEventListener('load', start);
        };
    }, [room.play, scale > 0]);

    useLayoutEffect(() => { // the picture's width, not this box's: full, this one fills the zone
        const el = box.current.parentElement;
        const fit = () => setScale(el.clientWidth / PAGE.width);
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!loaded) return undefined;
        const timer = setTimeout(() => setOn(true), 300); // its first frames drawn
        return () => clearTimeout(timer);
    }, [loaded]);

    // a page in this site: Esc in it comes back out (unless it has its own use for Esc)
    function hook() {
        setLoaded(true);
        if (room.entry.keepsEscape || !sameOrigin(room.play)) return;
        try {
            frame.current.contentWindow.addEventListener('keydown', (k) => {
                if (k.key === 'Escape' && !k.defaultPrevented) escape.current();
            });
        } catch { /* it went to another site */ }
    }

    useEffect(() => { // full, the keys go straight to it
        if (full && loaded && sameOrigin(room.play)) frame.current.contentWindow.focus();
    }, [full, loaded]);

    // scrolling down the room, the page passing under the pointer doesn't catch the wheel. Moving the pointer gives it
    // back at once
    useEffect(() => {
        const zone = box.current.closest('.slop-zone');
        let timer;
        const scrolling = () => {
            box.current?.classList.add('slop-passing');
            clearTimeout(timer);
            timer = setTimeout(() => box.current?.classList.remove('slop-passing'), 120);
        };
        zone.addEventListener('scroll', scrolling, { passive: true });
        return () => {
            clearTimeout(timer);
            zone.removeEventListener('scroll', scrolling);
        };
    }, []);

    return (
        <div onPointerMove={() => box.current.classList.remove('slop-passing')} className={`slop-live${full ? ' slop-play' : ''}${on ? ' slop-live-on' : ''}`} ref={box}>
            {scale > 0 && <iframe
                ref={frame}
                src={src ?? undefined}
                title={Slop.words(`${room.base}.title`)}
                allow="autoplay; fullscreen; clipboard-write; gamepad"
                style={full ? undefined : { width: PAGE.width, height: PAGE.height, transform: `scale(${scale})` }}
                onLoad={() => src && hook()}
            />}
            {!on && <span className="slop-loading" role="status"><Words path="ui.loading" /></span>}
        </div>
    );
}

// the PRs' caption ("Not merged, and no CI has run yet.") holds only while every PR is open, with no review from a
// person and no checks run
const captioned = (entry) => entry.visual !== 'prs'
    || (slopStats.projects[entry.id]?.prs ?? []).every((pr) => pr.state === 'open' && !pr.reviewed && !pr.checks);

// as GitHub last showed them (scripts/slop-stats.mjs): each repo and title a fact, its state in prStates
function PullRequests({ id }) {
    return (
        <ul className="slop-prs">
            {(slopStats.projects[id]?.prs ?? []).map((pr) => (
                <li key={pr.href}>
                    <span className={`slop-pr-state slop-pr-${pr.state}`}><Words path={`${id}.prStates.${pr.state}`} /></span>
                    <a href={pr.href} target="_blank" rel="noopener noreferrer"><Words path={`${id}.pr`} vars={{ repo: pr.repo, title: pr.title }} /></a>
                </li>
            ))}
        </ul>
    );
}

// A room's big picture: the project running in it, or its clip, its pull requests, or its screenshot. On a phone, and
// for viewers who turn motion off, the screenshot waits for a click. `captionsPicture`: the caption is about the
// screenshot (Spotify's has my own data), so it goes when the project runs
function Hero({ room, playing, onPlay, onEscape }) {
    const { entry, base } = room;
    const wide = useWide();
    const [asked, setAsked] = useState(false);
    const picture = entry.visual === 'image' || entry.visual === undefined;
    const running = room.play && (playing || (picture && wide && (asked || !reducedMotion())));
    const project = running && <Running room={room} full={playing} onEscape={onEscape} />;
    let visual;
    if (entry.visual === 'video') {
        visual = <div className="slop-hero-video"><Clip entry={entry} base={base} />{project}</div>;
    } else if (entry.visual === 'prs') {
        visual = <PullRequests id={entry.id} />;
    } else {
        const waiting = room.play && !running;
        visual = (
            <div className={`slop-hero-box${waiting ? ' slop-playable' : ''}`} onClick={waiting ? () => (wide ? setAsked(true) : onPlay()) : undefined}>
                <Shot entry={entry} base={base} />
                {project}
            </div>
        );
    }
    return (
        <figure className="slop-hero">
            {visual}
            {Slop.plain(textAt(`${base}.caption`) ?? '') && captioned(entry) && !(running && entry.captionsPicture) && <figcaption><Words path={`${base}.caption`} links /></figcaption>}
        </figure>
    );
}

function Labels({ base }) {
    const labels = labelPaths(base);
    if (!labels.length) return null;
    return (
        <ul className="slop-labels" aria-label="Labels">
            {labels.map((label) => <li key={label}><Words path={label} /></li>)}
        </ul>
    );
}

// "What is it?", "How did it do it?" (the agents' part) and "What did I do?" (mine). A part with nothing in it
// is left out of the site. While running `npm run edit`, an empty paragraph shows as still to write, to fill in
// from the editor, and each part is a list there: the editor adds paragraphs to it and takes them out. A blank line
// in a paragraph starts a new one on the page
function Story({ base }) {
    return ['what', 'how', 'role'].map((part) => {
        const group = `${base}.${part}`;
        const paragraphs = keysOf(group, PARAGRAPH).map((key) => `${group}.${key}`);
        const written = (path) => Slop.plain(Slop.get(path)).trim();
        const shown = EDITING ? paragraphs : paragraphs.filter(written);
        if (!shown.length && !(EDITING && textAt(group))) return null;
        // a heading is an agent's until you write anything in its section: then it's yours, in that room alone
        const yours = Slop.share(paragraphs.map((path) => Slop.get(path))).fraction > 0;
        return (
            <section className="slop-story" key={part} {...slopList(group)}>
                <h4><Words path={`headings.${part}`} approved={yours} /></h4>
                {shown.map((path) => (written(path)
                    ? Slop.paragraphs(path).map((html, i) => <p key={`${path}.${i}`} data-slop-ref={path} dangerouslySetInnerHTML={{ __html: html }} />)
                    : <p key={path} className="slop-story-empty"><Words path={path} links /></p>))}
            </section>
        );
    });
}

// 2026-11-23 → Nov 23, 2026; 2026-11 → Nov 2026
const asDay = (date) => date && new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const asMonth = (month) => new Date(`${month}-01`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

// a fact, so it shows as data in "Data since {since}" (headings.statsSince); each room fills in its own (facts)
Slop.vars.since = asDay(slopStats.updated);

// A room's {name}s, all facts from scripts/slop-stats.mjs: {when} (Nov 2026, or Oct – Nov 2026), {since} (the day
// its numbers last changed), and the slop editor's {version} and {released}, and the Good First Token PRs: {prs} (12 PRs)
// and how many are {merged}
function facts(id) {
    const counts = slopStats.projects[id];
    if (!counts) return undefined;
    const many = counts.prs?.length;
    return Object.fromEntries(Object.entries({
        when: counts.from && (counts.from === counts.to ? asMonth(counts.from)
            : `${counts.from.slice(0, 4) === counts.to.slice(0, 4) ? asMonth(counts.from).split(' ')[0] : asMonth(counts.from)} – ${asMonth(counts.to)}`),
        since: asDay(counts.updated),
        version: counts.version,
        released: asDay(counts.released),
        prs: counts.prs && `${many} PR${many === 1 ? '' : 's'}`,
        merged: counts.prs?.filter((pr) => pr.state === 'merged').length,
    }).filter(([, value]) => value != null));
}

const hoursOf = (room) => slopStats.projects[room.id]?.hours ?? 0;

// the Monday of a day's week, 2026-11-26 → 2026-11-23 (the Analytics project counts `weeks` the same way)
function monday(date) {
    const at = new Date(`${date}T00:00:00Z`);
    at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7));
    return at.toISOString().slice(0, 10);
}

// every week since the oldest session counted, each with this project's agent hours
function weeksOf(counts) {
    const out = [];
    const last = monday(slopStats.updated);
    for (let at = new Date(`${monday(slopStats.since ?? slopStats.updated)}T00:00:00Z`); at.toISOString().slice(0, 10) <= last; at.setUTCDate(at.getUTCDate() + 7)) {
        const key = at.toISOString().slice(0, 10);
        out.push({ key, hours: counts.weeks?.[key] ?? 0 });
    }
    return out;
}

const weekLabel = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

// a date under the first week, the first week of each month, and the last week, each over its own bar
function Ticks({ weeks }) {
    const at = (i) => `${((i + 0.5) * 100) / weeks.length}%`;
    const marks = [{ key: weeks[0].key, left: '0', text: weekLabel(weeks[0].key) }];
    weeks.forEach((week, i) => {
        if (i > 1 && i < weeks.length - 2 && week.key.slice(5, 7) !== weeks[i - 1].key.slice(5, 7)) marks.push({ key: week.key, left: at(i), text: weekLabel(week.key).split(' ')[0] });
    });
    if (weeks.length > 1) marks.push({ key: weeks.at(-1).key, left: '100%', text: weekLabel(weeks.at(-1).key) });
    return <div className="slop-ticks" aria-hidden="true">{marks.map((mark) => <span key={mark.key} style={{ left: mark.left }}>{mark.text}</span>)}</div>;
}

// [count, its label, for one]
const STATS = [['hours', 'hours', 'hour'], ['agents', 'agents', 'agent'], ['sessions', 'sessions', 'session'], ['commits', 'commits', 'commit']];
const asNumber = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 1 : 0 });

// What went into a project, counted from git and every coding agent's logs by Raphael's Analytics
// project, updated every night (scripts/slop-stats.mjs): numbers, so nobody's words, and its agent hours week by week. Commits are all
// of git's; the rest only go back to the oldest log counted
function Work({ id }) {
    const counts = slopStats.projects[id];
    if (!counts) return null;
    const weeks = weeksOf(counts);
    const most = Math.max(...weeks.map((week) => week.hours), 0.01);
    return (
        <aside className="slop-work">
            <h4><Words path="ui.agentWork" /></h4>
            <div className="slop-nums">
                {STATS.map(([key, many, one]) => (
                    <div key={key}>
                        <b>{counts[key] === null ? '–' : asNumber(counts[key] ?? 0)}</b>
                        <span>
                            <Words path={`ui.stats.${counts[key] === 1 ? one : many}`} />
                            {counts[key] === null && <> <Words path="ui.stats.notInGit" /></>}
                        </span>
                    </div>
                ))}
            </div>
            {weeks.some((week) => week.hours > 0) ? (
                <>
                    <div className="slop-bars" role="img" aria-label={Slop.words('ui.perWeek')}>
                        {weeks.map((week) => (
                            <div
                                key={week.key}
                                className={week.hours ? undefined : 'slop-bar-zero'}
                                style={{ height: week.hours ? `${Math.max(4, (100 * week.hours) / most)}%` : 0 }}
                                title={`${weekLabel(week.key)}: ${week.hours.toFixed(1)} h`}
                            />
                        ))}
                    </div>
                    <Ticks weeks={weeks} />
                </>
            ) : <p className="slop-work-note"><Words path="ui.noSessions" /></p>}
            <p className="slop-work-since"><Words path="headings.statsSince" vars={facts(id)} /></p>
        </aside>
    );
}

// A link out of a room, as a button: its label, and ↗ when it opens a tab of its own
function RoomLink({ link, path }) {
    return link.internal ? (
        <Link to={link.href} className="slop-btn"><Words path={path} /></Link>
    ) : (
        <a href={link.href} target="_blank" rel="noopener noreferrer" className="slop-btn"><Words path={path} /> ↗</a>
    );
}

// The slop editor's premise, in its room (`demo` in slopProjects.json): the package's Slop-o-meter for this room
// alone, with a pie of who wrote the room's words and a tag for each author. Its switch follows the page's until it's
// flipped here, and pointing at a tag dims everyone else's words in the room
function SlopDemo({ base }) {
    return (
        <div className="slop-demo">
            <p className="slop-demo-note"><Words path={`${base}.demo`} /></p>
            <SlopMeter path={base} />
        </div>
    );
}

// one tile on the Wall: the room's picture (moving while it's the one picked), its name, its tagline (two lines at most)
// and when and how much
function Tile({ room, on, moving, onOpen, onSelect, onPoint }) {
    const hours = hoursOf(room);
    const f = facts(room.id);
    return (
        <button
            className={`slop-tile${on ? ' slop-tile-on' : ''}`}
            data-slug={room.slug}
            style={{ '--c': room.color }}
            onClick={() => onOpen(room)}
            onFocus={() => onSelect(room.slug)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onPoint(room.slug)}
        >
            <span className="slop-tile-pic">
                <TilePicture entry={room.entry} playing={on && moving} />
                {Slop.plain(textAt(`${room.base}.badge`) ?? '') && <span className="slop-badge"><Words path={`${room.base}.badge`} /></span>}
            </span>
            <span className="slop-tile-name"><span className="slop-tab" aria-hidden="true" /><Words path={`${room.base}.title`} /></span>
            <span className="slop-tile-line"><Words path={`${room.base}.tagline`} vars={f} /></span>
            <span className="slop-tile-meta">
                <Words path={`${room.base}.when`} vars={f} />
                {hours >= 1 && <> · <Words path="ui.agentHrs" vars={{ hours: Math.round(hours) }} /></>}
            </span>
        </button>
    );
}

// whether tiles may move: not for viewers who turn motion off, or save data
function useMotion() {
    const allowed = () => !reducedMotion() && !navigator.connection?.saveData;
    const [motion, setMotion] = useState(allowed);
    useEffect(() => {
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const change = () => setMotion(allowed());
        query.addEventListener('change', change);
        return () => query.removeEventListener('change', change);
    }, []);
    return motion;
}

// On a touch screen there's no pointing, so the tile picked is the one nearest the middle as you scroll. A row's tiles
// take turns, left to right, while it crosses the middle; and near the top and bottom of the page the line they cross
// slides to the screen's edge, so the first and last ones get theirs
function useMiddleTile(ref, onSelect) {
    const pick = useRef(onSelect);
    pick.current = onSelect;
    useEffect(() => {
        if (!window.matchMedia('(hover: none)').matches) return;
        const el = ref.current.closest('.slop-zone');
        let frame = 0;
        const look = () => {
            frame = 0;
            const height = el.clientHeight;
            const left = el.scrollHeight - height - el.scrollTop;
            let line = height / 2;
            if (el.scrollTop < line) line = el.scrollTop;
            else if (left < line) line = height - left;
            const width = ref.current.clientWidth;
            let best = null, nearest = Infinity;
            for (const tile of ref.current.querySelectorAll('.slop-tile')) {
                const box = tile.getBoundingClientRect();
                const turn = ((box.left + box.width / 2) / width - 0.5) * box.height;
                const away = Math.abs(box.top + box.height / 2 + turn - line);
                if (away < nearest) [best, nearest] = [tile, away];
            }
            if (best) pick.current(best.dataset.slug);
        };
        const scroll = () => { frame ||= requestAnimationFrame(look); };
        el.addEventListener('scroll', scroll, { passive: true });
        return () => {
            el.removeEventListener('scroll', scroll);
            cancelAnimationFrame(frame);
        };
    }, []);
}

// The front: my words, the color key and the Slop-o-meter, then every room's tile, shelved by kind
function Wall({ shelves, selected, onOpen, onSelect, onPoint }) {
    const moving = useMotion();
    const ref = useRef(null);
    useMiddleTile(ref, onSelect);
    return (
        <div className="slop-wall">
            <div className="slop-intro">
                <p className="slop-disclaimer"><Words path="intro.disclaimer" links /></p>
                <p className="slop-color-key"><Words path="intro.colorKey" links /></p>
                <div className="slop-reader-meter"><SlopMeter /></div>
            </div>
            <div className="slop-wall-head">
                <h2><Words path="intro.overviewTitle" /></h2>
                <span><Words path="intro.overviewNote" /></span>
            </div>
            <div className="slop-shelves" ref={ref}>
                {shelves.map((shelf) => (
                    <section className="slop-shelf" key={shelf.key} aria-label={readable(shelf.label)}>
                        {shelf.rooms.map((room, i) => (
                            <div className="slop-place" key={room.slug}>
                                {i === 0 && (
                                    <div className="slop-shelf-head">
                                        <h2><Words path={shelf.label} /></h2>
                                        <span><Words path={shelf.rooms.length === 1 ? 'ui.oneRoom' : 'ui.rooms'} vars={{ n: shelf.rooms.length }} /></span>
                                    </div>
                                )}
                                <Tile room={room} on={room.slug === selected} moving={moving} onOpen={onOpen} onSelect={onSelect} onPoint={onPoint} />
                            </div>
                        ))}
                    </section>
                ))}
            </div>
        </div>
    );
}

// A room: its kind, name and tagline, when and how it stands, its buttons, its big picture, its story beside the
// agents' work, and the next room
function Room({ room, next, playing, onPlay, onEscape, onOpen, roomRef }) {
    const wide = useWide();
    const { entry, base } = room;
    const f = facts(room.id);
    return (
        <article className="slop-room" data-slop-section style={{ '--c': room.color }} ref={roomRef} tabIndex={-1} aria-label={Slop.words(`${base}.title`)}>
            <div className="slop-eyebrow">
                <span><Words path={room.kind} /></span>
                {room.collection && Slop.plain(textAt(`${room.collection.id}.tagline`) ?? '') && <span className="slop-eyebrow-note"><Words path={`${room.collection.id}.tagline`} /></span>}
            </div>
            <h1><Words path={`${base}.title`} /></h1>
            <p className="slop-lede"><Words path={`${base}.tagline`} links vars={f} /></p>
            <div className="slop-sub">
                <span>
                    <Words path={`${base}.when`} vars={f} />
                    {textAt(`${base}.status`) != null && <> · <Words path={`${base}.status`} vars={f} /></>}
                </span>
                <Labels base={base} />
            </div>
            <div className="slop-actions">
                {room.play && (
                    <button className="slop-btn slop-btn-primary" onClick={onPlay}>
                        <span aria-hidden="true">{wide ? '⤢' : '▶'}</span> <Words path={wide ? 'ui.expand' : 'ui.play'} /> <kbd>P</kbd>
                    </button>
                )}
                {entry.href && textAt(`${base}.open`) != null && (
                    <a className="slop-btn" href={entry.href} target="_blank" rel="noopener noreferrer"><Words path={`${base}.open`} /> ↗</a>
                )}
                {entry.links.map((link, i) => <RoomLink key={link.href} link={link} path={`${base}.link${i + 1}`} />)}
            </div>
            <Hero room={room} playing={playing} onPlay={onPlay} onEscape={onEscape} key={room.slug} />
            <div className="slop-body">
                <div>
                    {entry.demo && <SlopDemo base={base} />}
                    <Story base={base} />
                </div>
                <Work id={room.id} />
            </div>
            <button className="slop-next-room" style={{ '--c': next.color }} onClick={() => onOpen(next)}>
                <TilePicture entry={next.entry} className="slop-mini" />
                <span className="slop-next-text">
                    <small><Words path="ui.nextRoom" /></small>
                    <b><Words path={`${next.base}.title`} /></b>
                    <span className="slop-next-line"><Words path={`${next.base}.tagline`} /></span>
                </span>
                <kbd>→</kbd>
            </button>
        </article>
    );
}

// the step to the room before or after, with its picture and its color
function Step({ room, dir, onOpen }) {
    const title = <span className="slop-step-title"><Words path={`${room.base}.title`} /></span>;
    const mini = <TilePicture entry={room.entry} className="slop-mini" />;
    return (
        <button className={`slop-step slop-step-${dir}`} style={{ '--c': room.color }} onClick={() => onOpen(room)}>
            {dir === 'prev' ? <><kbd>←</kbd>{mini}{title}</> : <>{title}{mini}<kbd>→</kbd></>}
        </button>
    );
}

// every text under a group, by its path
function textPaths(path) {
    const node = textAt(path);
    if (node == null) return [];
    if (typeof node === 'string' || Array.isArray(node)) return [path];
    return Object.keys(node).filter((key) => !key.startsWith('_')).flatMap((key) => textPaths(`${path}.${key}`));
}

function SlopZone({ projects, onLeave, leaveRef }) {
    const location = useLocation();
    const navigate = useNavigate();
    const { shelves, rooms } = roomsOf(projects);
    const here = where(location.pathname, rooms);
    const { room, play } = here;
    const view = play ? 'play' : room ? 'room' : 'wall';
    const index = room ? rooms.indexOf(room) : -1;
    const prev = room && rooms[(index - 1 + rooms.length) % rooms.length];
    const next = room && rooms[(index + 1) % rooms.length];

    const [selected, setSelected] = useState(() => room?.slug ?? rooms[0].slug); // the tile the arrows move from
    const keyed = useRef(0); // when an arrow last moved it
    const innerRef = useRef(null);
    const roomRef = useRef(null);
    const wallScroll = useRef(0);
    const shown = useRef(null); // { view, slug } last drawn
    const latest = useRef(null); // this render's handlers, for listeners set up once
    const scroller = () => innerRef.current?.closest('.slop-zone');

    // Every move inside the zone is a step in the browser's history, which remembers the address it came from: going
    // back up (Esc, the button top right) to where you just were is Back, so history doesn't fill up with repeats
    const go = (to) => navigate(to, { state: { from: location.pathname } });
    const open = (r) => go(roomPath(r));
    const startPlay = () => room?.play && go(playPath(room));
    function toWall() {
        if (!room) return;
        if (location.state?.from === ZONE) navigate(-1);
        else go(ZONE);
    }
    function up() {
        if (!room) return onLeave();
        const to = play ? roomPath(room) : ZONE;
        if (location.state?.from === to) navigate(-1);
        else go(to);
    }

    useEffect(() => { // an address with no room behind it is the Wall's
        if (here.lost) navigate(ZONE, { replace: true, state: location.state });
    }, [here.lost]);

    useEffect(() => { // back on the Wall, the room you were in is the one picked
        if (room) setSelected(room.slug);
    }, [room?.slug]);

    const tile = (slug) => innerRef.current?.querySelector(`.slop-tile[data-slug="${slug}"]`);

    // where you are on the page: the Wall keeps its place while you're in a room, a new room starts at its top, and
    // focus goes where the keys work
    useLayoutEffect(() => {
        const el = scroller();
        const was = shown.current;
        const slug = room?.slug ?? null;
        // (not while you're typing in the slop editor, which may have brought you here to show you a text)
        const typing = document.activeElement?.closest?.('.slop-panel');
        if (view === 'wall') {
            if (was && was.view !== 'wall') el.scrollTop = wallScroll.current;
            if (!typing) tile(selected)?.focus({ preventScroll: true });
        } else if (view === 'room') {
            if (!was || was.slug !== slug) el.scrollTop = 0;
            if (!typing) roomRef.current?.focus({ preventScroll: true });
        } else if (!typing && !sameOrigin(room.play)) {
            leaveRef.current?.focus({ preventScroll: true }); // Esc works out here; a click goes into the page
        }
        shown.current = { view, slug };
    }, [view, room?.slug]);

    useEffect(() => { // the Wall's place, as you scroll it
        const el = scroller();
        const keep = () => {
            if (shown.current?.view === 'wall') wallScroll.current = el.scrollTop;
        };
        el.addEventListener('scroll', keep, { passive: true });
        return () => el.removeEventListener('scroll', keep);
    }, []);

    // The arrows move to the nearest tile on screen in their direction, whatever the shelves' layout
    function move(dir) {
        const tiles = [...innerRef.current.querySelectorAll('.slop-tile')];
        const cur = tile(selected) ?? tiles[0];
        const c = cur.getBoundingClientRect();
        const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
        let best = null, bestScore = Infinity;
        for (const t of tiles) {
            if (t === cur) continue;
            const b = t.getBoundingClientRect();
            const dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy;
            const along = { left: -dx, right: dx, up: -dy, down: dy }[dir];
            const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
            if (along <= 4) continue;
            const score = along + across * 2.5;
            if (score < bestScore) {
                bestScore = score;
                best = t;
            }
        }
        if (!best) return;
        keyed.current = performance.now();
        setSelected(best.dataset.slug);
        best.focus({ preventScroll: true });
        best.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    }

    // Pointing at a tile picks it, like the arrows do (unless an arrow just scrolled the Wall under a still pointer). The
    // focus follows if it was on a tile, so the keys carry on from there
    function point(slug) {
        if (performance.now() - keyed.current < 700) return;
        setSelected(slug);
        if (document.activeElement?.classList.contains('slop-tile')) tile(slug)?.focus({ preventScroll: true });
    }

    latest.current = { up, move, open, startPlay, view, room, prev, next, rooms, selected };

    useEffect(() => { // the keys: letters and arrows only (an AZERTY keyboard has no easy [ ] or /)
        const handleKey = (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const now = latest.current;
            const editor = document.querySelector('.slop-panel:not([hidden])');
            if (e.key === 'Escape') { // closes the slop editor first (unless it's for something in there), then goes up
                if (editor) {
                    if (!editor.contains(e.target)) editor.querySelector('.sp-close')?.click();
                    return;
                }
                e.preventDefault();
                now.up();
                return;
            }
            if (editor?.contains(e.target) || e.target.isContentEditable || e.target.closest?.('input, textarea, select')) return;
            if (now.view === 'play') return;
            if (now.view === 'room') {
                if (e.key === 'ArrowRight') now.open(now.next);
                else if (e.key === 'ArrowLeft') now.open(now.prev);
                else if (e.key === 'p' || e.key === 'P') now.startPlay();
                else return;
                e.preventDefault();
                return;
            }
            const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
            if (dir) {
                e.preventDefault();
                now.move(dir);
            } else if (e.key === 'Enter') {
                const active = document.activeElement;
                if (active?.closest('a, button, [tabindex]') && !active.classList.contains('slop-tile')) return; // its own Enter
                e.preventDefault();
                now.open(now.rooms.find((r) => r.slug === now.selected));
            }
        };
        document.addEventListener('keydown', handleKey);
        return () => document.removeEventListener('keydown', handleKey);
    }, []);

    // Esc in a page of this site: full, back to its room; in the room, the keys come back to the room
    function outOfPage() {
        if (latest.current.view === 'play') latest.current.up();
        else roomRef.current?.focus({ preventScroll: true });
    }

    // In `npm run edit`, the slop editor can show a text that's in another room (or on the Wall, or only while a page
    // plays) by going there while it's being edited, and back after
    const at = useRef(location);
    at.current = location;
    useEffect(() => {
        const visit = (path) => () => {
            const { pathname, state } = at.current;
            if (pathname === path) return undefined;
            navigate(path, { replace: true, state });
            return () => {
                if (at.current.pathname === path) navigate(pathname, { replace: true, state });
            };
        };
        const show = (paths, path) => paths.forEach((p) => Slop.reveal(p, visit(path)));
        rooms.forEach((r) => show(textPaths(r.base), roomPath(r)));
        projects.filter((p) => p.items?.length).forEach((p) => show([`${p.id}.title`, `${p.id}.tagline`], `${ZONE}/${roomsOf([p]).rooms[0].slug}`));
        const first = rooms[0];
        const playable = rooms.find((r) => r.play);
        show([...textPaths('intro'), 'ui.leave', 'ui.rooms', 'ui.oneRoom', 'ui.agentHrs'], ZONE);
        show([...textPaths('headings'), ...textPaths('ui')].filter((p) => !p.startsWith('intro.') && !['ui.leave', 'ui.rooms', 'ui.oneRoom', 'ui.agentHrs', 'ui.backToRoom', 'ui.openAlone', 'ui.noSessions', 'ui.stats.notInGit'].includes(p)), roomPath(first));
        show(['ui.backToRoom', 'ui.openAlone'], playPath(playable));
        const unseen = rooms.find((r) => !(slopStats.projects[r.id]?.hours > 0));
        if (unseen) show(['ui.noSessions'], roomPath(unseen));
        const unversioned = rooms.find((r) => slopStats.projects[r.id]?.commits === null);
        if (unversioned) show(['ui.stats.notInGit'], roomPath(unversioned));
    }, []);

    const backLabel = play ? <Words path="ui.backToRoom" /> : room ? <Words path="ui.allSlop" />
        : <><span aria-hidden="true">←</span> <Words path="ui.leave" /> <Words path="intro.title" /></>;

    return (
        <div className={`slop-inner slop-${view === 'wall' ? 'on-wall' : 'in-room'}`} ref={innerRef}>
            <header className="slop-topbar">
                <div className="slop-brand">
                    <button className="slop-wordmark" onClick={toWall}><Words path="intro.title" /></button>
                    <span className="slop-address">
                        {play
                            ? <a href={room.site} target="_blank" rel="noopener noreferrer"><Words path="ui.openAlone" /> ↗</a>
                            : <>{ADDRESS}<b>{room ? roomPath(room) : ZONE}</b></>}
                    </span>
                </div>
                <nav className="slop-steps" aria-label="Rooms either side">
                    {room && <><Step room={prev} dir="prev" onOpen={open} /><Step room={next} dir="next" onOpen={open} /></>}
                </nav>
                <button ref={leaveRef} className="slop-back" onClick={up}>{backLabel} <kbd>Esc</kbd></button>
            </header>
            <main className="slop-main">
                {room
                    ? <Room room={room} next={next} playing={play} onPlay={startPlay} onEscape={outOfPage} onOpen={open} roomRef={roomRef} />
                    : <Wall shelves={shelves} selected={selected} onOpen={open} onSelect={setSelected} onPoint={point} />}
            </main>
        </div>
    );
}

export default SlopZone;
