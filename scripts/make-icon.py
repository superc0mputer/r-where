"""Draws the app icon (issue #38): a glossy 3D orangered map pin on a hex island, mobile-game style.

docs/brand/icon.svg            source
assets/icon.png                1024 px, 256 colours (Devvit's marketingAssets.icon, limit 500 KB)
docs/brand/subreddit-icon.png  256 px community avatar

Run first: make-banner.py and make-feature-map.py read assets/icon.png.
Render needs macOS qlmanage and Pillow."""
import importlib.util, math, os

from PIL import Image
S=1024
def hexpts(cx,cy,r,sy=0.58):
    return [(cx+r*math.cos(math.radians(60*i)), cy+r*math.sin(math.radians(60*i))*sy) for i in range(6)]
def poly(pts): return 'M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+' Z'
def mix(h,t,to=(255,255,255)):
    r,g,b=(int(h[i:i+2],16) for i in (1,3,5))
    return '#%02x%02x%02x'%tuple(round(c+(o-c)*t) for c,o in zip((r,g,b),to))
defs=['''
<radialGradient id="bg" cx="50%" cy="42%" r="70%">
  <stop offset="0" stop-color="#7fd3ff"/><stop offset="0.55" stop-color="#2f9bf0"/><stop offset="1" stop-color="#1360c4"/>
</radialGradient>
<radialGradient id="pinbody" cx="35%" cy="25%" r="80%">
  <stop offset="0" stop-color="#ffa070"/><stop offset="0.35" stop-color="#ff5a14"/><stop offset="0.8" stop-color="#e03a00"/><stop offset="1" stop-color="#a82a00"/>
</radialGradient>
<radialGradient id="ball" cx="38%" cy="32%" r="70%">
  <stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#f1f4f7"/><stop offset="1" stop-color="#c9d3dc"/>
</radialGradient>
<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
</linearGradient>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
''']
body=[f'<rect width="{S}" height="{S}" fill="url(#bg)"/>']
# sunburst rays
cx0,cy0=512,470
for i in range(16):
    a0=math.radians(i*22.5); a1=math.radians(i*22.5+11.25)
    pts=[(cx0,cy0),(cx0+900*math.cos(a0),cy0+900*math.sin(a0)),(cx0+900*math.cos(a1),cy0+900*math.sin(a1))]
    body.append(f'<path d="{poly(pts)}" fill="#ffffff" opacity="0.07"/>')
# 3D hex island: 7 tiles
R=118; T=42  # tile radius, thickness
HUES=['#7cb518','#00a6a6','#7c5cff','#f5b700','#e0479e','#4c7fe6','#2f9e44']
icx,icy=512,770
offs=[(0,0)]+[(R*1.74*math.cos(math.radians(60*i+30)), R*1.74*math.sin(math.radians(60*i+30))*0.58) for i in range(6)]
order=sorted(range(7), key=lambda i: offs[i][1])
body.append(f'<ellipse cx="{icx}" cy="{icy+T+70}" rx="420" ry="90" fill="#0b3d80" opacity="0.35" filter="url(#blur)"/>')
for i in order:
    ox,oy=offs[i]; cx,cy=icx+ox,icy+oy
    top=hexpts(cx,cy,R-6)
    # side: lower 3 vertices (indices 0..3 going through bottom: 0,1,2,3) extruded
    lower=[top[0],top[1],top[2],top[3]]
    side=lower+[(x,y+T) for x,y in reversed(lower)]
    base=HUES[i]
    body.append(f'<path d="{poly(side)}" fill="{mix(base,0.35,(0,0,0))}"/>')
    body.append(f'<path d="{poly(top)}" fill="{mix(base,0.35)}" stroke="#ffffff" stroke-opacity="0.7" stroke-width="5" stroke-linejoin="round"/>')
    hl=hexpts(cx-8,cy-6,(R-6)*0.55)
    body.append(f'<path d="{poly(hl)}" fill="#ffffff" opacity="0.18"/>')
# target ring on centre tile
body.append(f'<ellipse cx="{icx}" cy="{icy}" rx="70" ry="40" fill="none" stroke="#ff4500" stroke-width="12" opacity="0.9"/>')
# pin shadow
body.append(f'<ellipse cx="{icx+10}" cy="{icy+4}" rx="62" ry="22" fill="#000" opacity="0.35" filter="url(#soft)"/>')
# pin
tipx,tipy=512,icy
s=1.55
head=tipy-275*s
d=(f'M{tipx} {tipy} C{tipx-40*s} {tipy-95*s} {tipx-150*s} {tipy-170*s} {tipx-150*s} {head} '
   f'A{150*s} {150*s} 0 1 1 {tipx+150*s} {head} C{tipx+150*s} {tipy-170*s} {tipx+40*s} {tipy-95*s} {tipx} {tipy} Z')
body.append(f'<path d="{d}" fill="#7a1f00" transform="translate(0 8)" opacity="0.5" filter="url(#soft)"/>')
body.append(f'<path d="{d}" fill="url(#pinbody)" stroke="#8c2400" stroke-width="6" stroke-linejoin="round"/>')
# white ball in head
br=70*s
body.append(f'<circle cx="{tipx}" cy="{head+6}" r="{br+10}" fill="#b83000" opacity="0.6"/>')
body.append(f'<circle cx="{tipx}" cy="{head}" r="{br}" fill="url(#ball)"/>')
body.append(f'<ellipse cx="{tipx-br*0.35:.1f}" cy="{head-br*0.45:.1f}" rx="{br*0.35:.1f}" ry="{br*0.2:.1f}" fill="#ffffff" opacity="0.95"/>')
# gloss highlight on pin head
body.append(f'<path d="M{tipx-120*s:.1f} {head-20*s:.1f} A{125*s:.1f} {125*s:.1f} 0 0 1 {tipx+60*s:.1f} {head-118*s:.1f} A{150*s:.1f} {110*s:.1f} 0 0 0 {tipx-120*s:.1f} {head-20*s:.1f} Z" fill="url(#gloss)" opacity="0.9"/>')
body.append(f'<ellipse cx="{tipx+95*s:.1f}" cy="{head+40*s:.1f}" rx="{14*s:.1f}" ry="{30*s:.1f}" fill="#ffffff" opacity="0.35" transform="rotate(-20 {tipx+95*s:.1f} {head+40*s:.1f})"/>')
# sparkles
def sparkle(x,y,r,o=1):
    p=f'M{x} {y-r} Q{x} {y} {x+r} {y} Q{x} {y} {x} {y+r} Q{x} {y} {x-r} {y} Q{x} {y} {x} {y-r} Z'
    return f'<path d="{p}" fill="#fff6c2" opacity="{o}"/>'
body+= [sparkle(205,250,46), sparkle(830,200,34), sparkle(870,520,26,0.9), sparkle(160,560,22,0.8)]
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}"><defs>{"".join(defs)}</defs>\n'+'\n'.join(body)+'\n</svg>\n'
open('docs/brand/icon.svg','w').write(svg)

spec = importlib.util.spec_from_file_location('banner', os.path.join(os.path.dirname(__file__), 'make-banner.py'))
banner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(banner)
banner.render(svg, S, S, 'assets/icon.png', colors=256)
Image.open('assets/icon.png').convert('RGB').resize((256, 256), Image.LANCZOS).save('docs/brand/subreddit-icon.png', optimize=True)
