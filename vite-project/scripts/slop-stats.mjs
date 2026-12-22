// Writes src/slopStats.json, the Slop Zone's numbers. The counting happens in Raphael's Analytics project
// (~/.t3/projects/analytics), which reads every coding agent's logs and each project's git history, and writes
// feed/slop-zone.json: numbers only, public projects only. This takes what the zone shows from that feed, and adds the
// slop editor's latest version on npm and the Good First Token PRs, from GitHub (`gh`).
//
// A nightly run there does all of it and ships. By hand (after adding a project there): `npm run slop-stats`.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { env, exit } from 'node:process';
import { join } from 'node:path';

const FEED = env.SLOP_FEED ?? join(homedir(), '.t3/projects/analytics/feed/slop-zone.json');
const STATS = new URL('../src/slopStats.json', import.meta.url);

if (!existsSync(FEED)) {
    console.log('slop stats: no analytics feed on this machine, keeping the last numbers');
    exit(0);
}

const day = (seconds) => new Date(seconds * 1000).toLocaleDateString('en-CA'); // 2026-11-22, in local time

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

const before = JSON.parse(readFileSync(STATS, 'utf8'));
const feed = JSON.parse(readFileSync(FEED, 'utf8'));
const today = day(Date.now() / 1000);
const [npm, prs] = [await release(), gftPrs()];
const extra = { 'slop-editor': npm, 'good-first-token': prs && { prs } };
const projects = {};
Object.entries(feed.projects).forEach(([id, project]) => {
    const was = before.projects[id] ?? {};
    const { commits, agents, sessions, hours, from, to, weeks } = project;
    const counts = {
        commits, agents, sessions, hours,
        from: from?.slice(0, 7) ?? null,
        to: to?.slice(0, 7) ?? null,
        // offline: the last ones
        ...(id in extra ? extra[id] ?? Object.fromEntries(Object.entries(was).filter(([key]) => ['version', 'released', 'prs'].includes(key))) : {}),
    };
    // the weeks only add up what the counts already say, so they don't move `updated` on their own
    const { updated, ...last } = was;
    delete last.weeks;
    projects[id] = { ...counts, weeks, updated: JSON.stringify(counts) === JSON.stringify(last) ? updated ?? today : today };
});
const { since } = feed;
const updated = Object.values(projects).map((project) => project.updated).sort().at(-1);
const changed = JSON.stringify({ since, projects }) !== JSON.stringify({ since: before.since, projects: before.projects });
if (changed) writeFileSync(STATS, JSON.stringify({ updated, since, projects }, null, 4) + '\n');
console.log(changed ? 'slop stats: numbers updated' : 'slop stats: no change');
