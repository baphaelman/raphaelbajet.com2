import { useEffect, useRef, useState } from 'react';

// Each room's picture on the Wall (and, small, on the steps to it and on the "Next room" card): its link preview card,
// or a close-up where a card's words would be too small to read. Raphael asked for these on 2026-12-24, in place of the
// hand-drawn sketches: "much more like link previews", with animations where possible.
//
// The build makes the picture, /slop/tiles/<id>.jpg (scripts/tile-art.mjs), out of src/tiles/<id>.jpg (a close-up) or
// the room's link card. The clip, public/slop/tiles/<id>.mp4, is made by `npm run slop-tiles` from the entry's `tile`
// recipe in src/slopProjects.json. One tile moves at a time: the one picked on the Wall.
const still = (id) => `/slop/tiles/${id}.jpg`;
const clip = (id) => `/slop/tiles/${id}.mp4`;
const moves = (tile) => Boolean(tile && (tile.video || tile.seconds));

const HOLD = 160; // ms a tile stays picked before its clip loads, so crossing the Wall doesn't fetch them all

export default function TilePicture({ entry, playing = false, className = '' }) {
    const ref = useRef(null);
    const [wanted, setWanted] = useState(false); // the clip is in the page, once it's been asked for
    const [shown, setShown] = useState(false); // it's over the picture

    useEffect(() => {
        if (!playing || !moves(entry.tile)) return;
        const timer = setTimeout(() => setWanted(true), HOLD);
        return () => clearTimeout(timer);
    }, [playing, entry]);

    useEffect(() => { // plays while it's picked and on screen, from the start each time it's picked
        const video = ref.current;
        if (!video) return;
        if (!playing) {
            setShown(false);
            const timer = setTimeout(() => video.pause(), 300); // once it has faded
            return () => clearTimeout(timer);
        }
        video.currentTime = 0;
        let over = false;
        let retry;
        // Safari can refuse a clip's first start while the page is still opening, so it's asked again a few times
        const start = (tries) => video.play().then(() => { if (!over) setShown(true); }, () => {
            if (!over && tries) retry = setTimeout(start, 700, tries - 1);
        });
        const observer = new IntersectionObserver(([seen]) => {
            clearTimeout(retry);
            if (seen.isIntersecting) start(12);
            else video.pause();
        });
        observer.observe(video);
        return () => {
            over = true;
            clearTimeout(retry);
            observer.disconnect();
        };
    }, [playing, wanted]);

    return (
        <span className={`slop-pic ${className}`.trim()} aria-hidden="true">
            <img src={still(entry.id)} alt="" width="800" height="420" decoding="async" draggable="false" />
            {wanted && <video ref={ref} className={shown ? 'on' : ''} src={clip(entry.id)} muted loop playsInline preload="auto" tabIndex={-1} />}
        </span>
    );
}
