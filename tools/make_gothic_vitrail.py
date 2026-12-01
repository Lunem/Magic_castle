"""Stained glass for the four gothic windows of the rotunda gallery (BATIMENTS/Rotonde, Vitrail-1 to -4).

Each window is a pointed arch, about 37 x 49 model units. The drawing fills that arch: three lancets
split by mullions, small oculi above the side lancets and a trefoil of three coloured circles at the top.
Inside: a blue and violet brick wall, a pink chequered floor, banners in the side lancets and a heraldic
in the middle one large abstract masses of colour cut into leaded glass, laid out after the colours of the
real windows seen from inside (so mirrored for the outside). No characters, no faces: only masses of colour.

Usage: python3 tools/make_gothic_vitrail.py   ->  textures/vitrail-rotonde-1.svg ... -4.svg
"""
import math, random

W, H = 370.0, 491.0                 # same aspect as the window (37 x 49.1)
LEAD_W = 2.93                       # lead lines of the rotunda windows (as drawn by hand on window 2)
LEAD = '#1d1426'
STONE = '#cbbfb6'
FRAME = 13.0                        # stone frame round the arch
ARCH_H = 196.0                      # height of the pointed top (from the model's silhouette)

def arch_path(x0, x1, y_spring, apex_y, bottom):
    """Pointed arch from x0 to x1 springing at y_spring, apex at apex_y, closed at the bottom."""
    w = x1 - x0
    h = y_spring - apex_y
    r = (w * w / 4 + h * h) / w          # both arcs pass through the springing point and the apex
    xc = (x0 + x1) / 2
    return (f'M{x0:.1f},{bottom:.1f} L{x0:.1f},{y_spring:.1f} A{r:.1f},{r:.1f} 0 0 1 {xc:.1f},{apex_y:.1f} '
            f'A{r:.1f},{r:.1f} 0 0 1 {x1:.1f},{y_spring:.1f} L{x1:.1f},{bottom:.1f} Z')

def bricks(rng, x0, y0, x1, y1, palette, bw=43.0, bh=23.15):   # brick size as on window 2
    out = []
    y, row = y0, 0
    while y < y1:
        x = x0 - (bw / 2 if row % 2 else 0)
        while x < x1:
            out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw:.1f}" height="{bh:.1f}" fill="{rng.choice(palette)}"/>')
            x += bw
        y += bh; row += 1
    return out

def floor(rng, x0, y0, x1, y1):
    cols = ['#e9a7c8', '#f3c6dc', '#c98fd0', '#f7e0ea', '#dba0e0']
    out, s = [], 28.3   # tile size as on window 2
    j = 0
    y = y0
    while y < y1 + s:
        i = 0
        x = x0 - s + (s if j % 2 else 0)
        while x < x1 + s:
            out.append(f'<polygon points="{x:.1f},{y:.1f} {x+s:.1f},{y-s/2:.1f} {x+2*s:.1f},{y:.1f} {x+s:.1f},{y+s/2:.1f}" fill="{rng.choice(cols)}"/>')
            x += 2 * s; i += 1
        y += s / 2; j += 1
    return out

def sparkle(x, y, r, fill='#ffffff'):
    k = r * 0.25
    return (f'<polygon points="{x:.1f},{y-r:.1f} {x+k:.1f},{y-k:.1f} {x+r:.1f},{y:.1f} {x+k:.1f},{y+k:.1f} '
            f'{x:.1f},{y+r:.1f} {x-k:.1f},{y+k:.1f} {x-r:.1f},{y:.1f} {x-k:.1f},{y-k:.1f}" fill="{fill}" stroke="none"/>')

def banner(x, y, w, h, colours, kind):
    out = [f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{colours[0]}"/>']
    if kind == 'chevrons':
        step = w * 0.8
        k = 0
        yy = y + step * 0.3
        while yy < y + h - step * 0.3:
            out.append(f'<polygon points="{x:.1f},{yy:.1f} {x+w/2:.1f},{yy-step*0.45:.1f} {x+w:.1f},{yy:.1f} {x+w:.1f},{yy+step*0.3:.1f} '
                       f'{x+w/2:.1f},{yy-step*0.15:.1f} {x:.1f},{yy+step*0.3:.1f}" fill="{colours[1 + k % 2]}"/>')
            yy += step; k += 1
    else:   # diagonal stripes
        step = w * 0.55
        k = 0
        yy = y
        while yy < y + h:
            out.append(f'<polygon points="{x:.1f},{yy:.1f} {x+w:.1f},{yy+step*0.6:.1f} {x+w:.1f},{yy+step*1.1:.1f} {x:.1f},{yy+step*0.5:.1f}" fill="{colours[1 + k % 2]}"/>')
            yy += step; k += 1
    # swallow-tail end
    out.append(f'<polygon points="{x:.1f},{y+h:.1f} {x+w/2:.1f},{y+h-w*0.45:.1f} {x+w:.1f},{y+h:.1f} {x+w:.1f},{y+h+w*0.5:.1f} {x:.1f},{y+h+w*0.5:.1f}" fill="{colours[0]}"/>')
    return out

def motif(kind, cx, cy):
    gold, gold2, red, blue = '#f6c945', '#e0a21e', '#d8333f', '#2c4fb8'
    out = []
    if kind == 'crown':
        out.append(f'<path d="M{cx-48},{cy+70} Q{cx},{cy+20} {cx+48},{cy+70} L{cx+40},{cy+120} L{cx-40},{cy+120} Z" fill="#3f6fd6"/>')   # cushion/pedestal drape
        out.append(f'<rect x="{cx-30}" y="{cy+40}" width="60" height="14" fill="{gold2}"/>')
        out.append(f'<polygon points="{cx-30},{cy+40} {cx-34},{cy} {cx-17},{cy+20} {cx},{cy-8} {cx+17},{cy+20} {cx+34},{cy} {cx+30},{cy+40}" fill="{gold}"/>')
        for dx in (-34, 0, 34):
            out.append(f'<circle cx="{cx+dx}" cy="{cy-8 if dx == 0 else cy}" r="5" fill="#ffffff"/>')
        out.append(f'<circle cx="{cx}" cy="{cy+30}" r="6" fill="{red}"/>')
        out.append(f'<circle cx="{cx-18}" cy="{cy+32}" r="4" fill="#3fb0ea"/>')
        out.append(f'<circle cx="{cx+18}" cy="{cy+32}" r="4" fill="#3fb0ea"/>')
    elif kind == 'shield':
        out.append(f'<path d="M{cx-42},{cy-40} L{cx+42},{cy-40} L{cx+42},{cy+20} Q{cx+40},{cy+70} {cx},{cy+95} Q{cx-40},{cy+70} {cx-42},{cy+20} Z" fill="{blue}"/>')
        for fx, fy in ((cx - 18, cy - 12), (cx + 18, cy - 12), (cx, cy + 34)):
            out.append(f'<path d="M{fx},{fy-18} Q{fx+6},{fy-6} {fx},{fy+4} Q{fx-6},{fy-6} {fx},{fy-18} Z" fill="{gold}"/>')
            out.append(f'<path d="M{fx},{fy+2} Q{fx+16},{fy-12} {fx+12},{fy+8} Q{fx+6},{fy+4} {fx},{fy+6} Z" fill="{gold}"/>')
            out.append(f'<path d="M{fx},{fy+2} Q{fx-16},{fy-12} {fx-12},{fy+8} Q{fx-6},{fy+4} {fx},{fy+6} Z" fill="{gold}"/>')
            out.append(f'<rect x="{fx-9}" y="{fy+6}" width="18" height="4" fill="{gold}"/>')
    elif kind == 'sun':
        for k in range(16):
            a = k * math.pi / 8
            r1, r2 = 30, (62 if k % 2 == 0 else 48)
            a1, a2 = a - 0.12, a + 0.12
            out.append(f'<polygon points="{cx+r1*math.cos(a1):.1f},{cy+r1*math.sin(a1):.1f} {cx+r2*math.cos(a):.1f},{cy+r2*math.sin(a):.1f} '
                       f'{cx+r1*math.cos(a2):.1f},{cy+r1*math.sin(a2):.1f}" fill="{gold if k % 2 == 0 else "#ff9a3d"}"/>')
        out.append(f'<circle cx="{cx}" cy="{cy}" r="30" fill="{gold}"/>')
        out.append(f'<circle cx="{cx}" cy="{cy}" r="17" fill="#fff1a8"/>')
    else:   # tower
        out.append(f'<path d="M{cx-44},{cy-40} L{cx+44},{cy-40} L{cx+44},{cy+20} Q{cx+42},{cy+72} {cx},{cy+96} Q{cx-42},{cy+72} {cx-44},{cy+20} Z" fill="{red}"/>')
        out.append(f'<rect x="{cx-18}" y="{cy-14}" width="36" height="62" fill="{gold}"/>')
        for dx in (-18, -6, 6):
            out.append(f'<rect x="{cx+dx}" y="{cy-24}" width="8" height="10" fill="{gold}"/>')
        out.append(f'<rect x="{cx-5}" y="{cy+26}" width="10" height="22" fill="{LEAD}"/>')
        out.append(f'<rect x="{cx-4}" y="{cy+2}" width="8" height="10" fill="#3fb0ea"/>')
    return out

# The central masses of each window: (path, colour), in the drawing's units, as seen from inside;
# window() mirrors them. Abstract: they keep the real windows' colours and where they sit, nothing else.
ZONES_INSIDE = [
    [   # a tall dark violet mass flaring at its foot, purple and pink folds, a yellow diagonal
        ('M262,100 L292,100 L292,140 L262,140 Z', '#f08a28'), ('M262,140 L292,140 L292,180 L262,180 Z', '#f6c238'),
        ('M262,180 L292,180 L292,220 L262,220 Z', '#f08a28'), ('M262,220 L292,220 L292,260 L262,260 Z', '#3f6fd6'),
        ('M262,260 L292,260 L292,300 L262,300 Z', '#f6c238'),
        ('M150,150 C150,118 168,104 196,108 C222,112 232,140 226,186 C232,262 252,332 302,372 L68,372 C118,332 140,262 146,190 C147,175 148,160 150,150 Z', '#241a33'),
        ('M185,150 C196,205 201,285 216,372 L156,372 C169,285 174,205 185,150 Z', '#6a3fb0'),
        ('M158,150 L185,128 L212,150 L185,176 Z', '#8a5ad0'),
        ('M222,326 C244,342 272,358 302,372 L232,372 Z', '#d04a8a'),
        ('M148,326 C126,342 98,358 68,372 L138,372 Z', '#a83c86'),
        ('M246,132 L254,135 L206,372 L198,372 Z', '#f2c638'),
        ('M236,96 C244,84 262,86 266,100 C262,112 244,112 236,96 Z', '#7ac89a'),
    ],
    [   # a blue drop at the top, an orange swirl, a green swirl, a blue and gold mass at the foot
        ('M96,250 C80,226 70,200 82,184 C98,196 110,222 112,246 Z', '#b8f0a8'),        # pale fans beside the swirls
        ('M286,236 C306,212 318,188 306,172 C290,186 278,210 276,232 Z', '#ffe0a0'),
        ('M174,176 C178,196 184,214 192,226 C186,204 182,190 180,176 Z', '#d8f0ff'),
        ('M185,88 C216,94 226,130 211,160 C200,182 170,182 159,160 C144,130 154,94 185,88 Z', '#2d58c8'),
        ('M185,162 L204,218 L166,218 Z', '#6fb6f0'),
        ('M220,214 C252,196 290,214 296,246 C300,284 262,300 232,292 C214,284 206,262 204,244 Z', '#f07a28'),
        ('M228,250 C246,240 274,250 278,270 C264,286 240,286 228,272 Z', '#f6c238'),
        ('M70,244 C96,226 140,238 152,268 C160,300 124,320 96,310 C76,300 64,272 70,244 Z', '#3fc04a'),
        ('M150,372 C160,330 175,320 185,318 C195,320 210,330 220,372 Z', '#2a48b0'),
        ('M160,320 L210,320 L205,338 L165,338 Z', '#e8b830'),
    ],
    'panes',   # rose and gold columns of rectangular panes, a red band across the top (built by panes())
    [   # a broad golden orange round mass, red above it, a white patch, green at the foot
        ('M128,236 C108,214 102,190 114,176 C128,188 140,212 142,232 Z', '#ffe8b0'),
        ('M272,236 C292,214 298,190 286,176 C272,188 260,212 258,232 Z', '#ffe8b0'),
        ('M145,280 C145,236 172,218 200,218 C232,218 256,240 256,280 C256,322 230,342 200,342 C170,342 145,322 145,280 Z', '#f0a830'),
        ('M150,200 C160,170 200,165 216,190 C221,215 190,230 165,225 C150,220 145,210 150,200 Z', '#d8303a'),
        ('M214,200 C214,180 228,172 238,172 C250,172 260,184 260,200 C260,218 248,226 238,226 C226,226 214,218 214,200 Z', '#eef2f8'),
        ('M150,372 C155,340 175,330 200,336 C226,330 246,346 252,372 Z', '#3f9a48'),
        ('M226,172 C234,158 252,158 258,176 Z', '#d03030'),
        ('M110,320 C118,300 134,300 140,320 L140,372 L110,372 Z', '#7a4ac0'),
    ],
]
def panes(rng):
    """Columns of rectangular panes in shades of rose and gold, a red band and a few gold panes on top:
    the colours of the real window, as a leaded grid."""
    out = []
    cols = [(112, 150, ['#e86aa0', '#f08ab8', '#d85890', '#f4b0c8']), (150, 186, ['#f08ab8', '#e86aa0', '#f4b0c8', '#c84880']),
            (190, 224, ['#c89030', '#e8b830', '#b07828', '#f2c638']), (224, 258, ['#e8b830', '#c89030', '#f2c638', '#a86e22'])]
    for x0, x1, pal in cols:
        y = 372.0
        top = 150 + rng.uniform(-10, 10)
        while y > top:
            h = rng.uniform(22, 40)
            out.append((x0, max(top, y - h), x1, y, rng.choice(pal)))
            y -= h
    out.append((112, 128, 258, 150, '#c8303a'))
    out.append((150, 108, 224, 128, '#d8333f'))
    out.append((172, 92, 202, 108, '#f2c638'))
    return out

ZONES = ZONES_INSIDE[::-1]   # the photos are taken from inside: from outside the windows come in reverse order
ZONES = [ZONES[1], ZONES[2], ZONES[0], ZONES[3]]   # in the order of the windows round the gallery

VARIANTS = [
    dict(motif='crown',  bricks=['#2d4fb8', '#3f6fd6', '#5b86e6', '#4a3ea8', '#6fa0f0'], banners=(['#d8333f', '#f6c945', '#ff7a3d'], 'chevrons'), trefoil=['#4fc35a', '#3f8fe8', '#ff8a5a']),
    dict(motif='shield', bricks=['#4a3ea8', '#6a4fc8', '#3f6fd6', '#7a5cc8', '#2d4fb8'], banners=(['#2c8a4a', '#f6c945', '#4fc35a'], 'stripes'), trefoil=['#d8333f', '#f6c945', '#3f8fe8']),
    dict(motif='sun',    bricks=['#2d4fb8', '#5b86e6', '#3fa0d8', '#4a3ea8', '#7fb6f0'], banners=(['#7a2fa8', '#ff9a3d', '#f6c945'], 'chevrons'), trefoil=['#ff8a5a', '#4fc35a', '#b45fd0']),
    dict(motif='tower',  bricks=['#3f6fd6', '#4a3ea8', '#6a4fc8', '#2d4fb8', '#5b86e6'], banners=(['#d8333f', '#ffffff', '#3f8fe8'], 'stripes'), trefoil=['#3f8fe8', '#d8333f', '#4fc35a']),
]

# Tracery (shared with TRACERY in index.html, which builds it in stone relief on top of this glass):
# three pointed arches springing at the same height: a tall one in the middle, between the two mullions,
# up to just under the trefoil, and a small one on each side, between the window's edge and the mullion.
MULL_X = (81.0, 289.0)          # mullion centres
FORK_Y = 200.0                  # springing line of the three arches
APEX_Y = 58.0                   # top of the central arch
SIDE_X = (15.0, 355.0)          # outer feet of the small arches (on the window's edge)
SIDE_APEX_Y = 140.0             # top of the small arches
TREFOIL = (185.0, 30.0)

def window(variant, seed):
    rng = random.Random(seed)
    m = FRAME
    bottom = H
    floor_y = H - 118
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W:.0f}" height="{H:.0f}" viewBox="0 0 {W:.0f} {H:.0f}">',
           f'<!-- Gothic stained glass, rotunda window ({variant["motif"]}). Generated by tools/make_gothic_vitrail.py -->',
           '<defs>',
           f'<clipPath id="inner"><path d="{arch_path(m, W - m, ARCH_H + 4, m * 1.4, bottom)}"/></clipPath>',
           f'<clipPath id="central"><path d="{arch_path(MULL_X[0], MULL_X[1], FORK_Y, APEX_Y, bottom)}"/></clipPath>',
           '<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/>'
           '<stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient>',
           '<radialGradient id="glow" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#fff" stop-opacity="0.18"/>'
           '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>',
           '</defs>']
    out.append(f'<path d="{arch_path(0, W, ARCH_H, 0, H)}" fill="{STONE}"/>')
    g = [f'<g clip-path="url(#inner)" stroke="{LEAD}" stroke-width="{LEAD_W}" stroke-linejoin="round">']
    g += bricks(rng, 0, 0, W, floor_y, variant['bricks'])
    g += floor(rng, 0, floor_y, W, bottom)
    g.append(f'<path d="M0,{floor_y} L{W},{floor_y}" stroke="{LEAD}" stroke-width="{LEAD_W * 2:.2f}"/>')
    # banners: in each side lancet, and a slim one in each top spandrel
    cols, kind = variant['banners']
    for cx in (MULL_X[0] / 2 + m / 2, (W + MULL_X[1]) / 2 - m / 2):
        g += banner(cx - 13, 200, 26, 80, cols, kind)
        for k in range(5):   # a row of narrow coloured panes standing on the floor, like the crowds at the sides
            x = cx - 26 + k * 11 + rng.uniform(-1, 1); h_ = rng.uniform(40, 58)
            col = rng.choice(['#d8333f', '#3f8fe8', '#4fc35a', '#f6c945', '#b45fd0', '#ff8ab8', '#2d4fb8'])
            g.append(f'<path d="M{x:.1f},{floor_y} L{x:.1f},{floor_y - h_ + 5:.1f} Q{x + 4.5:.1f},{floor_y - h_ - 3:.1f} {x + 9:.1f},{floor_y - h_ + 5:.1f} L{x + 9:.1f},{floor_y} Z" fill="{col}"/>')
    for _ in range(18):
        g.append(sparkle(rng.uniform(m, W - m), rng.uniform(70, floor_y - 10), rng.uniform(2, 5)))
    g.append('</g>')
    out += g
    # the central lancet: its motif and sparkles
    c = [f'<g clip-path="url(#central)" stroke="{LEAD}" stroke-width="{LEAD_W}" stroke-linejoin="round">']
    Z = ZONES[variant['index']]
    if Z == 'panes':   # rectangular panes, each one leaded, with a sheen
        for x0, y0, x1, y1, col in panes(rng):
            c.append(f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{x1 - x0:.1f}" height="{y1 - y0:.1f}" fill="{_shade(col, rng.uniform(-0.1, 0.1))}" stroke="{LEAD}" stroke-width="2.2"/>')
            c.append(f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{x1 - x0:.1f}" height="{y1 - y0:.1f}" fill="url(#sheen)" stroke="none"/>')
    else:
        c += glassify([f'<path d="{d}" fill="{col}"/>' for d, col in Z], rng, size=16.0)
    for _ in range(12):
        c.append(sparkle(rng.uniform(MULL_X[0] + 12, MULL_X[1] - 12), rng.uniform(APEX_Y + 40, floor_y - 10), rng.uniform(3, 6)))
    c.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="url(#glow)" stroke="none"/>')
    c.append('</g>')
    out += c
    # lead cames along the tracery (the stone itself is built in relief by the page)
    lead = f'fill="none" stroke="{LEAD}" stroke-width="{LEAD_W * 2:.2f}" stroke-linejoin="round"'
    out.append(f'<path d="{arch_path(MULL_X[0], MULL_X[1], FORK_Y, APEX_Y, bottom)}" {lead}/>')
    out.append(f'<path d="{arch_path(SIDE_X[0], MULL_X[0], FORK_Y, SIDE_APEX_Y, bottom)}" {lead}/>')
    out.append(f'<path d="{arch_path(MULL_X[1], SIDE_X[1], FORK_Y, SIDE_APEX_Y, bottom)}" {lead}/>')
    # trefoil at the top
    tx, ty = TREFOIL
    for k, col in enumerate(variant['trefoil']):
        a = -math.pi / 2 + k * 2 * math.pi / 3
        out.append(f'<circle cx="{tx + 7.5 * math.cos(a):.1f}" cy="{ty + 7.5 * math.sin(a):.1f}" r="6.5" fill="{col}" stroke="{LEAD}" stroke-width="{LEAD_W}"/>')
    out.append('</svg>')
    return '\n'.join(out)

# ---------- Glass cutting: turn a flat zone of colour into leaded pieces of glass ----------
import re as _re
_clip_n = [0]

def _shade(hexc, k):
    """Lighten (k > 0) or darken (k < 0) a colour."""
    r, g, b = (int(hexc[i:i + 2], 16) for i in (1, 3, 5))
    f = (lambda c: c + (255 - c) * k) if k > 0 else (lambda c: c * (1 + k))
    return '#%02x%02x%02x' % tuple(max(0, min(255, int(f(c)))) for c in (r, g, b))

def _cells(x0, y0, x1, y1, pts):
    """Voronoi cells of pts inside the box (each a list of points), by half-plane clipping."""
    out = []
    for i, (px, py) in enumerate(pts):
        poly = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for j, (qx, qy) in enumerate(pts):
            if i == j or abs(qx - px) > 60 or abs(qy - py) > 60: continue
            mx, my, nx, ny = (px + qx) / 2, (py + qy) / 2, qx - px, qy - py
            keep = lambda p: (p[0] - mx) * nx + (p[1] - my) * ny <= 0
            new = []
            for k in range(len(poly)):
                a, b = poly[k], poly[(k + 1) % len(poly)]
                if keep(a): new.append(a)
                if keep(a) != keep(b):
                    da = (a[0] - mx) * nx + (a[1] - my) * ny; db = (b[0] - mx) * nx + (b[1] - my) * ny
                    t = da / (da - db); new.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            poly = new
            if not poly: break
        if len(poly) >= 3: out.append(poly)
    return out

def glass(d, color, rng, size=15.0):
    """A zone (SVG path d) cut into leaded glass: Voronoi pieces in shades of the colour, a soft
    highlight in each, and a heavier lead along its outline."""
    nums = [float(v) for v in _re.findall(r'-?\d+\.?\d*', d)]
    xs, ys = nums[0::2], nums[1::2]
    x0, x1, y0, y1 = min(xs) - 2, max(xs) + 2, min(ys) - 2, max(ys) + 2
    n = max(2, int((x1 - x0) * (y1 - y0) / (size * size)))
    pts = [(rng.uniform(x0, x1), rng.uniform(y0, y1)) for _ in range(n)]
    _clip_n[0] += 1
    cid = f'z{_clip_n[0]}'
    out = [f'<clipPath id="{cid}"><path d="{d}"/></clipPath>', f'<g clip-path="url(#{cid})">']
    for poly in _cells(x0, y0, x1, y1, pts):
        c = _shade(color, rng.uniform(-0.18, 0.16))
        pp = ' '.join(f'{x:.1f},{y:.1f}' for x, y in poly)
        out.append(f'<polygon points="{pp}" fill="{c}" stroke="{LEAD}" stroke-width="1.4" stroke-linejoin="round"/>')
        cx = sum(x for x, _ in poly) / len(poly); cy = sum(y for _, y in poly) / len(poly)
        out.append(f'<polygon points="{pp}" fill="url(#sheen)" stroke="none"/>')   # a soft sheen across each piece
    out.append('</g>')
    out.append(f'<path d="{d}" fill="none" stroke="{LEAD}" stroke-width="2.6" stroke-linejoin="round"/>')
    return out

def glassify(elems, rng, size=15.0):
    """Replace flat filled paths/ellipses (the zones) by leaded glass; small rects (bricks, panes) stay."""
    out = []
    for e in elems:
        m = _re.match(r'<path d="([^"]+)" fill="(#[0-9a-fA-F]{6})"(?: fill-opacity="[^"]*")?/>$', e)
        if m:
            out += glass(m.group(1), m.group(2), rng, size); continue
        m = _re.match(r'<ellipse cx="([-\d.]+)" cy="([-\d.]+)" rx="([-\d.]+)" ry="([-\d.]+)" fill="(#[0-9a-fA-F]{6})"/>$', e)
        if m:
            cx, cy, rx, ry, c = float(m.group(1)), float(m.group(2)), float(m.group(3)), float(m.group(4)), m.group(5)
            if rx * ry < 120:   # small pebbles: one piece each, with a lead rim
                out.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{_shade(c, rng.uniform(-0.1, 0.12))}" stroke="{LEAD}" stroke-width="1.6"/>')
                continue
            d = f'M{cx - rx:.1f},{cy:.1f} A{rx:.1f},{ry:.1f} 0 1 0 {cx + rx:.1f},{cy:.1f} A{rx:.1f},{ry:.1f} 0 1 0 {cx - rx:.1f},{cy:.1f} Z'
            out += glass(d, c, rng, size); continue
        m = _re.match(r'<rect x="([-\d.]+)" y="([-\d.]+)" width="([-\d.]+)" height="([-\d.]+)" fill="(#[0-9a-fA-F]{6})"/>$', e)
        if m and float(m.group(3)) > 40 and float(m.group(4)) > 40:   # big fields (sky, water): cut too
            x, y, w_, h_ = (float(m.group(k)) for k in range(1, 5))
            out += glass(f'M{x},{y} L{x + w_},{y} L{x + w_},{y + h_} L{x},{y + h_} Z', m.group(5), rng, size * 1.3); continue
        out.append(e)
    return out

def grand_vitrail(seed=7):
    """The tall window of the rotunda's annexe (BATIMENTS/Rotonde/Batiment annexe H, "Grand vitrail"):
    colour zones only, after the real one (no figures): a violet field with golden scrolls above, a red
    panel on the right, cream and amber in the middle, blue and turquoise bands below, lead bars across."""
    rng = random.Random(seed)
    w, h = 280.0, 420.0                       # 14 x 21 model units
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.0f}" height="{h:.0f}" viewBox="0 0 {w:.0f} {h:.0f}">',
           '<!-- Stained glass, tall window of the rotunda annexe: colour zones. Generated by tools/make_gothic_vitrail.py -->',
           '<defs><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient></defs>',
           f'<rect width="{w}" height="{h}" fill="{LEAD}"/>',
           # the photo it follows was taken from inside: seen from outside, the window reads mirrored
           f'<g transform="translate({w:.0f},0) scale(-1,1)">']
    g = [f'<g stroke="{LEAD}" stroke-width="2" stroke-linejoin="round">']
    # violet field in tall panes
    x = 0.0
    while x < w:
        pw = rng.uniform(16, 30)
        g.append(f'<rect x="{x:.1f}" y="0" width="{pw:.1f}" height="{h * 0.9:.1f}" fill="{rng.choice(["#5b2aa6", "#6f35c0", "#7d3fcf", "#5427a0", "#8a4ad8"])}"/>')
        x += pw
    # golden scrolls on the violet
    sc = [f'<g fill="none" stroke="#e6a72a" stroke-width="5" stroke-linecap="round">']
    for row in range(5):                       # scrolls in loose rows, each a spiral with a long tail
        for col in range(3):
            cx = (col + 0.5) / 3 * w + rng.uniform(-18, 18) + (18 if row % 2 else -18)
            cy = 30 + row * 48 + rng.uniform(-10, 10)
            r, turn = rng.uniform(13, 19), rng.choice([1, -1])
            a0 = rng.uniform(0, 6.28)
            pts = []
            for k in range(40):
                t = k / 39; a = a0 + turn * t * 9.0; rr = r * (1 - 0.82 * t)
                pts.append(f'{cx + rr * math.cos(a):.1f},{cy + rr * math.sin(a):.1f}')
            sc.append(f'<polyline points="{" ".join(pts)}"/>')
            ex, ey = cx + r * math.cos(a0), cy + r * math.sin(a0)
            sc.append(f'<path d="M{ex:.1f},{ey:.1f} c{turn * 12:.1f},{14:.1f} {-turn * 10:.1f},{26:.1f} {turn * 4:.1f},{38:.1f}"/>')
    sc.append('</g>')
    g += sc
    # amber and cream in the middle, the red panel on the right
    g.append(f'<path d="M{w*0.36:.1f},{h*0.40:.1f} Q{w*0.48:.1f},{h*0.28:.1f} {w*0.66:.1f},{h*0.33:.1f} L{w*0.62:.1f},{h*0.52:.1f} Q{w*0.48:.1f},{h*0.50:.1f} {w*0.40:.1f},{h*0.47:.1f} Z" fill="#d9a03a"/>')
    g.append(f'<path d="M{w*0.18:.1f},{h*0.52:.1f} Q{w*0.30:.1f},{h*0.40:.1f} {w*0.50:.1f},{h*0.48:.1f} Q{w*0.58:.1f},{h*0.62:.1f} {w*0.48:.1f},{h*0.80:.1f} Q{w*0.30:.1f},{h*0.86:.1f} {w*0.22:.1f},{h*0.74:.1f} Z" fill="#e8dcae"/>')
    g.append(f'<path d="M{w*0.26:.1f},{h*0.56:.1f} Q{w*0.34:.1f},{h*0.50:.1f} {w*0.44:.1f},{h*0.56:.1f} L{w*0.40:.1f},{h*0.70:.1f} Q{w*0.30:.1f},{h*0.72:.1f} {w*0.26:.1f},{h*0.64:.1f} Z" fill="#f2ead0"/>')
    g.append(f'<path d="M{w*0.58:.1f},{h*0.34:.1f} L{w:.1f},{h*0.36:.1f} L{w:.1f},{h*0.86:.1f} L{w*0.82:.1f},{h*0.88:.1f} L{w*0.80:.1f},{h*0.55:.1f} L{w*0.60:.1f},{h*0.50:.1f} Z" fill="#d8261e"/>')
    g.append(f'<path d="M{w*0.70:.1f},{h*0.38:.1f} L{w*0.96:.1f},{h*0.40:.1f} L{w*0.96:.1f},{h*0.62:.1f} L{w*0.72:.1f},{h*0.60:.1f} Z" fill="#ef4436"/>')
    g.append(f'<path d="M{w*0.60:.1f},{h*0.62:.1f} L{w*0.80:.1f},{h*0.60:.1f} L{w*0.82:.1f},{h*0.88:.1f} L{w*0.66:.1f},{h*0.90:.1f} Z" fill="#8f7a70"/>')
    # blue bands below, a turquoise strip with an orange line at the foot
    g.append(f'<path d="M0,{h*0.70:.1f} L{w*0.20:.1f},{h*0.66:.1f} L{w*0.50:.1f},{h*0.82:.1f} L{w*0.66:.1f},{h*0.90:.1f} L0,{h*0.92:.1f} Z" fill="#2e86c8"/>')
    g.append(f'<path d="M0,{h*0.78:.1f} L{w*0.30:.1f},{h*0.86:.1f} L0,{h*0.90:.1f} Z" fill="#4fb6d0"/>')
    g.append(f'<rect x="0" y="{h*0.90:.1f}" width="{w}" height="{h*0.012:.1f}" fill="#e8892a"/>')
    x = 0.0
    while x < w:
        g.append(f'<rect x="{x:.1f}" y="{h*0.915:.1f}" width="22" height="{h*0.085:.1f}" fill="{rng.choice(["#5fd0d8", "#46b8c8", "#7adbe0"])}"/>')
        x += 22
    g = glassify(g, rng, size=24.0)   # a wider window: bigger pieces
    g.append('</g>')
    out += g
    # lead bars across, and the twisted iron bar near the foot
    for y in (h * 0.31, h * 0.64):
        out.append(f'<rect x="0" y="{y - 3:.1f}" width="{w}" height="6" fill="#26202c"/>')
    out.append(f'<rect x="0" y="{h*0.865:.1f}" width="{w}" height="9" fill="#2b2b30"/>')
    for x in range(0, int(w), 8):
        out.append(f'<path d="M{x},{h*0.865 + 9:.1f} L{x + 6},{h*0.865:.1f}" stroke="#55555e" stroke-width="2"/>')
    out.append('</g>')
    out.append('</svg>')
    return '\n'.join(out)

def petit_vitrail(seed=11):
    """The small round-headed window of the rotunda (BATIMENTS/Rotonde/Batiment, "Petit vitrail"): colour
    zones only, after the real one (no figures): sky-blue panes, two heraldic banners (a crown, a golden
    shield) with pennants above, and abstract slanted panes of colour below. Mirrored: the photo it
    follows was taken from inside."""
    rng = random.Random(seed)
    w, h = 180.0, 320.0                       # 18 x 32 model units
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.0f}" height="{h:.0f}" viewBox="0 0 {w:.0f} {h:.0f}">',
           '<!-- Stained glass, small window of the rotunda: colour zones. Generated by tools/make_gothic_vitrail.py -->',
           '<defs><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient></defs>',
           f'<rect width="{w}" height="{h}" fill="{LEAD}"/>',
           f'<g transform="translate({w:.0f},0) scale(-1,1)">']
    g = [f'<g stroke="{LEAD}" stroke-width="1.6" stroke-linejoin="round">']
    # sky: blue panes of uneven sizes
    y = 0.0
    while y < h * 0.72:
        ph = rng.uniform(18, 34); x = 0.0
        while x < w:
            pw = rng.uniform(14, 34)
            g.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{pw:.1f}" height="{ph:.1f}" fill="{rng.choice(["#2f9fe0", "#45b4ee", "#1f86d0", "#6cc6f2", "#3aa8e6", "#1b6fc0"])}"/>')
            x += pw
        y += ph
    # poles, then the two banners with their shields, and pennants
    for x, top in ((34, 28), (98, 14), (152, 80)):
        g.append(f'<rect x="{x - 1.5}" y="{top}" width="3" height="{h * 0.5 - top:.1f}" fill="#20202a"/>')
        g.append(f'<polygon points="{x},{top - 10} {x + 4},{top} {x - 4},{top}" fill="#20202a"/>')
    g.append('<path d="M14,56 L70,56 L70,140 L62,150 L54,140 L46,150 L38,140 L30,150 L22,140 L14,150 Z" fill="#2ea86a"/>')
    g.append('<path d="M24,66 L60,66 L60,104 Q60,124 42,132 Q24,124 24,104 Z" fill="#8a3fc8"/>')
    g.append('<path d="M32,98 L32,84 L37,90 L42,80 L47,90 L52,84 L52,98 Z" fill="#f2c040"/>')
    g.append('<path d="M66,30 L134,30 L134,140 L124,132 L114,142 L104,132 L94,142 L84,132 L74,142 L66,132 Z" fill="#f2a6c8"/>')
    g.append('<path d="M70,30 L130,30 L128,42 L72,42 Z" fill="#e0402c"/>')
    g.append('<path d="M78,46 L122,46 L122,92 Q122,114 100,124 Q78,114 78,92 Z" fill="#f2c040"/>')
    g.append('<path d="M100,58 L110,74 L100,104 L90,74 Z" fill="#d99a20"/>')
    for x, y0 in ((60, 168), (138, 150)):
        g.append(f'<path d="M{x},{y0} L{x + 22},{y0 - 6} L{x + 14},{y0 + 3} L{x + 24},{y0 + 8} L{x},{y0 + 10} Z" fill="#f6c43a"/>')
    # below the banners: abstract panes of colour, cut on the slant (after the crowd's colours, not its shapes)
    cols = ["#e88ac8", "#d89a2c", "#2fb6b0", "#8a4ad8", "#e85a2c", "#9aa0aa", "#a066e8", "#3fb8a8", "#e0302a"]
    x, k = 0.0, 0
    while x < w:
        bw = rng.uniform(16, 28)
        t1, t2 = h * rng.uniform(0.55, 0.66), h * rng.uniform(0.55, 0.66)
        g.append(f'<path d="M{x:.1f},{h} L{x:.1f},{t1:.1f} L{x + bw:.1f},{t2:.1f} L{x + bw:.1f},{h} Z" fill="{cols[k % len(cols)]}"/>')
        # each pane split once more, on a slant, into a lighter and a darker piece
        m1, m2 = h * rng.uniform(0.74, 0.86), h * rng.uniform(0.74, 0.86)
        g.append(f'<path d="M{x:.1f},{h} L{x:.1f},{m1:.1f} L{x + bw:.1f},{m2:.1f} L{x + bw:.1f},{h} Z" fill="{cols[(k + 3) % len(cols)]}" fill-opacity="0.85"/>')
        x += bw; k += 1
    g = glassify(g, rng)
    g.append('</g>')
    out += g
    for y in (h * 0.43, h * 0.66):
        out.append(f'<rect x="0" y="{y - 2.5:.1f}" width="{w}" height="5" fill="#26202c"/>')
    out.append('</g>')
    out.append('</svg>')
    return '\n'.join(out)

def vitrail_d(seed=21):
    """Building D's first window (BATIMENTS/Batiment D et Tour O, "Vitrail-1", twin round heads): colour zones
    only, after the real one (no figures): flames swirling up on a violet sky, a lilac brick wall, a glowing
    red core strewn with colours, turquoise and lilac below, and upright bands of colour down one side.
    Mirrored: the photo it follows was taken from inside."""
    rng = random.Random(seed)
    w, h = 150.0, 278.0                       # 15 x 27.8 model units
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.0f}" height="{h:.0f}" viewBox="0 0 {w:.0f} {h:.0f}">',
           '<!-- Stained glass, building D, first window: colour zones. Generated by tools/make_gothic_vitrail.py -->',
           '<defs><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient></defs>',
           f'<rect width="{w}" height="{h}" fill="{LEAD}"/>',
           f'<g transform="translate({w:.0f},0) scale(-1,1)">']
    g = [f'<g stroke="{LEAD}" stroke-width="1.6" stroke-linejoin="round">']
    g.append(f'<rect x="0" y="0" width="{w}" height="{h * 0.45:.1f}" fill="#6a2cc8"/>')                  # violet sky
    # lilac brick wall on the right
    y = h * 0.12
    while y < h * 0.62:
        x = w * 0.48 + (0 if int(y) % 2 else 6)
        while x < w:
            g.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="13" height="7" fill="{rng.choice(["#c9c3e0", "#b8b0d6", "#dcd6ec", "#a9a2cc"])}"/>')
            x += 13
        y += 7
    # glowing red core with a jumble of colours
    g.append(f'<rect x="0" y="{h * 0.45:.1f}" width="{w * 0.62:.1f}" height="{h * 0.22:.1f}" fill="#d42a2a"/>')
    g.append(f'<ellipse cx="{w * 0.30:.1f}" cy="{h * 0.62:.1f}" rx="{w * 0.30:.1f}" ry="{h * 0.05:.1f}" fill="#ffcf6a"/>')
    for _ in range(26):
        cx, cy = rng.uniform(6, w * 0.56), rng.uniform(h * 0.46, h * 0.60)
        g.append(f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{rng.uniform(4, 9):.1f}" ry="{rng.uniform(3, 7):.1f}" fill="{rng.choice(["#5ad05a", "#3a7ae0", "#f0a030", "#b070e0", "#e05aa0", "#40c0e0", "#f2e060"])}"/>')
    # flames: tongues sweeping up and curling, over the sky
    for k in range(9):
        x0 = rng.uniform(8, w * 0.55); top = rng.uniform(h * 0.02, h * 0.2); bw = rng.uniform(12, 24)
        bend = rng.uniform(-26, 26)
        c = rng.choice(["#f07a1a", "#e8401e", "#f6c23a", "#fbe7b0", "#f29a2a"])
        g.append(f'<path d="M{x0:.1f},{h * 0.5:.1f} C{x0 - bw:.1f},{h * 0.34:.1f} {x0 + bend - bw:.1f},{top + 30:.1f} {x0 + bend:.1f},{top:.1f} '
                 f'C{x0 + bend + bw * 0.6:.1f},{top + 26:.1f} {x0 + bw:.1f},{h * 0.36:.1f} {x0 + bw * 0.6:.1f},{h * 0.5:.1f} Z" fill="{c}"/>')
    sw = [f'<g fill="none" stroke="#fff3d8" stroke-width="3" stroke-linecap="round">']
    for _ in range(6):
        cx, cy, r = rng.uniform(12, w * 0.55), rng.uniform(h * 0.06, h * 0.32), rng.uniform(6, 11)
        pts = [f'{cx + r * (1 - 0.8 * t) * math.cos(t * 8.5):.1f},{cy + r * (1 - 0.8 * t) * math.sin(t * 8.5):.1f}' for t in [i / 24 for i in range(25)]]
        sw.append(f'<polyline points="{" ".join(pts)}"/>')
    sw.append('</g>')
    g += sw
    # below: turquoise, and a lilac band on the slant
    g.append(f'<rect x="0" y="{h * 0.67:.1f}" width="{w * 0.62:.1f}" height="{h * 0.33:.1f}" fill="#2ab6d8"/>')
    g.append(f'<path d="M0,{h * 0.72:.1f} L{w * 0.30:.1f},{h * 0.70:.1f} L{w * 0.14:.1f},{h * 0.86:.1f} L0,{h * 0.88:.1f} Z" fill="#5fd6e6"/>')
    g.append(f'<path d="M0,{h * 0.96:.1f} L{w * 0.55:.1f},{h * 0.80:.1f} L{w * 0.62:.1f},{h * 0.86:.1f} L{w * 0.10:.1f},{h:.1f} L0,{h} Z" fill="#8c86c8"/>')
    # upright bands of colour down the right side (where the photo has its figures)
    bands = [(0.58, 0.72, "#e07a8a"), (0.72, 0.84, "#bfe6f2"), (0.84, 1.0, "#1e1a24")]
    for a, b2, c in bands:
        g.append(f'<path d="M{w * a:.1f},{h} L{w * a:.1f},{h * 0.58:.1f} L{w * b2:.1f},{h * 0.52:.1f} L{w * b2:.1f},{h} Z" fill="{c}"/>')
    g.append(f'<path d="M{w * 0.84:.1f},{h * 0.52:.1f} L{w:.1f},{h * 0.50:.1f} L{w:.1f},{h * 0.56:.1f} L{w * 0.84:.1f},{h * 0.58:.1f} Z" fill="#f2c040"/>')
    g.append(f'<path d="M{w * 0.90:.1f},{h * 0.6:.1f} L{w * 0.96:.1f},{h * 0.6:.1f} L{w * 0.96:.1f},{h * 0.96:.1f} L{w * 0.90:.1f},{h * 0.96:.1f} Z" fill="#d9a03a"/>')
    g = glassify(g, rng)
    g.append('</g>')
    out += g
    for y in (h * 0.42, h * 0.66):
        out.append(f'<rect x="0" y="{y - 2.5:.1f}" width="{w}" height="5" fill="#26202c"/>')
    out.append('</g>')
    out.append('</svg>')
    return '\n'.join(out)

def vitrail_d2(seed=33):
    """Building D's second window ("Vitrail-2", the twin of the first): colour zones only, after the real
    one (no figures): a green brick wall, dark on one side and bright yellow-green on the other, a violet
    drape with a magenta fall below it, white lightning bursting from a golden orb, dark earthy blocks at
    the foot. Mirrored: the photo it follows was taken from inside."""
    rng = random.Random(seed)
    w, h = 150.0, 278.0
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.0f}" height="{h:.0f}" viewBox="0 0 {w:.0f} {h:.0f}">',
           '<!-- Stained glass, building D, second window: colour zones. Generated by tools/make_gothic_vitrail.py -->',
           '<defs><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient></defs>',
           f'<rect width="{w}" height="{h}" fill="{LEAD}"/>',
           f'<g transform="translate({w:.0f},0) scale(-1,1)">']
    g = [f'<g stroke="{LEAD}" stroke-width="1.6" stroke-linejoin="round">']
    # green brick wall: darker towards the left, bright yellow-green towards the right
    y = 0.0
    row = 0
    while y < h:
        x = -8.0 if row % 2 else 0.0
        while x < w:
            t = max(0.0, min(1.0, (x + 8) / w))
            dark, bright = ["#1f7a3a", "#2a8f46", "#237f3e"], ["#8fd24a", "#a8e05a", "#7cc642"]
            c = rng.choice(dark if rng.random() > t * 0.9 + 0.05 else bright)
            g.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="16" height="9" fill="{c}"/>')
            x += 16
        y += 9; row += 1
    # violet drape across the upper left, a magenta fall under it
    g.append(f'<path d="M0,{h*0.16:.1f} C{w*0.2:.1f},{h*0.06:.1f} {w*0.42:.1f},{h*0.08:.1f} {w*0.5:.1f},{h*0.22:.1f} C{w*0.46:.1f},{h*0.34:.1f} {w*0.3:.1f},{h*0.36:.1f} {w*0.24:.1f},{h*0.44:.1f} L0,{h*0.40:.1f} Z" fill="#8a5ad0"/>')
    g.append(f'<path d="M{w*0.06:.1f},{h*0.22:.1f} C{w*0.2:.1f},{h*0.16:.1f} {w*0.34:.1f},{h*0.18:.1f} {w*0.40:.1f},{h*0.26:.1f} C{w*0.30:.1f},{h*0.30:.1f} {w*0.18:.1f},{h*0.30:.1f} {w*0.06:.1f},{h*0.34:.1f} Z" fill="#b48ae8"/>')
    g.append(f'<path d="M{w*0.02:.1f},{h*0.58:.1f} L{w*0.14:.1f},{h*0.42:.1f} L{w*0.30:.1f},{h*0.44:.1f} L{w*0.26:.1f},{h*0.58:.1f} Z" fill="#e0308a"/>')
    g.append(f'<path d="M{w*0.16:.1f},{h*0.58:.1f} L{w*0.22:.1f},{h*0.46:.1f} L{w*0.30:.1f},{h*0.47:.1f} L{w*0.28:.1f},{h*0.58:.1f} Z" fill="#1c1622"/>')
    # golden orb and a staff towards it
    g.append(f'<path d="M{w*0.36:.1f},{h*0.22:.1f} L{w*0.70:.1f},{h*0.29:.1f}" stroke="#e0a02a" stroke-width="4"/>')
    g.append(f'<circle cx="{w*0.72:.1f}" cy="{h*0.295:.1f}" r="6" fill="#f6c43a"/>')
    # dark earthy blocks at the foot
    for k in range(9):
        x0, y0 = rng.uniform(w * 0.1, w * 0.95), rng.uniform(h * 0.6, h * 0.95)
        bw, bh = rng.uniform(18, 40), rng.uniform(16, 34)
        c = rng.choice(["#4a3426", "#6a4a32", "#3a3a44", "#5a5e68", "#2a3440", "#7a5a3a", "#8c8f96"])
        g.append(f'<path d="M{x0 - bw/2:.1f},{y0 + bh/2:.1f} L{x0 - bw/3:.1f},{y0 - bh/2:.1f} L{x0 + bw/2:.1f},{y0 - bh/3:.1f} L{x0 + bw/3:.1f},{y0 + bh/2:.1f} Z" fill="{c}"/>')
    g = glassify(g, rng)
    g.append('</g>')
    out += g
    # white lightning bursting from the orb
    ox, oy = w * 0.72, h * 0.295
    zz = ['<g fill="none" stroke="#f4f4ff" stroke-width="3" stroke-linejoin="miter" stroke-miterlimit="8">']
    for k in range(11):
        a = -1.9 + k * 0.42 + rng.uniform(-0.12, 0.12)
        length = rng.uniform(40, 95)
        pts = [f'{ox:.1f},{oy:.1f}']
        px, py = -math.sin(a), math.cos(a)            # zigzag across the bolt's direction
        for s_ in range(1, 7):
            d = length * s_ / 6; off = (7 if s_ % 2 else -7) * (1 - s_ / 8)
            pts.append(f'{ox + math.cos(a) * d + px * off:.1f},{oy + math.sin(a) * d + py * off:.1f}')
        zz.append(f'<polyline points="{" ".join(pts)}"/>')
    zz.append('</g>')
    out += zz
    for y in (h * 0.40, h * 0.62):
        out.append(f'<rect x="0" y="{y - 2.5:.1f}" width="{w}" height="5" fill="#26202c"/>')
    out.append('</g>')
    out.append('</svg>')
    return '\n'.join(out)

def vitrail_e(seed=41):
    """Building E's dormer window ("Vitrail (1)"): a geometric window after the real one, seen from outside:
    a lattice of blue diamonds, a pale blue border, and two stylised fleurs-de-lis in red and violet, one
    above the other, all in leaded pieces."""
    rng = random.Random(seed)
    w, h = 146.0, 270.0                       # 14.6 x 27 model units
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.0f}" height="{h:.0f}" viewBox="0 0 {w:.0f} {h:.0f}">',
           '<!-- Stained glass, building E dormer: geometric. Generated by tools/make_gothic_vitrail.py -->',
           '<defs><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient></defs>',
           f'<rect width="{w}" height="{h}" fill="{LEAD}"/>']
    g = [f'<g stroke="{LEAD}" stroke-width="2" stroke-linejoin="round">']
    # lattice of diamonds over the whole window
    d = 22.0
    blues = ["#16306e", "#1d3f8a", "#2a56b0", "#22489a", "#3a6ad0"]
    for iy in range(-1, int(h / d * 2) + 2):
        for ix in range(-1, int(w / d) + 2):
            cx, cy = ix * d + (d / 2 if iy % 2 else 0), iy * d / 2
            g.append(f'<polygon points="{cx:.1f},{cy - d / 2:.1f} {cx + d / 2:.1f},{cy:.1f} {cx:.1f},{cy + d / 2:.1f} {cx - d / 2:.1f},{cy:.1f}" fill="{rng.choice(blues)}"/>')
    # pale border band, in short pieces
    b = 9.0
    for y in range(0, int(h), 18):
        for x in (0.0, w - b):
            g.append(f'<rect x="{x:.1f}" y="{y}" width="{b}" height="18" fill="{rng.choice(["#7fb2e6", "#94c4ee", "#6aa0dc"])}"/>')
    for x in range(int(b), int(w - b), 16):
        g.append(f'<rect x="{x}" y="{h - b:.1f}" width="16" height="{b}" fill="{rng.choice(["#7fb2e6", "#94c4ee", "#6aa0dc"])}"/>')
    # two fleurs-de-lis, one above the other, built from geometric pieces (no band across)
    z = []
    for cx, cy, k in ((w / 2, h * 0.30, 0.62), (w / 2, h * 0.70, 0.62)):
        P = lambda dx, dy: f'{cx + dx * k:.1f},{cy + dy * k:.1f}'
        z.append(f'<path d="M{P(0, -78)} C{P(18, -50)} {P(18, -20)} {P(0, 8)} C{P(-18, -20)} {P(-18, -50)} {P(0, -78)} Z" fill="#d8262e"/>')   # central petal
        for sgn in (-1, 1):
            z.append(f'<path d="M{P(sgn * 6, -4)} C{P(sgn * 30, -30)} {P(sgn * 56, -30)} {P(sgn * 52, -2)} C{P(sgn * 48, 16)} {P(sgn * 30, 12)} {P(sgn * 34, -2)} '
                     f'C{P(sgn * 26, 2)} {P(sgn * 16, 8)} {P(sgn * 6, 14)} Z" fill="#7a3ab8"/>')                                          # curled side petal
            z.append(f'<path d="M{P(sgn * 4, 16)} C{P(sgn * 22, 22)} {P(sgn * 30, 38)} {P(sgn * 24, 52)} C{P(sgn * 16, 40)} {P(sgn * 10, 30)} {P(sgn * 2, 28)} Z" fill="#b0306a"/>')   # lower curl
        z.append(f'<path d="M{P(0, 12)} L{P(10, 32)} L{P(0, 54)} L{P(-10, 32)} Z" fill="#d8262e"/>')                                            # foot
    g += glassify(z, rng, size=13.0)
    g.append('</g>')
    out += g
    out.append('</svg>')
    return '\n'.join(out)

if __name__ == '__main__':
    for i, v in enumerate(VARIANTS, 1):
        v['index'] = i - 1
        if i == 2: continue   # window 2 is drawn by hand in Figma: keep it
        fn = f'textures/vitrail-rotonde-{i}.svg'
        open(fn, 'w').write(window(v, 100 + i))
        print(fn)
    open('textures/vitrail-grand.svg', 'w').write(grand_vitrail())
    print('textures/vitrail-grand.svg')
    open('textures/vitrail-petit.svg', 'w').write(petit_vitrail())
    print('textures/vitrail-petit.svg')
    open('textures/vitrail-batiment-d-1.svg', 'w').write(vitrail_d())
    print('textures/vitrail-batiment-d-1.svg')
    open('textures/vitrail-batiment-d-2.svg', 'w').write(vitrail_d2())
    print('textures/vitrail-batiment-d-2.svg')
    open('textures/vitrail-batiment-e.svg', 'w').write(vitrail_e())
    print('textures/vitrail-batiment-e.svg')
