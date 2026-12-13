#!/bin/zsh
# Screenshot one screen of the page headlessly and report script errors.
#
#   tools/render.sh STEP [W,H] [JS]
#
# STEP is a screen's data-step (hero, question, … last; an exploration's, e.g. nmTour, opens as ?x=<name>) or "after" (no scrolly). JS (optional) runs once the screen is up,
# e.g. "document.documentElement.dataset.theme='dark'". Output: shots/STEP.png, and "ERR …" if a script error fired.
set -e
cd "$(dirname "$0")/.."
STEP=$1; WIN=${2:-1400,900}; JS=${3:-}
BRAVE="/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
run() { perl -e 'alarm 60; exec @ARGV' "$BRAVE" "$@"; }   # headless Brave sometimes hangs
mkdir -p shots
Q=$(python3 - "$STEP" "$JS" <<'EOF'
import re, sys
sys.path.insert(0, '..')
from page import page
step, js = sys.argv[1:3]
# Headless screenshots don't scroll: keep only that screen's step, first, so it's current from the start.
keep = ("<script>document.querySelectorAll('.step').forEach(el=>{if(el.dataset.step!=='%s'&&!(el.dataset.step==='hero'&&'%s'==='after'))el.remove()});"
        "if('%s'==='after')document.querySelector('.scrolly').style.display='none';</script>") % (step, step, step)
go = "<script>addEventListener('load',()=>{%s})</script>" % js
pre = '<script>window.onerror=(m,s,l)=>{document.title="ERR "+m+" @"+l};for(const k of ["warn","error"]){const o=console[k];console[k]=(...a)=>{document.title="ERR "+k+": "+a.join(" ");o(...a)}};</script>'
html = page('thin-forest')
open(f'shots/t_{step}.html', 'w').write('<!doctype html><html><head><meta charset="utf-8">' + pre + '</head><body>' + html.replace('<script id="slop-js">', keep + '<script id="slop-js">') + go + '</body></html>')
x = re.search(r'data-x="([^"]+)" data-step="%s"' % re.escape(step), html)   # an exploration's screen: open the page as ?x=<name>
print('?x=' + x.group(1) if x else '')
EOF
)
FLAGS=(--headless=new --force-prefers-reduced-motion --window-size=$WIN --virtual-time-budget=3000)
run $FLAGS --hide-scrollbars --screenshot="shots/$STEP.png" "file://$PWD/shots/t_$STEP.html$Q" >/dev/null 2>&1
run $FLAGS --dump-dom "file://$PWD/shots/t_$STEP.html$Q" 2>/dev/null | grep -o "<title>ERR[^<]*" || echo "no script errors"
echo "shots/$STEP.png"
