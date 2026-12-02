"""Render public/map/terrain.webp from the portfolio's map geometry.

From the repository root, run python tools/paint/terrain.py with Pillow,
NumPy and SciPy installed and the project's npm dependencies available.
"""

import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom


ROOT = Path(__file__).resolve().parents[2]


def geometry():
    # Bundle the TypeScript entry in memory so the painter and browser use
    # the same map coordinates, without a second copy of the geography.
    program = """
      const { outputFiles } = require('esbuild').buildSync({
        stdin: {
          contents: 'import { terrainGeometry } from "./src/map/geo"; console.log(JSON.stringify(terrainGeometry()))',
          resolveDir: process.cwd(),
        },
        bundle: true, platform: 'node', write: false,
      });
      new Function(outputFiles[0].text)();
    """
    data = subprocess.check_output(["node", "-e", program], cwd=ROOT)
    return json.loads(data)


def render(world):
    region = world["region"]
    west, north = region["x"], region["y"]
    width, height = region["w"], region["h"]
    shape = height, width
    x = np.arange(west, west + width, dtype=np.float32)[None, :]
    y = np.arange(north, north + height, dtype=np.float32)[:, None]
    random = np.random.default_rng(57)

    def noise(cell_y, cell_x=None):
        cell_x = cell_x or cell_y
        rows = height // cell_y + 2
        cols = width // cell_x + 2
        samples = random.standard_normal((rows, cols), dtype=np.float32)
        return zoom(samples, (height / rows, width / cols), order=1)

    def mask(polygons):
        image = Image.new("1", (width, height))
        draw = ImageDraw.Draw(image)
        for polygon in polygons:
            draw.polygon([(px - west, py - north) for px, py in polygon], fill=1)
        return np.asarray(image)

    broad = noise(190)
    folds = noise(45)
    detail = noise(11)
    grain = noise(3)
    land = mask([world["land"]])
    distance_land = distance_transform_edt(land).astype(np.float32)
    distance_sea = distance_transform_edt(~land).astype(np.float32)

    def basin(cx, cy, rx, ry):
        return np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))

    # Lay down foothills and sculpt overlapping summits. The folds deflect
    # the ridgelines while angular spurs give each face a distinct slope.
    ridge = np.zeros(shape, dtype=np.float32)
    for mountain in world["ranges"]:
        spine, radius, altitude = mountain["spine"], mountain["width"], mountain["height"]
        for index in range(0, len(spine), 3):
            cx, cy = spine[index]
            cx += random.uniform(-13, 13)
            cy += random.uniform(-10, 10)
            size = radius * random.uniform(0.8, 1.2)
            summit = altitude * random.uniform(0.54, 1.08)
            reach = int(size * 2.2)
            left, top = max(0, int(cx - west) - reach), max(0, int(cy - north) - reach)
            right = min(width, int(cx - west) + reach + 1)
            bottom = min(height, int(cy - north) + reach + 1)
            area = np.s_[top:bottom, left:right]
            dx = x[:, left:right] - cx + 12 * folds[area] + 3 * detail[area]
            dy = y[top:bottom, :] - cy + 7 * folds[area] - 4 * detail[area]
            angle = np.arctan2(dy, dx) + 0.25 * folds[area]
            phase = random.uniform(0, np.pi)
            spur = 1 + 0.25 * np.cos(5 * angle + phase) + 0.12 * np.sin(9 * angle - phase)
            radius_at_angle = np.hypot(dx, dy * 1.05) / (size * spur)
            peak = summit * np.maximum(1 - radius_at_angle / 1.72, 0) ** 1.8
            np.maximum(ridge[area], peak, out=ridge[area])

    rolling = np.zeros(shape, dtype=np.float32)
    for cx, cy, radius in world["hills"]:
        reach = int(radius * 2)
        left, top = cx - west - reach, cy - north - reach
        area = np.s_[top:top + reach * 2, left:left + reach * 2]
        dx = x[:, left:left + reach * 2] - cx
        dy = y[top:top + reach * 2, :] - cy
        rolling[area] += 8 * np.exp(-((dx / radius) ** 2 + (dy / (radius * 0.7)) ** 2))

    upland = np.clip(ridge / 62, 0, 1)
    elevation = gaussian_filter(ridge, 1.1) + rolling + 6 * broad + 2.8 * folds
    elevation += (0.8 + 2.2 * upland) * detail
    dy, dx = np.gradient(elevation)
    illumination = np.clip((0.85 * dx + 0.62 * dy) / np.sqrt(1 + dx * dx + dy * dy), -0.9, 0.9)
    band = np.abs(np.remainder(elevation, 8) - 4)
    contour = np.clip(1 - band * 2, 0, 1) * np.clip(rolling * 0.016 + upland * 0.65, 0, 1)

    forests = [wood["poly"] for wood in world["woods"] if wood["name"] != "lorien"]
    lorien = [wood["poly"] for wood in world["woods"] if wood["name"] == "lorien"]

    def canopy(polygons):
        density = gaussian_filter(mask(polygons).astype(np.float32), 12)
        edge = (density - 0.33 + 0.19 * folds + 0.11 * detail) * 1.8
        return np.clip(edge, 0, 1) * np.clip(0.86 + 0.18 * broad + 0.17 * folds, 0.3, 1)

    forest = canopy(forests)
    golden_wood = canopy(lorien)
    crowns = noise(5)
    crown_dy, crown_dx = np.gradient(gaussian_filter(crowns, 0.8))
    canopy_light = 0.82 * crown_dx + 0.55 * crown_dy

    shire = basin(1290, 590, 240, 180)
    anduin = basin(2055, 680, 180, 420)
    rohan = basin(1940, 1090, 260, 135)
    mordor = basin(2550, 1250, 245, 205)
    harad = basin(2450, 1760, 660, 400)
    grass = np.clip(0.42 * shire + 0.34 * anduin + 0.09 * broad + 0.06 * folds, 0, 0.74)
    ash = np.clip(0.8 * mordor + 0.08 * detail * mordor, 0, 0.9)
    stone = np.clip(upland * 1.3 + 0.07 * detail * upland, 0, 1)
    snow = np.clip((elevation - 55 + detail * 3 + basin(1920, 1220, 550, 80) * 9) / 18, 0, 1) * (1 - mordor)
    surf = np.exp(-distance_sea / 4.5)
    shelf = np.exp(-distance_sea / 83) * (0.88 + 0.10 * folds)
    sand = np.exp(-distance_land / 3.7)
    swells = noise(4, 39)
    sea_texture = broad * 3.8 + folds * 1.9 + swells * 1.6 + grain * 0.8
    soil_texture = 6.8 * broad + 4.5 * folds + 2.8 * detail + 1.8 * grain
    rock_light = illumination * (16 + 55 * upland) - 6 * contour
    tree_light = (forest + golden_wood) * (24 * canopy_light + 4 * crowns)

    def mix(base, colour, amount):
        return base + (colour - base) * amount

    rgb = np.empty((*shape, 3), dtype=np.uint8)
    for c in range(3):
        earth = mix((201, 184, 137)[c], (137, 152, 104)[c], grass)
        earth = mix(earth, (198, 168, 101)[c], rohan * 0.55)
        earth = mix(earth, (211, 167, 111)[c], harad * 0.88)
        earth = mix(earth, (117, 103, 89)[c], ash)
        rock = mix((153, 143, 125)[c], (96, 83, 79)[c], mordor)
        earth = mix(earth, rock, stone)
        earth = mix(earth, (233, 224, 202)[c], snow)
        earth = mix(earth, (101, 123, 86)[c], forest * 0.88)
        earth = mix(earth, (164, 143, 70)[c], golden_wood * 0.89)
        earth = mix(earth + soil_texture + rock_light + tree_light, (215, 193, 146)[c], sand * 0.8)
        water = mix((145, 159, 151)[c], (166, 184, 166)[c], shelf)
        water = mix(water, (211, 212, 180)[c], surf * 0.8) + sea_texture
        rgb[:, :, c] = np.clip(np.where(land, earth, water), 0, 255).astype(np.uint8)

    return Image.fromarray(rgb)


if __name__ == "__main__":
    target = ROOT / "public" / "map" / "terrain.webp"
    target.parent.mkdir(exist_ok=True)
    render(geometry()).save(target, quality=82, method=6)
