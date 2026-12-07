"""Draws the feature map (a grid of feature tiles) in the glossy icon style (issue #38).

docs/media/feature-map.svg / .png  1600x900
docs/media/thumbnail.png           1500x1000 (3:2), Devpost gallery thumbnail

The atlas tile is drawn from src/shared/atlas.json, so it is the real map.
Render (macOS): python3 scripts/make-feature-map.py (needs Pillow and qlmanage)."""
import importlib.util, json, math, os

spec = importlib.util.spec_from_file_location('banner', os.path.join(os.path.dirname(__file__), 'make-banner.py'))
banner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(banner)
sky, sparkle, icon, render, mix, poly = banner.sky, banner.sparkle, banner.icon, banner.render, banner.mix, banner.poly

W, H = 1600, 900
PAD, GAP = 50, 20
COL = (W - 2 * PAD - 3 * GAP) / 4
ROWS = [190, 380, 190]
FONT = 'font-family="-apple-system, Helvetica Neue, Arial, sans-serif"'
CARD = '#0b4fa8'
SUB = '#dcefff'
ACCENT = '#ff6a2b'
HUE = {'frontpage': '#f5b700', 'gaming': '#7c5cff', 'tech': '#00a6a6', 'science': '#4c7fe6',
       'sports': '#7cb518', 'entertainment': '#e0479e', 'life': '#c08552', 'money': '#1f9d55',
       'travel': '#6b7f99', 'food': '#e8743b', 'home': '#94a84a', 'hobbies': '#a65fd6', 'nature': '#2f9e44'}
SHADES = [64, 44, 80, 34, 72, 54]


def box(col, row, cols=1):
    x = PAD + col * (COL + GAP)
    y = PAD + sum(ROWS[:row]) + row * GAP
    return x, y, COL * cols + GAP * (cols - 1), ROWS[row]


def card(x, y, w, h):
    return f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="26" fill="{CARD}" fill-opacity="0.55" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2.5" filter="url(#shadow)"/>'


def text(x, y, s, size, weight=800, fill='#ffffff', anchor='start', extra=''):
    return f'<text x="{x:.1f}" y="{y:.1f}" {FONT} font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" {extra}>{s}</text>'


def label(x, y, title, sub, size=34):
    return [text(x, y, title, size), text(x, y + 32, sub, 21, 500, SUB)]


def pin(x, y, s, shadow=True):
    """Glossy pin, tip at (x, y), s = head radius."""
    out = []
    if shadow:
        out.append(f'<ellipse cx="{x}" cy="{y}" rx="{s * 0.7}" ry="{s * 0.22}" fill="#000000" opacity="0.3"/>')
    hx, hy = x, y - s * 2.1
    d = (f'M{x} {y} C{x - s * 0.35} {y - s * 0.7} {hx - s} {hy + s * 0.75} {hx - s} {hy} '
         f'A{s} {s} 0 1 1 {hx + s} {hy} C{hx + s} {hy + s * 0.75} {x + s * 0.35} {y - s * 0.7} {x} {y} Z')
    out.append(f'<path d="{d}" fill="url(#pinG)" stroke="#9b2200" stroke-opacity="0.35" stroke-width="{s * 0.06:.1f}"/>')
    out.append(f'<circle cx="{hx}" cy="{hy}" r="{s * 0.42}" fill="#ffffff"/>')
    out.append(f'<ellipse cx="{hx - s * 0.45}" cy="{hy - s * 0.45}" rx="{s * 0.22}" ry="{s * 0.13}" fill="#ffffff" opacity="0.55" transform="rotate(-40 {hx - s * 0.45} {hy - s * 0.45})"/>')
    return out


# ---------- atlas ----------

def atlas_cells():
    a = json.load(open('src/shared/atlas.json'))
    cells = []
    for part in a['cells'].split(','):
        n, v = part.split(':') if ':' in part else ('1', part)
        cells += [int(v)] * int(n)
    return a, cells


def atlas(x0, y0, w, h):
    a, cells = atlas_cells()
    r = 6
    hw, qh = math.sqrt(3) * r / 2, r / 2
    cols = math.ceil(1000 / (2 * hw)) + 1
    corners = [(0, -2), (1, -1), (1, 1), (0, 2), (-1, 1), (-1, -1)]
    even = [(0, -1), (1, 0), (0, 1), (-1, 1), (-1, 0), (-1, -1)]
    odd = [(1, -1), (1, 0), (1, 1), (0, 1), (-1, 0), (0, -1)]
    land = [i for i, v in enumerate(cells) if v >= 0]

    def centre(i):
        rr, c = divmod(i, cols)
        return (2 * c + (rr & 1)) * hw, 3 * rr * qh

    xs = [centre(i)[0] for i in land]
    ys = [centre(i)[1] for i in land]
    bx0, bx1, by0, by1 = min(xs) - 8, max(xs) + 8, min(ys) - 8, max(ys) + 8
    k = min(w / (bx1 - bx0), h / (by1 - by0))
    ox = x0 + (w - (bx1 - bx0) * k) / 2 - bx0 * k
    oy = y0 + (h - (by1 - by0) * k) / 2 - by0 * k

    def fill(v):
        s = a['subs'][v]
        t = SHADES[s['shade'] % len(SHADES)] / 100
        return mix(HUE[s['region']], 1 - t)

    out = [f'<g transform="translate({ox:.2f} {oy:.2f}) scale({k:.4f})">']
    for i in land:
        cx, cy = centre(i)
        pts = [(cx + dx * hw, cy + dy * qh) for dx, dy in corners]
        f = fill(cells[i])
        out.append(f'<path d="{poly(pts)}" fill="{f}" stroke="{f}" stroke-width="1.6"/>')
    seg = []
    for i in land:
        rr, c = divmod(i, cols)
        cx, cy = centre(i)
        for e, (dc, dr) in enumerate(odd if rr & 1 else even):
            nc, nr = c + dc, rr + dr
            j = nr * cols + nc
            nv = cells[j] if 0 <= nc < cols and 0 <= j < len(cells) else -1
            if nv == cells[i] or (nv >= 0 and j < i):
                continue
            (ax, ay), (bx, by) = corners[e], corners[(e + 1) % 6]
            seg.append(f'M{cx + ax * hw:.1f} {cy + ay * qh:.1f}L{cx + bx * hw:.1f} {cy + by * qh:.1f}')
    out.append(f'<path d="{"".join(seg)}" stroke="#ffffff" stroke-width="1.6" fill="none" stroke-linecap="round"/>')
    out.append('</g>')
    return out, (ox, oy, k)


# ---------- tiles ----------

def build():
    b = []
    # page: the same glossy sky as the icon, banners and thumbnail
    b += sky(W, H, W / 2, H / 2)

    # Tiles follow Devpost's judging criteria and "stand out" list:
    # Daily Content, Delightful UX, Reddit-y, re-engagement (result card, comments, flair, streaks).
    # Small tiles: picture on top (y+22..y+82), title and one line below.

    # 1 fresh every day (Daily Content)
    x, y, w, h = box(0, 0)
    b.append(card(x, y, w, h))
    cx, cy = x + 28, y + 22
    b.append(f'<rect x="{cx}" y="{cy}" width="96" height="62" rx="10" fill="#ffffff"/>')
    b.append(f'<path d="M{cx} {cy + 18} V{cy + 10} a10 10 0 0 1 10 -10 h76 a10 10 0 0 1 10 10 v8 Z" fill="{ACCENT}"/>')
    b.append(text(cx + 48, cy + 50, '00:00', 24, 800, '#0b3d80', 'middle'))
    b.append(text(cx + 112, cy + 48, 'UTC', 20, 700, '#ffffff'))
    b += label(x + 28, y + 122, 'Fresh every day', 'Yesterday\'s real top posts')

    # 2 pin, don't pick (Delightful UX, not trivia)
    x, y, w, h = box(1, 0)
    b.append(card(x, y, w, h))
    for hx, hy, c in ((x + 52, y + 70, '#7cb518'), (x + 98, y + 70, '#00a6a6'), (x + 75, y + 58, '#7c5cff')):
        b.append(f'<path d="{poly(banner.hexpts(hx, hy, 23))}" fill="{mix(c, 0.3)}" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2"/>')
    b += pin(x + 75, y + 64, 14)
    for i, o in enumerate(('A', 'B', 'C')):
        bx = x + 150 + i * 48
        b.append(f'<rect x="{bx}" y="{y + 34}" width="38" height="38" rx="9" fill="#ffffff" fill-opacity="0.15" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2"/>')
        b.append(text(bx + 19, y + 61, o, 20, 800, '#ffffff', 'middle', 'opacity="0.6"'))
    b.append(f'<path d="M{x + 146} {y + 76} L{x + 290} {y + 30}" stroke="{ACCENT}" stroke-width="5" stroke-linecap="round"/>')
    b += label(x + 28, y + 122, 'Pin, don\'t pick', 'Drop it anywhere on the map')

    # 3 the crowd reveal (Reddit-y: collective)
    x, y, w, h = box(2, 0)
    b.append(card(x, y, w, h))
    hx, hy = x + 210, y + 62
    for dx, dy, r in ((0, 0, 30), (-30, 8, 22), (26, 10, 20), (8, -16, 16), (-60, 2, 14)):
        b.append(f'<circle cx="{hx + dx}" cy="{hy + dy}" r="{r}" fill="url(#heat)"/>')
    b.append(f'<path d="M{x + 40} {y + 66} Q{x + 120} {y + 10} {hx} {hy}" stroke="#ffffff" stroke-width="3" stroke-dasharray="6 6" fill="none"/>')
    b.append(f'<circle cx="{x + 40}" cy="{y + 66}" r="8" fill="#ffffff"/>')
    b += pin(hx, hy, 13, shadow=False)
    b += label(x + 28, y + 122, 'The crowd reveal', 'See where everyone pinned')

    # 4 daily ranking (same 5 posts for everyone)
    x, y, w, h = box(3, 0)
    b.append(card(x, y, w, h))
    for i, (hh, c) in enumerate(((44, '#ffffff'), (60, '#f5b700'), (32, '#ffffff'))):
        bx = x + 28 + i * 50
        b.append(f'<rect x="{bx}" y="{y + 84 - hh}" width="42" height="{hh}" rx="8" fill="{c}" fill-opacity="{1 if i == 1 else 0.3}"/>')
        b.append(text(bx + 21, y + 84 - hh + 26, ('2', '1', '3')[i], 20, 800, '#0b3d80' if i == 1 else '#ffffff', 'middle'))
    b += label(x + 28, y + 122, 'Daily ranking', 'Same 5 posts, everyone ranked')

    # 5 atlas (tall)
    x, y, w, h = box(0, 1)
    b.append(card(x, y, w, h))
    b.append(f'<rect x="{x + 16}" y="{y + 16}" width="{w - 32}" height="{h - 130}" rx="16" fill="#cde4f4"/>')
    m, (ox, oy, k) = atlas(x + 24, y + 24, w - 48, h - 146)
    b += m
    b += pin(ox + 598 * k, oy + 333 * k, 14)
    b += label(x + 28, y + h - 66, '138 communities', 'Sized by real subscriber counts')

    # 6 hero
    x, y, w, h = box(1, 1, 2)
    b.append(f'<clipPath id="hero"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="26"/></clipPath>')
    b.append(f'<g clip-path="url(#hero)"><g transform="translate({x} {y})">')
    b += sky(w, h, w / 2, h * 0.35)
    b.append('</g></g>')
    b.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="26" fill="none" stroke="#ffffff" stroke-width="6"/>')
    b += [sparkle(x + 90, y + 80, 22), sparkle(x + w - 110, y + 70, 28), sparkle(x + w - 170, y + 150, 14, 0.85), sparkle(x + 160, y + 170, 12, 0.8)]
    b.append(icon(x + w / 2 - 85, y + 34, 170, 'assets/icon.png'))
    b.append(text(x + w / 2, y + 296, 'r/wheredaily', 96, anchor='middle', fill='#0b3d80', extra='opacity="0.35" transform="translate(0 6)"'))
    b.append(text(x + w / 2, y + 296, 'r/wheredaily', 96, anchor='middle'))
    b.append(text(x + w / 2, y + 344, 'Read a real post. Pin where it was posted.', 30, 600, anchor='middle'))

    # 7 result card (clear end state)
    x, y, w, h = box(3, 1)
    b.append(card(x, y, w, h))
    b += label(x + 28, y + 62, 'One result card', 'Score, rank today, streak')
    mx, my, mw = x + 28, y + 118, w - 56
    b.append(f'<rect x="{mx}" y="{my}" width="{mw}" height="236" rx="18" fill="#ffffff"/>')
    for i, c in enumerate(('#2f9e44', '#2f9e44', '#f5b700', '#2f9e44', '#e5484d')):
        b.append(f'<rect x="{mx + 22 + i * 46}" y="{my + 22}" width="36" height="36" rx="8" fill="{c}"/>')
    for i, ln in enumerate((200, 150)):
        b.append(f'<rect x="{mx + 22}" y="{my + 76 + i * 20}" width="{ln}" height="9" rx="4.5" fill="#d3deec"/>')
    b.append(f'<rect x="{mx + 22}" y="{my + 126}" width="{mw - 44}" height="42" rx="21" fill="{ACCENT}"/>')
    b.append(text(mx + mw / 2, my + 154, 'Comment my result', 20, 700, '#ffffff', 'middle'))
    b.append(f'<rect x="{mx + 22}" y="{my + 178}" width="{mw - 44}" height="42" rx="21" fill="none" stroke="#0b4fa8" stroke-width="2.5"/>')
    b.append(text(mx + mw / 2, my + 206, 'Join r/Cooking', 20, 700, '#0b4fa8', 'middle'))

    def line_icon(x, y, d):
        return f'<path d="{d}" fill="none" stroke="{ACCENT}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" transform="translate({x} {y})"/>'

    # 8 streak flair (flair + streaks)
    x, y, w, h = box(0, 2)
    b.append(card(x, y, w, h))
    b.append(f'<rect x="{x + 28}" y="{y + 30}" width="250" height="40" rx="20" fill="{ACCENT}"/>')
    b.append(text(x + 46, y + 57, '🔥 7-day streak', 21, 700))
    b += label(x + 28, y + 122, 'Streak flair', 'Next to your name on Reddit')

    # 9 close counts (distance scoring, not right/wrong)
    x, y, w, h = box(1, 2)
    b.append(card(x, y, w, h))
    tx, ty = x + 62, y + 52
    for rr, o in ((32, 0.2), (21, 0.35), (10, 0.6)):
        b.append(f'<circle cx="{tx}" cy="{ty}" r="{rr}" fill="#ffffff" fill-opacity="{o}" stroke="#ffffff" stroke-opacity="0.6" stroke-width="2"/>')
    b.append(f'<circle cx="{tx}" cy="{ty}" r="5" fill="{ACCENT}"/>')
    b.append(text(x + 112, y + 66, '5,000', 38, 800))
    b += label(x + 28, y + 122, 'Close counts', 'Points by distance')

    # 10 discover communities (Reddit-y)
    x, y, w, h = box(2, 2)
    b.append(card(x, y, w, h))
    b.append(f'<rect x="{x + 28}" y="{y + 30}" width="214" height="40" rx="20" fill="#ffffff"/>')
    b.append(text(x + 135, y + 57, '+ Join community', 20, 700, '#0b4fa8', 'middle'))
    b += label(x + 28, y + 122, 'Find new subs', 'Join the one you just found')

    # 11 posts itself (Daily Content, zero mod work)
    x, y, w, h = box(3, 2)
    b.append(card(x, y, w, h))
    cx, cy = x + 58, y + 52
    b.append(f'<circle cx="{cx}" cy="{cy}" r="26" fill="none" stroke="{ACCENT}" stroke-width="3.5"/>')
    b.append(f'<path d="M{cx} {cy - 15} V{cy} L{cx + 11} {cy + 8}" stroke="{ACCENT}" stroke-width="3.5" fill="none" stroke-linecap="round"/>')
    b.append(text(x + 100, y + 61, 'auto-post', 22, 700, '#ffffff', 'start', 'opacity="0.9"'))
    b += label(x + 28, y + 122, 'Posts itself', 'New game daily, no mod work')

    extra = ('<linearGradient id="page" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a2552"/><stop offset="1" stop-color="#061733"/></linearGradient>'
             '<radialGradient id="heat"><stop offset="0" stop-color="#ffd23f" stop-opacity="0.95"/><stop offset="0.5" stop-color="#ff6a2b" stop-opacity="0.6"/><stop offset="1" stop-color="#ff4500" stop-opacity="0"/></radialGradient>'
             '<linearGradient id="pinG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a4c"/><stop offset="0.6" stop-color="#ff4500"/><stop offset="1" stop-color="#c83200"/></linearGradient>')
    s = banner.svg(W, H, b)
    return s.replace('</defs>', extra + '</defs>', 1)


def thumbnail():
    w, h = 1500, 1000
    b = sky(w, h, w / 2, h * 0.32)
    b += banner.tiles([90 + i * 165 for i in range(9)], 880, 98, 30)
    b += [sparkle(250, 170, 40), sparkle(1250, 150, 46), sparkle(1150, 330, 22, 0.85), sparkle(360, 380, 18, 0.8), sparkle(1340, 560, 16, 0.8)]
    b.append(icon(w / 2 - 190, 70, 380, 'assets/icon.png'))
    b.append(text(w / 2, 650, 'r/wheredaily', 168, anchor='middle', fill='#0b3d80', extra='opacity="0.35" transform="translate(0 9)"'))
    b.append(text(w / 2, 650, 'r/wheredaily', 168, anchor='middle'))
    b.append(text(w / 2, 740, 'Read a real post. Pin where it was posted.', 54, 700, anchor='middle', fill='#0b3d80', extra='opacity="0.3" transform="translate(0 4)"'))
    b.append(text(w / 2, 740, 'Read a real post. Pin where it was posted.', 54, 700, anchor='middle'))
    return w, h, banner.svg(w, h, b)


if __name__ == '__main__':
    os.makedirs('docs/media', exist_ok=True)
    s = build()
    open('docs/media/feature-map.svg', 'w').write(s)
    render(s, W, H, 'docs/media/feature-map.png', colors=None)  # full colour: the map and squares need exact hues
    w, h, s = thumbnail()
    render(s, w, h, 'docs/media/thumbnail.png', colors=None)
