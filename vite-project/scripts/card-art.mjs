// Render the site's own pictures and type locally. No browser, network or system fonts on Vercel.
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import opentype from 'opentype.js'
import sharp from 'sharp'

const require = createRequire(import.meta.url)
const font = opentype.loadSync(require.resolve('@fontsource/nunito/files/nunito-latin-800-normal.woff'))
const width = 1200, height = 630
const navy = '#0f1b35'
const svg = body => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`)
function type(text, x, y, size, color = 'white', max = 1100) {
    size = Math.min(size, size * max / font.getAdvanceWidth(text, size))
    return `<path fill="${color}" d="${font.getPath(text, x, y, size).toPathData()}"/>`
}
function canvas(background, layers) {
    return sharp({create: {width, height, channels: 3, background}}).composite(layers)
}
async function picture(file, left, top, w, h, crop) {
    const image = sharp('public/' + file)
    if (crop) image.extract(crop)
    return {left, top, input: await image.resize(w, h).png().toBuffer()}
}

// a project's own picture, as it is when it already fits, so both links show the very same one
export async function projectCard(file) {
    const image = sharp(file)
    const {format, width: w, height: h} = await image.metadata()
    if (format === 'jpeg' && w === width && h === height) return readFile(file)
    return image.flatten({background: 'white'}).resize(width, height, {fit: 'cover'}).jpeg({quality: 92, chromaSubsampling: '4:4:4'}).toBuffer()
}

export async function artwork(id, title, source) {
    const owner = type('Raphaël Bajet', 74, 132, 40, '#b7c9e4')
    if (id === 'home') {
        return canvas(navy, [
            {input: svg(type('Raphaël', 75, 306, 148) + type('Bajet.', 75, 452, 148, '#a9c6ed'))},
            await picture('suitPicture.png', 689, 92, 442, 446),
        ])
    }
    if (id === 'slop') {
        const words = title.split(' ')
        return canvas('#14121c', [
            {input: svg(owner + type(words.slice(0, -1).join(' '), 70, 316, 122, 'white', 485)
                + type(words.at(-1), 68, 467, 158, '#c1a0ff', 485))},
            await picture('slop/apex.jpg', 600, 0, 600, 364),
            await picture('slop/single-cycles.jpg', 600, 372, 296, 258, {left: 670, top: 193, width: 456, height: 435}),
            await picture('slop/thick-forest.jpg', 904, 372, 296, 258, {left: 690, top: 120, width: 830, height: 660}),
        ])
    }
    if (id === 'room-good-first-token') {
        const branches = '<g stroke="#bb9cff" stroke-width="10" fill="#171422"><path d="M80 450H1120 M200 450Q255 450 285 390T370 330H560Q615 330 645 390T730 450 M755 450Q810 450 840 390T925 330H1060" fill="none"/>'
            + [[200,450],[370,330],[560,330],[730,450],[925,330],[1060,330]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="18"/>`).join('') + '</g>'
        return canvas('#171422', [{input:svg(type(title, 76, 212, 130, 'white', 1040) + branches)}])
    }
    if (id === 'single-cycles') {
        return canvas('white', [
            {input:svg(type(title, 73, 145, 96, navy))},
            await picture('singleCycles/cube_pieces_diagram.png', 60, 198, 1080, 368),
        ])
    }
    if (id === 'crosswords' || id === 'crossnumbers') {
        const words = id === 'crosswords'
        return canvas(navy, [
            {input:svg(owner + type(title, 70, 352, 104, 'white', 580))},
            await picture(source, 694, 94, 442, 442, words
                ? {left:0, top:0, width:324, height:324}
                : {left:0, top:37, width:762, height:762}),
        ])
    }
    if (id === 'markdown') {
        return canvas('#16141b', [{input:svg(type('#', 82, 342, 120, '#bb99ff') + type(title, 193, 342, 130, 'white', 913)
            + '<path d="M84 417h400m24 0h166" stroke="#bf9bff" stroke-width="24"/><path d="M698 417h390" stroke="#65d2ad" stroke-width="24"/>')}])
    }
    // The dashboard is almost square. Keep the timeline and first charts together.
    if (id === 'room-spotify-unwrapped') return sharp(source).resize(width, height, {position:'top'})
    const image = sharp(source)
    const {dominant} = await image.stats()
    return image.resize(width, height, {fit:'contain', background:dominant})
}
