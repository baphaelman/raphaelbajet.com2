// The pictures on the Slop Zone's Wall, /slop/tiles/<id>.jpg (components/SlopTile.jsx): the close-up in src/tiles/ where
// a room has one, or its link card, at the size the Wall shows. The build writes them; the dev server makes them when asked.
import { existsSync, readFileSync } from 'node:fs'
import sharp from 'sharp'
import { artwork } from './card-art.mjs'

export const closeUp = id => existsSync(`src/tiles/${id}.jpg`) ? `src/tiles/${id}.jpg` : null

export async function tilePicture(id) {
    const { projects } = JSON.parse(readFileSync('src/slopProjects.json', 'utf8'))
    const project = projects.find(p => (p.items ?? [p]).some(e => e.id === id))
    if (!project) return null
    const entry = (project.items ?? [project]).find(e => e.id === id)
    const card = JSON.parse(readFileSync('src/cards/cards.json', 'utf8'))[id]
    const file = closeUp(id) ?? (card && 'src/cards/' + card.file)
    let picture
    if (file) picture = sharp(file).flatten({ background: 'white' })
    else {
        const words = JSON.parse(readFileSync('src/slopText.json', 'utf8'))
        const title = [(project.items ? words[project.id][id] : words[id]).title].flat().map(t => t.me ?? t.ok ?? t.data ?? t).join('').trim()
        const source = entry.image ?? entry.poster
        picture = sharp(await (await artwork('room-' + id, title, source && 'public' + source)).png().toBuffer())
    }
    return picture.resize(800, 420, { fit: 'cover' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer()
}
