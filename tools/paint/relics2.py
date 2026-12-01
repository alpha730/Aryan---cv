"""Painted art for the two newer project cards: the Mirror of Galadriel (Cherry) and
Amon Hen, the Seat of Seeing (Drishti). Same approach as relics.py.

    python relics2.py OUTDIR      # writes mirror.webp/.png and seat.webp/.png
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

OUT = sys.argv[1]
SS = 2  # draw shapes at twice the size, then shrink, for clean edges


def fbm(h, w, scale, octaves=5, seed=0):
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32); amp = 1; tot = 0; cell = scale
    for _ in range(octaves):
        n = max(2, int(max(h, w) / cell) + 3)
        g = r.random((n, n)).astype(np.float32)
        z = ndimage.zoom(g, (max(h, w) + 2 * cell) / n, order=3)
        out += amp * z[:h, :w]; tot += amp; amp *= 0.55; cell = max(1, cell / 2)
    out /= tot
    return (out - out.min()) / (out.max() - out.min() + 1e-6)


def save(rgb, a, name, pad=6):
    img = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)])
    ys, xs = np.nonzero(a > 0.02)                 # crop to the painted area
    img = img[max(0, ys.min() - pad): ys.max() + pad + 1, max(0, xs.min() - pad): xs.max() + pad + 1]
    Image.fromarray((img * 255).astype(np.uint8), "RGBA").save(f"{OUT}/{name}.webp", quality=88, method=6)
    Image.fromarray((img * 255).astype(np.uint8), "RGBA").save(f"{OUT}/{name}.png")


def shape(w, h, draw):
    """A soft-edged mask from PIL drawing calls, drawn large and scaled down."""
    im = Image.new("L", (w * SS, h * SS), 0)
    draw(ImageDraw.Draw(im), SS)
    return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255


def over(rgb, a, col, m):
    """Lay colour col (array or HxWx3) over rgb where mask m is set."""
    m = np.clip(m, 0, 1)[..., None]
    return rgb * (1 - m) + col * m, np.maximum(a, m[..., 0])


# ---------------------------------------------------------------- the Mirror of Galadriel
W, H = 560, 440
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
rgb = np.zeros((H, W, 3), np.float32); a = np.zeros((H, W), np.float32)
cx = W / 2
u = (xx - cx) / (W / 2)                        # -1 .. 1 across
# lit from the top left: bright on the left of every round surface
roundl = lambda k=1.0: 0.35 + 0.75 * np.clip(1 - (u * k + 0.3) ** 2, 0, 1)

# pedestal: a fluted stone column on a broad foot
stone = np.array([0.62, 0.6, 0.56])
tex = fbm(H, W, 26, 4, 51)
ped = shape(W, H, lambda d, s: (
    d.polygon([(s * (cx - 46), s * 250), (s * (cx + 46), s * 250), (s * (cx + 38), s * 380), (s * (cx - 38), s * 380)], fill=255),
    d.polygon([(s * (cx - 120), s * 420), (s * (cx + 120), s * 420), (s * (cx + 80), s * 378), (s * (cx - 80), s * 378)], fill=255),
    d.ellipse([s * (cx - 124), s * 408, s * (cx + 124), s * 432], fill=255),
))
col = stone * (roundl(2.2) * (0.82 + 0.3 * tex))[..., None]
flute = np.zeros((H, W), np.float32)
for i in range(-3, 4):
    flute += np.exp(-((xx - cx - i * 12) / 1.6) ** 2) * ((yy > 258) & (yy < 372))
col *= (1 - 0.35 * np.clip(flute, 0, 1))[..., None]
rgb, a = over(rgb, a, col, ped)

# the basin: a wide, shallow silver bowl seen a little from above
bowl = shape(W, H, lambda d, s: d.chord([s * (cx - 230), s * 80, s * (cx + 230), s * 300], 0, 180, fill=255))
silver = np.array([0.78, 0.8, 0.84])
sh = roundl(1.0)
streaks = 0.9 + 0.12 * np.sin(u * 22 + fbm(H, W, 40, 3, 52) * 3)
col = silver * (sh * streaks)[..., None]
col += np.exp(-((u + 0.45) / 0.09) ** 2)[..., None] * 0.35          # a bright stripe of reflected light
col *= (0.75 + 0.25 * np.clip((yy - 190) / -110 + 1, 0, 1))[..., None]  # darker toward the base
rgb, a = over(rgb, a, col, bowl)
# carved leaf band around the bowl
band = bowl * np.exp(-((yy - 214) / 5) ** 2)
leaf = 0.5 + 0.5 * np.sin(xx * 0.32)
rgb, a = over(rgb, a, np.array([0.55, 0.57, 0.62]) * (0.7 + 0.4 * leaf)[..., None], band * 0.8)

# the rim, and the water inside it
rim = shape(W, H, lambda d, s: d.ellipse([s * (cx - 232), s * 160, s * (cx + 232), s * 222], fill=255))
inner = shape(W, H, lambda d, s: d.ellipse([s * (cx - 214), s * 166, s * (cx + 214), s * 214], fill=255))
rimc = silver * (0.55 + 0.55 * np.clip(1 - (u + 0.35) ** 2, 0, 1))[..., None]
rgb, a = over(rgb, a, rimc, rim)
ex = (xx - cx) / 214; ey = (yy - 190) / 24
er = np.sqrt(ex ** 2 + ey ** 2)
water = np.array([0.04, 0.07, 0.14]) + np.array([0.06, 0.12, 0.2]) * np.clip(1 - er, 0, 1)[..., None]
# stars in the water, and the reflection of a pale moon
r = np.random.default_rng(53)
stars = np.zeros((H, W), np.float32)
for _ in range(70):
    sx, sy = r.uniform(-0.9, 0.9), r.uniform(-0.75, 0.75)
    px, py = cx + sx * 214, 190 + sy * 24
    stars += np.exp(-(((xx - px) / 1.3) ** 2 + ((yy - py) / 0.9) ** 2)) * r.uniform(0.3, 1)
water += np.clip(stars, 0, 1)[..., None] * np.array([0.85, 0.9, 1.0])
moon = np.exp(-(((xx - cx - 60) / 22) ** 2 + ((yy - 186) / 6) ** 2))
water += moon[..., None] * np.array([0.55, 0.62, 0.72])
rgb, a = over(rgb, a, water, inner)
save(rgb, a, "mirror")

# ---------------------------------------------------------------- Amon Hen, the Seat of Seeing
W, H = 520, 460
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
rgb = np.zeros((H, W, 3), np.float32); a = np.zeros((H, W), np.float32)
cx = W / 2
tex = fbm(H, W, 22, 4, 61)
grain = fbm(H, W, 6, 3, 62)
stone = np.array([0.66, 0.62, 0.55])


def carved(mask, light, dark=0.55):
    """Stone in mask, its brightness set by light (0..1), roughened by the texture."""
    v = dark + (1 - dark) * np.clip(light, 0, 1)
    return stone * (v * (0.8 + 0.28 * tex) * (0.93 + 0.1 * grain))[..., None]


# the hilltop: a rough crown of rock the seat stands on
hill = shape(W, H, lambda d, s: d.polygon(
    [(s * x, s * y) for x, y in [(10, 460), (40, 420), (110, 392), (190, 380), (330, 380), (410, 390), (480, 418), (510, 460)]], fill=255))
rgb, a = over(rgb, a, np.array([0.44, 0.42, 0.36]) * (0.75 + 0.35 * tex)[..., None], hill)
grass = hill * np.exp(-((yy - 388) / 9) ** 2)
rgb, a = over(rgb, a, np.array([0.42, 0.5, 0.3]) * (0.8 + 0.3 * grain)[..., None], grass * 0.7)

# three broad steps
for i, (top, half) in enumerate([(356, 150), (334, 126), (314, 104)]):
    tread = shape(W, H, lambda d, s, t=top, h=half: d.rectangle([s * (cx - h), s * t, s * (cx + h), s * (t + 24)], fill=255))
    face = np.clip((yy - top - 6) / 18, 0, 1)                           # top of the step lit, its face in shade
    rgb, a = over(rgb, a, carved(tread, 1 - face * 0.7 - 0.12 * i), tread)

# the seat: a tall back with a pointed arch, two arms on square posts
back = shape(W, H, lambda d, s: (
    d.rectangle([s * (cx - 84), s * 120, s * (cx + 84), s * 316], fill=255),
    d.polygon([(s * (cx - 84), s * 122), (s * cx, s * 40), (s * (cx + 84), s * 122)], fill=255),
))
rgb, a = over(rgb, a, carved(back, 0.85 - 0.5 * np.clip((xx - cx + 30) / 140, 0, 1)), back)
# a recessed panel in the back, with a carved open eye
panel = shape(W, H, lambda d, s: (
    d.rectangle([s * (cx - 58), s * 136, s * (cx + 58), s * 278], fill=255),
    d.polygon([(s * (cx - 58), s * 138), (s * cx, s * 80), (s * (cx + 58), s * 138)], fill=255),
))
rgb, a = over(rgb, a, carved(panel, 0.35 - 0.2 * np.clip((xx - cx) / 80, 0, 1)), panel * 0.9)
# the star of Elendil, carved and gilded, where the seat looks out
def star(cx0, cy0, R, r, n=8):
    pts = []
    for k in range(n * 2):
        ang = -np.pi / 2 + k * np.pi / n
        rad = R if k % 2 == 0 else r
        pts.append((cx0 + np.cos(ang) * rad, cy0 + np.sin(ang) * rad))
    return pts
starm = shape(W, H, lambda d, s: d.polygon([(s * x, s * y) for x, y in star(cx, 160, 34, 12)], fill=255))
gold = np.array([0.86, 0.68, 0.3]) * (0.7 + 0.45 * np.clip(1 - ((xx - cx + 10) / 40) ** 2 - ((yy - 150) / 40) ** 2, 0, 1))[..., None]
rgb, a = over(rgb, a, gold, starm)
glint = np.exp(-(((xx - cx + 6) / 4) ** 2 + ((yy - 154) / 4) ** 2))
rgb, a = over(rgb, a, np.array([1.0, 0.95, 0.8]), np.clip(glint, 0, 1) * starm)
# seat slab
slab = shape(W, H, lambda d, s: d.rectangle([s * (cx - 96), s * 270, s * (cx + 96), s * 316], fill=255))
rgb, a = over(rgb, a, carved(slab, 1 - np.clip((yy - 274) / 30, 0, 1) * 0.65), slab)
# arms: a block on each side, the near (left) one lit
for side in (-1, 1):
    arm = shape(W, H, lambda d, s, sd=side: (
        d.rectangle([s * (cx + sd * 96 - 20), s * 200, s * (cx + sd * 96 + 20), s * 314], fill=255),
        d.rectangle([s * (cx + sd * 96 - 26), s * 192, s * (cx + sd * 96 + 26), s * 210], fill=255),
    ))
    light = (0.95 if side < 0 else 0.5) - 0.25 * np.clip((xx - (cx + side * 96)) / 20, 0, 1)
    rgb, a = over(rgb, a, carved(arm, light), arm)
# a dark joint along the edges of the stone, so the carving reads at small sizes
edge = np.clip(ndimage.morphological_gradient(np.maximum.reduce([back, slab]), size=3), 0, 1)
rgb *= (1 - 0.45 * edge)[..., None]
# a soft shadow of the seat across the steps
shadow = ndimage.gaussian_filter(ndimage.shift(np.maximum(back, slab), (40, 30), order=1), 10) * hill
rgb *= (1 - 0.25 * shadow)[..., None]
save(rgb, a, "seat")
print("ok")
