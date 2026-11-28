"""Builds textures/moat.png: a signed-distance map of the moat for the water shader.

The outline (tools/moat_outline.json) was traced over a screenshot and projected onto the ground.
Shapes are joined by a channel under the bridge arch; the grass path to the grotto stays dry.
Encoding: grey = 128 + 2 * (distance inside the shore, in world units), clamped; < 128 is dry land.
The page reads MOAT_BOUNDS below to place the map.
Usage: python3 tools/make_moat.py
"""
import json, struct, zlib, numpy as np

BOUNDS = (-800.0, 320.0, -600.0, 720.0)   # x0, x1, z0, z1 (keep in sync with MOAT_BOUNDS in index.html)
RES = 2.0                                  # world units per pixel
CHANNEL = (-470.0, -290.0, -115.0, 95.0)   # under the bridge: x0, x1, z0, z1

def inside(poly, X, Z):
    m = np.zeros(X.shape, bool); P = np.asarray(poly, float)
    for (x1, z1), (x2, z2) in zip(P, np.roll(P, -1, 0)):
        c = ((z1 > Z) != (z2 > Z)) & (X < (x2 - x1) * (Z - z1) / (z2 - z1 + 1e-12) + x1)
        m ^= c
    return m

def dist_to(mask):
    """Distance (world units) from each pixel to the nearest pixel where mask is True (brute force, chunked)."""
    ys, xs = np.nonzero(mask)
    # only edge pixels matter
    e = np.zeros_like(mask); e[ys, xs] = True
    edge = e & ~(np.roll(e, 1, 0) & np.roll(e, -1, 0) & np.roll(e, 1, 1) & np.roll(e, -1, 1))
    py, px = np.nonzero(edge); pts = np.stack([py, px], 1).astype(np.float32)
    H, W = mask.shape; out = np.empty(H * W, np.float32)
    gy, gx = np.mgrid[0:H, 0:W]; G = np.stack([gy.ravel(), gx.ravel()], 1).astype(np.float32)
    for i in range(0, len(G), 4096):
        d = ((G[i:i + 4096, None, :] - pts[None]) ** 2).sum(-1)
        out[i:i + 4096] = np.sqrt(d.min(1))
    out = out.reshape(H, W) * RES
    out[mask] = 0
    return out

def png_gray(a, fn):
    raw = b''.join(b'\x00' + r.tobytes() for r in a)
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(fn, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', a.shape[1], a.shape[0], 8, 0, 0, 0, 0))
                         + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))

x0, x1, z0, z1 = BOUNDS
W, H = int((x1 - x0) / RES), int((z1 - z0) / RES)
Z, X = np.mgrid[0:H, 0:W].astype(float)
X = x0 + (X + 0.5) * RES; Z = z0 + (Z + 0.5) * RES
shapes = json.load(open('tools/moat_outline.json'))['shapes']
water = np.zeros((H, W), bool)
for s in shapes: water |= inside(s, X, Z)
cx0, cx1, cz0, cz1 = CHANNEL
water |= (X > cx0) & (X < cx1) & (Z > cz0) & (Z < cz1)
depth = dist_to(~water)                       # distance to the shore, inside the water
outside = dist_to(water)
sd = np.where(water, depth, -outside)
png_gray(np.clip(128 + sd * 2, 0, 255).astype(np.uint8), 'textures/moat.png')
print('textures/moat.png', W, 'x', H, 'max depth', depth.max())
