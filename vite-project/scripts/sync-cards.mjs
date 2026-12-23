// A project's link preview picture is the original, and its Slop Zone room's card copies it (Raphael, 2026-12-23). This
// takes the picture from each project's own live page into src/cards/, and the build uses it for the room's card. Only
// the card: the room's big picture and words stay its own. The nightly run (Analytics' ship.mjs) does this and ships
// what changed. By hand: `npm run sync-cards`.
//
// Skipped: pages in public/slop/play, which already share their room's card, and projects whose only link is GitHub
// (its generic card is worse than the room's picture). A page that can't be read, or whose picture isn't fit for a card,
// keeps the last one. Prints the ids that changed. No dependencies: the nightly worktree has no node_modules.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const SITE = 'https://www.raphaelbajet.com'
const DIR = new URL('../src/cards/', import.meta.url)
const INDEX = new URL('cards.json', DIR)
const { projects } = JSON.parse(readFileSync(new URL('../src/slopProjects.json', import.meta.url), 'utf8'))
const cards = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : {}

const get = async (url) => {
    const res = await fetch(url, { headers: { 'user-agent': 'Twitterbot/1.0' }, signal: AbortSignal.timeout(20000) })
    if (!res.ok) throw Error(`${url}: HTTP ${res.status}`)
    return res
}
const decode = (s) => s.replace(/&(amp|quot|lt|gt|#39|#x27);/g, (_, e) => ({ amp: '&', quot: '"', lt: '<', gt: '>' }[e] ?? "'"))
function metaOf(html) {
    const found = {}
    for (const [tag] of html.split(/<\/head>/i)[0].matchAll(/<meta\b[^>]*>/gi)) {
        const attr = (name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find((v) => v != null)
        const key = attr('property') ?? attr('name')
        if (key && attr('content') != null) found[key.toLowerCase()] ??= decode(attr('content'))
    }
    return found
}
// { type, width, height } of a JPEG or a PNG
function sizeOf(b) {
    if (b.readUInt32BE(0) === 0x89504e47) return { type: 'png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
    if (b.readUInt16BE(0) !== 0xffd8) return null
    for (let at = 2; at + 9 < b.length;) {
        if (b[at] !== 0xff) { at++; continue }
        const mark = b[at + 1]
        if (mark === 0xff) { at++; continue }
        if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return { type: 'jpg', height: b.readUInt16BE(at + 5), width: b.readUInt16BE(at + 7) }
        at += 2 + b.readUInt16BE(at + 2)
    }
    return null
}

mkdirSync(DIR, { recursive: true })
const wanted = projects.flatMap((project) => project.items ?? [project])
    .map((entry) => ({ id: entry.id, href: !entry.href && entry.links?.find((link) => link.icon === 'web')?.href }))
    .filter((entry) => entry.href)
const changed = []
await Promise.all(wanted.map(async ({ id, href }) => {
    try {
        const url = new URL(href, SITE).href
        const page = await get(url)
        const meta = metaOf(await page.text())
        const image = meta['og:image'] ?? meta['twitter:image']
        if (!image) throw Error('no preview picture')
        const bytes = Buffer.from(await (await get(new URL(image, page.url).href)).arrayBuffer())
        const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
        if (cards[id]?.hash === hash) return
        const size = sizeOf(bytes)
        if (!size || size.width < 1000 || Math.abs(size.width / size.height - 1200 / 630) > 0.12 || bytes.length > 3_000_000) throw Error('its preview picture is not fit for a card')
        if (cards[id]) rmSync(new URL(cards[id].file, DIR), { force: true })
        const file = `${id}.${size.type}`
        writeFileSync(new URL(file, DIR), bytes)
        cards[id] = { file, hash, page: url, alt: meta['og:image:alt'] ?? meta['twitter:image:alt'] ?? null }
        changed.push(id)
    } catch (e) {
        console.error(`kept the last card for ${id}: ${e.message}`)
    }
}))
for (const id of Object.keys(cards)) if (!wanted.some((entry) => entry.id === id)) { // gone from the zone
    rmSync(new URL(cards[id].file, DIR), { force: true })
    delete cards[id]
    changed.push(id)
}
if (changed.length) writeFileSync(INDEX, JSON.stringify(Object.fromEntries(Object.entries(cards).sort()), null, 4) + '\n')
console.log('cards changed: ' + (changed.sort().join(' ') || 'none'))
