// The agents that aren't Claude Code's (Codex, Antigravity, and any other T3 runs), for scripts/slop-stats.mjs: one
// record per agent, under a hashed key. T3's copy of a conversation and the provider's own log get the same key, so
// each is counted once. Only aggregate figures and opaque keys are kept: never prompts, commands or folders.
//
// Claude Code keeps its own transcripts (read by slop-stats.mjs); `claudeDirs` lists where, including the homes of
// T3's other Claude instances.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const digest = (text) => createHash('sha256').update(text).digest('hex').slice(0, 32);
export const agentKey = (driver, id) => driver + ':' + digest(id);
const dirs = (base) => existsSync(base) ? readdirSync(base, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => join(base, d.name)) : [];
const seconds = (iso) => Date.parse(iso) / 1000;
const GAP_CAP = 30 * 60; // a longer pause inside a turn is the machine asleep, not work
const gap = (a, b) => b > a && b - a <= GAP_CAP ? b - a : 0;
const T3_DB = (home) => join(home, '.t3/userdata/statev2.sqlite');
// T3's database is the app's live state: open it read-only, always
const readOnly = (path) => new DatabaseSync(pathToFileURL(path).href + '?mode=ro', { readOnly: true });

// Where Claude Code keeps transcripts: ~/.claude, and the home of each Claude instance set up in T3
export function claudeDirs(home = homedir()) {
    const out = [join(home, '.claude/projects')];
    try {
        const { providerInstances = {} } = JSON.parse(readFileSync(join(home, '.t3/userdata/settings.json'), 'utf8'));
        for (const instance of Object.values(providerInstances)) {
            const path = instance?.driver === 'claudeAgent' && instance.config?.homePath;
            if (typeof path === 'string') out.push(join(path.replace(/^~(?=\/|$)/, home), 'projects'));
        }
    } catch { /* no T3 */ }
    return [...new Set(out)].filter(path => existsSync(path));
}

// T3 records each agent's own turns, even when the provider's log starts with a copy of the parent's conversation.
// A thread an agent spawned inside its own run (a Codex helper) is a helper; one T3 started (a delegated task, a fork)
// is a session of its own, as Claude Code's are. Tool inputs are only read for agents whose turns have changed.
async function t3(home, collect, links) {
    const path = T3_DB(home);
    if (!existsSync(path)) return;
    const db = readOnly(path);
    try {
        const threads = new Map();
        for (const row of db.prepare(`SELECT thread_id AS thread, driver,
                json_extract(payload_json, '$.nativeThreadRef.nativeId') AS id
                FROM orchestration_v2_projection_provider_threads`).iterate()) {
            threads.set(row.thread, agentKey(row.driver === 'claudeAgent' ? 'claude' : row.driver, row.id || row.thread));
        }
        // which thread started which, Claude's included: what a private one starts stays private
        for (const row of db.prepare(`SELECT child_thread_id AS child, thread_id AS parent
                FROM orchestration_v2_projection_subagents WHERE child_thread_id IS NOT NULL`).iterate()) {
            if (threads.has(row.child) && threads.has(row.parent)) links.push([threads.get(row.child), threads.get(row.parent)]);
        }
        const turns = db.prepare(`
            SELECT p.driver, json_extract(p.payload_json, '$.nativeThreadRef.nativeId') AS id,
                p.thread_id AS thread, a.thread_id AS parent, a.origin, pr.workspace_root AS root,
                json_extract(t.payload_json, '$.worktreePath') AS folder,
                v.provider_turn_id AS turn, v.started_at AS start, v.completed_at AS end, v.status
            FROM orchestration_v2_projection_provider_threads p
            JOIN orchestration_v2_projection_provider_turns v USING(provider_thread_id)
            JOIN orchestration_v2_projection_threads t ON t.thread_id=p.thread_id
            LEFT JOIN projection_projects pr ON pr.project_id=t.project_id
            LEFT JOIN orchestration_v2_projection_subagents a ON a.child_thread_id=p.thread_id
            WHERE p.driver != 'claudeAgent'
            ORDER BY v.started_at, v.provider_turn_id`).all();
        const details = db.prepare(`
            SELECT updated_at AS time, CASE
                WHEN type='file_change' THEN json_extract(payload_json,'$.fileName')
                WHEN type IN ('command_execution','dynamic_tool') THEN json_extract(payload_json,'$.input')
                END AS input
            FROM orchestration_v2_projection_turn_items WHERE provider_turn_id=? ORDER BY updated_at`);
        const groups = new Map();
        for (const row of turns) {
            const key = agentKey(row.driver, row.id || row.thread);
            if (!groups.has(key)) groups.set(key, new Map());
            groups.get(key).set(row.turn, row);
        }
        for (const [key, group] of groups) {
            const rows = [...group.values()];
            const { root, folder, parent, origin } = rows[0];
            const revision = rows.some(row => row.status === 'running') ? 'live' : digest(JSON.stringify(rows));
            const parentKey = parent ? threads.get(parent) ?? 'unknown' : null;
            await collect(key, revision, parentKey, origin === 'provider_native', () => {
                const inputs = [];
                let first, work = 0;
                for (const row of rows) {
                    if (!row.start) continue;
                    const start = seconds(row.start), end = row.end ? seconds(row.end) : Infinity;
                    first ??= start;
                    let last = start;
                    for (const item of details.iterate(row.turn)) {
                        if (item.input) inputs.push(item.input);
                        const time = seconds(item.time);
                        if (time > last && time <= end) {
                            work += gap(last, time);
                            last = time;
                        }
                    }
                    // a turn that failed or was cancelled may have been closed long after it stopped working
                    if (['completed', 'interrupted'].includes(row.status)) work += gap(last, end);
                }
                return { first, work, places: [root, folder], inputs };
            });
        }
    } finally { db.close(); }
}

async function* entries(path) {
    for await (const line of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
        let entry;
        try { entry = JSON.parse(line); } catch { continue; } // in-progress final line
        yield entry;
    }
}

async function codex(path, collect) {
    const stream = entries(path);
    try {
        const meta = (await stream.next()).value?.payload;
        if (!meta?.id) return;
        const parent = meta.source?.subagent?.thread_spawn?.parent_thread_id;
        await collect(agentKey('codex', meta.id), statSync(path).size, parent && agentKey('codex', parent), Boolean(parent), async () => {
            const inputs = [];
            const created = Math.floor(seconds(meta.timestamp));
            let first, last, work = 0;
            for await (const entry of stream) {
                const p = entry.payload;
                if (!p) continue;
                const t = seconds(entry.timestamp);
                if (!Number.isFinite(t)) continue;
                if (entry.type === 'event_msg' && p.type === 'task_started') {
                    // Forks replay old turns with NEW log timestamps, but original start times.
                    if (meta.forked_from_id && p.started_at < created) continue;
                    first ??= t;
                    last = t;
                }
                if (last == null) continue;
                work += gap(last, t);
                last = t;
                if (entry.type === 'event_msg' && ['task_complete', 'turn_aborted'].includes(p.type)) last = null;
                if (entry.type === 'response_item' && ['function_call', 'custom_tool_call'].includes(p.type)) {
                    inputs.push(p.arguments ?? p.input ?? '');
                }
            }
            return { first, work, places: [meta.cwd], inputs };
        });
    } finally { await stream.return(); }
}

// workspace_uris is a JSON list of file:// URIs
function workspaces(uris) {
    try {
        return JSON.parse(uris || '[]').map(uri => uri.startsWith('file:') ? fileURLToPath(uri) : uri);
    } catch { return []; }
}

async function antigravity(base, collect) {
    const path = join(base, 'conversation_summaries.db');
    const folders = new Map();
    if (existsSync(path)) {
        // These catalogs can be distributed without SQLite's WAL sidecars.
        const url = pathToFileURL(path).href + (existsSync(path + '-wal') ? '?mode=ro' : '?mode=ro&immutable=1');
        const db = new DatabaseSync(url, { readOnly: true });
        try {
            for (const row of db.prepare('SELECT conversation_id, parent_conversation_id, workspace_uris FROM conversation_summaries').iterate()) {
                folders.set(row.conversation_id, row);
            }
        } finally { db.close(); }
    }
    for (const folder of dirs(join(base, 'brain'))) {
        const path = join(folder, '.system_generated/logs/transcript.jsonl');
        if (!existsSync(path)) continue;
        const id = basename(folder);
        const info = folders.get(id);
        const parent = info?.parent_conversation_id;
        await collect(agentKey('antigravity', id), statSync(path).size, parent && agentKey('antigravity', parent), Boolean(parent), async () => {
            const inputs = [];
            let first, last, work = 0;
            for await (const e of entries(path)) {
                const t = seconds(e.created_at);
                if (!Number.isFinite(t)) continue;
                if (e.type === 'USER_INPUT') last = t;
                if (last == null) continue;
                first ??= t;
                work += gap(last, t);
                last = t;
                for (const call of e.tool_calls ?? []) inputs.push(JSON.stringify(call.args));
            }
            return { first, work, places: workspaces(info?.workspace_uris), inputs };
        });
    }
}

async function walkCodex(dir, collect, seen) {
    if (!existsSync(dir)) return;
    for (const item of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, item.name);
        if (item.isDirectory()) await walkCodex(path, collect, seen);
        else if (item.name.endsWith('.jsonl')) {
            const id = item.name.match(/([a-f0-9-]{36})\.jsonl$/i)?.[1];
            if (!id || !seen.has(agentKey('codex', id))) await codex(path, collect);
        }
    }
}

// The project an agent worked on, or null, given `mentions` ([id, global regex] per project, the private one
// included): from the folders it ran in (its T3 project's, then its worktree or scratch folder), else what its tool
// calls name. A project's own folder settles it, except the site's (`slop-zone`), where an AI-rticle's paths win. A
// folder outside the zone (another project) counts nowhere. In a shared one (T3's scratch, ~/Desktop/Coding/oss, home,
// worktrees) the calls decide: at least two to one project, fewer to repos outside the zone, and no three-way tie.
// Paths into agents' own folders (skills, plugins, logs) don't count: reading an installed skill doesn't say where the
// work happened.
const REPO_PATH = /\/(?:Coding|worktrees|\.t3\/projects)\/(?:oss\/)?(?:Spotify \(Un\)Wrapped|[\w.-]+)/g; // T3 keeps some repos in ~/.t3/projects
const TOOLING = /[^\s"']*\/\.(?:claude|codex|gemini|agents|t3\/userdata)\/[^\s"']*/g;
const top = (counts) => Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
export function identifier(mentions, home = homedir()) {
    const shared = new RegExp(`^(?:${home}(?:/Desktop/Coding(?:/oss)?)?|.*/\\.t3/scratch(?:/.*)?|.*/worktrees(?:/.*)?)/?$`);
    const matches = (s) => mentions.map(([id, re]) => [id, s.match(re)?.length ?? 0]).filter(([, n]) => n);
    return function identify(inputs, places) {
        let folder = null;
        for (const place of places) {
            folder = top(Object.fromEntries(matches(place)))?.[0] ?? null;
            if (folder) break;
            if (!shared.test(place)) return null;
        }
        if (folder && folder !== 'slop-zone') return folder;
        const hits = {};
        let outside = 0;
        for (const input of inputs) {
            const text = input?.replace(TOOLING, '');
            if (!text) continue;
            if ((text.match(REPO_PATH) ?? []).some((path) => !matches(path).length)) outside++;
            for (const [id] of matches(text)) hits[id] = (hits[id] ?? 0) + 1;
        }
        const [best, score] = top(hits) ?? [];
        if (folder) return best ?? folder;
        if (!best || score < 2 || outside * 2 >= score || Object.values(hits).filter((n) => n >= score / 2).length > 2) return null;
        return best;
    };
}

// Adds every non-Claude agent to `sessions` (keyed by agentKey), as { project, started, revision, child?, agents }.
// `identify(inputs, places)` names the project an agent worked on (or null); one with none takes its parent's.
// `PRIVATE` is a project that is never shown: whatever its agents start stays private too.
export const PRIVATE = 'private';
export async function addAgentSessions(sessions, identify, day, { home = homedir(), rescan = false } = {}) {
    const seen = new Set(), pending = new Map(), links = [];
    async function collect(key, revision, parent, helper, read) {
        if (seen.has(key)) return;
        seen.add(key);
        const old = sessions[key];
        // T3 uses a digest of the turn metadata. Standalone files use byte counts.
        // Keep the fuller history if a log shrinks or only a mirror of a T3 record remains.
        if (old && revision !== 'live' && old.revision === revision && !rescan) return;
        if (old && typeof revision === 'number' && (typeof old.revision === 'string' || old.revision > revision)) return;
        const { first, work, places, inputs } = await read();
        if (!Number.isFinite(first)) return;
        const project = identify(inputs, places.filter(Boolean));
        pending.set(key, { project, parent, helper, started: day(first), revision, hours: Math.round(work / 3.6) / 1000 });
    }
    const attempt = async (source, fn) => {
        try { await fn(); } catch (err) { console.warn(`slop stats: could not read ${source} (${err.code ?? err.name}), keeping cached totals`); }
    };
    await attempt('T3', () => t3(home, collect, links));
    for (const dir of ['sessions', 'archived_sessions']) {
        await attempt('Codex', () => walkCodex(join(home, '.codex', dir), collect, seen));
    }
    const bases = [join(home, '.gemini/antigravity'), join(home, '.gemini/antigravity-cli'),
        ...dirs(join(home, '.t3/userdata/providers/antigravity')).map(dir => join(dir, 'antigravity-acp'))];
    for (const dir of bases) await attempt('Antigravity', () => antigravity(dir, collect));

    // Resolve children after all roots, including when the root has been archived.
    function resolve(key) {
        const agent = pending.get(key);
        if (!agent) return sessions[key]?.project ?? null;
        pending.delete(key);
        const above = agent.parent ? resolve(agent.parent) : null;
        const project = above === PRIVATE ? PRIVATE : agent.project ?? above;
        sessions[key] = { project, started: agent.started, revision: agent.revision,
            ...(agent.helper ? { child: true } : {}), agents: [{ project, hours: agent.hours }] };
        return project;
    }
    for (const key of [...pending.keys()]) resolve(key);

    // Claude Code's sessions are placed on their own (in slop-stats.mjs): one that a private thread started, or any
    // agent below it, becomes private too
    for (let changed = true; changed;) {
        changed = false;
        for (const [child, parent] of links) {
            const session = sessions[child];
            if (sessions[parent]?.project !== PRIVATE || !session || session.project === PRIVATE) continue;
            session.project = PRIVATE;
            session.agents = session.agents.map(agent => ({ ...agent, project: PRIVATE }));
            changed = true;
        }
    }
}
