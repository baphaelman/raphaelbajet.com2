// Builds mockups/rooms.html: the Rooms mockup of the Slop Zone, from the zone's real content (src/slopText.json,
// src/slopProjects.json, src/slopStats.json) and the agent sessions behind its numbers (scripts/slopSessions.json).
// A mockup only: it lives outside public/, so it never deploys. Run `node mockups/build-rooms.mjs` from vite-project/.
import { readFileSync, writeFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const text = read('src/slopText.json');
const projects = read('src/slopProjects.json').projects;
const stats = read('src/slopStats.json');
const sessions = read('scripts/slopSessions.json');

// agent hours per project per week (Monday), by the day each session started
const weeks = {};
for (const session of Object.values(sessions)) {
    if (!session.started) continue;
    const day = new Date(`${session.started}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
    const week = day.toISOString().slice(0, 10);
    for (const agent of session.agents ?? []) {
        if (!agent.project) continue;
        weeks[agent.project] ??= {};
        weeks[agent.project][week] = (weeks[agent.project][week] ?? 0) + (agent.hours ?? 0);
    }
}

// projects on their way, from mockups/coming.json: new shelves before Open source, and items added to their collections
const coming = JSON.parse(readFileSync(new URL('./coming.json', import.meta.url), 'utf8'));
const { airticles: comingText, ...comingProjects } = coming.text;
Object.assign(text, comingProjects);
Object.assign(text.airticles, comingText);
for (const [collection, items] of Object.entries(coming.items)) projects.find((project) => project.id === collection).items.push(...items);
projects.splice(projects.findIndex((project) => project.id === 'good-first-token'), 0, ...coming.projects.filter((project) => project.id !== 'lightbox'));
projects.push(...coming.projects.filter((project) => project.id === 'lightbox'));

const data = JSON.stringify({ text, projects, stats, weeks }).replace(/</g, '\\u003c');
const template = readFileSync(new URL('./rooms.template.html', import.meta.url), 'utf8');
writeFileSync(new URL('./rooms.html', import.meta.url), template.replace('/*DATA*/null', data));
console.log('wrote mockups/rooms.html');
