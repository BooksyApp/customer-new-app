#!/usr/bin/env python3
"""Extract the exact inner HTML of every spec frame (desktop .site, mobile .mw minus status/url bar) into src/spec-html/."""
import re, sys, pathlib
SPEC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
s = SPEC.read_text()
tok = re.compile(r'<(/?)div\b[^>]*>')
def block_end(s, start):
    d = 0
    for m in tok.finditer(s, start):
        d += -1 if m.group(1) else 1
        if d == 0: return m.end()
def children(inner):
    out, i = [], 0
    while True:
        m = re.compile(r'\s*(<div\b|<nav\b|<header\b|<footer\b)').match(inner, i)
        if not m: break
        st = m.start(1); tag = m.group(1)[1:]
        end = re.compile(rf'</{tag}>').search(inner, st) if tag != "div" else None
        e = block_end(inner, st) if tag == "div" else end.end()
        out.append(inner[st:e]); i = e
    return out
def fix(h): return h.replace('src="img/', 'src="/img/')
secs = [(m.group(1), m.start()) for m in re.finditer(r'<section class="pgblk" id="(w\d+)"', s)] + [("end", len(s))]
n = 0
for (wid, a), (_, b) in zip(secs, secs[1:]):
    seg = s[a:b]
    for k, m in enumerate(re.finditer(r'<div class="site"', seg)):
        e = block_end(seg, m.start()); inner = seg[m.start():e]
        hm = re.match(r'^<div class="site"[^>]*height:(\d+)px', inner)
        inner = re.sub(r'^<div class="site"[^>]*>', '', inner)[:-6]
        if hm: inner = f'<!--minh:{hm.group(1)}-->' + inner
        (OUT / f"{wid.upper()}.desktop{'' if k == 0 else k + 1}.html").write_text(fix(inner)); n += 1
    for k, m in enumerate(re.finditer(r'<div class="mw prod[^"]*"[^>]*>', seg)):
        e = block_end(seg, m.start()); full = seg[m.start():e]
        inner = re.sub(r'^<div class="mw[^>]*>', '', full)[:-6]
        kids = children(inner)
        kids = [c for c in kids if not c.startswith('<div class="mst"') and not c.startswith('<div class="murl"')]
        (OUT / f"{wid.upper()}.mobile{'' if k == 0 else k + 1}.html").write_text(fix("".join(kids))); n += 1
print(n, "files")
