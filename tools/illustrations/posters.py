"""Builds every cartoon poster for Taichung Night Bites as static SVG files.

    python -I tools/illustrations/posters.py [out_dir]
    (default out_dir: apps/web/public/images/posters)

Writes one file per dish illustration_key, six category emblems
(category-*.svg, also the fallback for a dish without its own drawing),
three market scenes plus an All Markets emblem, the hero cutlet, and ten
ingredient-group icons (ing-*.svg). Original drawings, stdlib only.
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from poster_kit import (  # noqa: E402
    AMBER, CHILI, CREAM, GREEN, GREEN_LIGHT, INK, PAPER,
    blob, bowl, capsule, chopsticks, circ, cube, drink_cup, ell, f, ground, inside, leaf, nugget,
    paper_boat, paper_cup, path, pearls, plate, poly, scallions, shaded, smooth, steam, stick, stipple, svg,
)

DISHES = {}


def dish(key):
    def wrap(fn):
        DISHES[key] = fn
        return fn
    return wrap


def heap(prefix, items):
    """Draw back-to-front by y so lower items overlap higher ones."""
    return ''.join(item(f'{prefix}{i}') for i, item in enumerate(sorted(items, key=lambda it: it.y)))


class Item:
    def __init__(self, y, fn):
        self.y, self.fn = y, fn

    def __call__(self, uid):
        return self.fn(uid)


# ===================================================================== snacks
@dish('popcorn-chicken')
def popcorn_chicken():
    rnd = random.Random(11)
    out = ground(120, 222, 50) + stick(152, 52, 132, 112)
    spots = [(84, 108, 15), (106, 100, 16), (130, 102, 15), (154, 108, 14), (96, 86, 14), (120, 82, 16),
             (144, 88, 14), (108, 66, 13), (132, 66, 13), (72, 116, 12), (166, 116, 12)]
    items = [Item(y, lambda u, x=x, y=y, r=r, s=k: nugget(u, x, y, r, s + 3)) for k, (x, y, r) in enumerate(spots)]
    out += heap('n', items)
    out += leaf(150, 76, 10, -30, '#4E7F33', '#8DB35E') + leaf(90, 74, 9, 40, '#4E7F33', '#8DB35E', 3)
    out += paper_cup('pc')
    return svg(out)


@dish('sweet-potato-balls')
def sweet_potato_balls():
    out = ground(120, 222, 50) + stick(150, 50, 134, 108)
    spots = [(86, 108, 15), (112, 104, 16), (138, 106, 15), (160, 112, 13), (98, 84, 15), (124, 82, 16),
             (148, 88, 14), (112, 62, 14), (136, 64, 13), (74, 116, 12)]
    items = []
    for k, (x, y, r) in enumerate(spots):
        def ball(u, x=x, y=y, r=r):
            d = smooth(blob(x, y, r, r * 0.95, harm=((3, 0.04),), n=32, seed=int(x + y)))
            return shaded(u, d, '#F2A93B', '#D9822B', '#FFD27A', shift=(4, 4), lshift=(4, 4), sw=2.4) + \
                ell(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.14, '#FFF1C9', None)
        items.append(Item(y, ball))
    out += heap('b', items) + paper_cup('sc', stripe='#D9A04C')
    return svg(out)


@dish('fried-squid')
def fried_squid():
    rnd = random.Random(30)
    out = ground(120, 222, 50)
    strips = [(92, 74, -24), (112, 60, -6), (132, 64, 12), (152, 78, 28), (100, 92, -40), (126, 88, 4),
              (146, 100, 34), (80, 104, -52), (162, 104, 50)]
    items = []
    for k, (x, y, rot) in enumerate(strips):
        def strip(u, x=x, y=y, rot=rot, k=k):
            pts = blob(x, y, 9, 26, rot=rot, harm=((4, 0.08), (9, 0.05), (17, 0.03)), n=44, seed=k + 40)
            return shaded(u, smooth(pts), '#E0A04F', '#BF7C32', '#F6CD7F', shift=(4, 4), lshift=(3, 3), sw=2.4) + \
                stipple(pts, 6, ['#A9611F', '#F7D894', '#2B221C'], 0.6, 1.2, k)
        items.append(Item(y, strip))
    out += heap('q', items)
    out += leaf(150, 58, 11, -50, '#3F6B2A', '#7FA84A') + leaf(96, 60, 10, 30, '#3F6B2A', '#7FA84A', 4)
    out += paper_cup('fc', stripe='#963926')
    return svg(out)


@dish('stinky-tofu')
def stinky_tofu():
    rnd = random.Random(3)
    out = ground(120, 214, 78)
    out += path(poly([(32, 172), (44, 154), (196, 154), (208, 172)]), '#EFE3D0')
    cubes = [(98, 138, 40, -6), (140, 136, 42, 8), (78, 158, 38, -10), (120, 160, 42, 2), (162, 158, 38, 12)]
    for k, (x, y, s, r) in enumerate(cubes):
        out += cube(x, y, s, r, rnd, '#E2A85A', '#C98A3F', '#B5722A', 2.4)
        for _ in range(4):
            hx, hy = x + rnd.uniform(-s * 0.35, s * 0.35), y + rnd.uniform(-s * 0.05, s * 0.45)
            out += ell(hx, hy, 2.2, 1.6, '#8A5225', None)
    # pickled cabbage heap with chili sauce
    for k in range(14):
        x, y = 100 + rnd.uniform(0, 44), 126 + rnd.uniform(0, 18)
        a = rnd.uniform(-0.8, 0.8)
        d = f'M{f(x)},{f(y)} q{f(8 * math.cos(a))},{f(-6)} {f(16 * math.cos(a))},{f(2 + 6 * math.sin(a))}'
        out += path(d, 'none', INK, 5.5) + path(d, 'none', rnd.choice(['#E6E9B0', '#C9D88F', '#F4F1D0']), 3)
    for k in range(6):
        out += circ(106 + rnd.uniform(0, 34), 124 + rnd.uniform(0, 16), 2.8, '#C2412B', INK, 1.2)
    out += paper_boat('st', 120, 172, 206, 176, 136)
    out += stick(168, 92, 186, 74, 4)
    return svg(out)


@dish('scallion-pancake')
def scallion_pancake():
    rnd = random.Random(6)
    out = ground(120, 222, 56)
    cake = blob(120, 98, 86, 58, rot=-6, harm=((3, 0.04), (7, 0.02), (19, 0.01)), n=90, seed=6)
    out += shaded('cake', smooth(cake), '#E9B864', '#C98A3F', '#F7D894', shift=(9, 9))
    for k in range(5):
        r = 18 + k * 13
        out += path(f'M{f(120 - r)},{f(102 + k * 2)} C{f(120 - r * 0.6)},{f(86 - k * 3)} {f(120 + r * 0.6)},{f(86 - k * 3)} {f(120 + r)},{f(102 + k * 2)}',
                    'none', '#C98A3F', 2.4)
    out += scallions(120, 92, 60, 16, 6)
    out += stipple(cake, 40, ['#F7D894', '#B8732C'], 0.8, 1.6, 7)
    teeth, top = 8, []
    for i in range(teeth + 1):
        top.append((62 + 116 * i / teeth, 132 + (0 if i % 2 == 0 else -6)))
    bag = top + [(170, 216), (70, 216)]
    out += path(poly(bag), PAPER) + path('M70,184 L170,184', 'none', CHILI, 6) + path(poly(bag), 'none')
    return svg(out)


@dish('pepper-bun')
def pepper_bun():
    rnd = random.Random(7)
    out = ground(120, 218, 80) + path(poly([(28, 196), (52, 168), (210, 166), (214, 198)]), PAPER)
    for k, (cx, cy, rx) in enumerate([(92, 140, 54), (154, 156, 48)]):
        pts = blob(cx, cy, rx, rx * 0.74, harm=((3, 0.03), (6, 0.02)), n=60, seed=k + 7)
        out += shaded(f'pb{k}', smooth(pts), '#C98A3F', '#A86A2C', '#E7B36A', shift=(8, 8))
        out += stipple(pts, 14, ['#7A4A22'], 1.6, 3.4, k + 70)
        sesame = ''
        for _ in range(22):
            x, y = cx + rnd.uniform(-rx * 0.8, rx * 0.8), cy + rnd.uniform(-rx * 0.6, rx * 0.1)
            if inside((x, y), pts):
                sesame += ell(x, y, 2.6, 1.3, '#FFF6E0', '#2B221C', 0.6, f' transform="rotate({rnd.randint(0, 180)} {f(x)} {f(y)})"')
        out += sesame
    # the front bun is broken open: pork and scallion filling
    out += path('M126,170 C132,150 176,148 184,168 C172,178 140,180 126,170 Z', '#6E3A1F', INK, 2.5)
    out += scallions(155, 164, 18, 6, 8)
    return svg(out)


@dish('peanut-ice-cream-roll')
def peanut_ice_cream_roll():
    rnd = random.Random(9)
    out = ground(120, 222, 46)
    for k, (x, y, r, c, s, l) in enumerate([(102, 84, 30, '#F6D27A', '#E2B65A', '#FCE6A8'), (138, 82, 30, '#FFF4DC', '#EDDDBE', '#FFFFFF')]):
        pts = blob(x, y, r, r * 0.9, harm=((5, 0.05), (9, 0.03)), n=40, seed=k + 9)
        out += shaded(f'ic{k}', smooth(pts), c, s, l, shift=(5, 5), lshift=(4, 4))
    crepe = 'M62,92 C70,150 92,206 120,212 C148,206 170,150 178,92 C150,104 90,104 62,92 Z'
    out += shaded('cr', crepe, '#F6EAD3', '#E6D3B2', '#FFF8EC', shift=(8, 6))
    out += path('M84,112 C96,150 108,182 120,204 M156,112 C146,150 134,182 120,204', 'none', '#D9C29C', 2.2)
    pile = blob(120, 74, 44, 14, harm=((6, 0.15),), n=40, seed=12)
    out += stipple(pile, 70, ['#D9A85A', '#B8833A', '#F2D3A0'], 1.2, 2.8, 13)
    out += leaf(146, 64, 9, -30) + leaf(98, 62, 8, 25, seed=5) + leaf(124, 58, 7, -70, seed=6)
    return svg(out)


@dish('pan-fried-buns')
def pan_fried_buns():
    rnd = random.Random(27)
    out = ground(120, 220, 84) + path(poly([(26, 196), (46, 162), (212, 160), (220, 194)]), PAPER)
    buns = [(84, 120, 36), (126, 114, 38), (166, 124, 34), (100, 158, 38), (146, 160, 38)]
    for k, (x, y, r) in enumerate(sorted(buns, key=lambda b: b[1])):
        pts = blob(x, y, r, r * 0.74, harm=((3, 0.03),), n=48, seed=k + 27)
        d = smooth(pts)
        out += shaded(f'bn{k}', d, '#FFF6E8', '#E8D8C0', '#FFFFFF', shift=(6, 6), lshift=(5, 5))
        out += (f'<defs><clipPath id="bc{k}"><path d="{d}"/></clipPath></defs>'
                f'<rect clip-path="url(#bc{k})" x="{f(x - r)}" y="{f(y + r * 0.42)}" width="{f(2 * r)}" height="{f(r)}" fill="#C98A3F"/>'
                f'<use href="#bn{k}" fill="none" stroke="{INK}" stroke-width="3"/>')
        for p in range(6):
            a = -math.pi + p * math.pi / 5
            out += path(f'M{f(x)},{f(y - r * 0.5)} Q{f(x + math.cos(a) * r * 0.3)},{f(y - r * 0.32)} {f(x + math.cos(a) * r * 0.55)},{f(y - r * 0.08)}', 'none', '#D9C7AC', 1.6)
        out += ell(x, y - r * 0.52, 4, 2.6, '#E8D8C0', INK, 1.4)
    out += scallions(124, 134, 60, 10, 27)
    return svg(out)


# ================================================================ side dishes
@dish('shrimp-rolls')
def shrimp_rolls():
    rnd = random.Random(12)
    out = ground(120, 214, 92) + plate('sp', 120, 176, 100, 32)
    for k in range(14):
        x, y = 50 + rnd.uniform(0, 30), 160 + rnd.uniform(0, 14)
        d = f'M{f(x)},{f(y)} q6,-5 14,{f(rnd.uniform(-2, 3))}'
        out += path(d, 'none', INK, 5) + path(d, 'none', '#DDE7B5', 2.6)
    for k, (x1, y1, x2, y2) in enumerate([(84, 150, 150, 138), (92, 172, 160, 160), (104, 194, 172, 182)]):
        out += capsule(x1, y1, x2, y2, 26, '#E0A04F', '#F6CD7F')
        band = [(x1, y1 - 10), (x2, y2 - 10), (x2, y2 + 10), (x1, y1 + 10)]
        out += stipple(band, 18, ['#A9611F', '#F7D894'], 0.7, 1.5, k + 12)
    out += ell(174, 182, 13, 12, '#F2A08A', INK, 2.5) + ell(174, 182, 6, 6, '#FFF1E8', None)
    out += ell(178, 146, 18, 7, '#C2412B', INK, 2.5)
    return svg(out)


@dish('xiaolongbao')
def xiaolongbao():
    rnd = random.Random(28)
    out = ground(120, 218, 88) + ell(120, 130, 92, 22, '#C9A06A') + ell(120, 132, 84, 18, '#F6E7C8', INK, 2)
    dumplings = [(84, 120, 30), (124, 114, 32), (162, 122, 28), (100, 142, 32), (144, 144, 32)]
    for k, (x, y, r) in enumerate(sorted(dumplings, key=lambda b: b[1])):
        pts = blob(x, y, r, r * 0.8, harm=((3, 0.03),), spikes=((math.radians(-90), 0.22, 0.25),), n=48, seed=k + 28)
        out += shaded(f'xl{k}', smooth(pts), '#FFF3E3', '#EADCC8', '#FFFFFF', shift=(6, 6), lshift=(5, 5))
        for p in range(7):
            a = math.pi + p * math.pi / 6
            out += path(f'M{f(x)},{f(y - r * 0.92)} Q{f(x + math.cos(a) * r * 0.25)},{f(y - r * 0.5)} {f(x + math.cos(a) * r * 0.62)},{f(y - r * 0.12)}', 'none', '#DCCAB0', 1.5)
    body = 'M28,130 L32,196 C60,212 180,212 208,196 L212,130 C190,148 50,148 28,130 Z'
    out += shaded('stm', body, '#E2BE85', '#C9A06A', '#F2D7A6', shift=(8, 6))
    for x in range(44, 200, 16):
        out += path(f'M{x},{f(150 + abs(x - 120) * -0.06)} L{x},{f(200 + abs(x - 120) * -0.02)}', 'none', '#B88E57', 2)
    out += path('M30,162 C60,178 180,178 210,162', 'none', INK, 3) + path('M28,130 C50,148 190,148 212,130', 'none', INK, 3)
    out += steam(120, 92, 3, 18, 32)
    return svg(out)


@dish('grilled-sausage')
def grilled_sausage():
    out = ground(120, 220, 64)
    out += stick(84, 216, 104, 178, 5) + stick(146, 216, 140, 176, 5)
    out += capsule(92, 168, 116, 58, 30, '#B8432B', '#E06A4A', 5, '#6E2418')
    out += capsule(134, 166, 148, 62, 30, '#A93C26', '#D9603F', 5, '#6E2418')
    for k, (x, y) in enumerate([(66, 196), (178, 198)]):
        pts = blob(x, y, 12, 9, rot=20, harm=((2, 0.1),), n=24, seed=k + 29)
        out += shaded(f'gc{k}', smooth(pts), '#FFF6E8', '#E8D8C0', '#FFFFFF', shift=(3, 3), lshift=(3, 3), sw=2.2)
    return svg(out)


@dish('sausage-sticky-rice')
def sausage_sticky_rice():
    out = ground(120, 214, 88) + path(poly([(26, 186), (48, 160), (210, 158), (216, 190)]), PAPER)
    out += capsule(56, 156, 186, 128, 56, '#F1E7D4', '#FFFFFF', 6, '#C9B48E')
    out += stipple([(52, 140), (186, 112), (190, 146), (58, 174)], 60, ['#FFFFFF', '#E3D5BC', '#FBF6EC'], 1.2, 2.4, 14)
    out += path('M70,140 C100,126 150,118 178,116 C150,134 100,140 70,140 Z', '#D9CBB3', INK, 2.2)
    out += capsule(76, 136, 172, 116, 22, '#B8432B', '#E06A4A', 4, '#6E2418')
    for k, (x, y) in enumerate([(98, 122), (124, 116), (150, 110)]):
        out += ell(x, y, 8, 4, '#9BBF5E', INK, 1.6, f' transform="rotate(-12 {x} {y})"')
    for k, x in enumerate(range(70, 190, 22)):
        out += path(f'M{x},{f(168 - (x - 70) * 0.22)} l10,-14', 'none', '#B5A58C', 2.4)
    return svg(out)


@dish('grilled-corn')
def grilled_corn():
    rnd = random.Random(15)
    out = ground(120, 222, 44) + stick(116, 218, 120, 170, 6)
    cob = 'M120,40 C146,40 152,90 148,140 C146,166 136,176 120,176 C104,176 94,166 92,140 C88,90 94,40 120,40 Z'
    body = (f'<defs><clipPath id="cob"><path d="{cob}"/></clipPath></defs>'
            f'<path d="{cob}" fill="#C98A3F"/><g clip-path="url(#cob)">')
    for row, y in enumerate(range(42, 176, 10)):
        for col, x in enumerate(range(92, 150, 11)):
            xx = x + (5 if row % 2 else 0)
            char = rnd.random() < 0.18
            body += f'<rect x="{xx}" y="{y}" width="10" height="8.5" rx="3.5" fill="{"#8A4A22" if char else rnd.choice(["#E9A23B", "#F2B653", "#E09A34"])}" stroke="#A86A2C" stroke-width="0.8"/>'
    body += '<path d="M136,36 L160,40 L156,190 L130,190 Z" fill="#7A3A12" opacity="0.18"/></g>'
    out += f'<g transform="rotate(-28 120 120)">{body}<path d="{cob}" fill="none" stroke="{INK}" stroke-width="3"/>'
    out += path('M100,170 C88,182 86,196 92,206 C104,196 112,186 116,174 Z', '#C9D88F', INK, 2.4)
    out += path('M140,170 C152,182 154,196 148,206 C136,196 128,186 124,174 Z', '#B5C877', INK, 2.4) + '</g>'
    return svg(out)


@dish('pickled-cabbage')
def pickled_cabbage():
    rnd = random.Random(17)
    back, front = bowl('pk', 120, 140, 82, 56, band='#D9A04C')
    out = ground(120, 220, 70) + back
    for k in range(34):
        x, y = 64 + rnd.uniform(0, 112), 104 + rnd.uniform(0, 34)
        a = rnd.uniform(-1, 1)
        d = f'M{f(x)},{f(y)} q{f(7 * math.cos(a))},-7 {f(15 * math.cos(a))},{f(1 + 5 * math.sin(a))}'
        col = rnd.choice(['#E6E9B0', '#D7E39A', '#F4F1D0', '#F4F1D0', '#F08A3C'])
        out += path(d, 'none', INK, 5.5) + path(d, 'none', col, 3)
    for k in range(10):
        out += ell(70 + rnd.uniform(0, 100), 108 + rnd.uniform(0, 26), 2, 1.3, '#C2412B', None)
    out += front
    return svg(out)


# =============================================================== main courses
@dish('chicken-cutlet')
def chicken_cutlet():
    return svg(cutlet_parts())


def cutlet_parts(scale_shadow=1.0):
    crust = blob(118, 92, 96, 66, rot=-18, harm=((2, 0.06), (3, 0.08), (4, 0.04), (29, 0.014), (43, 0.01)),
                 spikes=((math.radians(-128), 0.30, 0.08), (math.radians(-40), 0.06, 0.3)), n=200, seed=7)
    out = ground(122, 224, 52 * scale_shadow)
    out += shaded('cut', smooth(crust), '#DB9A45', '#B8732C', '#F3C877', shift=(10, 11), lshift=(9, 10))
    out += stipple(crust, 150, ['#A9611F', '#C27E33', '#F7D894', '#E8B65F', '#8F4F17'], 0.9, 2.3, 11)
    teeth, top = 8, []
    for i in range(teeth + 1):
        top.append((72 + 96 * i / teeth, 138 + (0 if i % 2 == 0 else -6)))
    bag = poly(top + [(162, 220), (78, 220)])
    out += (f'<g transform="rotate(-7 120 180)"><defs><clipPath id="slv"><path d="{bag}"/></clipPath></defs>'
            f'<path d="{bag}" fill="#FFF8EE"/><g clip-path="url(#slv)">'
            '<path d="M134,120 L180,120 L180,230 L128,230 Z" fill="#EBDDC8"/>'
            '<path d="M83,120 L89,120 L93,230 L87,230 Z" fill="#963926"/>'
            '<path d="M151,120 L157,120 L153,230 L147,230 Z" fill="#963926"/>'
            '<path d="M96,176 C110,182 124,180 140,172" fill="none" stroke="#EBDDC8" stroke-width="2.5" stroke-linecap="round"/>'
            f'</g><path d="{bag}" fill="none" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/></g>')
    return out


@dish('braised-pork-rice')
def braised_pork_rice():
    rnd = random.Random(10)
    back, front = bowl('br', 120, 136, 90, 66)
    out = ground(120, 220, 74) + back
    rice = blob(120, 118, 74, 28, harm=((5, 0.04), (9, 0.03)), n=60, seed=10)
    out += shaded('rc', smooth(rice), '#FFFDF7', '#EDE4D6', '#FFFFFF', shift=(5, 5))
    out += stipple(rice, 26, ['#EDE4D6', '#F6EEDF'], 1.4, 2.6, 10)
    pork = blob(108, 112, 46, 16, rot=-4, harm=((6, 0.12), (11, 0.06)), n=50, seed=11)
    out += shaded('pk', smooth(pork), '#6E3A1F', '#4E2614', '#A8603A', shift=(4, 4), lshift=(3, 3))
    out += stipple(pork, 16, ['#A8603A', '#8A4A2A', '#C27A4E'], 1, 2.4, 12)
    out += ell(158, 112, 18, 14, '#C78C4E', INK, 2.6) + ell(160, 114, 9, 7, '#F2B53A', INK, 2)
    for k, (x, y, r) in enumerate([(70, 124, -20), (84, 104, 10)]):
        out += path(f'M{x},{y} a14,8 {r} 0 1 22,4 a10,5 {r} 0 0 -22,-4 Z', '#F2C94C', INK, 2)
    out += scallions(112, 100, 24, 5, 10)
    out += front
    return svg(out)



@dish('red-fried-rice')
def red_fried_rice():
    """Indonesian red fried rice (nasi goreng merah): rice tinted red-orange with chili and
    tomato paste, a fried egg on top, cucumber and tomato slices, shrimp crackers and a
    spoon (eaten with a spoon and fork, never chopsticks)."""
    rnd = random.Random(23)
    out = ground(120, 216, 100) + plate('ngp', 120, 174, 104, 36)
    # Shrimp crackers (krupuk) behind the rice: pale, crinkly discs with tiny bubbles.
    for k, (x, y, rx, ry, rot) in enumerate([(176, 128, 30, 20, 18), (190, 146, 24, 16, -12)]):
        kr = blob(x, y, rx, ry, rot=rot, harm=((11, 0.05), (17, 0.03)), n=60, seed=k + 70)
        out += shaded(f'ngk{k}', smooth(kr), '#F7E6CF', '#E8CDB0', '#FFF8EC', shift=(4, 4), lshift=(3, 3), sw=2.4)
        out += stipple(kr, 14, ['#F0C9B4', '#E9D3B8'], 1, 2.2, k + 80)
    # The rice: a heap tinted red-orange, with grains, chili flecks and green onion.
    rice = blob(110, 146, 70, 34, harm=((5, 0.05), (9, 0.03), (14, 0.02)), n=72, seed=23)
    out += shaded('ngr', smooth(rice), '#D9562B', '#B23E1E', '#F0874E', shift=(6, 6), lshift=(5, 5))
    out += stipple(rice, 70, ['#F29A62', '#C2441F', '#E8703A', '#F6B27E'], 1.1, 2.4, 24)
    for k in range(12):
        x, y = rnd.uniform(56, 162), rnd.uniform(128, 166)
        if inside((x, y), rice):
            out += ell(x, y, 2.4, 1.3, '#8E2A16', None, extra=f' transform="rotate({rnd.uniform(0, 180):.0f} {f(x)} {f(y)})"')
    for k in range(9):
        x, y = rnd.uniform(60, 160), rnd.uniform(130, 164)
        if inside((x, y), rice):
            out += circ(x, y, 2.2, '#7DAE4A', '#4E7F33', 1.2)
    # Fried egg on top: a lacy white with a golden edge and a round yolk.
    egg = blob(108, 120, 34, 17, rot=-6, harm=((6, 0.08), (11, 0.04)), n=60, seed=25)
    out += path(smooth(egg), '#F3D9A4', INK, 2.6)
    white = blob(108, 119, 29, 13.5, rot=-6, harm=((6, 0.07), (9, 0.03)), n=50, seed=26)
    out += path(smooth(white), '#FFFDF7', None)
    out += ell(112, 115, 10, 8, '#F2B53A', INK, 2.2) + ell(109, 112, 3.4, 2.4, '#FBE3A0', None)
    for k in range(6):
        out += circ(rnd.uniform(86, 132), rnd.uniform(116, 126), 1.4, '#A8603A', None)
    # Tomato slices (front left) and cucumber slices (front right).
    for k, (x, y) in enumerate([(52, 176), (72, 186)]):
        out += ell(x, y, 15, 10, '#D9472B', INK, 2.2) + ell(x, y, 10.5, 6.5, '#F07A5A', None)
        for a in (0, 120, 240):
            out += ell(x + 5 * math.cos(math.radians(a + 30)), y + 3 * math.sin(math.radians(a + 30)), 1.8, 1.2, '#FBE3A0', None)
    for k, (x, y) in enumerate([(158, 186), (180, 180)]):
        out += ell(x, y, 15, 10, '#4E7F33', INK, 2.2) + ell(x, y, 11.5, 7, '#E3F0C2', None)
        for a in range(0, 360, 72):
            out += ell(x + 4.5 * math.cos(math.radians(a)), y + 2.6 * math.sin(math.radians(a)), 1.4, 0.9, '#A9CB79', None)
    # A spoon resting on the plate's right rim.
    out += path('M196,196 L222,154', 'none', INK, 8) + path('M196,196 L222,154', 'none', '#D8D2CA', 4)
    out += ell(190, 204, 12, 8, '#D8D2CA', INK, 2.4, extra=' transform="rotate(-58 190 204)"')
    out += ell(188, 202, 5, 3, '#F4F1EC', None, extra=' transform="rotate(-58 188 202)"')
    return svg(out)

@dish('braised-pork-noodles')
def braised_pork_noodles():
    rnd = random.Random(19)
    back, front = bowl('bn', 120, 132, 90, 70)
    out = ground(120, 220, 74) + back + ell(120, 134, 82, 11, '#D9A066', None)
    mound = blob(116, 118, 64, 22, harm=((5, 0.05),), n=50, seed=19)
    out += path(smooth(mound), '#F2D58A', INK, 2.6)
    for k in range(9):
        y = 104 + k * 3.6
        out += path(f'M{60 + k * 2},{f(y)} C{90},{f(y - 8)} {120},{f(y + 8)} {170 - k * 3},{f(y - 2)}', 'none', '#D9B65E', 2)
    pork = blob(96, 106, 24, 10, harm=((6, 0.14),), n=30, seed=20)
    out += path(smooth(pork), '#6E3A1F', INK, 2.4) + stipple(pork, 8, ['#A8603A'], 1, 2, 21)
    out += leaf(150, 108, 16, -20, '#5E8C35', '#A9CB79', 7) + leaf(138, 100, 13, -60, '#6A9A3E', '#A9CB79', 8)
    out += chopsticks(150, 72, 210, 46)
    out += front
    return svg(out)


@dish('beef-noodle-soup')
def beef_noodle_soup():
    back, front = bowl('bns', 120, 132, 92, 70, band='#963926')
    out = ground(120, 220, 76) + back + ell(120, 134, 84, 11, '#B24A2E', None)
    for k in range(8):
        y = 120 + k * 3
        out += path(f'M{56 + k * 3},{f(y)} C{86},{f(y - 9)} {120},{f(y + 9)} {176 - k * 2},{f(y - 2)}', 'none', '#F2DDB0', 3)
    for k, (x, y) in enumerate([(84, 116), (114, 110), (146, 118)]):
        pts = blob(x, y, 18, 12, rot=k * 20, harm=((4, 0.1), (7, 0.05)), n=36, seed=k + 23)
        out += shaded(f'bf{k}', smooth(pts), '#7A3A22', '#5A2614', '#A8603A', shift=(4, 4), lshift=(3, 3), sw=2.6)
    out += leaf(166, 110, 14, -30, '#5E8C35', '#A9CB79', 9) + scallions(116, 124, 40, 10, 23)
    out += chopsticks(40, 86, 108, 108)
    out += front
    return svg(out)


@dish('night-market-steak')
def night_market_steak():
    rnd = random.Random(24)
    out = ground(120, 222, 96)
    out += path('M18,178 C18,160 30,154 52,154 L192,154 C214,154 224,162 224,180 C224,200 210,210 190,210 L50,210 C28,210 18,198 18,178 Z', '#B9814A')
    for y in (168, 182, 196):
        out += path(f'M34,{y} C80,{y - 4} 160,{y + 4} 208,{y}', 'none', '#9A6634', 2)
    out += ell(120, 160, 90, 40, '#2E2A28', INK, 3) + ell(120, 156, 82, 34, '#3D3734', None)
    spag = blob(80, 154, 34, 20, harm=((7, 0.08),), n=40, seed=24)
    out += path(smooth(spag), '#F2D58A', INK, 2.4)
    for k in range(5):
        out += path(f'M{56 + k * 4},{148 + k * 3} C70,{140 + k * 3} 92,{160 + k * 2} 106,{150 + k * 3}', 'none', '#D9B65E', 1.8)
    steak = blob(140, 150, 40, 24, rot=-8, harm=((3, 0.06), (5, 0.04)), n=48, seed=25)
    out += shaded('stk', smooth(steak), '#7A3A22', '#5A2614', '#A8603A', shift=(5, 5))
    for k in range(4):
        out += path(f'M{116 + k * 13},134 l12,30', 'none', '#3A1A0C', 3)
    out += path('M112,150 C126,140 150,160 168,146', 'none', '#4A2A18', 6) + path('M112,150 C126,140 150,160 168,146', 'none', '#6A4028', 3)
    egg = blob(160, 174, 22, 13, harm=((5, 0.1),), n=36, seed=26)
    out += path(smooth(egg), '#FFFDF7', INK, 2.4) + ell(162, 172, 7, 6, '#F2B53A', INK, 2)
    out += steam(120, 116, 3, 30, 30)
    return svg(out)


@dish('spicy-hot-pot')
def spicy_hot_pot():
    rnd = random.Random(25)
    out = ground(120, 222, 86)
    out += path('M24,124 C12,124 12,140 26,142', 'none', INK, 7) + path('M216,124 C228,124 228,140 214,142', 'none', INK, 7)
    out += ell(120, 126, 92, 20, '#3A2E2A') + ell(120, 128, 84, 16, '#C2412B', None)
    for k in range(5):
        x, y = 70 + k * 22, 122 + rnd.uniform(-4, 4)
        out += cube(x, y, 20, rnd.uniform(-15, 15), rnd, '#FFF8EE', '#EFE6D6', '#E2D6C2', 2)
    for k, (x, y) in enumerate([(96, 112), (148, 114)]):
        out += path(f'M{x - 16},{y} C{x - 8},{y - 12} {x + 8},{y - 12} {x + 16},{y} C{x + 6},{y - 4} {x - 6},{y - 4} {x - 16},{y} Z', '#C98A7A', INK, 2)
    out += leaf(124, 110, 14, 15, '#C9D88F', '#EEF3C7', 10)
    for k, (x, y, r) in enumerate([(78, 112, -30), (166, 120, 40), (132, 132, 10)]):
        out += capsule(x - 6, y + 4, x + 6, y - 4, 7, '#D9472B', '#F07A5A')
    body = 'M28,128 L34,188 C60,210 180,210 206,188 L212,128 C186,146 54,146 28,128 Z'
    out += shaded('hp', body, '#3A2E2A', '#2A201C', '#5A4A42', shift=(8, 6))
    out += path('M40,170 C80,184 160,184 200,170', 'none', '#963926', 4)
    out += steam(120, 92, 3, 22, 30)
    return svg(out)


@dish('oyster-omelette')
def oyster_omelette():
    rnd = random.Random(2)
    out = ground(120, 214, 96) + plate('op', 120, 172, 102, 36)
    om = blob(120, 158, 74, 30, rot=-3, harm=((4, 0.06), (7, 0.04), (13, 0.02)), n=70, seed=2)
    out += shaded('om', smooth(om), '#F2C95E', '#D9A64A', '#FBE7A3', shift=(6, 6))
    for k in range(5):
        pts = blob(90 + k * 15 + rnd.uniform(-4, 4), 150 + rnd.uniform(-6, 10), 12, 7, harm=((3, 0.1),), n=20, seed=k + 50)
        out += path(smooth(pts), '#F8E9BE', None)
    for k in range(5):
        x, y = 78 + k * 18 + rnd.uniform(-4, 4), 156 + rnd.uniform(-8, 8)
        pts = blob(x, y, 8, 5.5, rot=rnd.uniform(0, 180), harm=((4, 0.12),), n=20, seed=k + 60)
        out += path(smooth(pts), '#B9A89A', '#6E6056', 1.8) + ell(x - 2, y - 2, 2.6, 1.6, '#E2D7CC', None)
    out += leaf(156, 140, 12, -20, '#5E8C35', '#A9CB79', 11) + leaf(84, 142, 10, 30, '#6A9A3E', '#A9CB79', 12)
    sauce = 'M70,162 C86,148 98,170 114,156 C128,144 140,168 156,156 C164,150 170,158 176,154'
    out += path(sauce, 'none', INK, 9) + path(sauce, 'none', '#D9532B', 5.5)
    return svg(out)


@dish('gua-bao')
def gua_bao():
    rnd = random.Random(4)
    # An open, folded steamed bun: top half behind, filling spilling out, bottom half in front.
    out = ground(120, 218, 82) + path(poly([(30, 194), (50, 166), (210, 162), (214, 196)]), PAPER)
    top = blob(120, 96, 82, 38, rot=-6, harm=((3, 0.03),), n=70, seed=43)
    out += shaded('gb2', smooth(top), '#FFF6E8', '#E8D8C0', '#FFFFFF', shift=(7, 8))
    out += path('M44,128 C70,108 170,104 198,120 L200,150 C170,138 72,142 42,156 Z', '#8A4A2A', INK, 2.8)
    for k in range(3):
        out += path(f'M{48 + k},{f(132 + k * 7)} C80,{f(116 + k * 7)} 160,{f(112 + k * 7)} {196 - k},{f(126 + k * 7)}', 'none', '#F1DDC6', 2.6)
    for k in range(8):
        x = 56 + k * 18
        out += path(smooth(blob(x, 116 + (k % 2) * 4, 10, 6, rot=rnd.uniform(-30, 30), harm=((3, 0.2),), n=16, seed=k + 41)), '#7F9F45', INK, 1.8)
    out += stipple(blob(120, 112, 58, 8, n=24), 70, ['#D9B27C', '#B8833A', '#F2D3A0'], 1.1, 2.3, 42)
    bottom = 'M34,142 C44,196 196,196 206,142 C170,166 70,166 34,142 Z'
    out += shaded('gb1', bottom, '#FFF6E8', '#E8D8C0', '#FFFFFF', shift=(6, 6))
    out += leaf(178, 108, 12, -20, seed=13) + leaf(66, 110, 11, 25, seed=14) + leaf(124, 100, 9, -60, seed=15)
    return svg(out)


@dish('beef-cubes')
def beef_cubes():
    rnd = random.Random(18)
    out = ground(120, 214, 78) + path(poly([(32, 172), (44, 154), (196, 154), (208, 172)]), '#EFE3D0')
    cubes = [(84, 140, 34, -10), (120, 134, 36, 6), (156, 140, 34, 14), (72, 162, 34, -4), (110, 162, 36, 10),
             (148, 164, 34, -8), (178, 160, 30, 20)]
    for k, (x, y, s, r) in enumerate(sorted(cubes, key=lambda c: c[1])):
        pink = rnd.random() < 0.45
        out += cube(x, y, s, r, rnd, '#8A4A2E', '#C9675A' if pink else '#6E3522', '#5A2A1A', 2.4)
        out += ell(x + rnd.uniform(-6, 6), y - s * 0.3, 4, 2, '#3A1A0C', None)
    out += stipple([(50, 120), (190, 120), (190, 170), (50, 170)], 30, ['#FFFFFF', '#F2E8D8'], 0.8, 1.4, 18)
    out += scallions(120, 130, 50, 6, 18)
    out += paper_boat('bc', 120, 172, 206, 176, 136)
    out += stick(150, 98, 166, 74, 3.5) + stick(92, 102, 80, 80, 3.5)
    return svg(out)


@dish('grilled-squid')
def grilled_squid():
    rnd = random.Random(8)
    out = ground(120, 222, 46) + stick(120, 222, 120, 160, 6)
    body = 'M120,26 C150,44 156,90 150,140 C148,156 136,166 120,166 C104,166 92,156 90,140 C84,90 90,44 120,26 Z'
    out += path('M96,58 L72,84 L92,96 Z M144,58 L168,84 L148,96 Z', '#B8562E', INK, 2.6)
    out += shaded('sq', body, '#B8562E', '#93401F', '#D9824F', shift=(7, 7))
    for k in range(5):
        y = 62 + k * 18
        out += path(f'M98,{y} l44,10', 'none', '#4A1A0C', 3)
    for k in range(6):
        x = 98 + k * 9
        d = f'M{x},162 C{x - 6},180 {x + 8},190 {x + rnd.uniform(-8, 8)},{204 + rnd.uniform(-4, 6)}'
        out += path(d, 'none', INK, 9) + path(d, 'none', '#B8562E', 5)
    out += stipple([(96, 50), (144, 50), (148, 150), (92, 150)], 26, ['#FFF6E0', '#C2412B'], 0.9, 1.6, 8)
    return svg(out)


# ===================================================================== drinks
@dish('bubble-milk-tea')
def bubble_milk_tea():
    return svg(drink_cup('bt', '#D9A877', '#C48D5B', '#F0DCC2', lambda: pearls(84, 156, 176, 207, 17, 5)))


@dish('brown-sugar-milk')
def brown_sugar_milk():
    def inside_fn():
        out = ''
        for k, x in enumerate([70, 86, 102, 120, 138, 156]):
            d = f'M{x},80 C{x + 14},102 {x - 10},128 {x + 6},152 C{x + 16},172 {x - 6},190 {x + 4},214'
            out += path(d, 'none', '#8A4A22', 3.5 + (k % 3) * 1.5)
            out += path(f'M{x + 3},92 C{x + 12},108 {x - 4},122 {x + 6},138', 'none', '#B8763E', 2)
        return out + pearls(84, 156, 176, 207, 16, 6, fill='#4A2A18', hl='#9A7A62')
    return svg(drink_cup('bs', '#F4E9DA', '#E3D3BE', '#FBF3E8', inside_fn))


@dish('winter-melon-tea')
def winter_melon_tea():
    rnd = random.Random(20)

    def inside_fn():
        out = ''
        for k, (x, y, r) in enumerate([(98, 98, -12), (134, 106, 16), (112, 128, 6)]):
            out += f'<rect x="{x - 13}" y="{y - 12}" width="26" height="24" rx="6" fill="#E9C99A" stroke="#FFF1DA" stroke-width="2" transform="rotate({r} {x} {y})"/>'
        return out
    return svg(drink_cup('wm', '#C98A3F', '#A86A2C', '#E3B97A', inside_fn, straw='#5E8C35', straw_light='#A9CB79'))


@dish('papaya-milk')
def papaya_milk():
    out = drink_cup('pm', '#F2A77A', '#DD8A5E', '#F9CDB0', None, straw='#D9A04C', straw_light='#F2C97A')
    out += path('M150,70 C168,46 196,46 206,60 C192,58 172,64 158,80 Z', '#F28A3C', INK, 2.6)
    for k in range(5):
        out += circ(164 + k * 7, 62 - k * 1.2, 2, INK, None)
    return svg(out)


@dish('lemon-aiyu')
def lemon_aiyu():
    def inside_fn():
        out = ''
        for k, (x, y) in enumerate([(92, 104), (124, 98), (146, 124), (106, 138), (134, 160), (96, 176), (140, 190)]):
            out += f'<rect x="{x - 10}" y="{y - 9}" width="20" height="18" rx="5" fill="#F7EBAF" stroke="#C9A93A" stroke-width="2" transform="rotate({k * 13 - 30} {x} {y})"/>'
        return out
    out = drink_cup('la', '#F4D35E', '#DDB843', '#FAE7A0', inside_fn, straw='#5E8C35', straw_light='#A9CB79')
    out += circ(176, 66, 20, '#F4D35E', INK, 2.6) + circ(176, 66, 14, '#FBE7A0', '#E2C04A', 1.5)
    for k in range(6):
        a = k * math.pi / 3
        out += path(f'M176,66 L{f(176 + 13 * math.cos(a))},{f(66 + 13 * math.sin(a))}', 'none', '#E2C04A', 1.5)
    return svg(out)


@dish('passion-fruit-tea')
def passion_fruit_tea():
    rnd = random.Random(31)

    def inside_fn():
        out = ''
        for k in range(8):
            x, y = 84 + rnd.uniform(0, 70), 100 + rnd.uniform(0, 100)
            out += path(smooth(blob(x, y, 9, 6, rot=rnd.uniform(0, 180), harm=((3, 0.15),), n=16, seed=k)), '#F2C94C', None)
            for _ in range(3):
                out += circ(x + rnd.uniform(-5, 5), y + rnd.uniform(-3, 3), 1.6, INK, None)
        return out
    out = drink_cup('pf', '#C9C152', '#ADA43F', '#E3DE8A', inside_fn, straw=CHILI)
    out += path('M150,72 A26,26 0 0 1 202,72 Z', '#E9B23B', INK, 2.6) + path('M156,72 A20,20 0 0 1 196,72 Z', '#F6D27A', None)
    for k in range(7):
        out += circ(160 + k * 5, 66 - (k % 3) * 3, 1.8, INK, None)
    return svg(out)


# =================================================================== desserts
@dish('mango-shaved-ice')
def mango_shaved_ice():
    rnd = random.Random(3)
    mound = blob(120, 112, 70, 58, rot=-3, harm=((3, 0.035), (5, 0.02), (9, 0.012)), spikes=((math.radians(-90), 0.2, 0.55),), n=110, seed=4)
    out = ground(120, 222, 74) + ell(120, 152, 84, 12, '#E6D3BB')
    out += shaded('ice', smooth(mound), '#FBF4EC', '#E4D6CA', '#FFFFFF', shift=(9, 10), lshift=(8, 9))
    out += stipple(mound, 70, ['#FFFFFF', '#E2D4C8', '#EFE5DB'], 0.8, 1.8, 21)
    cap = blob(120, 76, 46, 26, rot=-4, harm=((4, 0.1), (6, 0.06), (9, 0.03)), n=80, seed=9)
    drips = ['M84,86 C82,96 85,106 84,112', 'M98,94 C99,104 97,116 99,128', 'M126,98 C127,104 125,108 126,112',
             'M144,92 C146,102 143,112 145,122', 'M158,80 C160,88 158,92 159,96']
    out += ''.join(path(d, 'none', INK, 12) for d in drips)
    out += path(smooth(cap), '#F2A33A', INK, 3)
    out += ''.join(path(d, 'none', '#F2A33A', 7) for d in drips)
    for cx, cy, s, r in [(92, 74, 22, -14), (114, 64, 24, 8), (138, 66, 23, -6), (156, 78, 20, 16), (104, 86, 22, 22),
                         (128, 86, 23, -18), (146, 52, 18, 30), (120, 46, 18, -10)]:
        out += cube(cx, cy, s, r, rnd, '#FFD27A', '#F2A33A', '#D9822B')
    milk = 'M86,62 C96,56 104,68 114,60 C124,52 134,66 146,58'
    out += path(milk, 'none', INK, 6) + path(milk, 'none', '#FFFDF5', 3)
    out += leaf(156, 40, 11, -35, seed=2)
    back, front = bowl('mb', 120, 152, 84, 56)
    out += front
    return svg(out)


# ======================================================== category emblems
def emblem(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">{body}</svg>'


def cat_all():
    return emblem(path('M22,62 C24,92 44,104 60,104 C76,104 96,92 98,62 Z', CREAM, INK, 4) +
                  path('M24,72 C44,80 76,80 96,72', 'none', CHILI, 5) + path('M22,62 L98,62', 'none', INK, 4) +
                  path('M62,58 L96,24 M72,60 L104,32', 'none', INK, 7) + path('M62,58 L96,24 M72,60 L104,32', 'none', '#C98A3F', 3.5) +
                  path('M42,48 c-4,-6 4,-10 0,-16 M54,46 c-4,-6 4,-10 0,-16', 'none', INK, 3, ' opacity="0.45"'))


def cat_snack():
    out = ''
    for x, y, r in [(46, 46, 13), (64, 40, 14), (80, 50, 12), (56, 58, 12), (72, 60, 11)]:
        out += path(smooth(blob(x, y, r, r * 0.86, harm=((5, 0.1),), n=24, seed=x)), '#E0A04F', INK, 3.5)
    out += path(poly([(30, 62), (90, 62), (80, 106), (40, 106)]), PAPER, INK, 4)
    out += path('M48,62 L52,106 M72,62 L68,106', 'none', CHILI, 6) + path(poly([(30, 62), (90, 62), (80, 106), (40, 106)]), 'none', INK, 4)
    return emblem(out)


def cat_side():
    out = ell(60, 84, 48, 16, CREAM, INK, 4) + ell(60, 84, 40, 11, 'none', CHILI, 2)
    for x in (40, 60, 80):
        out += path(smooth(blob(x, 72, 14, 12, spikes=((math.radians(-90), 0.3, 0.3),), n=30, seed=x)), '#FFF3E3', INK, 3.5)
        out += path(f'M{x - 6},{66} Q{x},{60} {x + 6},{66}', 'none', '#D9C7AC', 2)
    return emblem(out)


def cat_main():
    out = ell(60, 58, 44, 10, '#B24A2E', INK, 4)
    for k in range(3):
        out += path(f'M{24 + k * 4},{56 + k * 3} C44,{48 + k * 3} 76,{64 + k * 3} {96 - k * 4},{54 + k * 3}', 'none', '#F2DDB0', 4)
    out += path('M16,58 C18,92 40,104 60,104 C80,104 102,92 104,58 C92,68 28,68 16,58 Z', CREAM, INK, 4)
    out += path('M20,74 C40,84 80,84 100,74', 'none', CHILI, 5)
    out += path('M70,50 L104,18 M80,52 L110,26', 'none', INK, 7) + path('M70,50 L104,18 M80,52 L110,26', 'none', '#C98A3F', 3.5)
    return emblem(out)


def cat_drink():
    cup = 'M36,36 C38,62 40,86 42,100 Q43,108 50,108 L70,108 Q77,108 78,100 C80,86 82,62 84,36 Z'
    out = path('M58,38 L66,38 L80,8 L72,6 Z', CHILI, INK, 3.5)
    out += path(cup, '#D9A877', INK, 4) + path('M38,50 C50,46 70,54 82,48', 'none', '#F0DCC2', 6)
    for x, y in [(50, 96), (62, 98), (72, 94), (56, 86), (68, 86)]:
        out += circ(x, y, 5, '#3B2317', INK, 2)
    out += ell(60, 36, 25, 5, '#F6E8D6', INK, 4)
    return emblem(out)


def cat_dessert():
    out = path('M22,76 C24,98 42,106 60,106 C78,106 96,98 98,76 C86,84 34,84 22,76 Z', CREAM, INK, 4)
    out += path(smooth(blob(60, 58, 34, 24, spikes=((math.radians(-90), 0.25, 0.5),), n=40, seed=3)), '#FBF4EC', INK, 4)
    rnd = random.Random(1)
    for x, y in [(48, 44), (62, 38), (74, 46), (56, 54), (70, 56)]:
        out += cube(x, y, 12, rnd.uniform(-20, 20), rnd, '#FFD27A', '#F2A33A', '#D9822B', 2.5)
    out += path('M26,84 C44,92 76,92 94,84', 'none', CHILI, 5)
    return emblem(out)


CATEGORIES = {'all': cat_all, 'snack': cat_snack, 'side-dish': cat_side, 'main-course': cat_main, 'drink': cat_drink, 'dessert': cat_dessert}


# ============================================================ market scenes
def lantern(cx, cy, r, color, gold='#D9A04C'):
    return (path(f'M{cx},{cy - r - 12} L{cx},{cy - r}', 'none', INK, 2) +
            f'<rect x="{f(cx - r * 0.45)}" y="{f(cy - r - 4)}" width="{f(r * 0.9)}" height="6" rx="2" fill="{gold}" stroke="{INK}" stroke-width="2"/>' +
            ell(cx, cy, r, r * 1.1, color, INK, 2.5) +
            path(f'M{f(cx - r * 0.5)},{f(cy - r * 0.9)} C{f(cx - r * 0.7)},{cy} {f(cx - r * 0.7)},{cy} {f(cx - r * 0.5)},{f(cy + r * 0.9)}', 'none', INK, 1.4, ' opacity="0.35"') +
            path(f'M{f(cx + r * 0.5)},{f(cy - r * 0.9)} C{f(cx + r * 0.7)},{cy} {f(cx + r * 0.7)},{cy} {f(cx + r * 0.5)},{f(cy + r * 0.9)}', 'none', INK, 1.4, ' opacity="0.35"') +
            f'<rect x="{f(cx - r * 0.45)}" y="{f(cy + r * 1.05)}" width="{f(r * 0.9)}" height="5" rx="2" fill="{gold}" stroke="{INK}" stroke-width="2"/>' +
            path(f'M{cx},{f(cy + r * 1.1 + 5)} L{cx},{f(cy + r * 1.1 + 16)}', 'none', CHILI, 2.5))


def string_lights(y, sag, n, seed, w=480):
    rnd = random.Random(seed)
    out = path(f'M-10,{y} Q{w / 2},{y + sag} {w + 10},{y}', 'none', '#5A463B', 2)
    for k in range(n):
        t = (k + 0.5) / n
        x = -10 + (w + 20) * t
        yy = (1 - t) ** 2 * y + 2 * (1 - t) * t * (y + sag) + t ** 2 * y
        out += circ(x, yy + 4, 3.4, rnd.choice(['#F2C46B', '#FFE3A3', '#F2A33A']), None)
    return out


def stall(x, y, w, h, awn_a, awn_b, counter='#F2C46B', seed=1):
    rnd = random.Random(seed)
    out = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#3A2E28" stroke="{INK}" stroke-width="2.5"/>'
    out += f'<rect x="{x + 6}" y="{y + 18}" width="{w - 12}" height="{h * 0.42}" fill="{counter}" stroke="{INK}" stroke-width="2"/>'
    for k in range(int((w - 12) / 18)):
        bx = x + 10 + k * 18
        out += f'<rect x="{bx}" y="{f(y + 18 + h * 0.42 - 12)}" width="12" height="10" rx="3" fill="{rnd.choice(["#D9963E", "#FFF8EE", "#C2412B", "#8DB35E"])}" stroke="{INK}" stroke-width="1.4"/>'
    n = 6
    seg = w / n
    for k in range(n):
        col = awn_a if k % 2 == 0 else awn_b
        out += path(f'M{f(x + k * seg)},{y - 22} L{f(x + (k + 1) * seg)},{y - 22} L{f(x + (k + 1) * seg)},{y} '
                    f'Q{f(x + (k + 0.5) * seg)},{y + 9} {f(x + k * seg)},{y} Z', col, INK, 2.2)
    return out


def crowd(y, n, seed, w=480):
    rnd = random.Random(seed)
    out = ''
    for k in range(n):
        x = rnd.uniform(10, w - 10)
        h = rnd.uniform(34, 46)
        col = rnd.choice(['#4A3A32', '#5A463B', '#6A5446', '#3E322B'])
        out += path(f'M{f(x - 13)},{y} C{f(x - 13)},{f(y - h * 0.6)} {f(x + 13)},{f(y - h * 0.6)} {f(x + 13)},{y} Z', col, INK, 2)
        out += circ(x, y - h * 0.68, 8, col, INK, 2)
    return out


def scene(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300" width="480" height="300" preserveAspectRatio="xMidYMid slice">'
            f'<rect width="480" height="300" fill="#2B221C"/>{body}</svg>')


def market_tunghai():
    rnd = random.Random(1)
    out = ''.join(circ(rnd.uniform(0, 480), rnd.uniform(6, 110), rnd.uniform(0.8, 1.8), '#F7EEE5', None) for _ in range(30))
    out += path('M300,190 L352,44 L404,190 Z', '#3A2E28', INK, 2.5)
    for k in range(1, 6):
        out += path(f'M{300 + k * 9},{190 - k * 25} L{404 - k * 9},{190 - k * 25}', 'none', '#5A463B', 2)
    for x, r in [(40, 44), (110, 38), (440, 46), (250, 34)]:
        out += path(smooth(blob(x, 150, r, r * 0.9, harm=((5, 0.08),), n=30, seed=x)), '#3F5A33', INK, 2.5)
    out += string_lights(70, 36, 18, 2)
    out += stall(24, 196, 150, 70, '#D9A04C', '#FFF8EE', seed=3) + stall(196, 200, 140, 66, '#963926', '#FFF8EE', seed=4) + stall(350, 194, 120, 72, '#D9A04C', '#FFF8EE', seed=5)
    out += lantern(96, 130, 13, '#D9A04C') + lantern(268, 136, 12, '#F2C46B') + lantern(410, 128, 13, '#D9A04C')
    out += f'<rect y="266" width="480" height="34" fill="#3A2E28"/>' + crowd(300, 9, 6)
    return scene(out)


def market_fengjia():
    rnd = random.Random(2)
    out = ''
    for k in range(9):
        x = k * 56 - 6
        h = rnd.uniform(90, 150)
        out += f'<rect x="{x}" y="{f(176 - h)}" width="52" height="{f(h)}" fill="#3A2E28" stroke="{INK}" stroke-width="2"/>'
        for j in range(3):
            out += f'<rect x="{x + 8}" y="{f(186 - h + j * 26)}" width="14" height="18" rx="2" fill="{rnd.choice(["#F2C46B", "#5A463B", "#F2A33A"])}"/>'
        out += f'<rect x="{x + 32}" y="{f(190 - h)}" width="14" height="{f(h * 0.6)}" rx="4" fill="{rnd.choice(["#963926", "#D9A04C", "#C2412B", "#5E8C6A"])}" stroke="{INK}" stroke-width="2"/>'
    for y, sag in [(40, 30), (84, 24)]:
        out += string_lights(y, sag, 20, int(y))
    for k in range(8):
        out += lantern(30 + k * 60, 120 + (k % 2) * 14, 12, '#C2412B' if k % 3 else '#963926')
    out += stall(10, 200, 150, 66, '#963926', '#FFF8EE', seed=7) + stall(170, 196, 150, 70, '#C2412B', '#FFF8EE', seed=8) + stall(330, 200, 150, 66, '#963926', '#F2C46B', seed=9)
    out += f'<rect y="266" width="480" height="34" fill="#3A2E28"/>' + crowd(300, 14, 10)
    return scene(out)


def market_yizhong():
    rnd = random.Random(3)
    out = ''.join(circ(rnd.uniform(0, 480), rnd.uniform(6, 90), rnd.uniform(0.8, 1.6), '#F7EEE5', None) for _ in range(20))
    for k in range(4):
        x = k * 124 - 4
        out += f'<rect x="{x}" y="70" width="118" height="140" fill="#3A2E28" stroke="{INK}" stroke-width="2"/>'
        for j in range(2):
            for i in range(3):
                out += f'<rect x="{x + 12 + i * 34}" y="{84 + j * 32}" width="22" height="20" rx="3" fill="{rnd.choice(["#F2C46B", "#5A463B", "#FFE3A3"])}"/>'
    out += f'<rect x="372" y="40" width="10" height="170" fill="#5A463B" stroke="{INK}" stroke-width="2"/>' + circ(377, 40, 12, '#FFE3A3', INK, 2.5)
    out += path('M150,92 C150,120 152,140 154,150 Q155,156 160,156 L176,156 Q181,156 182,150 C184,140 186,120 186,92 Z', '#D9A877', INK, 2.5)
    out += ell(168, 92, 18, 4, '#F6E8D6', INK, 2.5) + path('M166,92 L170,92 L180,66 L176,64 Z', CHILI, INK, 2)
    for x, y in [(160, 146), (168, 148), (176, 146), (164, 138), (174, 138)]:
        out += circ(x, y, 3.5, '#3B2317', None)
    out += string_lights(56, 26, 16, 4)
    out += stall(20, 204, 140, 62, '#5E8C6A', '#FFF8EE', seed=11) + stall(176, 206, 130, 60, '#D9A04C', '#FFF8EE', seed=12) + stall(322, 202, 150, 64, '#5E8C6A', '#F2C46B', seed=13)
    out += f'<rect y="266" width="480" height="34" fill="#3A2E28"/>' + crowd(300, 10, 14)
    return scene(out)


def market_all():
    out = path('M14,34 Q120,74 226,34', 'none', '#5A463B', 3)
    out += lantern(64, 96, 26, '#D9A04C') + lantern(120, 108, 28, '#963926') + lantern(176, 96, 26, '#F2C46B')
    return svg(out)


MARKETS = {'market-tunghai': market_tunghai, 'market-fengjia': market_fengjia, 'market-yizhong': market_yizhong, 'market-all': market_all}


# ================================================================ hero cutlet
def hero_cutlet():
    style = ('<style>.steam path{animation:drift 2.4s ease-in-out 2;transform-box:fill-box}'
             '@keyframes drift{50%{transform:translateY(-8px);opacity:.12}}'
             '@media (prefers-reduced-motion:reduce){.steam path{animation:none}}</style>')
    body = style + cutlet_parts(1.2) + steam(168, 22, 3, 14, 26)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -10 240 244" width="480" height="488">{body}</svg>'


# ======================================================== ingredient icons
def icon(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">{body}</svg>'


INGREDIENT_ICONS = {
    'meat': lambda: icon(path('M30,10 C40,10 42,22 36,28 C32,32 26,32 22,30 L14,38', 'none', INK, 3) +
                         path('M30,10 C40,10 42,22 36,28 C30,34 20,30 20,22 C20,15 24,10 30,10 Z', '#C98A3F', INK, 2.5) +
                         circ(12, 40, 4, CREAM, INK, 2) + circ(16, 36, 3.4, CREAM, INK, 2)),
    'seafood': lambda: icon(path('M12,30 C10,18 22,10 32,14 C40,17 40,28 34,32 C30,35 24,34 22,30', '#F2A08A', INK, 2.5) +
                            path('M22,30 L16,38 M22,30 L26,38', 'none', INK, 2.5) + path('M20,17 l2,6 M26,14 l1,7 M32,16 l-1,7', 'none', '#D9735A', 2)),
    'egg-dairy': lambda: icon(path('M24,8 C34,8 38,24 38,30 C38,38 32,42 24,42 C16,42 10,38 10,30 C10,24 14,8 24,8 Z', '#FFF8EE', INK, 2.5) +
                              circ(24, 30, 6, '#F2B53A', None)),
    'vegetable': lambda: icon(path('M10,38 C12,20 24,10 40,8 C38,26 28,38 10,38 Z', GREEN, INK, 2.5) + path('M12,36 L34,14', 'none', GREEN_LIGHT, 2)),
    'nut': lambda: icon(path('M18,8 C26,8 28,16 26,22 C24,26 30,28 30,34 C30,40 24,42 20,42 C12,42 10,34 14,28 C16,24 10,22 10,16 C10,10 14,8 18,8 Z',
                             '#D9B27C', INK, 2.5) + path('M14,16 l3,2 M20,32 l3,2', 'none', '#B8833A', 2)),
    'grain': lambda: icon(path('M8,26 C10,38 18,42 24,42 C30,42 38,38 40,26 Z', CREAM, INK, 2.5) +
                          ''.join(ell(x, y, 3, 1.8, '#FFFDF7', INK, 1.2, f' transform="rotate({r} {x} {y})"')
                                  for x, y, r in [(16, 22, 20), (24, 19, -10), (32, 22, 30), (20, 15, 60), (28, 14, -40)])),
    'spice': lambda: icon(path('M14,14 C24,12 36,22 38,40 C26,36 14,28 14,14 Z', '#D9472B', INK, 2.5) +
                          path('M14,14 C12,10 12,8 16,6', 'none', GREEN, 3)),
    'fruit': lambda: icon(circ(24, 24, 15, '#F4D35E', INK, 2.5) + circ(24, 24, 10, '#FBE7A0', '#E2C04A', 1.5) +
                          ''.join(path(f'M24,24 L{f(24 + 9 * math.cos(k * math.pi / 3))},{f(24 + 9 * math.sin(k * math.pi / 3))}', 'none', '#E2C04A', 1.4) for k in range(6))),
    'tea': lambda: icon(path('M12,36 C10,22 20,10 38,10 C38,26 28,36 12,36 Z', '#5E8C35', INK, 2.5) + path('M14,34 L32,16', 'none', GREEN_LIGHT, 2) +
                        path('M12,36 L8,42', 'none', INK, 2.5)),
    'soy': lambda: icon(cube(24, 22, 24, 0, random.Random(1), '#FFF8EE', '#EFE6D6', '#E2D6C2', 2.5)),
}


def main():
    root = Path(__file__).resolve().parents[2]
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'apps' / 'web' / 'public' / 'images' / 'posters'
    out.mkdir(parents=True, exist_ok=True)
    written = []
    for key, fn in DISHES.items():
        (out / f'{key}.svg').write_text(fn(), encoding='utf-8')
        written.append(key)
    for key, fn in CATEGORIES.items():
        (out / f'category-{key}.svg').write_text(fn(), encoding='utf-8')
    for key, fn in MARKETS.items():
        (out / f'{key}.svg').write_text(fn(), encoding='utf-8')
    (out / 'hero-cutlet.svg').write_text(hero_cutlet(), encoding='utf-8')
    for key, fn in INGREDIENT_ICONS.items():
        (out / f'ing-{key}.svg').write_text(fn(), encoding='utf-8')
    total = sum(p.stat().st_size for p in out.glob('*.svg'))
    print(f'wrote {len(written)} dishes, {len(CATEGORIES)} categories, {len(MARKETS)} market files, hero, '
          f'{len(INGREDIENT_ICONS)} icons to {out} ({total / 1024:.0f} KB)')


if __name__ == '__main__':
    main()
