"""Shared drawing kit for the Taichung Night Bites poster art (stdlib only).

Style: 3px espresso outline with round joins, flat fills, one shade crescent
(bottom right) and one highlight crescent (top left) cut from the silhouette,
light from the top left, texture from small specks, soft ground shadow.
Every function returns an SVG fragment string; ids must be unique per file.
"""
import math
import random

INK = '#2B221C'
CREAM = '#FFF8EE'
PAPER = '#FBF3E8'
CHILI = '#963926'
AMBER = '#D9A04C'
GREEN = '#6A9A3E'
GREEN_LIGHT = '#A9CB79'


def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def smooth(pts, closed=True):
    """Catmull-Rom through pts -> cubic Bezier path data."""
    n = len(pts)
    out = [f'M{f(pts[0][0])},{f(pts[0][1])}']
    last = n if closed else n - 1
    for i in range(last):
        p0 = pts[(i - 1) % n] if (closed or i > 0) else pts[i]
        p1, p2 = pts[i], pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if (closed or i + 2 < n) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out.append(f'C{f(c1[0])},{f(c1[1])} {f(c2[0])},{f(c2[1])} {f(p2[0])},{f(p2[1])}')
    return ' '.join(out) + (' Z' if closed else '')


def blob(cx, cy, rx, ry, rot=0.0, harm=(), spikes=(), n=72, seed=1):
    """Organic closed outline: an ellipse whose radius wobbles with seeded harmonics."""
    rnd = random.Random(seed)
    phases = [rnd.uniform(0, 2 * math.pi) for _ in harm]
    a = math.radians(rot)
    pts = []
    for k in range(n):
        t = 2 * math.pi * k / n
        r = 1.0 + sum(amp * math.sin(fr * t + ph) for (fr, amp), ph in zip(harm, phases))
        for ang, amp, w in spikes:
            d = math.atan2(math.sin(t - ang), math.cos(t - ang))
            r += amp * math.exp(-(d / w) ** 2)
        x, y = rx * r * math.cos(t), ry * r * math.sin(t)
        pts.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
    return pts


def inside(pt, poly):
    x, y = pt
    hit = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def stipple(poly, count, colors, rmin, rmax, seed):
    """Small specks inside poly (texture by repetition, never a filter)."""
    rnd = random.Random(seed)
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    out, tries = [], 0
    while len(out) < count and tries < count * 40:
        tries += 1
        p = (rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys)))
        if not inside(p, poly):
            continue
        r = rnd.uniform(rmin, rmax)
        out.append(f'<ellipse cx="{f(p[0])}" cy="{f(p[1])}" rx="{f(r)}" ry="{f(r * rnd.uniform(0.6, 1))}" '
                   f'transform="rotate({rnd.randint(0, 179)} {f(p[0])} {f(p[1])})" fill="{rnd.choice(colors)}"/>')
    return ''.join(out)


def shaded(uid, d, base, shade, light, shift=(8, 9), lshift=(7, 8), sw=3):
    """Silhouette fill + shade crescent (bottom right) + highlight crescent (top left) + outline.
    Fills sit 1px off the outline, like a hand-pulled screen print."""
    sx, sy = shift
    lx, ly = lshift
    return (
        f'<defs><path id="{uid}" d="{d}"/>'
        f'<mask id="{uid}-s"><rect x="-50" y="-50" width="600" height="600" fill="#fff"/>'
        f'<use href="#{uid}" transform="translate({-sx},{-sy})" fill="#000"/></mask>'
        f'<mask id="{uid}-l"><rect x="-50" y="-50" width="600" height="600" fill="#fff"/>'
        f'<use href="#{uid}" transform="translate({lx},{ly})" fill="#000"/></mask></defs>'
        f'<g transform="translate(1,1)"><use href="#{uid}" fill="{base}"/>'
        f'<use href="#{uid}" fill="{shade}" mask="url(#{uid}-s)"/>'
        f'<use href="#{uid}" fill="{light}" mask="url(#{uid}-l)"/></g>'
        f'<use href="#{uid}" fill="none" stroke="{INK}" stroke-width="{sw}" stroke-linejoin="round"/>'
    )


def path(d, fill='none', stroke=INK, sw=3, extra=''):
    s = f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"' if stroke else ''
    return f'<path d="{d}" fill="{fill}"{s}{extra}/>'


def ell(cx, cy, rx, ry, fill, stroke=INK, sw=3, extra=''):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="{fill}"{s}{extra}/>'


def circ(cx, cy, r, fill, stroke=INK, sw=2.5):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="{fill}"{s}/>'


def poly(pts):
    return 'M' + ' L'.join(f'{f(x)},{f(y)}' for x, y in pts) + ' Z'


def ground(cx=120, cy=222, rx=70, ry=7):
    return f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="{INK}" opacity="0.14"/>'


def svg(body, w=240, h=240):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{body}</svg>'


# ---------------------------------------------------------------- containers
def bowl(uid, cx=120, rim=132, rx=90, depth=70, band=CHILI, inner='#E9D7BE', body=CREAM, shade='#E9D9C3'):
    """Returns (back, front): draw the contents between them."""
    back = ell(cx, rim, rx, 13, inner)
    d = (f'M{f(cx - rx)},{f(rim)} C{f(cx - rx + 4)},{f(rim + depth * 0.72)} {f(cx - rx * 0.45)},{f(rim + depth)} {f(cx)},{f(rim + depth)} '
         f'C{f(cx + rx * 0.45)},{f(rim + depth)} {f(cx + rx - 4)},{f(rim + depth * 0.72)} {f(cx + rx)},{f(rim)} '
         f'C{f(cx + rx * 0.7)},{f(rim + 11)} {f(cx + rx * 0.35)},{f(rim + 14)} {f(cx)},{f(rim + 14)} '
         f'C{f(cx - rx * 0.35)},{f(rim + 14)} {f(cx - rx * 0.7)},{f(rim + 11)} {f(cx - rx)},{f(rim)} Z')
    foot = path(poly([(cx - 26, rim + depth - 3), (cx - 28, rim + depth + 9), (cx + 28, rim + depth + 9), (cx + 26, rim + depth - 3)]), '#E8D7C0')
    band_line = (f'<defs><clipPath id="{uid}-c"><path d="{d}"/></clipPath></defs>'
                 f'<path clip-path="url(#{uid}-c)" d="M{f(cx - rx - 6)},{f(rim + 16)} C{f(cx - rx * 0.6)},{f(rim + 30)} {f(cx + rx * 0.6)},{f(rim + 30)} {f(cx + rx + 6)},{f(rim + 16)}" '
                 f'stroke="{band}" stroke-width="7" fill="none"/>') if band else ''
    front = foot + shaded(uid, d, body, shade, '#FFFFFF', shift=(10, 8), lshift=(6, 6)) + band_line
    # re-stroke the outline above the band
    front += f'<use href="#{uid}" fill="none" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
    return back, front


def plate(uid, cx=120, cy=176, rx=98, ry=30, band=True):
    d = smooth(blob(cx, cy, rx, ry, n=48))
    out = shaded(uid, d, CREAM, '#E9DCC8', '#FFFFFF', shift=(8, 6), lshift=(6, 5))
    out += ell(cx, cy - 2, rx - 14, ry - 9, 'none', '#E6D7C2', 2.5)
    if band:
        out += ell(cx, cy, rx - 6, ry - 4, 'none', CHILI, 1.6)
    return out


def paper_cup(uid, cx=120, top=112, bottom=212, wt=116, wb=84, stripe=CHILI):
    """A striped paper snack cup. Returns the front only: draw the heap first."""
    d = poly([(cx - wt / 2, top), (cx + wt / 2, top), (cx + wb / 2, bottom), (cx - wb / 2, bottom)])
    out = f'<defs><clipPath id="{uid}-c"><path d="{d}"/></clipPath></defs>'
    out += path(d, PAPER, None)
    out += f'<g clip-path="url(#{uid}-c)">'
    for k in range(-3, 4):
        x0 = cx + k * 26
        out += path(poly([(x0 - 6, top - 4), (x0 + 6, top - 4), (cx + k * 19 + 4, bottom + 4), (cx + k * 19 - 4, bottom + 4)]), stripe, None)
    out += path(poly([(cx + wt / 2 - 22, top - 4), (cx + wt / 2 + 4, top - 4), (cx + wb / 2 + 4, bottom + 4), (cx + wb / 2 - 16, bottom + 4)]), INK, None, extra=' opacity="0.12"')
    out += '</g>'
    out += path(d, 'none')
    out += path(f'M{f(cx - wt / 2 - 3)},{f(top)} L{f(cx + wt / 2 + 3)},{f(top)}', 'none', INK, 5)
    return out


def paper_boat(uid, cx=120, top=170, bottom=206, wt=170, wb=130):
    d = poly([(cx - wt / 2, top), (cx + wt / 2, top), (cx + wb / 2, bottom), (cx - wb / 2, bottom)])
    out = path(d, PAPER)
    out += path(f'M{f(cx - wt / 2 + 18)},{f(top)} L{f(cx - wb / 2 + 12)},{f(bottom)} M{f(cx + wt / 2 - 18)},{f(top)} L{f(cx + wb / 2 - 12)},{f(bottom)}', 'none', '#E6D7C2', 2.5)
    out += path(f'M{f(cx - wt / 2 + 6)},{f(top + 7)} L{f(cx + wt / 2 - 6)},{f(top + 7)}', 'none', CHILI, 2)
    return out


def drink_cup(uid, liquid, liquid_shade, foam, inside_fn=None, straw=CHILI, straw_light='#D2694B', top_fill='#F6E8D6'):
    """A sealed night-market drink cup. inside_fn() returns markup clipped to the cup."""
    cup = 'M64,62 C67,112 71,162 74,204 Q75,216 87,216 L153,216 Q165,216 166,204 C169,162 173,112 176,62 Z'
    out = ground(120, 222, 48)
    out += f'<defs><clipPath id="{uid}-cup"><path d="{cup}"/></clipPath></defs>'
    out += path(cup, '#FBF3E8', None)
    out += (f'<g clip-path="url(#{uid}-cup)" transform="translate(1,1)">'
            f'<path d="M58,86 C78,80 98,91 120,86 C142,81 160,91 184,84 L184,222 L56,222 Z" fill="{liquid}"/>'
            f'<path d="M58,76 C78,71 98,80 120,76 C142,72 160,80 184,74 L184,88 C160,94 142,84 120,89 C98,94 78,83 58,89 Z" fill="{foam}"/>'
            f'<path d="M148,90 C151,130 150,172 146,222 L184,222 L184,84 Z" fill="{liquid_shade}"/>'
            + (inside_fn() if inside_fn else '') +
            '<path d="M77,74 C79,120 81,160 84,198 L91,198 C88,160 86,120 85,74 Z" fill="#FFF8EE" opacity="0.85"/>'
            '</g>')
    if straw:
        out += path('M118,64 L134,64 L160,14 L146,8 Z', straw)
        out += '<path d="M127,62 L149,16" stroke="' + straw_light + '" stroke-width="3" stroke-linecap="round"/>'
    out += ell(120, 62, 58, 7, top_fill)
    out += ell(120, 62, 47, 4, 'none', CHILI, 1.5)
    out += path(cup, 'none')
    return out


def stick(x1, y1, x2, y2, w=6):
    return (f'<path d="M{f(x1)},{f(y1)} L{f(x2)},{f(y2)}" stroke="{INK}" stroke-width="{w + 5}" stroke-linecap="round"/>'
            f'<path d="M{f(x1)},{f(y1)} L{f(x2)},{f(y2)}" stroke="#E2BE85" stroke-width="{w}" stroke-linecap="round"/>')


def capsule(x1, y1, x2, y2, w, fill, light, marks=0, mark_color=None):
    """A rounded sausage-like shape along a line, outlined, with a highlight and grill marks."""
    a = math.atan2(y2 - y1, x2 - x1)
    nx, ny = -math.sin(a), math.cos(a)
    out = (f'<path d="M{f(x1)},{f(y1)} L{f(x2)},{f(y2)}" stroke="{INK}" stroke-width="{w + 6}" stroke-linecap="round"/>'
           f'<path d="M{f(x1)},{f(y1)} L{f(x2)},{f(y2)}" stroke="{fill}" stroke-width="{w}" stroke-linecap="round"/>'
           f'<path d="M{f(x1 - nx * w * 0.22)},{f(y1 - ny * w * 0.22)} L{f(x2 - nx * w * 0.22)},{f(y2 - ny * w * 0.22)}" '
           f'stroke="{light}" stroke-width="{f(w * 0.22)}" stroke-linecap="round"/>')
    for k in range(marks):
        t = (k + 1) / (marks + 1)
        mx, my = x1 + (x2 - x1) * t, y1 + (y2 - y1) * t
        dx, dy = math.cos(a + 0.9), math.sin(a + 0.9)
        out += (f'<path d="M{f(mx - dx * w * 0.38)},{f(my - dy * w * 0.38)} L{f(mx + dx * w * 0.38)},{f(my + dy * w * 0.38)}" '
                f'stroke="{mark_color or INK}" stroke-width="3" stroke-linecap="round"/>')
    return out


def nugget(uid, cx, cy, r, seed, base='#D9963E', shade='#B8732C', light='#F3C877'):
    pts = blob(cx, cy, r, r * 0.86, rot=seed * 17 % 180, harm=((5, 0.1), (8, 0.06), (17, 0.03)), n=40, seed=seed)
    return shaded(uid, smooth(pts), base, shade, light, shift=(4, 4), lshift=(3, 3), sw=2.4) + stipple(pts, 7, ['#A9611F', '#F7D894'], 0.7, 1.4, seed)


def leaf(cx, cy, size, rot, color=GREEN, vein=GREEN_LIGHT, seed=2):
    pts = blob(cx, cy, size, size * 0.48, rot=rot, harm=((2, 0.05),), n=24, seed=seed)
    a = math.radians(rot)
    dx, dy = math.cos(a) * size * 0.75, math.sin(a) * size * 0.75
    return (path(smooth(pts), color, INK, 2) +
            f'<path d="M{f(cx - dx)},{f(cy - dy)} L{f(cx + dx)},{f(cy + dy)}" stroke="{vein}" stroke-width="1.5" stroke-linecap="round"/>')


def scallions(cx, cy, spread, n, seed):
    rnd = random.Random(seed)
    out = ''
    for _ in range(n):
        x, y = cx + rnd.uniform(-spread, spread), cy + rnd.uniform(-spread * 0.4, spread * 0.4)
        out += ell(x, y, 3.2, 2.4, '#8DB35E', INK, 1.4, f' transform="rotate({rnd.randint(0, 180)} {f(x)} {f(y)})"')
    return out


def steam(x, y, n=3, gap=16, h=34, cls='steam'):
    out = f'<g class="{cls}" fill="none" stroke="{INK}" stroke-width="2.6" stroke-linecap="round" opacity="0.32">'
    for k in range(n):
        sx = x + (k - (n - 1) / 2) * gap
        out += f'<path d="M{f(sx)},{f(y)} C{f(sx - 7)},{f(y - h * 0.3)} {f(sx + 7)},{f(y - h * 0.6)} {f(sx)},{f(y - h)}"/>'
    return out + '</g>'


def cube(cx, cy, s, rot, rnd, top, left, right, sw=2):
    a = math.radians(rot)

    def p(x, y):
        x, y = x + rnd.uniform(-0.6, 0.6), y + rnd.uniform(-0.6, 0.6)
        return f'{f(cx + x * math.cos(a) - y * math.sin(a))},{f(cy + x * math.sin(a) + y * math.cos(a))}'
    h = s * 0.55
    t = f'M{p(-s / 2, -h / 2)} L{p(0, -h)} L{p(s / 2, -h / 2)} L{p(0, 0)} Z'
    lft = f'M{p(-s / 2, -h / 2)} L{p(0, 0)} L{p(0, s * 0.62)} L{p(-s / 2, s * 0.62 - h / 2)} Z'
    rgt = f'M{p(0, 0)} L{p(s / 2, -h / 2)} L{p(s / 2, s * 0.62 - h / 2)} L{p(0, s * 0.62)} Z'
    st = f'stroke="{INK}" stroke-width="{sw}" stroke-linejoin="round"'
    return f'<path d="{lft}" fill="{left}" {st}/><path d="{rgt}" fill="{right}" {st}/><path d="{t}" fill="{top}" {st}/>'


def pearls(xmin, xmax, ymin, ymax, count, seed, r=(6.8, 8.2), fill='#3B2317', hl='#8C6A54'):
    rnd = random.Random(seed)
    found, tries = [], 0
    while len(found) < count and tries < 4000:
        tries += 1
        rr = rnd.uniform(*r)
        x, y = rnd.uniform(xmin, xmax), rnd.uniform(ymin, ymax)
        if all((x - px) ** 2 + (y - py) ** 2 > (rr + pr - 2.5) ** 2 for px, py, pr in found):
            found.append((x, y, rr))
    found.sort(key=lambda p: p[1])
    return ''.join(circ(x, y, rr, fill, '#1E120B', 1.4) + ell(x - rr * 0.35, y - rr * 0.38, rr * 0.28, rr * 0.2, hl, None)
                   for x, y, rr in found)


def chopsticks(x1, y1, x2, y2, gap=9):
    out = ''
    for k in (0, 1):
        dy = k * gap
        out += (f'<path d="M{f(x1)},{f(y1 + dy)} L{f(x2)},{f(y2 + dy)}" stroke="{INK}" stroke-width="9" stroke-linecap="round"/>'
                f'<path d="M{f(x1)},{f(y1 + dy)} L{f(x2)},{f(y2 + dy)}" stroke="#C98A3F" stroke-width="4.5" stroke-linecap="round"/>')
    return out
