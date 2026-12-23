import Slop from '/components/slop.js';

// Each room's thumbnail on the Wall (and, small, on the steps to it and on the "Next room" card): the project's own
// picture redrawn by hand, with one rough pen for all of them. The project's color is for what matters, pencil grey for
// the rest, and small mono labels. Raphael picked this style on 2026-12-20 ("not a whole corporate polished svg, but a
// more consistent style"). Every new room needs its drawing here, under its id, drawn by the agent that adds it.
//
// A drawing is SVG markup on a 160×90 page. Its labels' words are zone words, in src/slopText.json under the room's
// `sketch` (l1, l2…): an agent's words as plain strings, names and numbers as data. label(n) is one of them, words(n)
// one of them split at its spaces (a board's letters, a scale's notes), one label per word.

const f = (n) => Math.round(n * 10) / 10;
const R = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // the same "random" every time
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const P = (d, cls = '') => `<path d="${d}"${cls ? ` class="${cls}"` : ''}/>`;
const C = (x, y, r, cls = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}"${cls ? ` class="${cls}"` : ''}/>`;
// a label: { path, text }, found by the slop editor through data-slop-ref
const T = (x, y, label, cls = '') => `<text x="${f(x)}" y="${f(y)}" data-slop-ref="${esc(label.path)}"${cls ? ` class="${cls}"` : ''}>${esc(label.text)}</text>`;

// a line of handwriting: words as short strokes
function scrawl(x, y, widths, cls = 'n') {
    let at = x;
    let d = '';
    for (const w of widths) {
        d += `M${f(at)} ${y} h${w} `;
        at += w + 3.2;
    }
    return P(d, cls);
}

// a line that holds each level, then bends to the next
function steps(xs, ys) {
    let d = `M${xs[0]} ${ys[0]}`;
    for (let i = 1; i < ys.length; i++) d += ` H${xs[i] - 5} C${xs[i] - 2} ${ys[i - 1]} ${xs[i] - 2} ${ys[i]} ${xs[i] + 1} ${ys[i]}`;
    return `${d} H${xs.at(-1) + (xs[1] - xs[0])}`;
}

const SKETCH = {
    apex({ label }) {
        // the two-lobed housing, the rotor's three tips on its wall, the gears, the plugs, and gas in and out
        const cx = 74, cy = 45, R0 = 25, e = 4.2, a0 = 0.32;
        const at = (a) => [cx + R0 * Math.sin(a) + e * Math.sin(3 * a), cy - (R0 * Math.cos(a) + e * Math.cos(3 * a)) * 1.05];
        let d = '';
        for (let k = 0; k <= 72; k++) {
            const [x, y] = at((k / 72) * 2 * Math.PI);
            d += `${k ? 'L' : 'M'}${f(x)} ${f(y)} `;
        }
        let art = P(`${d}Z`, 'n') + P(d.replace(/(\d+(\.\d+)?) (\d+(\.\d+)?)/g, (m, x, _, y) => `${f(cx + (Number(x) - cx) * 1.12)} ${f(cy + (Number(y) - cy) * 1.1)}`), 'faint');
        const rc = [cx + e * Math.sin(3 * a0), cy - e * Math.cos(3 * a0) * 1.05];
        const tips = [0, 1, 2].map((k) => at(a0 + (k * 2 * Math.PI) / 3));
        const flank = (p, q) => {
            const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, ox = mx - rc[0], oy = my - rc[1];
            return `Q${f(mx + ox * 0.45)} ${f(my + oy * 0.45)} ${f(q[0])} ${f(q[1])}`;
        };
        art += P(`M${f(tips[0][0])} ${f(tips[0][1])} ${flank(tips[0], tips[1])} ${flank(tips[1], tips[2])} ${flank(tips[2], tips[0])} Z`, 'thick');
        art += P(`M${f(tips[1][0])} ${f(tips[1][1])} ${flank(tips[1], tips[2])} L${f(rc[0])} ${f(rc[1])} Z`, 'wash');
        art += C(rc[0], rc[1], 9, '') + C(cx, cy, 5.6, 'n');
        for (let k = 0; k < 12; k++) {
            const a = (k * Math.PI) / 6;
            art += P(`M${f(cx + 5.6 * Math.cos(a))} ${f(cy + 5.6 * Math.sin(a))} l${f(1.6 * Math.cos(a))} ${f(1.6 * Math.sin(a))}`, 'n');
        }
        art += tips.map(([x, y]) => C(x, y, 1.8, 'fill')).join('');
        art += P('M101 38 h12 M101 50 h12', 'n') + C(114.5, 38, 1.4, 'nfill') + C(114.5, 50, 1.4, 'nfill') + P('M98 44 l-3 -3 m3 3 l-3 3 m3 -3 h-4', '');
        art += P('M14 30 C26 30 32 34 44 36', 'n') + P('M40 33 l4 3 l-4 2', 'n') + P('M44 56 C32 58 26 62 12 62', '') + P('M16 59 l-4 3 l4 2', '');
        return { art, labels: T(12, 26, label(1), 'lab') + T(12, 72, label(2), 'lab') + T(117, 46, label(3), 'lab hot') };
    },
    'night-run'({ label }) {
        // the car sideways across its curving rails, sparks off the wheels, and the coffee leaving its cup
        let art = P('M6 70 C48 72 92 60 122 6', 'n') + P('M10 86 C62 88 112 70 142 6', 'n');
        [[16, 69, 86], [32, 69.5, 86], [48, 68, 84], [64, 64, 79], [79, 57, 72], [92, 47, 63]].forEach(([x, y1, y2], i) => { art += P(`M${x} ${y1} L${x + 3 + i * 2.4} ${y2}`, 'faint'); });
        const windows = [48, 59, 70, 81].map((x) => `<rect x="${x}" y="36" width="8" height="7" rx="1" class="n"/>`).join('');
        art += `<g transform="rotate(16 74 44)"><rect x="34" y="31" width="80" height="25" rx="4" class="ring-strong"/><rect x="34" y="31" width="80" height="25" rx="4" class="thick"/>${windows}<rect x="96" y="31" width="9" height="25" class="wash"/>${P('M109 36 V44')}</g>`;
        art += [[50, 53], [98, 67]].map(([x, y]) => C(x, y, 3.4, 'n')).join('');
        art += P('M44 56 l-9 3 M44 59 l-7 6 M47 60 l-3 7 M92 70 l-9 2 M92 73 l-7 5 M96 74 l-2 6');
        art += P('M128 62 L131 78 H141 L144 62 Z', 'n') + P('M129 67 H143', 'faint-strong') + P('M132 58 C128 48 138 50 136 41 C141 47 146 46 141 58', 'wash') + C(146, 45, 1.4, 'fill') + C(130, 42, 1.1, 'fill');
        return { art, labels: T(8, 16, label(1), 'lab hot') + T(127, 87, label(2), 'lab') };
    },
    'before-the-download'({ label }) {
        // the things software came on: a barcode strip from a magazine, a cassette, a punched card
        const rnd = R(5);
        let art = '<rect x="12" y="12" width="26" height="66" rx="1" class="n"/>';
        for (let y = 16; y < 74; y += 3.2) {
            let x = 15;
            while (x < 34) {
                const w = 1 + Math.floor(rnd() * 3);
                if (rnd() > 0.45) art += P(`M${f(x)} ${f(y)} h${w}`, '');
                x += w + 1;
            }
        }
        art += '<rect x="50" y="26" width="48" height="32" rx="3" class="n"/><rect x="58" y="34" width="32" height="12" rx="6" class="wash-2"/>' + C(65, 40, 3.6, '') + C(83, 40, 3.6, '') + P('M68 40 H80', 'faint-strong') + P('M56 58 L60 52 H88 L92 58', 'n');
        art += P('M110 24 H150 V66 H116 L110 60 Z', 'n');
        for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) if (rnd() > 0.55) art += `<rect x="${f(116 + c * 3.8)}" y="${f(30 + r * 5.6)}" width="1.6" height="3" class="fill"/>`;
        return { art, labels: T(12, 86, label(1), 'lab') + T(58, 68, label(2), 'lab') + T(116, 74, label(3), 'lab') };
    },
    lightbox({ label }) {
        // a contact sheet: one picture picked, its stars and tags, and a stack behind
        let art = '';
        const frame = (x, y, on) => {
            art += `<rect x="${x}" y="${y}" width="26" height="18" rx="1.5" class="${on ? 'wash-2' : 'faint-box'}"/>` + P(`M${x + 3} ${y + 15} l7 -7 l5 5 l3 -3 l6 5`, on ? '' : 'faint-strong') + C(x + 20, y + 5, 2, on ? 'fill' : 'nfill-dim');
            if (on) art += `<rect x="${x - 1.5}" y="${y - 1.5}" width="29" height="21" rx="2.5" class="ring"/>`;
        };
        [[12, 12], [44, 12], [76, 12], [12, 38], [44, 38], [76, 38]].forEach(([x, y], i) => frame(x, y, i === 4));
        art += '<rect x="116" y="20" width="26" height="18" rx="1.5" class="faint-box"/><rect x="113" y="23" width="26" height="18" rx="1.5" class="faint-box"/><rect x="110" y="26" width="26" height="18" rx="1.5" class="n"/>';
        const star = (x, y, on) => {
            let d = '';
            for (let k = 0; k < 5; k++) {
                const a = -Math.PI / 2 + (k * 4 * Math.PI) / 5;
                d += `${k ? 'L' : 'M'}${f(x + 3 * Math.cos(a))} ${f(y + 3 * Math.sin(a))} `;
            }
            return P(`${d}Z`, on ? 'wash' : 'faint-strong');
        };
        art += [0, 1, 2, 3, 4].map((k) => star(48 + k * 8, 66, k < 4)).join('');
        art += '<rect x="94" y="61" width="22" height="9" rx="4.5" class="pill-on"/><rect x="120" y="61" width="26" height="9" rx="4.5" class="faint-box"/>';
        return { art, labels: T(97, 67.6, label(1), 'lab') + T(123, 67.6, label(2), 'lab') + T(112, 52, label(3), 'lab') };
    },
    'thick-forest'({ label }) {
        // trees with width: the strip of a gaze ends on one, and nothing gets past the 1/r circle
        let art = C(20, 78, 62, 'ghost-box');
        const o = [20, 78], s = 13.4;
        for (let x = 0; x < 11; x++) {
            for (let y = 0; y < 6; y++) {
                if (!x && !y) continue;
                const hit = x === 5 && y === 2;
                art += C(o[0] + x * s, o[1] - y * s, 3.4, hit ? 'wash' : 'faint-box') + (hit ? C(o[0] + x * s, o[1] - y * s, 3.4, '') : '');
            }
        }
        const [tx, ty] = [o[0] + 5 * s, o[1] - 2 * s], len = Math.hypot(tx - o[0], ty - o[1]);
        const nx = (-(ty - o[1]) / len) * 3.4, ny = ((tx - o[0]) / len) * 3.4;
        art += P(`M${f(o[0] + nx)} ${f(o[1] + ny)} L${f(tx + nx)} ${f(ty + ny)} M${f(o[0] - nx)} ${f(o[1] - ny)} L${f(tx - nx)} ${f(ty - ny)}`, 'thick');
        art += C(o[0], o[1], 2.6, 'fill');
        return { art, labels: T(70, 22, label(1), 'lab hot') + T(f(tx + 6), f(ty + 2), label(2), 'lab') };
    },
    algorhythms({ label }) {
        // Kite Day's pitch lines: chords and bass holding and bending, the glass line coming in above, the playhead
        const xs = [10, 38, 66, 94, 122];
        let art = [20, 48, 76, 104, 132].map((x) => P(`M${x} 8 V84`, 'faint')).join('');
        art += [[30, 27, 33, 30, 26], [36, 33, 40, 36, 33], [42, 39, 46, 42, 39]].map((ys) => P(steps(xs, ys), 'n')).join('');
        art += P(steps(xs, [70, 62, 74, 64, 70]), 'thick');
        art += P(steps([80, 108, 136], [16, 12, 18]));
        art += P('M98 6 V86', 'faint') + [30, 36, 42].map((y) => C(98, y, 1.5, 'nfill')).join('') + C(98, 64, 2.4, 'fill') + C(98, 13, 2, 'fill');
        return { art, labels: T(4, 89, label(1), 'lab') + T(138, 89, label(2), 'lab') };
    },
    'spotify-unwrapped'({ label }) {
        // artists' shares of the listening, stacked year by year, and the period picker above
        const rnd = R(7), n = 14, xs = Array.from({ length: n }, (_, i) => 14 + (i * 132) / (n - 1));
        const layers = [0.2, 0.17, 0.15, 0.14, 0.12].map((base) => xs.map(() => base + (rnd() - 0.5) * 0.1));
        let tops = xs.map(() => 80);
        let art = '';
        const tones = ['wash', 'wash-2', 'wash-3', 'wash-2', 'wash-3'];
        layers.forEach((layer, k) => {
            const next = tops.map((t, i) => t - layer[i] * 62);
            const line = (ys) => ys.map((y, i) => `${i ? 'L' : 'M'}${f(xs[i])} ${f(y)}`).join(' ');
            art += P(`${line(next)} L${f(xs.at(-1))} ${f(tops.at(-1))} ${tops.map((y, i) => `L${f(xs[n - 1 - i])} ${f(tops[n - 1 - i])}`).join(' ')} Z`, `${tones[k]} band`);
            if (k === 0 || k === layers.length - 1) art += P(line(next), k ? '' : 'n');
            tops = next;
        });
        art += P('M14 80 H146', 'n') + xs.filter((_, i) => i % 2 === 0).map((x) => P(`M${f(x)} 80 v2`, 'n')).join('');
        art += [0, 1, 2, 3].map((i) => C(18 + i * 26, 9, 1.8, i ? 'nfill' : 'fill') + scrawl(22 + i * 26, 9, [14], 'faint')).join('');
        return { art, labels: T(14, 89, label(1), 'lab') + T(132, 89, label(2), 'lab') };
    },
    'rhyme-xray'({ words }) {
        // four lines of a verse, their rhymes boxed by sound, the scheme down the side
        const lines = [
            [[8, 'A'], [12], [9], [11, 'A'], [6], [13, 'A']],
            [[10], [12, 'A'], [7], [10], [9, 'B'], [13, 'A']],
            [[13, 'B'], [7], [11], [10, 'B'], [9], [12, 'B']],
            [[12], [7], [14, 'C'], [6], [10, 'C'], [11, 'C']],
        ];
        const rows = words(1), scheme = words(2);
        let art = '', labels = '';
        lines.forEach((line, row) => {
            const y = 16 + row * 19;
            let x = 24;
            if (rows[row]) labels += T(6, y + 2.2, rows[row], 'lab');
            if (scheme[row]) labels += T(14, y + 2.2, scheme[row], 'lab tag');
            for (const [w, rhyme] of line) {
                if (rhyme) art += `<rect x="${x - 1.5}" y="${y - 5}" width="${w + 3}" height="10" rx="1.5" class="${{ A: 'wash', B: 'wash-2', C: 'ring' }[rhyme]}"/>`;
                art += P(`M${x} ${y} h${w}`, rhyme ? 'n' : 'faint-strong');
                if (rhyme === 'A') art += P(`M${x - 1} ${y + 7} h${w + 2}`);
                x += w + 5;
            }
        });
        return { art, labels };
    },
    'paper-othello'({ words }) {
        // the paper board: marks that are never erased, and a line filled between two of yours
        let grid = '';
        for (let i = 0; i <= 8; i++) grid += `M${44 + i * 9} 9 V81 M44 ${9 + i * 9} H116 `;
        let art = P(grid, 'faint-strong'), labels = '';
        const cell = (c, r) => [48.5 + c * 9, 13.5 + r * 9];
        const xs = [[2, 2], [3, 3], [4, 3], [5, 3], [3, 5], [6, 6], [1, 4]], os = [[3, 2], [4, 4], [2, 5], [5, 5], [6, 2]];
        for (const [c, r] of xs) {
            const [x, y] = cell(c, r);
            art += P(`M${x - 2.6} ${y - 2.6} l5.2 5.2 m0 -5.2 l-5.2 5.2`);
        }
        for (const [c, r] of os) {
            const [x, y] = cell(c, r);
            art += C(x, y, 2.8, 'n');
        }
        const [ax, ay] = cell(2, 3), [bx] = cell(5, 3);
        art += P(`M${ax - 3} ${ay} H${bx + 3}`, 'thick');
        words(1).forEach((l, i) => { labels += T(46.6 + i * 9, 87, l, 'lab'); });
        words(2).forEach((l, i) => { labels += T(38, 15.3 + i * 9, l, 'lab'); });
        return { art, labels };
    },
    'comma-pump'({ label, words }) {
        // twelve pure fifths spiraling out from C, landing past it by the comma
        const cx = 80, cy = 45, names = words(1);
        let art = [14, 24, 34].map((r) => C(cx, cy, r, 'faint')).join('');
        const at = (k, r) => {
            const a = ((k * 30 - 90) * Math.PI) / 180;
            return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        };
        let d = '';
        for (let t = 0; t <= 12; t += 0.25) {
            const [x, y] = at(t, 18 + t * 1.45);
            d += `${t ? 'L' : 'M'}${f(x)} ${f(y)} `;
        }
        art += P(d);
        let labels = '';
        for (let k = 0; k < 12; k++) {
            const [x, y] = at(k, 18 + k * 1.45);
            art += C(x, y, k ? 1.5 : 2.4, k ? 'nfill' : 'fill');
            const [lx, ly] = at(k, 43);
            if (names[k]) labels += T(lx - 2, ly + 2, names[k], 'lab');
        }
        const [ex, ey] = at(12, 18 + 12 * 1.45);
        art += C(ex, ey, 2.8, 'ring-strong') + P(`M${cx} ${cy - 18} L${f(ex)} ${f(ey)}`, 'n');
        labels += `<rect x="${cx - 13}" y="${cy - 4.5}" width="26" height="9" rx="4.5" class="pill"/>` + T(cx - 10, cy + 2, label(2), 'lab hot');
        return { art, labels };
    },
    'single-cycles'({ label }) {
        // a cube, three faces of stickers, and the ring of its twelve edges with a cycle drawn through it
        const top = (u, v) => [40 + (u - v) * 7.3, 18 + (u + v) * 3.7];
        const left = (u, v) => [18 + u * 7.3, 29 + u * 3.7 + v * 8.6];
        const right = (u, v) => [40 + u * 7.3, 40 - u * 3.7 + v * 8.6];
        const quad = (fn, u, v) => {
            const p = [fn(u, v), fn(u + 1, v), fn(u + 1, v + 1), fn(u, v + 1)];
            return `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')} Z`;
        };
        let art = '';
        const shade = { 0: 'wash', 4: 'wash', 7: 'wash-2', 2: 'wash-3' };
        for (const [fn, offset] of [[top, 0], [left, 3], [right, 6]]) {
            for (let u = 0; u < 3; u++) {
                for (let v = 0; v < 3; v++) {
                    const k = (u * 3 + v + offset) % 9;
                    art += P(quad(fn, u, v), `${shade[k] ?? ''} n`.trim());
                }
            }
        }
        const ring = Array.from({ length: 12 }, (_, k) => {
            const a = ((k * 30 - 90) * Math.PI) / 180;
            return [118 + 26 * Math.cos(a), 45 + 26 * Math.sin(a)];
        });
        art += C(118, 45, 26, 'faint');
        const cycle = [0, 5, 9, 2, 7, 0];
        for (let i = 0; i < cycle.length - 1; i++) {
            const [x1, y1] = ring[cycle[i]], [x2, y2] = ring[cycle[i + 1]];
            art += P(`M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)}`);
            const a = Math.atan2(y2 - y1, x2 - x1), mx = x1 + (x2 - x1) * 0.6, my = y1 + (y2 - y1) * 0.6;
            art += P(`M${f(mx - 4 * Math.cos(a - 0.5))} ${f(my - 4 * Math.sin(a - 0.5))} L${f(mx)} ${f(my)} L${f(mx - 4 * Math.cos(a + 0.5))} ${f(my - 4 * Math.sin(a + 0.5))}`);
        }
        art += P(`M${f(ring[3][0])} ${f(ring[3][1])} L${f(ring[10][0])} ${f(ring[10][1])}`, 'n');
        art += ring.map(([x, y], k) => C(x, y, 2.2, cycle.includes(k) ? 'fill' : 'nfill')).join('');
        return { art, labels: T(96, 87, label(1), 'lab') };
    },
    'everything-rhymes'({ label }) {
        // two lines of a verse with their rhymes boxed, and rhyme by place in the bar: the real songs against chance
        let art = '';
        const line = (y, ws) => {
            let x = 12;
            for (const [w, hit] of ws) {
                if (hit) art += `<rect x="${x - 1.5}" y="${y - 4.5}" width="${w + 3}" height="9" rx="1.5" class="${hit}"/>`;
                art += P(`M${x} ${y} h${w}`, hit ? 'n' : 'faint-strong');
                x += w + 4.5;
            }
        };
        line(12, [[5], [10, 'wash'], [9], [7], [8], [11, 'wash'], [6], [12, 'wash']]);
        line(26, [[8], [11, 'wash'], [5], [9, 'wash-2'], [7], [6], [10], [13, 'wash']]);
        const real = [0.3, 0.35, 0.33, 0.4, 0.42, 0.5, 0.62, 0.7, 0.82, 0.9], rand = [0.28, 0.33, 0.3, 0.36, 0.35, 0.38, 0.36, 0.4, 0.41, 0.4];
        real.forEach((h, i) => {
            const x = 16 + i * 13;
            art += `<rect x="${x}" y="${f(80 - h * 40)}" width="5" height="${f(h * 40)}" class="wash"/>` + P(`M${x} ${f(80 - h * 40)} h5`);
            art += `<rect x="${x + 5.5}" y="${f(80 - rand[i] * 40)}" width="5" height="${f(rand[i] * 40)}" class="ghost-box"/>`;
        });
        art += P('M12 80 H148', 'n');
        return {
            art,
            labels: T(14, 88, label(1), 'lab') + T(108, 88, label(2), 'lab') + C(130, 38, 1.8, 'fill') + T(134, 40, label(3), 'lab') + C(130, 45, 1.8, 'nfill') + T(134, 47, label(4), 'lab'),
        };
    },
    'thin-forest'({ label }) {
        // a grid of thin trees, and the line of sight that ends on one √58 away
        let art = '';
        const hit = [7, 3], o = [14, 82], sx = 13.4, sy = 11;
        for (let x = 0; x < 11; x++) {
            for (let y = 0; y < 7; y++) {
                if (!x && !y) continue;
                const cx = o[0] + x * sx, cy = o[1] - y * sy;
                const blocked = x === hit[0] && y === hit[1];
                art += P(`M${f(cx)} ${f(cy)} v2.6`, blocked ? '' : 'faint-strong') + C(cx, cy - 1.2, blocked ? 3.2 : 2, blocked ? 'fill' : 'nfill-dim');
            }
        }
        const tx = o[0] + hit[0] * sx, ty = o[1] - hit[1] * sy;
        art += P(`M${o[0]} ${o[1]} L${f(tx)} ${f(ty)}`, 'thick');
        art += P(`M${o[0]} ${o[1]} L${f(o[0] + 2 * sx)} ${f(o[1] - 3 * sy)}`, 'n') + P(`M${o[0]} ${o[1]} L${f(o[0] + 4 * sx)} ${f(o[1] - sy)}`, 'n');
        art += C(o[0], o[1], 2.6, 'fill');
        return { art, labels: T(f((o[0] + tx) / 2 - 2), f((o[1] + ty) / 2 - 4), label(1), 'lab hot') };
    },
    'good-first-token'({ label }) {
        // pull requests branching off main: two merged, one still open
        let art = P('M10 64 H150', 'n');
        const branch = (x1, x2, y, open) => {
            art += P(`M${x1} 64 C${x1 + 6} 64 ${x1 + 6} ${y} ${x1 + 12} ${y} H${x2 - 12}${open ? '' : ` C${x2 - 6} ${y} ${x2 - 6} 64 ${x2} 64`}`, open ? 'n' : '');
            art += C(x1 + 20, y, 1.8, 'fill') + C(x2 - 20, y, 1.8, 'fill');
            if (open) art += C(x2 - 12, y, 2.8, 'ring-strong');
            else art += C(x2, 64, 2.4, 'fill') + P(`M${x2 - 2.4} ${y - 7} l2 2 l4 -4.5`);
        };
        branch(16, 62, 42, false);
        branch(52, 104, 24, false);
        branch(96, 146, 44, true);
        [26, 40, 78, 88, 118, 134].forEach((x) => { art += C(x, 64, 1.5, 'nfill'); });
        return { art, labels: T(72, 19, label(1), 'lab') + T(124, 39, label(2), 'lab') + T(14, 76, label(3), 'lab') };
    },
    'slop-editor'({ label }) {
        // lines of a page by who wrote them (mine, an agent's, approved), the pie, and the reader's switch
        let art = '';
        const rows = [[['me', 18], ['ai', 26], ['ai', 14]], [['ai', 30], ['ok', 22]], [['me', 12], ['me', 20], ['ai', 18]], [['ok', 26], ['ai', 24]], [['ai', 16], ['me', 30]], [['me', 22], ['ok', 12]]];
        rows.forEach((row, i) => {
            let x = 12;
            const y = 22 + i * 10;
            for (const [who, w] of row) {
                art += P(`M${x} ${y} h${w}`, { me: 'n', ai: '', ok: 'ok' }[who]);
                x += w + 3.5;
            }
        });
        art += C(126, 30, 15, 'faint') + P('M126 30 V15 A15 15 0 0 1 140.3 34.6 Z', 'wash') + P('M126 30 L140.3 34.6 A15 15 0 0 1 120 43.7 Z', 'ok-wash');
        art += '<rect x="112" y="58" width="16" height="8" rx="4" class="pill-on"/>' + C(124, 62, 2.6, 'nfill');
        return { art, labels: T(12, 11, label(1), 'lab') + T(131, 64.4, label(2), 'lab') };
    },
};

// the two pens' wobble, once on the page for every drawing
export function SketchFilters() {
    return (
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
            <filter id="slop-rough-a"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="3" /><feDisplacementMap in="SourceGraphic" scale="2.4" /></filter>
            <filter id="slop-rough-b"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="11" /><feDisplacementMap in="SourceGraphic" scale="3.2" /></filter>
        </svg>
    );
}

// A room's drawing, by its id; its labels from `<base>.sketch`. A span, so it can sit in a button
export default function Sketch({ id, base, className = '' }) {
    const label = (n) => {
        const path = `${base}.sketch.l${n}`;
        return { path, text: Slop.words(path) };
    };
    const words = (n) => {
        const { path, text } = label(n);
        return text.split(/\s+/).filter(Boolean).map((word) => ({ path, text: word }));
    };
    const { art = '', labels = '' } = SKETCH[id]?.({ label, words }) ?? {};
    return (
        <span className={`slop-sketch ${className}`.trim()} aria-hidden="true">
            <svg viewBox="0 0 160 90">
                <g filter="url(#slop-rough-b)" className="pen ghost" dangerouslySetInnerHTML={{ __html: art }} />
                <g filter="url(#slop-rough-a)" className="pen" dangerouslySetInnerHTML={{ __html: art }} />
                <g className="labels" dangerouslySetInnerHTML={{ __html: labels }} />
            </svg>
        </span>
    );
}
