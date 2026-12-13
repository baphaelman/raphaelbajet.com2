#!/usr/bin/env python3
"""Carry the article's words into the layout page's tables, keeping who wrote each letter.

    python3 tools/layout_sync.py [--dry-run]      (from articles/thin-forest/)

For each screen's table (under "### n: title"): the heading's title, the Text cell (the card's texts, in order) and, for
screens whose gaze rests on a plain [a, b], the Panel cell (the readout's three lines) come from the article's text block.
The chain table's formulations and substitutions do too. Table headers and the # column are written as data. Everything
else in the page (What happens, the user's own words, the old dictionary) stays as it is. WHAT (below) replaces a
screen's What happens cell, when the stage changed. Bumps the layout's version: the md editor merges it into an open page.
"""
import json, math, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
ARTICLE = HERE.parent.parent / 'public/slop/play/thin-forest.html'
LAYOUT = HERE / 'layout/thin-forest-layout.html'
BLOCK = re.compile(r'(<script type="application/json" id="slop-text">\n)(.*?)(\n</script>)', re.S)

ORDER = ['hero', 'question', 'look', 'plane', 'slope', 'number', 'irrational', 'misses', 'clear',
         'chain', 'random', 'approx', 'off', 'pattern', 'thick', 'last', 'pixels']
# the gaze at rest, for screens whose panel is a plain direction from the origin
REST = {'hero': (7, 3), 'question': (1, 0), 'look': (-1, 1), 'plane': (-1, 1), 'slope': (2, 3), 'number': (2, 3), 'pixels': (61, 18)}
CHAIN = [('Forest', 'question'), ('Plane', 'plane'), ('Plane', 'slope'), ('Math', 'number'), ('Math', 'irrational'),
         ('Math', 'misses', 'start'), ('Plane', 'misses'), ('Forest', 'clear')]   # (zone, group[, key]): the answer starts a second chain
WHAT = {
    'slope': ("- Line to (2, 3); (0, 0) and (2, 3) grown, their labels in blue, below the rings<br>- Dashed run/rise triangle: run 2, rise 3"
              "<br>- Box, last step: \"line through the origin\" ⇕ \"slope\", \"avoids every integer point\" ⇕ \"is never y/x for integers x and y\""),
    'irrational': ("- The line turns to slope √2; triangle: run 1, rise √2"
                   "<br>- Box, last step: \"A real number that is never y/x for integers x and y\" ⇕ \"An irrational number\""
                   "<br>- Second step: \"Any one will do…\" comes in; then the box gives the answer: \"√2 is irrational\", Found. The next → moves on, and the box stays as it is"),
    'misses': ("- Back to the plane, the view framing (5, 7), (12, 17) and (29, 41)"
               "<br>- The √2 line is drawn out from you, past each near miss: each is ringed and labeled, and the three grow in blue, as the line reaches them"
               "<br>- Box: \"√2 is irrational\", Found, in math, as the screen before left it: the answer, the start of a second chain, not a renaming of the first; the way back is drawn twice as fast as the way there"
               "<br>- Box, last step: \"√2\" ⇕ \"slope √2\", \"irrational\" ⇕ \"avoids every integer point\" (\"is\" stays plain)"),
    'approx': ("- Next, on the plane: two beats. The tour plays at once: the √2 line already running off the stage, the camera catching its tip as it's about to pass (5, 7)"
               "<br>- The zoom only ever goes in until the end: each near miss takes it further in and it stays there, so the approximations only improve. Between near misses the camera rides the line's tip at that zoom, faster and faster, and the few points near the line rush past, streaking. Only the near misses are labeled"
               "<br>- At (5, 7), (12, 17) and (29, 41), time slows as the camera dives deeper (×11, ×27, ×65): the stage's edges darken, the frame turns orange, a ring goes out from the point; finer grids come in a decade at a time, through the points, with their coordinates along the edges. In slow motion the line crawls past the point, 64 px off, its fraction (7/5, 17/12, 41/29) and decimals beside it, and the gap is measured (0.041, 0.017, 0.0070); then it speeds off again, at the new zoom"
               "<br>- After the third, the camera comes to rest while the line shoots on off the screen; then it pulls back to the view from you out to (2378, 3363)"
               "<br>- A play bar (instead of the readout, meanwhile): ▶/❚❚, \"slow motion\", the zoom, the time, the three bullet-time stretches marked on the track; a click or a drag goes there; ↺ once it's done"
               "<br>- Under the first paragraph, the approximations: each near miss joins as it comes onto the canvas, its point beside its fraction and decimals, the digits matching √2's bold"
               "<br>- Second beat (once the tour ends, or →): \"Zoom out on the canvas…\", then Further: three questions and the link to Near Misses"
               "<br>- Arrived at going back (←), it's as the tour ended: out at the far view, every row in, ↺ on the bar"),
    'chain': ("- The stage fades out; the card spans the page"
              "<br>- The \"Looking for\" box fades out at the foot of the text column, and fades in again in the card, as wide as the card, empty"
              "<br>- Every formulation on one line (here and in the box everywhere: scaled down to fit, never wrapped)"
              "<br>- Two chains: the search, forest to plane to math, ending in \"An irrational number\"; then, under \"With the answer, back the way we came\", the answer's own chain, from \"√2 is irrational\" in math back through the plane to the forest"
              "<br>- The chain comes in from the top, a formulation at a time, each drawn left to right in chunks: plain words, then the name replacing one (as the name it replaces lights and its ⇕ drops), then more plain words…"
              "<br>- Arrived at from below, it's all there already"
              "<br>- Where the zone changes, the new zone's ground rises from the bottom with a wave, like the page's, and the ⇕s cross the wave in both colors; each ground has its texture (trees, grid, fractions) and its name"
              "<br>- One box, no other text on the card; the answer's chain starts on a golden crest, with \"With the answer, back the way we came\", in gold, on its math ground"
              "<br>- A name swapped between two formulations is colored and lined only while the swap is shown: underlined going down, overlined coming down; alone, a formulation is plain"
              "<br>- Leaving the screen, it fades out, and fades in again at the foot of the text column, its formulation drawn anew"),
    'random': ("- Forest, 14 units out: the gaze turns through random directions (new ones each time the page loads), resting on each; every one is clear"
               "<br>- The readout: never blocked; on the plane, the nearest miss in view; in math, the slope (e.g. 0.656…) is irrational"
               "<br>- No \"Looking for\" box, from here on. Every screen from here: a small question answered, then (second beat: →, or scrolling on) bigger ones, under Further, and a link to its own exploration (dashed, \"to come\", until it's written)"
               "<br>- Second beat: a wedge on each blocked direction, in the order they're listed, each smaller than the last; they narrow together to slivers while the gaze carries on between them"),
    'off': ("- You stand at (½, 0); a tree now stands at the origin. Zone pills hidden; the readout shows the forest only"
            "<br>- The gaze turns through (0, 1), (1, 2), (1, 1), (2, 1)…: clear, blocked, clear…"
            "<br>- Second beat: which are blocked (a odd, b even), then Further"),
    'pattern': ("- Trees on a triangular grid; the gaze along √2's direction, sheared: clear"
                "<br>- Second beat: the trees shear back to the square grid and out again, over and over, the gaze carried along between them; then Further"),
    'thick': ("- Trees widen and the gaze, along √2, ends at the first one it touches, zooming out to it, width after width"
              "<br>- Second beat: Pólya's question under Further, and the link to The Thick Forest"),
    'last': ("- Forest, out to 30 units, the gaze along √2"
             "<br>- Under the text, every exploration's link: Near Misses and The Thick Forest live, the others to come"),
    'pixels': ("- No \"Looking for\" box"
               "<br>- Two beats. First only the question shows: forest, 9 units out; a click lands near you and the gaze runs through it, on past every tree in view (the readout: a tree √4045 ≈ 63.6 units off)"
               "<br>- The screen's last step (→, or scrolling on) brings in the rest of the text: the camera goes in to the clicked spot, and the pixels show, a square grid, the clicked one filled gold"
               "<br>- Back out to see it and yours: dashed, \"61 pixels across\", \"18 up\""
               "<br>- Out to 62 units, the trees specks: the line meets its tree, (61, 18), ringed, its distance written along the gaze. ← (or scrolling back) undoes it"
               "<br>- A click on the stage plays it again with the reader's own click: the gaze turns onto it, then their pixel, its count, and the tree it meets"
               "<br>- Second beat's end: the page's own √2 is a fraction too (its tree, 7.8 quadrillion units off), then Further"),
    'look': ("- On arriving, the gaze turns to the northwest tree, √2 units off, and waits there for the reader's first click"
             "<br>- The second paragraph waits for that click too; after 6 s without one, the stage's frame glows gold, slowly, on and off"
             "<br>- Pressing → before clicking picks a direction for them, (8, 3), √73 units off, and brings in the paragraph; the next → moves on"
             "<br>- After the click, the gaze wanders on through the title screen's directions"
             "<br>- {distance} in the second paragraph is the tree the gaze rests on: while the gaze moves, the old one dims; once it settles, the new one eases in"),
    'plane': ("- A wave rolls up between the texts: the page's ground turns from the forest's tint to the plane's, and the forest fades into the plane (colors in 2.2 s): grid, axes, every point labeled (x, y) underneath, small and dimmed"
              "<br>- The gaze carries on wandering where it was, now a blue line; (0, 0) and (−1, 1) grow, their labels in blue"
              "<br>- Box: the forest's formulation, alone. The screen's last step (→, or scrolling on) renames it: it steps back, small and dim; the plane's ground rises under it with a wave, and the new formulation is drawn below, left to right in chunks: plain words, then, as each name given up lights and a ⇕ drops from it (across the wave, in both colors), the plane's name replacing it, then more plain words. ← (or scrolling back) undoes it"),
}

# ---------- rich strings: [(char, author)], author 'ai', 'me', 'ok' or 'data' ----------
def rich(value, nl='<br>', bar=True):
    out = []
    for p in ([value] if isinstance(value, str) else value):
        a, t = ('ai', p) if isinstance(p, str) else next(iter(p.items()))
        t = t.replace('\n', nl)
        if bar: t = t.replace('|', '\\|')
        out += [(c, a) for c in t]
    return out

def plain(s, a='ai'): return [(c, a) for c in s]

def pieces(r):
    out = []
    for c, a in r:
        if out and out[-1][0] == a: out[-1][1].append(c)
        else: out.append((a, [c]))
    return [''.join(cs) if a == 'ai' else {a: ''.join(cs)} for a, cs in out]

def text(r): return ''.join(c for c, _ in r)

def join(parts, sep):
    out = []
    for i, p in enumerate(parts):
        if i: out += plain(sep)
        out += p
    return out

def sub(r, name, value):          # {name} → value, in the author of the {name}
    t = text(r); i = t.find('{' + name + '}')
    if i < 0: return r
    return r[:i] + [(c, r[i][1]) for c in value] + r[i + len(name) + 2:]

def escvars(r):                   # a {name} the layout has no value for shows as written
    out = []
    for i, (c, a) in enumerate(r):
        if c == '{' and (i == 0 or r[i - 1][0] != '\\'): out.append(('\\', a))
        out.append((c, a))
    return out

# ---------- numbers, as the article writes them ----------
neg = lambda n: ('−' + str(-n)) if n < 0 else str(n)
pt = lambda a, b: f'({neg(a)}, {neg(b)})'
def slope(a, b):
    g = math.gcd(a, b); p = b // g * (1 if a > 0 else -1); q = abs(a) // g
    return neg(p) if q == 1 else f'{neg(p)}/{q}'
def dist(a, b):
    k = a * a + b * b; r = round(math.sqrt(k))
    v = str(r) if r * r == k else f'√{k} ≈ {math.sqrt(k):.2f}'
    return v + (' unit' if v == '1' else ' units')

def main():
    dry = '--dry-run' in sys.argv
    T = json.loads(BLOCK.search(ARTICLE.read_text()).group(2))
    page = LAYOUT.read_text(); m = BLOCK.search(page); L = json.loads(m.group(2))
    body = rich(L['page']['body'], nl='\n', bar=False)

    def card(st):
        g = T[st]
        keys = {'hero': ['eyebrow', 'title', 'quote', 'cite', 'hint'], 'question': ['title', 'p1', 'title2', 'p2', 'seek'],
                'chain': ['title', 'p1', 'back', 'p2']}.get(st, ['title', 'p1', 'why', 'p2', 'fact', 'p3', 'q1', 'q2', 'q3', 'link', 'start', 'swap', 'seek'])
        return escvars(join([rich(g[k]) for k in keys if g.get(k)], '<br><br>'))
    def panel(st):
        a, b = REST[st]; S = T['stage']
        lines = [sub(rich(S['forestHit']), 'dist', dist(a, b)), sub(rich(S['planeHit']), 'pt', pt(a, b)),
                 sub(rich(S['mathHit']), 'slope', slope(a, b)) if a else rich(S['mathVertical'])]
        return join(lines, '<br><br>')
    def cells(line):
        t = text(line); bars = [i for i, c in enumerate(t) if c == '|' and (i == 0 or t[i - 1] != '\\')]
        out = []
        for x, y in zip(bars, bars[1:]):
            c = line[x + 1:y]
            if c and c[0][0] == ' ': c = c[1:]
            if c and c[-1][0] == ' ': c = c[:-1]
            out.append(c)
        return out
    row = lambda cs: plain('| ') + join(cs, ' | ') + plain(' |')

    lines, cur = [], []
    for c in body:
        if c[0] == '\n': lines.append(cur); cur = []
        else: cur.append(c)
    lines.append(cur)

    out, screen, head, n_in_table = [], None, None, 0
    for i, line in enumerate(lines):
        t = text(line); nxt = text(lines[i + 1]) if i + 1 < len(lines) else ''
        h = re.match(r'### (\d+): ', t)
        if h:
            screen = ORDER[int(h.group(1)) - 1] if int(h.group(1)) <= len(ORDER) else None
            if screen:
                title = T[screen]['title']
                line = plain(h.group(0)) + rich(title)
        elif t.startswith('## '):
            screen = None
        if t.startswith('|') and nxt.startswith('|---'):                          # a header row: its labels are data
            head = [text(c) for c in cells(line)]; n_in_table = 0
            line = row([plain(x, 'data') for x in head])
        elif t.startswith('|') and not t.startswith('|---') and head:
            cs = cells(line); n_in_table += 1
            if head[0] == '#':
                cs[0] = plain(str(ORDER.index(screen) + 1 if screen else n_in_table), 'data')
            if screen and head[:6] == ['#', 'Step', 'What happens', 'Text', 'Panel', 'Screen']:
                if screen in WHAT: cs[2] = escvars(plain(WHAT[screen]))
                cs[3] = card(screen)
                if screen in REST: cs[4] = panel(screen)
            if head == ['Zone', 'Formulation', 'Substitution']:
                zone, st, *key = CHAIN[n_in_table - 1]
                swapped = T[st].get('swap') and st != 'question' and not key
                cs = [plain(zone), rich(T[st][key[0] if key else 'seek']), rich(T[st]['swap']) if swapped else []]
            line = row(cs)
        elif not t.startswith('|'):
            head = None
        out.append(line)

    new = join(out, '\n')
    L['page']['body'] = pieces(new); L['version'] += 1
    # what changed in the user's and approved words: check that every change came from the article
    runs = lambda r: [list(p.items())[0] for p in pieces(r) if isinstance(p, dict) and list(p)[0] in ('me', 'ok')]
    a, b = runs(body), runs(new)
    print(f'layout version {L["version"]}')
    for x in a:
        if x not in b: print('  gone:', x)
    for x in b:
        if x not in a: print('  new: ', x)
    if dry: open('/private/tmp/claude-501/-Users-raps-Desktop-Coding-raphaelbajet-com/8c5d6081-2e76-46f1-bb98-3cc76d181d53/scratchpad/layout.md', 'w').write(text(new)); return
    ser = json.dumps(L, ensure_ascii=False, indent=2)
    LAYOUT.write_text(page[:m.start(2)] + ser + page[m.end(2):])

if __name__ == '__main__':
    main()
