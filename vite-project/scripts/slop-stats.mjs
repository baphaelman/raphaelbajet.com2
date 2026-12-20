// Keeps src/slopStats.json up to date: each Slop Zone project's commits (from its git repos), the agents, sessions
// and agent hours that went into it (from every coding agent's logs: Claude Code's transcripts here, the rest, from T3,
// Codex and Antigravity, in agent-sessions.mjs), its agent hours week by
// week (`weeks`: by the Monday each session started, for the bar in its room), the months it was worked on (`from`,
// `to`: its commits and sessions), and the day any of that last changed (`updated`). The slop editor also
// gets its latest version on npm, and Good First Token my PRs through it, from GitHub (`gh`). It runs before every commit
// (.githooks/pre-commit) and `npm run dev`, or on its own with `npm run slop-stats`.
//
// Claude Code deletes transcripts after a while (30 days unless `cleanupPeriodDays` says otherwise), so every session
// counted is kept in scripts/slopSessions.json and stays counted once its transcript is gone. Only new transcripts,
// and ones that have grown, are read again: one that shrank (part of it cleaned up) keeps what was counted from it,
// so no count ever goes down. `since` is the day the oldest counted session started, which the zone states.
// slopSessions.json is committed: it keeps only hashed keys, days, hours and project ids, never what was said or run.
import { addAgentSessions, agentKey, claudeDirs, identifier, PRIVATE } from './agent-sessions.mjs';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { env } from 'node:process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CODING = join(homedir(), 'Desktop/Coding');
const STATS = new URL('../src/slopStats.json', import.meta.url);
const SESSIONS = new URL('./slopSessions.json', import.meta.url);
const SITE = fileURLToPath(new URL('..', import.meta.url));
// SLOP_RESCAN=1 places every transcript still on disk again, after PROJECTS changes
const RESCAN = Boolean(env.SLOP_RESCAN);

// Each project: what in a session's tool calls points at it, and where its commits are (`repo`, or a list of them).
// Othello isn't in git. The AI-rticles (`site`) are in this repo since 2026-11-24 (public/slop/play and articles/);
// The Comma Pump's earlier commits are in its old repo. Good First Token is someone else's repo, so only my commits
// count. Apex was first built in a T3 scratch folder, then moved to ~/Desktop/Coding/apex, and its public site is
// cloned at studio/pages there. Every project here ships its numbers in the site's bundle: never add a private one
// (BART), or one that isn't published (Borrowed Light)
const PROJECTS = {
    'rhyme-xray': { paths: [/rhyme-xray/], repo: join(CODING, 'rhyme-xray-v2') },
    algorhythms: { paths: [/\/algorhythms\b/, /baphaelman\/algorhythms/], repo: join(homedir(), 'algorhythms') },
    'spotify-unwrapped': {
        paths: [/Spotify \(Un\)Wrapped/, /Spotify-Un-Wrapped/, /Spotify Unwrapped/, /Coding\/spotify\b/],
        repo: join(CODING, 'Spotify (Un)Wrapped'),
    },
    'paper-othello': { paths: [/games\/othello/, /othello\//] },
    'comma-pump': { paths: [/tuning-explainer/, /tuning\.html/, /slop\/play\/comma-pump/, /articles\/comma-pump/], repo: join(CODING, 'AIrticles-archived/tuning-explainer'), site: 'comma-pump' },
    'single-cycles': { paths: [/single-cycles/, /singleCycles/], site: 'single-cycles' },
    'everything-rhymes': { paths: [/everything-rhymes/], site: 'everything-rhymes' },
    'thin-forest': { paths: [/thin-forest/], site: 'thin-forest' },
    'thick-forest': { paths: [/thick-forest/], site: 'thick-forest' },
    apex: {
        paths: [/Coding\/apex\b/, /baphaelman\/apex\b/, /baphaelman\.github\.io\/apex\b/, /2026-12-20-create-an-animation-of-a-43e3bc15/],
        repo: [join(CODING, 'apex'), join(CODING, 'apex/studio/pages')],
    },
    'before-the-download': { paths: [/before-the-download/, /beforethedownload/], repo: join(homedir(), '.t3/projects/before-the-download/before-the-download') },
    lightbox: { paths: [/Coding\/lightbox\b/, /lightbox-photos/], repo: join(CODING, 'lightbox') },
    'good-first-token': { paths: [/goodfirsttoken/], repo: join(CODING, 'oss/goodfirsttoken'), author: '@rapss-MacBook' },
    'slop-editor': { paths: [/(?:Coding|worktrees)\/slop-editor\b/, /Coding\/slopometer\b/], repo: join(CODING, 'slop-editor') },
    // not in the zone, but their sessions shouldn't land in a project that is
    'slop-zone': { paths: [/raphaelbajet\.com(?![\w./-]*\/(?:slop\/play|articles)\/)/] }, // the AI-rticles in it are theirs
    trivia: { paths: [/\/trivia\b/] },
    'craft-prs': { paths: [/craft-libs/, /artcraft/, /craft-fix/] }, // was in the zone until 2026-11-30
};

// Work that must never show: BART (private) and Borrowed Light (the ray tracer book, not published). It is placed like
// a project, so its sessions can't land in one that shows, and whatever it starts stays private too (its own folders,
// worktrees and T3 scratch folders named for it). Flags are dropped: write each path as it appears
const PRIVATE_PATHS = [/Coding\/BART\b/, /worktrees\/BART\b/, /scratch\/[\w-]*-bart-/, /rust-raytracer-book/, /borrowed-light/];

// sessions their tool calls don't place: started in ~, about no project, or about one that runs another's code
const PLACED = {
    'cdad85b3-0ffb-485e-a4b7-7609077c80df': 'algorhythms',
    'e4ef60d7-ec54-4b59-8f65-4378b84c898f': 'algorhythms',
    'f7d403d0-89cf-45f8-808e-943c3817d82e': null, // brainstorming
    '151e4320-d910-4f69-81e4-ab8717bb1128': 'everything-rhymes', // wrote it, reading Rhyme X-ray's engine all along
};

const PLACES = { ...PROJECTS, [PRIVATE]: { paths: PRIVATE_PATHS } };
const MENTIONS = Object.entries(PLACES).map(([id, project]) => [id, new RegExp(project.paths.map((path) => path.source).join('|'), 'g')]);

const GAP_CAP = 30 * 60; // seconds: a longer gap inside a turn is the machine asleep, not work

const readJson = (url, fallback) => (existsSync(url) ? JSON.parse(readFileSync(url, 'utf8')) : fallback);

// a turn starts with a message from a person (or a notification), not a tool result
function startsTurn(entry) {
    if (entry.type !== 'user' || entry.isMeta) return false;
    const content = entry.message?.content;
    if (typeof content === 'string') return true;
    return Array.isArray(content) && !content.some((c) => c?.type === 'tool_result');
}

// one transcript: its working seconds (gaps between entries within a turn), and how often each project shows up
// in its tool calls, and in the folder it ran in
async function scan(path, hits, folders) {
    const turns = [];
    let first = null;
    for await (const line of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
        let entry;
        try {
            entry = JSON.parse(line);
        } catch {
            continue;
        }
        if (!entry.timestamp) continue;
        const t = Date.parse(entry.timestamp) / 1000;
        first ??= t;
        if (startsTurn(entry) || !turns.length) turns.push([]);
        turns[turns.length - 1].push(t);
        if (entry.type === 'assistant' && Array.isArray(entry.message?.content)) {
            entry.message.content.filter((c) => c?.type === 'tool_use').forEach((c) => {
                const input = JSON.stringify(c.input ?? {});
                MENTIONS.forEach(([id, mention]) => { hits[id] = (hits[id] ?? 0) + (input.match(mention)?.length ?? 0); });
            });
        }
        if (entry.cwd) {
            MENTIONS.forEach(([id, mention]) => {
                if (entry.cwd.match(mention)) folders[id] = (folders[id] ?? 0) + 1;
            });
        }
    }
    let work = 0;
    turns.forEach((times) => times.slice(1).forEach((t, i) => {
        const gap = t - times[i];
        if (gap > 0 && gap <= GAP_CAP) work += gap;
    }));
    return { work, first };
}

const top = (counts) => Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

// the project an agent's tool calls mention most (its folder breaks a tie), or else `fallback`, or the folder
function place(hits, folders, fallback) {
    const scores = Object.fromEntries(Object.keys(PLACES).map((id) => [id, (hits[id] ?? 0) + 0.01 * (folders[id] ?? 0)]));
    const [hit, score] = top(scores);
    if (score >= 1) return hit;
    return fallback ?? top(folders)?.[0] ?? 'unknown';
}

const day = (seconds) => new Date(seconds * 1000).toLocaleDateString('en-CA'); // 2026-11-22, in local time

// Claude Code's sessions, under hashed keys (agentKey('claude', id); earlier ones were saved under their ids)
async function countSessions(saved) {
    const known = Object.fromEntries(Object.entries(saved).map(([key, session]) => [key.includes(':') ? key : agentKey('claude', key), session]));
    const sessions = { ...known };
    for (const transcripts of claudeDirs()) for (const folder of readdirSync(transcripts)) {
        if (folder.includes('t3code-claude-title') || folder.endsWith('-caches-claude-title')) continue; // T3 naming threads
        const dir = join(transcripts, folder);
        if (!statSync(dir).isDirectory()) continue;
        for (const file of readdirSync(dir).filter((name) => name.endsWith('.jsonl'))) {
            const id = file.slice(0, -'.jsonl'.length);
            const key = agentKey('claude', id);
            const subDir = join(dir, id, 'subagents');
            const subagents = existsSync(subDir) ? readdirSync(subDir).filter((name) => name.endsWith('.jsonl')) : [];
            const paths = [join(dir, file), ...subagents.map((name) => join(subDir, name))];
            const bytes = paths.reduce((sum, path) => sum + statSync(path).size, 0);
            if (known[key]?.bytes > bytes || (known[key]?.bytes === bytes && !RESCAN)) continue;

            // The session counts for the project its own agent worked on, and each of its subagents for the one that
            // subagent did (its session's, if it touched no project's files)
            const agents = [];
            let first = null;
            for (const path of paths) {
                const hits = {};
                const folders = {};
                const result = await scan(path, hits, folders);
                first ??= result.first;
                let project = place(hits, folders, agents[0]?.project);
                if (id in PLACED) project = agents.length ? agents[0].project : PLACED[id];
                if (agents[0]?.project === PRIVATE) project = PRIVATE; // a private session's helpers stay private
                agents.push({ project, hours: Math.round((result.work / 3600) * 1000) / 1000 });
            }
            sessions[key] = { project: agents[0].project, started: first && day(first), bytes, agents };
        }
    }
    return sessions;
}

// Run from the pre-commit hook in a linked worktree, git hands the script GIT_DIR (and GIT_INDEX_FILE), which win over
// `-C`: every project's history would then be read from this repo instead (the site's own commits, back to 2023). So
// each call gets an environment without git's own variables
const GIT_ENV = Object.fromEntries(Object.entries(env).filter(([key]) => !key.startsWith('GIT_')));
const git = (repo, args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: GIT_ENV }).trim();
// each git history a project's commits are in, as `git log` arguments
function histories(project) {
    const out = [];
    for (const repo of [project.repo ?? []].flat()) {
        if (existsSync(repo)) out.push([repo, project.author ? ['--all', `--author=${project.author}`] : ['HEAD']]);
    }
    if (project.site) out.push([SITE, ['HEAD', '--', `public/slop/play/${project.site}.html`, `articles/${project.site}`]]);
    return out;
}
function commits(project) {
    const here = histories(project);
    if (!here.length) return undefined;
    return here.reduce((sum, [repo, args]) => sum + Number(git(repo, ['rev-list', '--count', ...args])), 0);
}
// the days of a project's commits
const commitDays = (project) => histories(project).flatMap(([repo, args]) => git(repo, ['log', '--format=%ad', '--date=short', ...args]).split('\n').filter(Boolean));

// the slop editor's latest release on npm: { version, released }, or null offline
async function release() {
    try {
        const res = await fetch('https://registry.npmjs.org/slop-editor', { signal: AbortSignal.timeout(4000) });
        const meta = await res.json();
        const version = meta['dist-tags'].latest;
        return { version, released: day(Date.parse(meta.time[version]) / 1000) };
    } catch {
        return null;
    }
}

// my PRs through Good First Token, newest first: every one to Good First Token itself, and every one to another repo
// from a branch its skills made (goodfirsttoken/issue-…). Each { href, repo (its name), title, state (open, merged,
// closed), reviewed (by a person), checks (how many ran) }, or null offline
const GFT_REPO = 'meanwhileso/goodfirsttoken';
const PR_FIELDS = `nodes { ... on PullRequest { url title state createdAt headRefName repository { name nameWithOwner }
    reviews(first: 30) { nodes { author { __typename } } }
    commits(last: 1) { nodes { commit { statusCheckRollup { contexts { totalCount } } } } } } }`;
function gftPrs() {
    try {
        const query = `{
            own: search(query: "repo:${GFT_REPO} author:baphaelman is:pr", type: ISSUE, first: 100) { ${PR_FIELDS} }
            claimed: search(query: "author:baphaelman is:pr head:goodfirsttoken/", type: ISSUE, first: 100) { ${PR_FIELDS} }
        }`;
        const out = execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`], { encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'] });
        const { own, claimed } = JSON.parse(out).data;
        const prs = new Map([...own.nodes, ...claimed.nodes]
            .filter((pr) => pr.repository.nameWithOwner === GFT_REPO || pr.headRefName.startsWith('goodfirsttoken/'))
            .map((pr) => [pr.url, pr]));
        return [...prs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((pr) => ({
            href: pr.url,
            repo: pr.repository.name,
            title: pr.title,
            state: pr.state.toLowerCase(),
            reviewed: pr.reviews.nodes.some((review) => review.author && review.author.__typename !== 'Bot'),
            checks: pr.commits.nodes[0]?.commit.statusCheckRollup?.contexts.totalCount ?? 0,
        }));
    } catch {
        return null;
    }
}

const before = readJson(STATS, { projects: {} });
const sessions = await countSessions(readJson(SESSIONS, {}));
await addAgentSessions(sessions, identifier(MENTIONS), day, { rescan: RESCAN });
// a session is what a person started (Claude Code's every transcript, T3's every thread); `child` marks a helper an
// agent spawned inside its own run, which adds an agent and hours but not a session
const roots = Object.values(sessions).filter((session) => !session.child);
const today = day(Date.now() / 1000);
const prs = gftPrs();
// the Monday of a day's week, 2026-11-26 → 2026-11-23
function monday(date) {
    const at = new Date(`${date}T00:00:00Z`);
    at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7));
    return at.toISOString().slice(0, 10);
}
// a project's agent hours, week by week: each agent's hours in the week its session started
function weeks(id) {
    const out = {};
    Object.values(sessions).forEach((session) => session.started && session.agents.filter((agent) => agent.project === id).forEach((agent) => {
        const week = monday(session.started);
        out[week] = (out[week] ?? 0) + agent.hours;
    }));
    return Object.fromEntries(Object.entries(out).sort().map(([week, hours]) => [week, Math.round(hours * 10) / 10]).filter(([, hours]) => hours > 0));
}
const extra = { 'slop-editor': await release(), 'good-first-token': prs && { prs } };
const projects = {};
const agents = Object.values(sessions).flatMap((session) => session.agents);
Object.entries(PROJECTS).forEach(([id, project]) => {
    const was = before.projects[id] ?? {};
    const its = agents.filter((agent) => agent.project === id);
    // the months it was worked on: its commits' and its sessions' (a repo that isn't on this machine keeps its last ones)
    const days = [...commitDays(project), ...roots.filter((session) => session.project === id).map((session) => session.started)].filter(Boolean).sort();
    const counts = {
        commits: project.repo || project.site ? commits(project) ?? was.commits ?? null : null, // a repo that isn't on this machine keeps its last count
        agents: its.length,
        sessions: roots.filter((session) => session.project === id).length,
        hours: Math.round(its.reduce((sum, agent) => sum + agent.hours, 0) * 10) / 10,
        from: days[0]?.slice(0, 7) ?? was.from ?? null,
        to: days.at(-1)?.slice(0, 7) ?? was.to ?? null,
        ...(id in extra ? extra[id] ?? Object.fromEntries(Object.entries(was).filter(([key]) => ['version', 'released', 'prs'].includes(key))) : {}), // offline: the last ones
    };
    // the weeks only add up what the counts already say, so they don't move `updated` on their own
    const { updated, ...last } = was;
    delete last.weeks;
    projects[id] = { ...counts, weeks: weeks(id), updated: JSON.stringify(counts) === JSON.stringify(last) ? updated ?? before.updated ?? today : today };
});

writeFileSync(SESSIONS, JSON.stringify(sessions, null, 4) + '\n');
const since = Object.values(sessions).map((session) => session.started).filter(Boolean).sort()[0] ?? null;
const changed = JSON.stringify({ since, projects }) !== JSON.stringify({ since: before.since, projects: before.projects });
const updated = Object.values(projects).map((project) => project.updated).sort().at(-1);
if (changed) writeFileSync(STATS, JSON.stringify({ updated, since, projects }, null, 4) + '\n');
const fresh = Object.entries(projects).filter(([id, project]) => project.updated === today && before.projects[id]?.updated !== today).map(([id]) => id);
console.log(`slop stats: ${roots.length} sessions${changed ? `, numbers updated${fresh.length ? ` (${fresh.join(', ')})` : ''}` : ', no change'}`);
