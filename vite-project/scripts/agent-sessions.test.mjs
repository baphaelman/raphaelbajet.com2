import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { addAgentSessions, agentKey, claudeDirs, identifier, PRIVATE } from './agent-sessions.mjs';

const time = (n) => new Date(n * 1000).toISOString();
const day = (n) => time(n).slice(0, 10);
// `demo` is a project in the zone, `slop-zone` the site (whose AI-rticles count for themselves), `secret` a private one
const MENTIONS = [['demo', /\/demo\b/g], ['slop-zone', /\/site\b/g], [PRIVATE, /\/secret\b/g]];
function fixture(t) {
    const home = mkdtempSync(join(tmpdir(), 'slop-stats-'));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const sessions = {};
    const scan = () => addAgentSessions(sessions, identifier(MENTIONS, home), day, { home });
    function save(folder, name, lines) {
        mkdirSync(join(home, folder), { recursive: true });
        writeFileSync(join(home, folder, name), lines.map(line => JSON.stringify(line)).join('\n') + '\n{');
    }
    return { home, sessions, save, scan };
}

const event = (t, type, fields = {}) => ({ type: 'event_msg', timestamp: time(t), payload: { type, ...fields } });
const meta = (id, fields) => ({ type: 'session_meta', payload: { id, timestamp: time(100), ...fields } });

// a T3 database with only the columns the collector reads
function t3(home) {
    mkdirSync(join(home, '.t3/userdata'), { recursive: true });
    const db = new DatabaseSync(join(home, '.t3/userdata/statev2.sqlite'));
    db.exec(`
        CREATE TABLE projection_projects(project_id,workspace_root);
        CREATE TABLE orchestration_v2_projection_threads(thread_id,project_id,payload_json);
        CREATE TABLE orchestration_v2_projection_provider_threads(provider_thread_id,thread_id,driver,payload_json);
        CREATE TABLE orchestration_v2_projection_subagents(child_thread_id,thread_id,origin);
        CREATE TABLE orchestration_v2_projection_provider_turns(provider_thread_id,provider_turn_id,started_at,completed_at,status);
        CREATE TABLE orchestration_v2_projection_turn_items(provider_turn_id,updated_at,type,payload_json);
    `);
    const run = (sql, ...args) => db.prepare(sql).run(...args);
    return {
        project: (id, root) => run('INSERT INTO projection_projects VALUES (?,?)', id, root),
        thread(id, { project, driver = 'codex', native = id, folder, title = 'Secret plans' }) {
            run('INSERT INTO orchestration_v2_projection_threads VALUES (?,?,?)', id, project, JSON.stringify({ worktreePath: folder, title }));
            run('INSERT INTO orchestration_v2_projection_provider_threads VALUES (?,?,?,?)', id, id, driver, JSON.stringify({ nativeThreadRef: { nativeId: native } }));
        },
        spawn: (child, parent, origin) => run('INSERT INTO orchestration_v2_projection_subagents VALUES (?,?,?)', child, parent, origin),
        turn: (thread, turn, start, end, status = 'completed') => run('INSERT INTO orchestration_v2_projection_provider_turns VALUES (?,?,?,?,?)', thread, turn, time(start), end == null ? null : time(end), status),
        item: (turn, at, type, payload) => run('INSERT INTO orchestration_v2_projection_turn_items VALUES (?,?,?,?)', turn, time(at), type, JSON.stringify(payload)),
        close: () => db.close(),
    };
}

test('standalone Codex counts archived sessions once, skips inherited turns, idle time and torn lines', async (t) => {
    const { sessions, scan, save, home } = fixture(t);
    const root = [meta('owner', { cwd: '/x/demo' }), event(100, 'task_started'), event(460, 'task_complete'),
        event(2000, 'task_started'), event(2200, 'item_completed'), event(5200, 'task_complete')];
    save('.codex/archived_sessions', 'old.jsonl', root);
    save('.codex/sessions/2026/11', 'copy.jsonl', root);
    save('.codex/sessions', 'child.jsonl', [meta('helper', {
        source: { subagent: { thread_spawn: { parent_thread_id: 'owner' } } }, forked_from_id: 'owner',
    }), event(100, 'task_started', { started_at: 5 }), event(110, 'turn_aborted'),
    event(110, 'task_started', { started_at: 110 }), event(146, 'task_complete')]);
    await scan();
    assert.equal(Object.keys(sessions).length, 2);
    assert.equal(sessions[agentKey('codex', 'owner')].agents[0].hours, 0.156);
    const child = sessions[agentKey('codex', 'helper')];
    assert.equal(child.child, true);
    assert.deepEqual(child.agents, [{ project: 'demo', hours: 0.01 }]);
    const original = JSON.stringify(sessions);
    rmSync(join(home, '.codex'), { recursive: true });
    await scan();
    assert.equal(JSON.stringify(sessions), original);
});

test('Antigravity places work by its workspace and tool arguments, ignores prompts, counts idle gaps only within a turn', async (t) => {
    const { home, sessions, scan, save } = fixture(t);
    const folder = '.gemini/antigravity/brain/native/.system_generated/logs';
    save(folder, 'transcript.jsonl', [
        { created_at: time(1), type: 'USER_INPUT' },
        { created_at: time(37), tool_calls: [{ args: { path: '/elsewhere' } }] },
        { created_at: time(600), type: 'USER_INPUT' },
        { created_at: time(636), type: 'PLANNER_RESPONSE' },
    ]);
    save(folder.replace('/native/', '/other/'), 'transcript.jsonl', [
        { created_at: time(1), type: 'USER_INPUT', content: '/demo /demo' }, { created_at: time(37), content: '/demo /demo' },
    ]);
    const db = new DatabaseSync(join(home, '.gemini/antigravity/conversation_summaries.db'));
    db.exec('CREATE TABLE conversation_summaries(conversation_id, parent_conversation_id, workspace_uris)');
    db.prepare('INSERT INTO conversation_summaries VALUES (?,?,?)').run('native', '', JSON.stringify(['file:///x/demo']));
    db.close();
    await scan();
    assert.deepEqual(sessions[agentKey('antigravity', 'native')].agents, [{ project: 'demo', hours: 0.02 }]);
    assert.equal(sessions[agentKey('antigravity', 'other')].project, null);
});

test('T3: native IDs across providers, Claude left to its transcripts, worktree folders, helpers versus delegated sessions', async (t) => {
    const { home, sessions, save, scan } = fixture(t);
    const db = t3(home);
    db.project(1, '/x/demo');
    db.project(2, join(home, '.t3/scratch'));
    db.thread(1, { project: 1, native: 'shared' });
    db.thread(2, { project: 2, driver: 'another', native: 'shared' }); // spawned by 1 inside its run
    db.spawn(2, 1, 'provider_native');
    db.thread(3, { project: 2, driver: 'claudeAgent', native: 'shared' });
    db.thread(4, { project: 2, driver: 'antigravity', native: 'shared' }); // started by T3 for 1: a session
    db.spawn(4, 1, 'app_owned');
    db.thread(5, { project: 2, native: 'scratchwork', folder: join(home, '.t3/scratch/demo') });
    for (const id of [1, 2, 3, 4]) db.turn(id, id, 100, 460);
    db.turn(5, 5, 100, 460);
    db.turn(5, 6, 1000, 1900, 'failed'); // closed long after its last item
    db.item(6, 1010, 'command_execution', { input: 'echo private' });
    db.item(4, 101, 'file_change', { fileName: '/elsewhere/private' });
    db.close();
    save('.codex/sessions', 'copy.jsonl', [meta('shared', { cwd: '/x/demo' }), event(1, 'task_started'), event(2, 'task_complete')]);
    await scan();
    const original = JSON.stringify(sessions);
    await scan();
    assert.equal(JSON.stringify(sessions), original);
    assert.equal(Object.keys(sessions).length, 4);
    assert.equal(sessions[agentKey('codex', 'shared')].agents[0].hours, 0.1);
    assert.equal(sessions[agentKey('another', 'shared')].child, true);
    assert.equal(sessions[agentKey('another', 'shared')].project, 'demo'); // a helper with no project of its own
    const delegated = sessions[agentKey('antigravity', 'shared')];
    assert.equal(delegated.child, undefined);
    assert.equal(delegated.project, 'demo');
    assert.deepEqual(sessions[agentKey('codex', 'scratchwork')].agents, [{ project: 'demo', hours: 0.103 }]);
    assert.doesNotMatch(original, /shared|private|scratch|demo\/|Secret|echo/);
});

test('whatever a private session starts stays private, in either direction between Claude and T3', async (t) => {
    const { home, sessions, scan } = fixture(t);
    // Claude Code's sessions, as slop-stats.mjs placed them from their transcripts
    sessions[agentKey('claude', 'lead')] = { project: PRIVATE, started: day(100), bytes: 1, agents: [{ project: PRIVATE, hours: 1 }] };
    sessions[agentKey('claude', 'helper')] = { project: 'demo', started: day(100), bytes: 1, agents: [{ project: 'demo', hours: 1 }, { project: 'demo', hours: 1 }] };
    const db = t3(home);
    db.project(1, join(home, '.t3/scratch'));
    db.project(2, '/x/secret');
    db.thread(1, { project: 1, driver: 'claudeAgent', native: 'lead' });
    db.thread(2, { project: 1, native: 'task', folder: '/x/demo' });
    db.spawn(2, 1, 'app_owned');
    db.thread(3, { project: 2, native: 'boss' });
    db.thread(4, { project: 1, driver: 'claudeAgent', native: 'helper' });
    db.spawn(4, 3, 'app_owned');
    db.turn(2, 2, 100, 460);
    db.turn(3, 3, 100, 460);
    db.close();
    await scan();
    assert.equal(sessions[agentKey('codex', 'task')].project, PRIVATE);
    assert.equal(sessions[agentKey('codex', 'boss')].project, PRIVATE);
    assert.deepEqual(sessions[agentKey('claude', 'helper')].agents.map(a => a.project), [PRIVATE, PRIVATE]);
});

test('Claude Code transcripts are read from ~/.claude and from the home of each Claude instance in T3', (t) => {
    const { home } = fixture(t);
    for (const dir of ['.claude/projects', 'alt/projects', 'codex-home/projects', '.t3/userdata']) mkdirSync(join(home, dir), { recursive: true });
    writeFileSync(join(home, '.t3/userdata/settings.json'), JSON.stringify({ providerInstances: {
        api: { driver: 'claudeAgent', config: { homePath: '~/alt' } },
        gone: { driver: 'claudeAgent', config: { homePath: join(home, 'missing') } },
        codex: { driver: 'codex', config: { homePath: join(home, 'codex-home') } },
    } }));
    assert.deepEqual(claudeDirs(home), [join(home, '.claude/projects'), join(home, 'alt/projects')]);
});

test('placing work: a project folder settles it, the site lets AI-rticles win, shared folders need evidence', () => {
    const home = '/home/me';
    const identify = identifier(MENTIONS, home);
    const scratch = `${home}/.t3/scratch`;
    assert.equal(identify(['/x/site/a', '/x/site/b'], ['/x/demo']), 'demo');
    assert.equal(identify([], ['/x/site']), 'slop-zone');
    assert.equal(identify(['cat /x/site/play/demo/a', 'cat /x/demo/b'], ['/x/site']), 'demo');
    assert.equal(identify(['/x/demo', '/x/demo'], ['/x/unlisted']), null); // a project outside the zone
    assert.equal(identify(['/x/demo', '/x/demo'], ['/x/unlisted', `${scratch}/a`]), null);
    assert.equal(identify(['cd /x/demo', 'ls /x/demo/src'], [scratch, `${scratch}/a`]), 'demo');
    assert.equal(identify(['cd /x/demo'], [scratch]), null); // once isn't enough
    assert.equal(identify(['cd /x/secret', 'cd /x/secret'], [home]), PRIVATE);
    assert.equal(identify([`cat ${home}/.claude/skills/demo/SKILL.md`, `cat ${home}/.codex/skills/demo/x`], [home]), null);
    assert.equal(identify(['/Coding/elsewhere /x/demo', '/Coding/elsewhere /x/demo'], [home]), null); // other repos
});
