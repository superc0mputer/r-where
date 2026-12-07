"""Draws the banners in the glossy icon style (issue #38).

assets/banner.svg        1920x384, plain sky and tiles: subreddit banner and README footer
assets/reddit-banner.svg 1920x228, subreddit desktop banner with icon and name
docs/media/readme-banner.svg  1600x480, README header with the icon and the name

Render (macOS): python3 scripts/make-banner.py renders both to PNG via
qlmanage and PIL (square canvas, then cropped), quantized to stay small."""
import base64, math, os, subprocess, tempfile

from PIL import Image

HUES = ['#7cb518', '#00a6a6', '#7c5cff', '#f5b700', '#e0479e', '#4c7fe6', '#2f9e44', '#e8743b']


def mix(h, t, to=(255, 255, 255)):
    r, g, b = (int(h[i:i + 2], 16) for i in (1, 3, 5))
    return '#%02x%02x%02x' % tuple(round(c + (o - c) * t) for c, o in zip((r, g, b), to))


def poly(pts):
    return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ' Z'


def hexpts(cx, cy, r, sy=0.58):
    return [(cx + r * math.cos(math.radians(60 * i)), cy + r * math.sin(math.radians(60 * i)) * sy) for i in range(6)]


def defs(w, h):
    return f'''<defs>
<radialGradient id="bg" cx="50%" cy="40%" r="75%">
  <stop offset="0" stop-color="#7fd3ff"/><stop offset="0.55" stop-color="#2f9bf0"/><stop offset="1" stop-color="#1360c4"/>
</radialGradient>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#0b3d80" flood-opacity="0.45"/></filter>
<clipPath id="round"><rect width="1024" height="1024" rx="220"/></clipPath>
</defs>'''


def sky(w, h, cx, cy):
    out = [f'<rect width="{w}" height="{h}" fill="url(#bg)"/>']
    for i in range(24):
        a0, a1 = math.radians(i * 15), math.radians(i * 15 + 7.5)
        L = 3 * max(w, h)
        out.append(f'<path d="{poly([(cx, cy), (cx + L * math.cos(a0), cy + L * math.sin(a0)), (cx + L * math.cos(a1), cy + L * math.sin(a1))])}" fill="#ffffff" opacity="0.07"/>')
    return out


def tiles(xs, y, R, T):
    """A row of 3D hex tiles, back row first."""
    out = [f'<ellipse cx="{(xs[0] + xs[-1]) / 2}" cy="{y + T + 40}" rx="{(xs[-1] - xs[0]) / 2 + R * 1.5}" ry="{R * 0.6}" fill="#0b3d80" opacity="0.3" filter="url(#blur)"/>']
    order = sorted(range(len(xs)), key=lambda i: i % 2)  # back row (even) first
    for i in order:
        x = xs[i]
        yy = y + (R * 0.5 if i % 2 else 0)
        top = hexpts(x, yy, R - 5)
        lower = top[0:4]
        side = lower + [(px, py + T) for px, py in reversed(lower)]
        c = HUES[i % len(HUES)]
        out.append(f'<path d="{poly(side)}" fill="{mix(c, 0.35, (0, 0, 0))}"/>')
        out.append(f'<path d="{poly(top)}" fill="{mix(c, 0.35)}" stroke="#ffffff" stroke-opacity="0.7" stroke-width="4" stroke-linejoin="round"/>')
        out.append(f'<path d="{poly(hexpts(x - 6, yy - 4, (R - 5) * 0.55))}" fill="#ffffff" opacity="0.18"/>')
    return out


def sparkle(x, y, r, o=1.0):
    return f'<path d="M{x} {y - r} Q{x} {y} {x + r} {y} Q{x} {y} {x} {y + r} Q{x} {y} {x - r} {y} Q{x} {y} {x} {y - r} Z" fill="#fff6c2" opacity="{o}"/>'


def icon(x, y, size, png):
    data = base64.b64encode(open(png, 'rb').read()).decode()
    k = size / 1024
    return (f'<g transform="translate({x} {y}) scale({k:.4f})" filter="url(#shadow)">'
            f'<rect width="1024" height="1024" rx="220" fill="#ffffff"/>'
            f'<image width="1024" height="1024" clip-path="url(#round)" href="data:image/png;base64,{data}"/>'
            f'<rect x="8" y="8" width="1008" height="1008" rx="214" fill="none" stroke="#ffffff" stroke-width="16"/></g>')


def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{defs(w, h)}\n' + '\n'.join(body) + '\n</svg>\n'


def subreddit_banner():
    w, h = 1920, 384
    b = sky(w, h, w / 2, h * 0.3)
    b += tiles([140 + i * 205 for i in range(9)], 300, 120, 34)
    b += [sparkle(300, 90, 34), sparkle(1530, 70, 26, 0.9), sparkle(1250, 160, 20, 0.8), sparkle(640, 180, 18, 0.8)]
    return w, h, svg(w, h, b)


def readme_banner():
    w, h = 1600, 480
    b = sky(w, h, 330, 240)
    b += tiles([980 + i * 150 for i in range(5)], 430, 88, 26)
    b.append(icon(110, 70, 340, 'assets/icon.png'))
    b.append('<text x="520" y="235" font-family="-apple-system, Helvetica Neue, Arial, sans-serif" font-size="118" font-weight="800" fill="#0b3d80" opacity="0.35" transform="translate(0 7)">r/wheredaily</text>')
    b.append('<text x="520" y="235" font-family="-apple-system, Helvetica Neue, Arial, sans-serif" font-size="118" font-weight="800" fill="#ffffff">r/wheredaily</text>')
    b.append('<text x="524" y="305" font-family="-apple-system, Helvetica Neue, Arial, sans-serif" font-size="40" font-weight="600" fill="#ffffff" opacity="0.95">Read a real post. Pin where it was posted.</text>')
    b += [sparkle(1480, 80, 34), sparkle(1290, 150, 20, 0.85), sparkle(470, 70, 22, 0.9)]
    return w, h, svg(w, h, b)


def reddit_banner():
    """Reddit's desktop header is about 8.4:1 and crops a taller image top and
    bottom; the community avatar covers the bottom-left corner."""
    w, h = 1920, 228
    font = 'font-family="-apple-system, Helvetica Neue, Arial, sans-serif" font-weight="800"'
    b = sky(w, h, 560, 110)
    b += tiles([1420 + i * 112 for i in range(5)], 180, 66, 20)
    b.append(icon(300, 22, 184, 'assets/icon.png'))
    b.append(f'<text x="520" y="118" {font} font-size="92" fill="#0b3d80" opacity="0.35" transform="translate(0 6)">r/wheredaily</text>')
    b.append(f'<text x="520" y="118" {font} font-size="92" fill="#ffffff">r/wheredaily</text>')
    b.append(f'<text x="524" y="178" font-family="-apple-system, Helvetica Neue, Arial, sans-serif" font-weight="600" font-size="38" fill="#ffffff" opacity="0.95">Read a real post. Pin where it was posted.</text>')
    b += [sparkle(1300, 60, 22), sparkle(1830, 40, 18, 0.9), sparkle(1290, 170, 13, 0.8), sparkle(250, 50, 14, 0.8)]
    return w, h, svg(w, h, b)


def render(svg_text, w, h, out_png, colors=256):
    """qlmanage renders square thumbnails, so draw on a square canvas and crop."""
    side = max(w, h)
    sq = svg_text.replace(f'width="{w}" height="{h}" viewBox="0 0 {w} {h}"',
                          f'width="{side}" height="{side}" viewBox="0 0 {side} {side}"', 1)
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'b.svg')
        open(p, 'w').write(sq)
        subprocess.run(['qlmanage', '-t', '-s', str(side), '-o', d, p], check=True, capture_output=True)
        im = Image.open(p + '.png').convert('RGB').crop((0, 0, w, h))
        if colors:
            im = im.quantize(colors=colors, dither=Image.Dither.FLOYDSTEINBERG)
        im.save(out_png, optimize=True)


if __name__ == '__main__':
    os.makedirs('docs/media', exist_ok=True)
    w, h, s = subreddit_banner()
    open('assets/banner.svg', 'w').write(s)
    render(s, w, h, 'assets/banner.png')
    render(s, w, h, 'docs/media/readme-footer.png')
    w, h, s = reddit_banner()
    open('assets/reddit-banner.svg', 'w').write(s)
    render(s, w, h, 'assets/reddit-banner.png')
    w, h, s = readme_banner()
    open('docs/media/readme-banner.svg', 'w').write(s)
    render(s, w, h, 'docs/media/readme-banner.png')
