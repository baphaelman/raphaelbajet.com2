// Prints the link to this commit's preview: Vercel builds every branch pushed to GitHub, and this waits for the build
// of the commit you're on (up to 6 minutes) and prints where it is, so nobody has to dig it out of Vercel.
//
//   npm run preview-link                    the commit you're on (push it first)
//   npm run preview-link /slop              …with a path or a hash on the end (the Slop Zone, or /slop/<room>)
//   npm run preview-link -- --commit 74d1971 [PATH]    another commit, already pushed
//
// It prints two links when it can:
// - this commit's own build (`<project>-<id>-<scope>.vercel.app`), which never changes: it's the URL GitHub's
//   deployment record for the commit carries (`environment_url`);
// - the branch's link (`<project>-git-<branch>-<scope>.vercel.app`), which always shows the branch's latest push.
//   GitHub doesn't record it. Vercel builds it from the branch name, but a name too long for a web address (more than
//   15 characters here) gets cut short with a code only Vercel knows, which its bot posts on the branch's pull
//   request. So it's taken from that comment when there is one, or built from the name when it fits, and printed only
//   once the address answers (a 404 from Vercel means there's no such link).
// Both are behind Vercel's login: they open in a browser that's logged in to Vercel, and send anything else (curl, a
// script) to vercel.com/sso-api.
//
// Two Vercel projects build every push, raphaelbajet-com2-wvqa and raphaelbajet2-xci1; this follows the first. A
// commit on master is built for production (www.raphaelbajet.com) and may get no preview of its own: then this prints
// the production build. Needs `gh`, logged in.
import { execFileSync } from 'node:child_process';

const PROJECT = 'raphaelbajet-com2-wvqa';
const SCOPE = 'baphaelmans-projects'; // Vercel's name for the account the project is in
const PRODUCTION = 'https://www.raphaelbajet.com';
const WAIT = 6 * 60 * 1000;
const EVERY = 10 * 1000;

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : undefined);
const ref = option('--commit') ?? 'HEAD';
const path = args[0] ? (/^[/#?]/.test(args[0]) ? args[0] : `/${args[0]}`) : '';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const gh = (endpoint) => JSON.parse(execFileSync('gh', ['api', endpoint], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const say = (line) => console.error(line); // progress on stderr, links on stdout

function fail(message) {
    console.error(message);
    process.exit(1);
}

let sha, subject, repo;
try {
    sha = git('rev-parse', '--verify', `${ref}^{commit}`);
    subject = git('log', '-1', '--format=%s', sha);
    repo = git('remote', 'get-url', 'origin').match(/github\.com[:/](.+?)(?:\.git)?$/)?.[1];
} catch {
    fail(`There's no commit "${ref}" here.`);
}
if (!repo) fail("This repo's origin isn't on GitHub, so there's nothing for Vercel to build.");
const short = sha.slice(0, 7);
const named = `${short} ("${subject}")`;

// Pushed? Vercel only builds what GitHub has
try {
    gh(`repos/${repo}/commits/${sha}`);
} catch (e) {
    if (/HTTP 4\d\d/.test(String(e.stderr))) {
        const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
        fail(`${named} isn't on GitHub yet, so Vercel hasn't built it. Push it first:\n  git push -u origin ${branch === 'HEAD' ? '<branch>' : branch}`);
    }
    fail(`Couldn't ask GitHub about ${short} (is gh installed and logged in? try: gh auth status)\n${e.stderr ?? e.message}`);
}
if (ref === 'HEAD' && git('status', '--porcelain', '--untracked-files=no')) say('(Changes you haven\'t committed aren\'t in the preview.)');

// The branches on GitHub whose latest commit is this one: their branch links show it
const branches = git('ls-remote', '--heads', 'origin')
    .split('\n')
    .map((line) => line.split('\t'))
    .filter(([at]) => at === sha)
    .map(([, name]) => name.replace('refs/heads/', ''));

// The latest state of each of the project's deployments of this commit, from GitHub's deployment records (Vercel
// files one when a build finishes) and the commit's statuses (Vercel posts "pending" when one starts)
function look() {
    const deployments = gh(`repos/${repo}/deployments?sha=${sha}&per_page=100`)
        .filter((d) => d.environment.endsWith(PROJECT))
        .map((d) => ({ kind: d.environment.startsWith('Production') ? 'production' : 'preview', status: gh(`repos/${repo}/deployments/${d.id}/statuses?per_page=1`)[0] }));
    const builds = new Map(); // Vercel's page for each build → its latest status (GitHub lists newest first)
    for (const status of gh(`repos/${repo}/commits/${sha}/statuses?per_page=100`)) {
        if (status.context.endsWith(PROJECT) && !builds.has(status.target_url)) builds.set(status.target_url, status);
    }
    return { deployments, builds: [...builds.values()] };
}

async function waitForBuild() {
    const start = Date.now();
    let told = '';
    const tell = (line) => {
        if (line !== told) say(line);
        told = line;
    };
    for (;;) {
        const { deployments, builds } = look();
        const done = (kind) => deployments.find((d) => d.kind === kind && d.status?.state === 'success');
        const broken = [...deployments.map((d) => d.status), ...builds].find((s) => s && ['failure', 'error'].includes(s.state));
        const building = builds.some((s) => s.state === 'pending');
        if (done('preview')) return done('preview');
        if (broken) fail(`Vercel couldn't build ${named}: ${broken.description ?? broken.state}.\nWhat went wrong: ${broken.log_url ?? broken.target_url}`);
        // a commit on master: production, and no preview coming once nothing is still building
        if (done('production') && !building) return done('production');
        if (Date.now() - start > WAIT) {
            const page = builds[0]?.target_url;
            fail(building || page
                ? `Vercel still hadn't finished building ${named} after 6 minutes.${page ? `\nIts progress: ${page}` : ''}`
                : `Vercel hadn't started building ${named} after 6 minutes. Is its GitHub app still on for ${repo}?`);
        }
        tell(building ? `Vercel is building ${short}…` : `Waiting for Vercel to start on ${short}…`);
        await sleep(EVERY);
    }
}

// Does a vercel.app address exist? Vercel answers a deployment it has with its login (a redirect to sso-api), or
// the page itself, and one it doesn't have with a 404
async function answers(url) {
    try {
        const response = await fetch(url, { method: 'HEAD', redirect: 'manual' });
        return response.status !== 404 && response.status < 500;
    } catch {
        return false;
    }
}

// The branch's link: from the Vercel bot's comment on the branch's pull request, or built from its name when it fits.
// Returns the link, or why there's none
async function branchLink(branch) {
    try {
        const pulls = JSON.parse(execFileSync('gh', ['pr', 'list', '--repo', repo, '--head', branch, '--state', 'all', '--json', 'number'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
        for (const { number } of pulls) {
            for (const comment of gh(`repos/${repo}/issues/${number}/comments?per_page=100`)) {
                const found = comment.body.match(new RegExp(`https://${PROJECT}-git-[a-z0-9-]+-${SCOPE}\\.vercel\\.app`));
                if (found && (await answers(found[0]))) return { link: found[0] };
            }
        }
    } catch {
        // no pull request to read: build it from the name
    }
    // Vercel's slug, as its links show it: lowercase, "/" as "-", anything else that isn't a letter, digit or "-" left out
    const slug = branch.toLowerCase().replace(/\//g, '-').replace(/[^a-z0-9-]/g, '');
    const host = `${PROJECT}-git-${slug}-${SCOPE}`;
    // a part of a web address holds 63 characters at most: past that, Vercel shortens it with a code only it knows
    if (host.length > 63) return { why: 'its name is too long for Vercel to use as is, and no pull request shows the shortened one' };
    const link = `https://${host}.vercel.app`;
    return (await answers(link)) ? { link } : { why: `${link} doesn't answer (404)` };
}

say(`Looking for Vercel's build of ${named}…`);
const build = await waitForBuild();
const url = build.status.environment_url.replace(/\/$/, '');
const preview = build.kind === 'preview';
console.log(preview ? `Preview of ${short}:` : `${short} was built for production (it's on master):`);
console.log(`  ${url}${path}`);
if (branches.includes('master')) console.log(`Live at:\n  ${PRODUCTION}${path}`);
for (const branch of branches.filter((name) => name !== 'master')) {
    const { link, why } = await branchLink(branch);
    if (link) console.log(`Branch link for ${branch} (always its latest push):\n  ${link}${path}`);
    else say(`(No branch link for ${branch}: ${why}.)`);
}
if (!branches.length) say(`(${short} isn't the latest commit of any branch on GitHub, so no branch link shows it.)`);
say('The vercel.app links open only in a browser logged in to Vercel.');
