import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { artwork, projectCard } from './card-art.mjs'
import { closeUp } from './tile-art.mjs'
import files from '../public/filePages.js'
import portfolio from '../public/portfolioText.js'

const site = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL
    ? 'https://' + process.env.VERCEL_URL
    : 'https://www.raphaelbajet.com'
const readJSON = async file => JSON.parse(await readFile(file, 'utf8'))
const plain = text => [text].flat().map(t => typeof t === 'string' ? t : t?.me ?? t?.ok ?? t?.data).join('').trim()
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function tags(path, title, description, image, alt) {
    const og = {type:'website', url:site+path, title, description, image, 'image:alt':alt,
        'image:type':'image/jpeg', 'image:width':'1200', 'image:height':'630'}
    const x = {card:'summary_large_image', title, description, image, 'image:alt':alt}
    return [['property','og',og],['name','twitter',x]].flatMap(([attr, prefix, data]) =>
        Object.entries(data).map(([key, value]) => `<meta ${attr}="${prefix}:${key}" content="${escape(value)}">`)).join('\n')
}

// A page with French words in it (a slop-text-fr block) also gets an address of its own, /fr/<page>: the same page, opened
// in French, with a French link card. Readers whose browser prefers French get French at the usual address too.
const FRENCH = {
    'night-run': {
        description: 'Un train du BART part en drift à travers Oakland et fait un 360 au-dessus de la baie. Une parodie non officielle de 30 secondes.',
        alt: 'Un train du BART qui gravit une rampe dans une gerbe d’étincelles, à l’encre rouge et noire façon BD, avec des lignes de vitesse.',
    },
}
async function frenchPages(dir) {
    for (const [page, {description, alt}] of Object.entries(FRENCH)) {
        let html = await readFile(join(dir, page, 'index.html'), 'utf8')
        const swap = (pattern, to) => {
            if (!pattern.test(html)) throw Error(`/fr/${page}: nothing matches ${pattern}`)
            html = html.replace(pattern, to)
        }
        const content = (key, text) => swap(new RegExp(`(<meta (?:name|property)="${key}" content=")[^"]*`), (_, a) => a + escape(text))
        if (!html.includes('id="slop-text-fr"')) throw Error(`/fr/${page}: the page has no French`)
        swap(/<html lang="en">/, '<html lang="fr">')
        swap(/(<link rel="canonical" href="https:\/\/[^/]+)/, (_, a) => a + '/fr')
        swap(/(<meta property="og:url" content="https:\/\/[^/]+)/, (_, a) => a + '/fr')
        swap(/(<meta property="og:type" content="website">)/, (_, a) => a + '\n<meta property="og:locale" content="fr_FR">')
        for (const key of ['description', 'og:description', 'twitter:description']) content(key, description)
        for (const key of ['og:image:alt', 'twitter:image:alt']) content(key, alt)
        const to = join(dir, 'fr', page, 'index.html')
        await mkdir(dirname(to), {recursive:true})
        await writeFile(to, html)
    }
}

// Each React route starts from the same built shell. A crawler gets the right card before JS runs.
// Only decorate the built copies of standalone games and articles, keeping their original document modes.
export async function linkCards(dir) {
    const shell = await readFile(join(dir, 'index.html'), 'utf8')
    const {projects} = await readJSON('src/slopProjects.json')
    const text = await readJSON('src/slopText.json')
    const paths = new Set()
    const own = await readJSON('src/cards/cards.json') // the projects' own pictures (scripts/sync-cards.mjs)
    await mkdir(join(dir, 'share'), {recursive:true})

    async function card(id, title, description, alt, source, routes, picture) {
        if (!title || !description || !alt) throw Error('Missing preview text for ' + id)
        const jpg = picture ? await projectCard(picture)
            : await (await artwork(id, title, source)).jpeg({quality:92, chromaSubsampling:'4:4:4'}).toBuffer()
        if (jpg.length >= 5_000_000) throw Error('Preview too large for ' + id)
        const hash = createHash('sha256').update(jpg).digest('hex').slice(0,10)
        const image = `/share/${id}-${hash}.jpg`
        await writeFile(join(dir, image), jpg)
        for (const path of routes) {
            if (paths.has(path)) throw Error('Duplicate preview route ' + path)
            paths.add(path)
            const standalone = path.endsWith('.html')
            const dest = join(dir, path, standalone ? '' : 'index.html')
            const html = standalone ? await readFile(dest, 'utf8') : shell
            if (!html.includes('<title>') || /(?:og:image|twitter:card)"/.test(html)) throw Error('Unexpected head for ' + path)
            const meta = tags(path, title, description, site + image, alt)
            await mkdir(dirname(dest), {recursive:true})
            await writeFile(dest, html.replace('<title>', () => meta + '\n<title>'))
        }
    }
    await card('home', 'Raphaël Bajet', 'Crosswords, music, interactive math and software projects by Raphaël Bajet.',
        'Raphaël Bajet outdoors in a blue suit', null, ['/'])
    for (const file of files) {
        await card(file.path.slice(1), file.title, file.description, file.title + ' · ' + file.fileTitles[0], file.images[0], [file.path])
    }
    const article = portfolio.find(item => item.href === '/single-cycles')
    await card('single-cycles', article.header, article.description, 'Centre, edge and corner pieces of a Rubik’s cube', null, [article.href])
    await card('slop', plain(text.intro.title), plain(text.intro.preview), plain(text.intro.previewAlt), null, ['/slop'])
    for (const project of projects) {
        for (const item of project.items ?? [project]) {
            const copy = project.items ? text[project.id][item.id] : text[item.id]
            const path = '/slop/' + (item.slug ?? item.id)
            const routes = [path]
            if (item.href || item.links?.some(link => link.icon === 'web')) routes.push(path + '/play')
            if (item.href?.startsWith('/slop/play/')) routes.push(item.href)
            const source = item.image ?? item.poster
            // its project's own card, or for a game or article (whose page is here) the close-up the Wall shows
            const picture = own[item.id] ? join('src/cards', own[item.id].file) : item.href && closeUp(item.id)
            const alt = own[item.id]?.alt ?? plain((picture && copy.cardAlt) ?? copy.imageAlt)
            await card('room-' + item.id, plain(copy.title), plain(copy.tagline), alt, source && join(dir, source), routes, picture)
        }
    }
    const demo = text['slop-editor'].markdown
    await card('markdown', demo.title, demo.description, demo.alt, null, ['/slop/play/markdown.html'])
    await frenchPages(dir)
    for (const name of await readdir(dir, {recursive:true})) {
        if (!name.endsWith('.html')) continue
        const html = await readFile(join(dir, name), 'utf8')
        const head = html.split(/<\/head>|<body[ >]/i)[0]
        if (!head.includes('name="twitter:card" content="summary_large_image"') || !head.includes('property="og:image"')) {
            throw Error('Missing link preview in ' + name)
        }
    }
    console.log(`Built link previews for ${paths.size} pages`)
}
