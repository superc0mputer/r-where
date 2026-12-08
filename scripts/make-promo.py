"""Draws the developer.reddit.com app listing assets in the glossy icon style.

docs/media/promo/featuring.mp4   1500x1000 (3:2), 14 s, 30 fps, H.264, under 3 MB
docs/media/promo/fallback.png    1500x1000, the video's first frame (= docs/media/thumbnail.png)
docs/media/promo/tile.png        560x256 tile image
docs/media/promo/icon.png        1024 px promotional icon (= assets/icon.png)
docs/media/promo/devpost.gif     the same video as a looping GIF for the Devpost gallery

The video: title card, 1 read yesterday's post, 2 pin where it was posted (the
game's own map), 3 the result screen, back to the title card so it loops. Scenes
2 and 3 are captures of the real game made by scripts/capture-promo.ts. The post
card shows placeholder lines, never clue text (fake clues stay out of promo media).
No flashes: scenes cross-fade, the rays turn 15 degrees in 14 s.

Run after make-icon.py and make-feature-map.py, and with fresh captures:
  make preview  (in another terminal)
  ./node_modules/.bin/tsx scripts/capture-promo.ts
  python3 scripts/make-promo.py
Needs macOS (qlmanage, swiftc) and Pillow."""
import base64, importlib.util, json, math, os, shutil, subprocess, sys, tempfile
from multiprocessing import Pool

from PIL import Image

HERE = os.path.dirname(__file__)


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


banner = load('banner', 'make-banner.py')
fmap = load('fmap', 'make-feature-map.py')
sparkle, icon, render, poly, text = banner.sparkle, banner.icon, banner.render, banner.poly, fmap.text

W, H, FPS, SECONDS = 1500, 1000, 30, 14
OUT = 'docs/media/promo'
CAP = f'{OUT}/capture'
NAVY, INK, MUTED, BORDER = '#0b3d80', '#0b2545', '#4a6788', '#cfe3f5'
DEFS = ('<radialGradient id="ava" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ff8a4c"/>'
        '<stop offset="0.6" stop-color="#ff4500"/><stop offset="1" stop-color="#c83200"/></radialGradient>'
        # the game's own pin gradient for "your pin" (--pin-1..3)
        '<linearGradient id="pin-blue" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#6cb8ff"/>'
        '<stop offset="0.55" stop-color="#1360c4"/><stop offset="1" stop-color="#0b3d80"/></linearGradient>')

# map card (scene 2): the capture scaled to 1200 wide
MX, MW = 150, 1200


def ease(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def ramp(t, a, b):
    return ease((t - a) / (b - a))


def window(t, a, b, c, d):
    """0 before a, fades in a..b, 1 until c, fades out c..d."""
    return min(ramp(t, a, b), 1 - ramp(t, c, d))


def back_out(t):
    """Ease out with a small overshoot, like the game's pin drop."""
    t = min(max(t, 0.0), 1.0)
    s = 1.4
    t -= 1
    return t * t * ((s + 1) * t + s) + 1


def svg(body):
    s = banner.svg(W, H, body)
    return s.replace('</defs>', DEFS + '</defs>', 1)


STILL = False  # True for the GIF: rays and sparkles hold still, so frames repeat and the GIF stays small


def sky(t):
    """The icon's radial sky; rays turn 15 degrees over the whole loop (24-fold, so the loop is seamless)."""
    cx, cy = W / 2, H * 0.36
    rot = 0 if STILL else 15 * t / SECONDS
    out = [f'<rect width="{W}" height="{H}" fill="url(#bg)"/>']
    L = 3 * W
    for i in range(24):
        a0, a1 = math.radians(i * 15 + rot), math.radians(i * 15 + 7.5 + rot)
        out.append(f'<path d="{poly([(cx, cy), (cx + L * math.cos(a0), cy + L * math.sin(a0)), (cx + L * math.cos(a1), cy + L * math.sin(a1))])}" fill="#ffffff" opacity="0.07"/>')
    return out


def twinkle(t, x, y, r, phase):
    k = 1.0 if STILL else 0.85 + 0.15 * math.sin(2 * math.pi * (t / 3.5 + phase))  # gentle, 3.5 s period
    return sparkle(x, y, r * k, 0.75 + 0.25 * k)


def headline(s, y, size=76, x=W / 2, anchor='middle'):
    return [text(x, y, s, size, anchor=anchor, fill=NAVY, extra='opacity="0.4" transform="translate(0 6)"'),
            text(x, y, s, size, anchor=anchor)]


def group(body, opacity, dx=0, dy=0):
    if opacity <= 0.001:
        return []
    return [f'<g opacity="{opacity:.3f}" transform="translate({dx:.1f} {dy:.1f})">'] + body + ['</g>']


def image(path):
    return 'data:image/png;base64,' + base64.b64encode(open(path, 'rb').read()).decode()


# ---------- scenes ----------

def title(t):
    """The Devpost thumbnail, so the first frame says what the game is."""
    b = banner.tiles([90 + i * 165 for i in range(9)], 880, 98, 30)
    b += [twinkle(t, 250, 170, 40, 0), twinkle(t, 1250, 150, 46, 0.3), twinkle(t, 1150, 330, 22, 0.6),
          twinkle(t, 360, 380, 18, 0.8), twinkle(t, 1340, 560, 16, 0.45)]
    b.append(icon(W / 2 - 190, 70, 380, 'assets/icon.png'))
    b.append(text(W / 2, 650, 'r/wheredaily', 168, anchor='middle', fill=NAVY, extra='opacity="0.35" transform="translate(0 9)"'))
    b.append(text(W / 2, 650, 'r/wheredaily', 168, anchor='middle'))
    b.append(text(W / 2, 740, 'Read a real post. Pin where it was posted.', 54, 700, anchor='middle', fill=NAVY, extra='opacity="0.3" transform="translate(0 4)"'))
    b.append(text(W / 2, 740, 'Read a real post. Pin where it was posted.', 54, 700, anchor='middle'))
    return b


def post(t, t0):
    """Yesterday's post: placeholder lines appear one by one; the subreddit is the question."""
    x, y, w, h = 250, 270, 1000, 520
    b = headline('1. Read yesterday’s post', 160)
    b.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="40" fill="#ffffff" filter="url(#shadow)"/>')
    b.append(f'<circle cx="{x + 90}" cy="{y + 90}" r="44" fill="url(#ava)"/>')
    b.append(f'<circle cx="{x + 90}" cy="{y + 90}" r="17" fill="#ffffff"/>')
    b.append(text(x + 160, y + 106, 'r/', 46, 800, INK))
    b.append(f'<rect x="{x + 208}" y="{y + 60}" width="150" height="60" rx="30" fill="#fff6c2" stroke="#f5b700" stroke-width="3"/>')
    b.append(text(x + 283, y + 105, '???', 40, 800, '#6b4a00', 'middle'))
    b.append(text(x + w - 60, y + 104, 'posted yesterday', 30, 600, MUTED, 'end'))
    bars = [(INK, 34, 760), (INK, 34, 520), (BORDER, 24, 860), (BORDER, 24, 820), (BORDER, 24, 880), (BORDER, 24, 600)]
    yy = y + 190
    for i, (c, bh, bw) in enumerate(bars):
        k = ramp(t, t0 + 0.5 + i * 0.18, t0 + 0.9 + i * 0.18)
        if k > 0:
            b.append(f'<rect x="{x + 70}" y="{yy}" width="{bw * k:.1f}" height="{bh}" rx="{bh / 2}" fill="{c}" opacity="{0.9 if c == INK else 1}"/>')
        yy += bh + (30 if i == 1 else 22)
    return b


class Map:
    """The game's map (capture-promo.ts): before the pin, and after (pin plus the country's outline)."""

    def __init__(self):
        meta = json.load(open(f'{CAP}/map.json'))
        iw, ih = Image.open(f'{CAP}/map.png').size
        self.k = MW / iw                      # video px per capture px
        self.h = ih * self.k
        self.y = 250 + (H - 250 - 40 - self.h) / 2
        self.css = self.k * iw / meta['width']  # video px per CSS px: the pin's size unit
        self.tip = (MX + meta['pin']['x'] * self.css, self.y + meta['pin']['y'] * self.css)
        self.bare, self.pinned = image(f'{CAP}/map.png'), image(f'{CAP}/map-pinned.png')


def game_pin(x, y, u, k):
    """src/client/components/Pin.tsx, 'you' tone; k is the drop (0 above, 1 landed)."""
    out = [f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{7 * u:.1f}" ry="{2.5 * u:.1f}" fill="{NAVY}" opacity="{0.3 * min(1, k):.2f}"/>']
    dy = -120 * (1 - k)
    yy = y + dy
    out.append(f'<path d="M{x:.1f} {yy:.1f}l{-9 * u:.1f} {-15 * u:.1f}a{10.5 * u:.1f} {10.5 * u:.1f} 0 1 1 {18 * u:.1f} 0z" fill="url(#pin-blue)" stroke="#ffffff" stroke-width="{1.5 * u:.1f}"/>')
    out.append(f'<ellipse cx="{x - 4 * u:.1f}" cy="{yy - 26 * u:.1f}" rx="{3.5 * u:.1f}" ry="{2.2 * u:.1f}" fill="#ffffff" opacity="0.45"/>')
    out.append(f'<circle cx="{x:.1f}" cy="{yy - 21 * u:.1f}" r="{3.5 * u:.1f}" fill="#ffffff"/>')
    return out


def map_scene(t, t0, m):
    b = headline('2. Pin where it was posted', 160)
    b.append(f'<rect x="{MX}" y="{m.y:.1f}" width="{MW}" height="{m.h:.1f}" rx="{20 * m.css:.1f}" fill="#ffffff" filter="url(#shadow)"/>')
    b.append(f'<image x="{MX}" y="{m.y:.1f}" width="{MW}" height="{m.h:.1f}" href="{m.bare}"/>')
    land = t0 + 1.6
    # at landing, cross-fade to the game's own pinned map (the country outlines itself)
    swap = ramp(t, land, land + 0.3)
    if swap > 0:
        b.append(f'<image x="{MX}" y="{m.y:.1f}" width="{MW}" height="{m.h:.1f}" href="{m.pinned}" opacity="{swap:.3f}"/>')
    p = (t - (land - 0.7)) / 0.7
    if p > 0 and swap < 1:
        b += group(game_pin(*m.tip, m.css, back_out(p)), min(1, p * 3) * (1 - swap))
    return b


class Result:
    def __init__(self):
        iw, ih = Image.open(f'{CAP}/result.png').size
        self.h = 790
        self.w = iw * self.h / ih
        self.data = image(f'{CAP}/result.png')


def result_scene(t, t0, r):
    """The real result screen as a phone, headline on the left."""
    b = headline('3. See your', 430, 78, 120, 'start') + headline('result', 530, 78, 120, 'start')
    b.append(text(124, 610, 'Score, rank and streak,', 38, 600, '#ffffff', 'start', 'opacity="0.95"'))
    b.append(text(124, 660, 'then comment it in the thread', 38, 600, '#ffffff', 'start', 'opacity="0.95"'))
    pad = 16
    x, y = 1010 - r.w / 2, (H - r.h) / 2
    b.append(f'<rect x="{x - pad:.1f}" y="{y - pad:.1f}" width="{r.w + 2 * pad:.1f}" height="{r.h + 2 * pad:.1f}" rx="58" fill="#ffffff" filter="url(#shadow)"/>')
    b.append(f'<clipPath id="phone"><rect x="{x:.1f}" y="{y:.1f}" width="{r.w:.1f}" height="{r.h:.1f}" rx="44"/></clipPath>')
    b.append(f'<image x="{x:.1f}" y="{y:.1f}" width="{r.w:.1f}" height="{r.h:.1f}" clip-path="url(#phone)" href="{r.data}"/>')
    b += [twinkle(t, 640, 250, 30, 0.2), twinkle(t, 160, 820, 22, 0.7), twinkle(t, 1400, 140, 26, 0.5)]
    return b


# ---------- frames ----------

T_POST, T_MAP, T_RESULT = 2.8, 5.8, 9.0


def frame(i, m, r):
    t = i / FPS
    b = sky(t)
    b += group(title(t), window(t, -1, 0, 2.6, 3.2) + ramp(t, 12.0, 12.8))
    b += group(post(t, T_POST), window(t, T_POST, T_POST + 0.6, 5.6, 6.2), dy=50 * (1 - ramp(t, T_POST, T_POST + 0.8)))
    b += group(map_scene(t, T_MAP, m), window(t, T_MAP, T_MAP + 0.6, 8.8, 9.4), dy=50 * (1 - ramp(t, T_MAP, T_MAP + 0.8)))
    b += group(result_scene(t, T_RESULT, r), window(t, T_RESULT, T_RESULT + 0.6, 11.8, 12.4), dy=50 * (1 - ramp(t, T_RESULT, T_RESULT + 0.8)))
    return svg(b)


def render_frame(args):
    global STILL
    i, m, r, d, STILL = args  # workers are spawned fresh, so the switch travels with each job
    render(frame(i, m, r), W, H, os.path.join(d, f'f{i:04d}.png'), colors=None)
    return i


def tile():
    """560x256: icon on the left over the light centre, wordmark on the darker sky (white on #1f80e0+ is about 4:1)."""
    w, h = 560, 256
    b = banner.sky(w, h, 120, 110)
    b += banner.tiles([300 + i * 62 for i in range(5)], 222, 36, 11)
    b.append(icon(30, 38, 180, 'assets/icon.png'))
    b.append(text(232, 146, 'r/wheredaily', 50, anchor='start', fill=NAVY, extra='opacity="0.4" transform="translate(0 4)"'))
    b.append(text(232, 146, 'r/wheredaily', 50, anchor='start'))
    b += [sparkle(520, 40, 14), sparkle(470, 90, 8, 0.85), sparkle(215, 30, 9, 0.85)]
    return banner.svg(w, h, b)


def encode(frames_dir, out):
    swift = os.path.join(HERE, 'encode-mp4.swift')
    with tempfile.TemporaryDirectory() as d:
        exe = os.path.join(d, 'encode')
        subprocess.run(['swiftc', '-O', swift, '-o', exe], check=True)
        subprocess.run([exe, frames_dir, out, str(FPS), '1150000'], check=True)


GIF_W, GIF_STEP = 900, 2  # 900x600, 15 fps, about 3.7 MB


def gif(frames_dir, out):
    """The video as a looping GIF from the still-sky frames.

    One shared 256-colour octree palette, no dithering: per-frame palettes or
    dithering change most pixels every frame and more than double the size;
    median cut shifts the tile and pin hues, max coverage bands the sky."""
    names = sorted(f for f in os.listdir(frames_dir) if f.endswith('.png'))
    size = (GIF_W, GIF_W * H // W)
    ims = [Image.open(os.path.join(frames_dir, f)).convert('RGB').resize(size, Image.LANCZOS) for f in names]
    # palette from a grid of every 7th frame, so every scene gets its colours
    small = [im.resize((300, 200)) for im in ims[::7]]
    grid = Image.new('RGB', (300 * 6, 200 * ((len(small) + 5) // 6)))
    for k, im in enumerate(small):
        grid.paste(im, ((k % 6) * 300, (k // 6) * 200))
    pal = grid.quantize(colors=256, method=Image.Quantize.FASTOCTREE)
    q = [im.quantize(palette=pal, dither=Image.Dither.NONE) for im in ims]
    # GIF delays are in 1/100 s: alternate 6 and 7 to average 1/15 s
    ms = [60 if k % 3 == 0 else 70 for k in range(len(q))]
    q[0].save(out, save_all=True, append_images=q[1:], duration=ms, loop=0, optimize=True, disposal=1)


if __name__ == '__main__':
    if sys.argv[1:2] == ['--gif-frames']:  # render only the GIF's still-sky frames: --gif-frames <dir>
        m, r = Map(), Result()
        os.makedirs(sys.argv[2], exist_ok=True)
        with Pool(8) as pool:
            list(pool.imap_unordered(render_frame, [(i, m, r, sys.argv[2], True) for i in range(0, FPS * SECONDS, GIF_STEP)]))
        sys.exit()
    if sys.argv[1:2] == ['--gif']:  # rebuild only the GIF from kept frames: --gif <frames-dir>
        gif(sys.argv[2], f'{OUT}/devpost.gif')
        print('devpost.gif', os.path.getsize(f'{OUT}/devpost.gif'), 'bytes')
        sys.exit()
    os.makedirs(OUT, exist_ok=True)
    render(tile(), 560, 256, f'{OUT}/tile.png', colors=None)
    shutil.copy('assets/icon.png', f'{OUT}/icon.png')
    m, r = Map(), Result()
    n = FPS * SECONDS
    only = sys.argv[1:]  # optional frame numbers, for a quick look
    frames = tempfile.mkdtemp(prefix='promo-')
    todo = [int(x) for x in only] if only else range(n)
    with Pool(8) as pool:
        for k, _ in enumerate(pool.imap_unordered(render_frame, [(i, m, r, frames, False) for i in todo])):
            if k % 60 == 0:
                print(f'{k}/{len(todo)} frames', flush=True)
    if only:
        print(frames)
        sys.exit()
    shutil.copy(os.path.join(frames, 'f0000.png'), f'{OUT}/fallback.png')
    encode(frames, f'{OUT}/featuring.mp4')
    shutil.rmtree(frames)
    # The GIF: every GIF_STEP-th frame again, with a still sky.
    gif_frames = tempfile.mkdtemp(prefix='promo-gif-')
    with Pool(8) as pool:
        list(pool.imap_unordered(render_frame, [(i, m, r, gif_frames, True) for i in range(0, n, GIF_STEP)]))
    gif(gif_frames, f'{OUT}/devpost.gif')
    if os.environ.get('KEEP_FRAMES'):
        print('GIF frames kept in', gif_frames)
    else:
        shutil.rmtree(gif_frames)
    for f in sorted(os.listdir(OUT)):
        p = os.path.join(OUT, f)
        if os.path.isfile(p):
            print(f, os.path.getsize(p), 'bytes')
