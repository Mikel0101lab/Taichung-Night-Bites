"""Draw the two Update 2 cartoon illustrations as SVG (hand-built vector art).

    python tools/illustrations/draw.py tools/illustrations

Writes night-market-hero.svg (2200x1000, about 2.2:1) and
night-market-review-panel.svg (1000x1150). tools/illustrations/render.mjs
turns them into the WebP files the site serves.

Both pictures are original flat cartoons composed from simple shapes in this
script. They are loosely inspired by the supplied Fengjia (hero) and Yizhong
(review panel) street photos: lantern strings, stall awnings, crowds and
steam. They contain no text, no logos, no brand names and no UI controls.
"""
import math
import os
import random
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(__file__)
INK = "#1a110d"

# Warm night palette (matches the site's beige/brown tokens).
SKY_TOP, SKY_MID, SKY_LOW = "#140f17", "#2a1b25", "#5b3527"
BUILDING, BUILDING_2 = "#231820", "#2e1f25"
WINDOW = "#f2b866"
RED, RED_DARK = "#cf5038", "#9e3826"
MUSTARD, MUSTARD_DARK = "#e9b44c", "#c48a2c"
CREAM, CREAM_DARK = "#f6e7cb", "#dcc39c"
BROWN, BROWN_DARK = "#7a4f36", "#4f3324"
BLUE = "#4f6a88"
GLOW = "#ffd58a"


def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


class Svg:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.defs, self.body = [], []

    def add(self, s):
        self.body.append(s)

    def rect(self, x, y, w, h, fill, rx=0, stroke=None, sw=0, opacity=None, extra=""):
        st = f' stroke="{stroke}" stroke-width="{f(sw)}" stroke-linejoin="round"' if stroke else ""
        op = f' opacity="{f(opacity)}"' if opacity is not None else ""
        self.add(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="{f(rx)}" fill="{fill}"{st}{op}{extra}/>')

    def circle(self, cx, cy, r, fill, stroke=None, sw=0, opacity=None):
        st = f' stroke="{stroke}" stroke-width="{f(sw)}"' if stroke else ""
        op = f' opacity="{f(opacity)}"' if opacity is not None else ""
        self.add(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="{fill}"{st}{op}/>')

    def ellipse(self, cx, cy, rx, ry, fill, stroke=None, sw=0, opacity=None):
        st = f' stroke="{stroke}" stroke-width="{f(sw)}"' if stroke else ""
        op = f' opacity="{f(opacity)}"' if opacity is not None else ""
        self.add(f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="{fill}"{st}{op}/>')

    def path(self, d, fill="none", stroke=None, sw=0, opacity=None, cap="round"):
        st = f' stroke="{stroke}" stroke-width="{f(sw)}" stroke-linecap="{cap}" stroke-linejoin="round"' if stroke else ""
        op = f' opacity="{f(opacity)}"' if opacity is not None else ""
        self.add(f'<path d="{d}" fill="{fill}"{st}{op}/>')

    def poly(self, pts, fill, stroke=None, sw=0, opacity=None):
        d = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in pts) + " Z"
        self.path(d, fill, stroke, sw, opacity)

    def save(self, name):
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}">\n'
            f"<defs>\n{chr(10).join(self.defs)}\n</defs>\n{chr(10).join(self.body)}\n</svg>\n"
        )
        with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(svg)


def gradients(s):
    s.defs += [
        f'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{SKY_TOP}"/>'
        f'<stop offset="0.55" stop-color="{SKY_MID}"/><stop offset="1" stop-color="{SKY_LOW}"/></linearGradient>',
        '<radialGradient id="glow"><stop offset="0" stop-color="#ffd58a" stop-opacity="0.75"/>'
        '<stop offset="0.45" stop-color="#ffb35c" stop-opacity="0.28"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>',
        '<radialGradient id="lanternGlow"><stop offset="0" stop-color="#ff8a4c" stop-opacity="0.6"/>'
        '<stop offset="1" stop-color="#ff6a3c" stop-opacity="0"/></radialGradient>',
        '<radialGradient id="moonGlow"><stop offset="0" stop-color="#f6e2b8" stop-opacity="0.35"/>'
        '<stop offset="1" stop-color="#f6e2b8" stop-opacity="0"/></radialGradient>',
        '<linearGradient id="stallLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a6"/>'
        '<stop offset="1" stop-color="#f0a253"/></linearGradient>',
        '<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a241d"/>'
        '<stop offset="1" stop-color="#1c1310"/></linearGradient>',
        '<linearGradient id="steam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff6e6" stop-opacity="0.55"/>'
        '<stop offset="1" stop-color="#fff6e6" stop-opacity="0"/></linearGradient>',
    ]


def lantern(s, cx, cy, r, color=RED):
    s.circle(cx, cy, r * 2.6, "url(#lanternGlow)")
    s.path(f"M{f(cx)} {f(cy - r * 1.6)} L{f(cx)} {f(cy - r * 1.05)}", stroke=INK, sw=max(1.5, r * 0.12))
    s.ellipse(cx, cy, r, r * 1.08, color, INK, max(1.5, r * 0.12))
    for k in (-0.5, 0, 0.5):
        s.path(f"M{f(cx + k * r)} {f(cy - r)} Q{f(cx + k * r * 1.6)} {f(cy)} {f(cx + k * r)} {f(cy + r)}", stroke=RED_DARK, sw=max(1, r * 0.08), opacity=0.8)
    s.rect(cx - r * 0.45, cy - r * 1.15, r * 0.9, r * 0.25, MUSTARD_DARK, rx=r * 0.08, stroke=INK, sw=max(1, r * 0.08))
    s.rect(cx - r * 0.45, cy + r * 0.92, r * 0.9, r * 0.25, MUSTARD_DARK, rx=r * 0.08, stroke=INK, sw=max(1, r * 0.08))
    s.path(f"M{f(cx)} {f(cy + r * 1.17)} L{f(cx)} {f(cy + r * 1.7)}", stroke=MUSTARD, sw=max(1, r * 0.14))


def string_of_lanterns(s, x0, y0, x1, y1, sag, n, r, colors):
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2 + sag
    s.path(f"M{f(x0)} {f(y0)} Q{f(mx)} {f(my)} {f(x1)} {f(y1)}", stroke=INK, sw=max(1.5, r * 0.12))
    for i in range(n):
        t = (i + 0.5) / n
        x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1
        y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1
        lantern(s, x, y + r * 1.7, r, colors[i % len(colors)])


def bulbs(s, x0, y0, x1, y1, sag, n, r):
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2 + sag
    s.path(f"M{f(x0)} {f(y0)} Q{f(mx)} {f(my)} {f(x1)} {f(y1)}", stroke="#3b2a22", sw=max(1, r * 0.4))
    for i in range(n + 1):
        t = i / n
        x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1
        y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1
        s.circle(x, y + r * 0.6, r * 3, "url(#glow)")
        s.circle(x, y + r * 0.6, r, GLOW)


def steam(s, x, y, h, w):
    for k, dx in enumerate((-0.35, 0, 0.35)):
        sx = x + dx * w
        d = f"M{f(sx)} {f(y)} C{f(sx - w * 0.25)} {f(y - h * 0.33)} {f(sx + w * 0.25)} {f(y - h * 0.66)} {f(sx)} {f(y - h)}"
        s.path(d, stroke="url(#steam)", sw=max(2, w * 0.14), opacity=0.9 - k * 0.1)


def person(s, x, y, sc, shirt, hair=INK, back=True, rng=None):
    """A simple cartoon figure seen from behind/side, feet at (x, y)."""
    h = 230 * sc
    sw = max(1.5, 4 * sc)
    # legs
    s.rect(x - 22 * sc, y - h * 0.36, 18 * sc, h * 0.36, "#2b211c", rx=6 * sc, stroke=INK, sw=sw)
    s.rect(x + 4 * sc, y - h * 0.36, 18 * sc, h * 0.36, "#2b211c", rx=6 * sc, stroke=INK, sw=sw)
    # body
    s.rect(x - 36 * sc, y - h * 0.78, 72 * sc, h * 0.47, shirt, rx=26 * sc, stroke=INK, sw=sw)
    # head
    s.circle(x, y - h * 0.87, 25 * sc, "#e7b48c", INK, sw)
    if back:
        s.path(f"M{f(x - 25 * sc)} {f(y - h * 0.86)} A{f(25 * sc)} {f(25 * sc)} 0 0 1 {f(x + 25 * sc)} {f(y - h * 0.86)} "
               f"L{f(x + 22 * sc)} {f(y - h * 0.8)} L{f(x - 22 * sc)} {f(y - h * 0.8)} Z", hair, INK, sw)
    else:
        s.path(f"M{f(x - 25 * sc)} {f(y - h * 0.88)} A{f(25 * sc)} {f(25 * sc)} 0 0 1 {f(x + 25 * sc)} {f(y - h * 0.88)} Z", hair, INK, sw)


def awning(s, x, y, w, h, c1, c2, scallops=6, sw=3):
    """Striped awning with a scalloped lower edge."""
    s.poly([(x - w * 0.04, y + h * 0.75), (x + w * 0.04, y), (x + w * 0.96, y), (x + w * 1.04, y + h * 0.75)], c1, INK, sw)
    stripes = scallops
    for i in range(stripes):
        if i % 2:
            continue
        a = x + w * 0.04 + (w * 0.92) * i / stripes
        b = x + w * 0.04 + (w * 0.92) * (i + 1) / stripes
        a2 = x - w * 0.04 + (w * 1.08) * i / stripes
        b2 = x - w * 0.04 + (w * 1.08) * (i + 1) / stripes
        s.poly([(a2, y + h * 0.75), (a, y), (b, y), (b2, y + h * 0.75)], c2)
    sw_ = w * 1.08 / scallops
    d = f"M{f(x - w * 0.04)} {f(y + h * 0.75)}"
    for i in range(scallops):
        x0 = x - w * 0.04 + sw_ * i
        d += f" Q{f(x0 + sw_ / 2)} {f(y + h * 1.25)} {f(x0 + sw_)} {f(y + h * 0.75)}"
    s.path(d + " Z", c1, INK, sw)
    s.path(f"M{f(x - w * 0.04)} {f(y + h * 0.75)} L{f(x + w * 0.04)} {f(y)} L{f(x + w * 0.96)} {f(y)} L{f(x + w * 1.04)} {f(y + h * 0.75)}",
           stroke=INK, sw=sw)


def bubble_tea(s, x, y, sc, tea="#c99a6b", lid=True):
    """Cup with pearls and a straw; (x, y) is the bottom centre."""
    sw = max(1.5, 3.5 * sc)
    w_top, w_bot, h = 46 * sc, 36 * sc, 84 * sc
    s.poly([(x - w_top / 2, y - h), (x + w_top / 2, y - h), (x + w_bot / 2, y), (x - w_bot / 2, y)], "#f8efe2", INK, sw)
    s.poly([(x - w_top / 2 + 3 * sc, y - h * 0.82), (x + w_top / 2 - 3 * sc, y - h * 0.82), (x + w_bot / 2 - 2 * sc, y - 2 * sc),
            (x - w_bot / 2 + 2 * sc, y - 2 * sc)], tea)
    rng = random.Random(int(x * 7 + y))
    for _ in range(9):
        px = x + rng.uniform(-w_bot / 2 + 6 * sc, w_bot / 2 - 6 * sc)
        py = y - rng.uniform(5 * sc, 20 * sc)
        s.circle(px, py, 4.2 * sc, "#3a2219")
    if lid:
        s.ellipse(x, y - h, w_top / 2 + 3 * sc, 7 * sc, "#fff8ee", INK, sw)
    s.rect(x + 2 * sc, y - h - 34 * sc, 8 * sc, 46 * sc, RED, rx=3 * sc, stroke=INK, sw=sw * 0.8)


def bowl(s, x, y, sc, food="#e3b06a"):
    sw = max(1.5, 3.5 * sc)
    s.path(f"M{f(x - 50 * sc)} {f(y - 30 * sc)} Q{f(x)} {f(y + 30 * sc)} {f(x + 50 * sc)} {f(y - 30 * sc)} Z", CREAM, INK, sw)
    s.ellipse(x, y - 30 * sc, 50 * sc, 11 * sc, food, INK, sw)
    for k in (-24, -6, 12, 28):
        s.path(f"M{f(x + k * sc)} {f(y - 33 * sc)} q{f(6 * sc)} {f(-5 * sc)} {f(12 * sc)} 0", stroke="#a8622f", sw=2.2 * sc)
    s.path(f"M{f(x - 44 * sc)} {f(y - 14 * sc)} L{f(x + 44 * sc)} {f(y - 14 * sc)}", stroke=RED, sw=3 * sc, opacity=0.8)


def skewer_bag(s, x, y, sc):
    """Paper cone of fried bites with a skewer; (x, y) bottom tip."""
    sw = max(1.5, 3.5 * sc)
    s.path(f"M{f(x + 60 * sc)} {f(y - 130 * sc)} L{f(x + 30 * sc)} {f(y - 40 * sc)}", stroke="#d9b27a", sw=4 * sc)
    for (dx, dy) in ((-18, -92), (0, -104), (18, -94), (-8, -80), (12, -78), (-26, -78), (26, -80)):
        s.circle(x + dx * sc, y + dy * sc, 13 * sc, "#c9852f", INK, sw * 0.8)
    s.path(f"M{f(x - 40 * sc)} {f(y - 84 * sc)} L{f(x + 40 * sc)} {f(y - 84 * sc)} L{f(x + 8 * sc)} {f(y)} L{f(x - 8 * sc)} {f(y)} Z", "#fbf3e4", INK, sw)
    s.path(f"M{f(x - 30 * sc)} {f(y - 62 * sc)} L{f(x + 30 * sc)} {f(y - 62 * sc)}", stroke=RED, sw=3.5 * sc)
    for (dx, dy) in ((-12, -96), (16, -100)):
        s.path(f"M{f(x + dx * sc)} {f(y + dy * sc)} l{f(8 * sc)} {f(-10 * sc)}", stroke="#5c8a4a", sw=4 * sc)  # basil


def sausages(s, x, y, sc, n=4):
    sw = max(1.5, 3 * sc)
    s.rect(x - 70 * sc, y - 8 * sc, 140 * sc, 10 * sc, "#3b2a22", rx=3 * sc, stroke=INK, sw=sw)
    for i in range(n):
        cx = x - 52 * sc + i * 35 * sc
        s.rect(cx - 9 * sc, y - 60 * sc, 18 * sc, 56 * sc, "#b5432c", rx=9 * sc, stroke=INK, sw=sw)
        s.path(f"M{f(cx - 5 * sc)} {f(y - 46 * sc)} l{f(10 * sc)} {f(-6 * sc)} M{f(cx - 5 * sc)} {f(y - 30 * sc)} l{f(10 * sc)} {f(-6 * sc)}",
               stroke="#7a2a1c", sw=2 * sc)
        s.path(f"M{f(cx)} {f(y - 4 * sc)} L{f(cx)} {f(y + 22 * sc)}", stroke="#d9b27a", sw=3 * sc)


def stall(s, cx, base, sc, scheme, kind, rng):
    """A front-facing stall: counter, awning, blank sign board, warm light."""
    w, h = 300 * sc, 380 * sc
    sw = max(1.5, 4 * sc)
    x = cx - w / 2
    top = base - h
    # back wall with warm light
    s.circle(cx, base - h * 0.45, w * 0.8, "url(#glow)")
    s.rect(x, top + h * 0.28, w, h * 0.5, "url(#stallLight)", stroke=INK, sw=sw)
    # shelves / goods silhouettes
    for row in range(2):
        yy = top + h * (0.4 + row * 0.15)
        s.path(f"M{f(x + w * 0.06)} {f(yy)} L{f(x + w * 0.94)} {f(yy)}", stroke=BROWN, sw=sw * 0.8)
        for i in range(6):
            gx = x + w * (0.1 + i * 0.14)
            gh = h * rng.uniform(0.035, 0.07)
            s.rect(gx, yy - gh, w * 0.08, gh, rng.choice([RED, MUSTARD, CREAM_DARK, BLUE, BROWN]), rx=2 * sc, opacity=0.85)
    # vendor
    person(s, cx + rng.uniform(-w * 0.2, w * 0.2), top + h * 0.82, sc * 0.72, rng.choice([RED, BLUE, MUSTARD_DARK]), back=False)
    # counter
    s.rect(x - w * 0.03, top + h * 0.72, w * 1.06, h * 0.28, scheme[2], stroke=INK, sw=sw)
    s.rect(x - w * 0.05, top + h * 0.7, w * 1.1, h * 0.05, BROWN, rx=3 * sc, stroke=INK, sw=sw)
    # food on the counter
    if kind == "tea":
        for i in range(4):
            bubble_tea(s, x + w * (0.2 + i * 0.2), top + h * 0.7, sc * 0.62, tea=rng.choice(["#c99a6b", "#e2b884", "#b9774a"]))
    elif kind == "bowl":
        bowl(s, cx - w * 0.2, top + h * 0.69, sc * 0.85)
        bowl(s, cx + w * 0.22, top + h * 0.69, sc * 0.85, food="#d9955a")
        steam(s, cx - w * 0.2, top + h * 0.6, h * 0.3, w * 0.18)
        steam(s, cx + w * 0.22, top + h * 0.6, h * 0.26, w * 0.16)
    elif kind == "grill":
        sausages(s, cx, top + h * 0.69, sc * 0.95)
        steam(s, cx, top + h * 0.56, h * 0.34, w * 0.25)
    elif kind == "fried":
        skewer_bag(s, cx - w * 0.18, top + h * 0.71, sc * 0.7)
        skewer_bag(s, cx + w * 0.18, top + h * 0.71, sc * 0.7)
    # stall posts
    s.rect(x - w * 0.06, top + h * 0.12, w * 0.04, h * 0.88, BROWN_DARK, stroke=INK, sw=sw)
    s.rect(x + w * 1.02, top + h * 0.12, w * 0.04, h * 0.88, BROWN_DARK, stroke=INK, sw=sw)
    # awning
    awning(s, x - w * 0.02, top + h * 0.12, w * 1.04, h * 0.2, scheme[0], scheme[1], scallops=7, sw=sw)
    # blank sign board with a simple food pictogram (no text)
    s.rect(x + w * 0.12, top - h * 0.02, w * 0.76, h * 0.14, scheme[3], rx=10 * sc, stroke=INK, sw=sw)
    s.circle(cx, top + h * 0.05, h * 0.045, CREAM, INK, sw * 0.8)
    s.rect(cx - w * 0.3, top + h * 0.035, w * 0.18, h * 0.03, CREAM, rx=5 * sc, opacity=0.55)
    s.rect(cx + w * 0.12, top + h * 0.035, w * 0.18, h * 0.03, CREAM, rx=5 * sc, opacity=0.55)
    # bulb row under the awning
    for i in range(6):
        bx = x + w * (0.08 + i * 0.168)
        s.circle(bx, top + h * 0.3, 9 * sc, "url(#glow)")
        s.circle(bx, top + h * 0.3, 4 * sc, GLOW)


# =================================================================== hero
def hero():
    W, H = 2200, 1000
    s = Svg(W, H)
    gradients(s)
    rng = random.Random(20261209)
    s.rect(0, 0, W, H, "url(#sky)")
    # stars, mostly over the calm left side
    for _ in range(70):
        x, y = rng.uniform(0, W), rng.uniform(0, 380)
        s.circle(x, y, rng.uniform(0.8, 2.2), "#f6e7cb", opacity=rng.uniform(0.25, 0.7))
    s.circle(420, 190, 190, "url(#moonGlow)")
    # crescent: outer arc, then a shallower inner arc back to the start
    s.path("M420 136 A54 54 0 1 0 420 244 A44 54 0 1 1 420 136 Z", "#f4e0b5")
    # far skyline
    x = -20
    while x < W:
        bw = rng.uniform(70, 160)
        bh = rng.uniform(160, 330) if x > 900 else rng.uniform(110, 220)
        s.rect(x, 640 - bh, bw, bh + 10, BUILDING if rng.random() < 0.6 else BUILDING_2)
        lit = 0.35 if x > 900 else 0.12
        for wy in range(int(640 - bh + 18), 620, 30):
            for wx in range(int(x + 12), int(x + bw - 16), 26):
                if rng.random() < lit:
                    s.rect(wx, wy, 12, 14, WINDOW, opacity=rng.uniform(0.35, 0.8))
        x += bw - 4
    # ground and street
    s.rect(0, 630, W, H - 630, "url(#ground)")
    # soft horizon glow and a few distant stall roofs on the calm left side
    s.rect(0, 618, 1000, 40, "#6b3f2a", opacity=0.35)
    for tx in range(40, 980, 150):
        tw = rng.uniform(70, 110)
        s.poly([(tx, 640), (tx + tw / 2, 612), (tx + tw, 640)], "#3a251f", opacity=0.9)
        s.rect(tx + 6, 640, tw - 12, 16, "#2f1f1a")
        s.circle(tx + tw / 2, 646, 18, "url(#glow)", opacity=0.5)
    VP = (1560, 600)
    s.poly([(980, H), (2200, H), (2200, 900), VP], "#2c1d18", opacity=0.6)
    for k in range(1, 7):
        t = k / 7
        y = VP[1] + (H - VP[1]) * t ** 1.6
        s.path(f"M{f(VP[0] - 700 * t ** 1.6)} {f(y)} L{f(VP[0] + 700 * t ** 1.6)} {f(y)}", stroke="#4a3027", sw=2, opacity=0.45)
    # distant warm haze where the street disappears
    s.circle(VP[0], VP[1] - 40, 360, "url(#glow)", opacity=0.55)
    # gate across the street (blank panel: no text)
    gs = 0.42
    gw, gh = 1050 * gs, 520 * gs
    gx, gy = VP[0] - gw / 2, VP[1] + (H - VP[1]) * 0.2 - gh
    s.rect(gx, gy, 26 * gs, gh, BROWN_DARK, stroke=INK, sw=3)
    s.rect(gx + gw - 26 * gs, gy, 26 * gs, gh, BROWN_DARK, stroke=INK, sw=3)
    s.rect(gx - 30 * gs, gy - 70 * gs, gw + 60 * gs, 90 * gs, RED, rx=14, stroke=INK, sw=3)
    s.rect(gx + gw * 0.25, gy - 56 * gs, gw * 0.5, 62 * gs, CREAM, rx=8, stroke=INK, sw=2.5)
    for i in range(13):
        bx = gx - 20 * gs + (gw + 40 * gs) * i / 12
        s.circle(bx, gy - 78 * gs, 14, "url(#glow)")
        s.circle(bx, gy - 78 * gs, 5, GLOW)
    # stalls, far to near, both sides of the street
    schemes = [
        (RED, CREAM, BROWN, MUSTARD),
        (MUSTARD, CREAM, BROWN_DARK, RED),
        (BLUE, CREAM, BROWN, MUSTARD),
        (CREAM, RED, BROWN, RED_DARK),
    ]
    kinds = ["tea", "grill", "bowl", "fried"]
    scales = [0.2, 0.27, 0.36, 0.48, 0.64, 0.86]
    order = []
    for i, sc in enumerate(scales):
        order.append(("L", sc, i))
        order.append(("R", sc, i))
    for side, sc, i in order:
        base = VP[1] + (H - 20 - VP[1]) * sc
        if side == "L":
            cx = VP[0] - (VP[0] - 1080) * sc - 60 * sc
        else:
            cx = VP[0] + (2150 - VP[0]) * sc + 60 * sc
        stall(s, cx, base, sc, schemes[(i + (side == "R") * 2) % 4], kinds[(i + (side == "R")) % 4], rng)
    # crowd in the street, far to near
    shirts = [RED_DARK, BLUE, MUSTARD_DARK, "#6d4a5e", CREAM_DARK, "#3d5a6c", BROWN]
    for sc in (0.22, 0.3, 0.4, 0.52, 0.66, 0.82):
        y = VP[1] + (H - VP[1]) * sc + 10
        spread = 440 * sc
        for _ in range(int(2 + sc * 4)):
            x = VP[0] + rng.uniform(-spread, spread)
            person(s, x, y, sc * 0.9, rng.choice(shirts), back=rng.random() < 0.7)
    # lantern strings and bulb strings overhead (near ones last)
    bulbs(s, 1010, 250, 2200, 220, 120, 26, 4)
    string_of_lanterns(s, 1180, 380, 1960, 370, 60, 7, 14, [RED, MUSTARD, RED])
    string_of_lanterns(s, 990, 120, 2200, 90, 170, 8, 24, [RED, RED, MUSTARD])
    bulbs(s, 940, 40, 2200, 10, 210, 30, 6)
    # faint, quiet bulbs over the calm left side
    bulbs(s, -20, 520, 980, 470, 60, 18, 3)
    s.save("night-market-hero.svg")


# =========================================================== review panel
def review_panel():
    W, H = 1000, 1150
    s = Svg(W, H)
    gradients(s)
    rng = random.Random(1150)
    s.rect(0, 0, W, H, "url(#sky)")
    for _ in range(30):
        s.circle(rng.uniform(0, W), rng.uniform(0, 180), rng.uniform(0.8, 2), "#f6e7cb", opacity=rng.uniform(0.3, 0.7))
    # neighbouring buildings
    s.rect(-10, 90, 190, 760, BUILDING_2, stroke=INK, sw=3)
    s.rect(830, 60, 190, 790, BUILDING, stroke=INK, sw=3)
    for wy in range(130, 700, 70):
        for wx in (30, 100):
            if rng.random() < 0.6:
                s.rect(wx, wy, 40, 44, WINDOW, rx=4, opacity=rng.uniform(0.4, 0.85))
        for wx in (860, 930):
            if rng.random() < 0.6:
                s.rect(wx, wy, 40, 44, WINDOW, rx=4, opacity=rng.uniform(0.4, 0.85))
    # the stall
    s.circle(500, 520, 520, "url(#glow)", opacity=0.9)
    s.rect(150, 300, 700, 470, "url(#stallLight)", stroke=INK, sw=5)
    # shelves with cups and jars
    for row, yy in enumerate((410, 520)):
        s.rect(175, yy, 650, 12, BROWN, rx=4, stroke=INK, sw=3)
        for i in range(9):
            gx = 200 + i * 70
            if (i + row) % 3 == 0:
                s.rect(gx, yy - 62, 40, 62, rng.choice([CREAM, "#f8efe2"]), rx=8, stroke=INK, sw=3)
                s.rect(gx + 4, yy - 40, 32, 36, rng.choice(["#c99a6b", "#e2b884", "#b9774a"]), rx=6)
            else:
                s.rect(gx, yy - 46, 44, 46, rng.choice([RED, MUSTARD, CREAM_DARK, BLUE]), rx=10, stroke=INK, sw=3)
                s.rect(gx - 3, yy - 54, 50, 12, BROWN_DARK, rx=4, stroke=INK, sw=3)
    # vendor: smiling, holding out a bubble tea
    vx, vy = 610, 760
    s.rect(vx - 85, vy - 250, 170, 250, RED, rx=70, stroke=INK, sw=5)  # body
    s.rect(vx - 55, vy - 200, 110, 200, CREAM, rx=24, stroke=INK, sw=4)  # apron
    s.circle(vx, vy - 300, 66, "#e9b993", INK, 5)  # head
    s.path(f"M{vx - 66} {vy - 305} A66 66 0 0 1 {vx + 66} {vy - 305} Q{vx + 40} {vy - 330} {vx} {vy - 322} Q{vx - 40} {vy - 330} {vx - 66} {vy - 305} Z",
           "#2b1d17", INK, 5)
    s.circle(vx + 48, vy - 370, 26, "#2b1d17", INK, 5)  # hair bun
    s.ellipse(vx - 24, vy - 292, 6, 8, INK)
    s.ellipse(vx + 24, vy - 292, 6, 8, INK)
    s.circle(vx - 40, vy - 270, 11, "#e98a74", opacity=0.6)
    s.circle(vx + 40, vy - 270, 11, "#e98a74", opacity=0.6)
    s.path(f"M{vx - 20} {vy - 262} Q{vx} {vy - 244} {vx + 20} {vy - 262}", stroke=INK, sw=5)
    # arm holding the cup forward
    s.path(f"M{vx - 70} {vy - 190} Q{vx - 150} {vy - 170} {vx - 175} {vy - 230}", stroke=RED, sw=44)
    s.path(f"M{vx - 70} {vy - 190} Q{vx - 150} {vy - 170} {vx - 175} {vy - 230}", stroke=INK, sw=5, opacity=0.0)
    bubble_tea(s, vx - 180, vy - 205, 1.5)
    s.circle(vx - 180, vy - 222, 24, "#e9b993", INK, 4)  # hand
    # counter
    s.rect(120, 760, 760, 46, BROWN, rx=8, stroke=INK, sw=5)
    s.rect(140, 800, 720, 170, BROWN_DARK, stroke=INK, sw=5)
    for i in range(5):
        s.path(f"M{180 + i * 160} 820 L{180 + i * 160} 950", stroke="#3a261c", sw=6)
    # food on the counter
    bowl(s, 300, 758, 1.25)
    steam(s, 300, 700, 170, 80)
    skewer_bag(s, 470, 760, 1.05)
    bubble_tea(s, 760, 760, 1.05, tea="#b9774a")
    # gua bao on a plate
    s.ellipse(205, 752, 60, 12, CREAM, INK, 4)
    s.path("M160 745 Q205 690 250 745 Z", "#fbf3e4", INK, 4)
    s.path("M168 738 Q205 720 242 738", stroke=BROWN, sw=8)
    s.path("M175 730 l10 -8 M220 728 l10 -8", stroke="#5c8a4a", sw=5)
    # posts and the yellow scalloped awning
    s.rect(118, 250, 30, 720, BROWN_DARK, stroke=INK, sw=5)
    s.rect(852, 250, 30, 720, BROWN_DARK, stroke=INK, sw=5)
    awning(s, 110, 220, 780, 120, MUSTARD, CREAM, scallops=8, sw=5)
    # bulbs under the awning
    for i in range(9):
        bx = 170 + i * 82
        s.circle(bx, 322, 22, "url(#glow)")
        s.circle(bx, 322, 8, GLOW)
    # blank sign board (no text) with a cup pictogram
    s.rect(270, 110, 460, 96, RED, rx=22, stroke=INK, sw=5)
    s.rect(300, 136, 160, 18, CREAM, rx=9, opacity=0.5)
    s.rect(540, 136, 160, 18, CREAM, rx=9, opacity=0.5)
    s.circle(500, 158, 32, CREAM, INK, 4)
    s.path("M486 146 L514 146 L510 176 L490 176 Z", "#c99a6b", INK, 3)
    # lantern string across the top
    string_of_lanterns(s, -20, 40, 1020, 30, 70, 6, 26, [RED, MUSTARD, RED])
    # dark street at the bottom: calm space for the overlaid sentence
    s.rect(0, 970, W, H - 970, "url(#ground)")
    for i in range(14):
        s.circle(rng.uniform(0, W), rng.uniform(1000, 1140), rng.uniform(10, 26), "url(#glow)", opacity=0.35)
    s.save("night-market-review-panel.svg")


hero()
review_panel()
print("wrote", os.path.join(OUT, "night-market-hero.svg"), "and night-market-review-panel.svg")
