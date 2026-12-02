#!/usr/bin/env python3
"""Build public/assets/ from the untouched originals in assets-src/.

    python3 -I scripts/assets/prepare_assets.py

Requires Pillow, numpy, scipy.  Re-running overwrites the outputs; the
originals in assets-src/ are only ever read.

What happens per group
  wolha/   byte-for-byte copies of the character art (never re-encoded).
  letter/paper.png  byte-for-byte copy.
  frame/   card backgrounds resized to exactly 1080x1920 (Lanczos).
  ilgan/   korean10.png (5x2 sheet) cut into 10 emblems, edge-cleaned,
           each fitted into a transparent square canvas.
  ohaeng/  emblm.png (5 circles in a row) cut into 5 icons.
  letter/seal.png   seal-original.webp with the outer-margin specks removed
           and cropped tight.
  lucky/   lucky10.png (5x2 sheet of lucky objects) cut into 10 pictures,
           same treatment as ilgan/.

Build a single group with e.g.  --only lucky
"""
from __future__ import annotations

import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets-src"
OUT = ROOT / "public" / "assets"

# ---------------------------------------------------------------- mapping --
WOLHA = {
    "월하와 붉은 인연의 달밤.png": "keyvisual.png",
    "운명의 붉은 실을 건네는 월하.png": "pose-greet.png",
    "붉은 실을 쥔 월하.png": "pose-thread.png",
    "고요한 서예의 순간.png": "pose-letter.png",
    "은빛 머리의 남색 로브 캐릭터.png": "face-smirk.png",
    "은빛 머리의 냉미남 한복 초상화.png": "face-serious.png",
    "은발 한복 남성의 놀란 표정.png": "face-surprised.png",
    "은발 한복의 애달픈 눈빛.png": "face-worried.png",
    "다정한 은발의 월하, 한복 초상.png": "face-warm.png",
}
# korean10.png, row-major (top row left->right, then bottom row)
ILGAN = [
    "gap-mok", "eul-mok", "byeong-hwa", "jeong-hwa", "mu-to",
    "gi-to", "gyeong-geum", "sin-geum", "im-su", "gye-su",
]
ILGAN_GRID = (5, 2)  # columns, rows
# lucky10.png, row-major. Top row: orchid pot, lantern, moon jar, brass bell,
# inkstone. Bottom row: comb, lucky pouch, buncheong cup, silver hairpin,
# gourd dipper.  The names match LUCKY in src/lib/lucky.ts.
LUCKY = [
    "mok-1", "hwa-1", "to-1", "geum-1", "su-1",
    "mok-2", "hwa-2", "to-2", "geum-2", "su-2",
]
LUCKY_GRID = (5, 2)
# emblm.png, left->right
OHAENG = ["mok", "hwa", "to", "geum", "su"]
FRAMES = {"card1.png": "share-solo.png", "card2.png": "share-pair.png"}
FRAME_SIZE = (1080, 1920)

# ----------------------------------------------------------------- tuning --
SOLID_T = 128          # alpha >= this counts as "ink" when segmenting
MIN_PIECE_AREA = 40    # solid components smaller than this are specks

ILGAN_CANVAS = 400     # square output size
ILGAN_PAD = 0.06       # padding per side, fraction of the canvas
ILGAN_KEEP_RADIUS = 2.5   # px of soft edge kept around the solid shape
# alpha curve (a0, a1, b0, b1): <= a0 -> 0, ramp up to identity at a1,
# identity until b0, then stretched so that >= b1 becomes fully opaque.
# Kills the faint glow / noise and makes the body (stored at ~250) solid
# without thinning the soft part of the outlines.
ILGAN_LEVELS = (16, 64, 200, 236)
ILGAN_ERODE = 0.0         # 0..1 : extra 1px alpha erosion (not needed, see rematte)

# Edge re-matting (see rematte()).  The sheets were drawn on a light ivory
# page before the background was removed; PAGE is that page colour.
PAGE = (245.0, 233.0, 216.0)   # #F5E9D8
TRUSTED_ALPHA = 200  # pixels this opaque are trusted: they may donate colour
RIM_DEPTH = 2.0      # trusted pixels shallower than this (px) are "rim"
RIM_SEARCH = 2       # px radius a rim pixel searches inward for its outline
OUTER_SEARCH = 3     # same, for the soft (untrusted) pixels around the shape
REMATTE_TOL = 9.0    # max per-channel change allowed on the ivory page
MIN_COVER = 0.45     # only pixels that are at least this much "outline" are
                     # re-matted; lighter ones (soft cream fades) are left alone
FADE_WIDTH = 2       # soft areas that fit a disc of this radius are treated
                     # as intentional fades and are never re-matted
# Soft edges: besides the KEEP_RADIUS ring, pixels at least SOFT_ALPHA opaque
# that hang on to the shape are kept up to SOFT_RADIUS px away (watercolour
# style fades).  The background remover's noise is fainter than that.
SOFT_ALPHA = 24
SOFT_RADIUS = 10.0

OHAENG_DIAMETER = 420  # every icon is resampled to exactly this circle
OHAENG_PAD = 10        # px of transparent padding per side -> 440x440
OHAENG_LEVELS = (16, 64, 200, 240)
# The source sheet is squashed ~2.4% horizontally (circles are ~412x421).
# True: stretch each icon back to a true circle. False: keep the pixels 1:1
# and only centre them.
OHAENG_NORMALIZE_CIRCLE = True

SEAL_INK_T = 48        # alpha >= this is stamp ink
SEAL_KEEP_RADIUS = 4   # px of soft edge kept around ink
SEAL_MIN_ALPHA = 6     # anything fainter is dropped
SEAL_PAD = 6           # px of transparent padding around the stamp
# rows of paper.png (1086x1448) used as the repeatable middle of the letter
LETTER_MID_ROWS = (415, 861)

EIGHT = np.ones((3, 3), bool)


# ---------------------------------------------------------------- helpers --
def load_rgba(path: Path) -> np.ndarray:
    return np.array(Image.open(path).convert("RGBA"))


def save_png(arr: np.ndarray, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    arr = arr.copy()
    arr[arr[..., 3] == 0] = 0  # no hidden colour under fully transparent px
    Image.fromarray(arr, "RGBA").save(path, optimize=True)


def levels(alpha: np.ndarray, a0: float, a1: float, b0: float, b1: float) -> np.ndarray:
    """Piecewise-linear alpha curve, see ILGAN_LEVELS."""
    a = alpha.astype(np.float32)
    return np.interp(a, [0, a0, a1, b0, b1, 255], [0, 0, a1, b0, 255, 255])


def solid_components(alpha: np.ndarray):
    """Label the solid (alpha >= SOLID_T) shapes, dropping tiny specks."""
    lab, n = ndi.label(alpha >= SOLID_T, structure=EIGHT)
    areas = ndi.sum(np.ones(alpha.shape, np.uint32), lab, np.arange(1, n + 1))
    for i, area in enumerate(areas, start=1):
        if area < MIN_PIECE_AREA:
            lab[lab == i] = 0
    ids = [i for i, area in enumerate(areas, start=1) if area >= MIN_PIECE_AREA]
    return lab, ids


LUMA = np.array([0.299, 0.587, 0.114], np.float32)


def disc(r: int) -> np.ndarray:
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r + 1


def rematte(rgb: np.ndarray, alpha: np.ndarray):
    """Re-matte the soft edge pixels and the 1px rim of a cut-out.

    The background remover left pixels around each shape whose colour is a
    blend of the artwork's outline and the old ivory page; on a dark page
    they show up as a pale halo.  For each such pixel we look a couple of px
    *inward* for a darker trusted colour F (the outline the pixel was
    blended from) and replace the pixel by "F at a lower alpha", the alpha
    chosen so that the pixel composited on the ivory page keeps its luma.

    Safety rules
      * the result on ivory must stay within REMATTE_TOL of the original in
        every channel (the edit is invisible on the page the art was drawn
        for) - this protects e.g. a gold line next to a black one, because F
        must really explain the pixel's colour;
      * the pixel must be at least MIN_COVER "outline" - light soft fades
        are artwork, not halo, and are left alone;
      * wide soft areas (more than ~2*FADE_WIDTH px across) are intentional
        fades and are skipped together with the pixels bordering them;
      * trusted pixels deeper than the rim keep colour and alpha exactly.
    Among acceptable donors the darkest wins.
    """
    h, w = alpha.shape
    page = np.array(PAGE, np.float32)
    page_l = float(page @ LUMA)
    c = rgb.astype(np.float32)
    a01 = alpha.astype(np.float32) / 255.0
    trusted = alpha >= TRUSTED_ALPHA
    depth = ndi.distance_transform_edt(trusted).astype(np.float32)
    band = (alpha > 0) & (depth < RIM_DEPTH)
    # wide soft areas are artwork (watercolour fades), not halo: keep them
    # and the trusted pixels bordering them out of the band
    soft = ~trusted & (alpha >= SOFT_ALPHA)
    fade = ndi.binary_opening(soft, structure=disc(FADE_WIDTH))
    band &= ~ndi.binary_dilation(fade, structure=disc(2))
    on_page = c * a01[..., None] + page * (1 - a01[..., None])
    on_page_l = on_page @ LUMA
    c_l = c @ LUMA

    def new_alpha(f_l):
        return np.clip((page_l - on_page_l) / np.maximum(page_l - f_l, 1.0), 0, 1)

    def cover(f_l):  # how much of the pixel's colour is F rather than page
        return (page_l - c_l) / np.maximum(page_l - f_l, 1.0)

    best_l = np.full((h, w), np.inf, np.float32)
    best_c = rgb.copy()
    best_a = a01.copy()
    r = OUTER_SEARCH
    donor_ok = np.pad(trusted, r)
    pc = np.pad(c, ((r, r), (r, r), (0, 0)))
    pd = np.pad(depth, r)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            d2 = dx * dx + dy * dy
            if d2 == 0 or d2 > r * r + 1:
                continue
            win = (slice(r + dy, r + dy + h), slice(r + dx, r + dx + w))
            f = pc[win]
            f_l = f @ LUMA
            ok = band & donor_ok[win] & (pd[win] >= depth + 0.4) & (f_l < c_l - 4)
            if d2 > RIM_SEARCH * RIM_SEARCH + 1:
                ok &= ~trusted  # only soft pixels may reach this far
            ok &= cover(f_l) >= MIN_COVER
            if not ok.any():
                continue
            na = new_alpha(f_l)
            new_on_page = f * na[..., None] + page * (1 - na[..., None])
            err = np.abs(new_on_page - on_page).max(-1)
            ok &= (err <= REMATTE_TOL) & (f_l < best_l)
            best_l = np.where(ok, f_l, best_l)
            best_a = np.where(ok, na, best_a)
            best_c[ok] = pc[win][ok].astype(np.uint8)
    # Soft pixels that found no donor: borrow the (already cleaned) colour of
    # the nearest trusted pixel, again luma-preserving on the page.  At these
    # alphas a small hue shift is invisible.
    idx = ndi.distance_transform_edt(~trusted, return_distances=False,
                                     return_indices=True)
    f = best_c[idx[0], idx[1]].astype(np.float32)
    f_l = f @ LUMA
    todo = (band & ~trusted & ~np.isfinite(best_l) & (f_l < c_l - 4)
            & (cover(f_l) >= MIN_COVER))
    best_a = np.where(todo, np.minimum(new_alpha(f_l), a01), best_a)
    best_c[todo] = f[todo].astype(np.uint8)
    return best_c, best_a * 255.0


def resize_rgba(arr: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    """Lanczos resize in premultiplied alpha (no colour bleeding at edges)."""
    if (arr.shape[1], arr.shape[0]) == size:
        return arr
    f = arr.astype(np.float32)
    a = f[..., 3] / 255.0
    chans = [f[..., c] * a for c in range(3)] + [f[..., 3]]
    res = [np.asarray(Image.fromarray(c, "F").resize(size, Image.LANCZOS))
           for c in chans]
    ra = np.clip(res[3], 0, 255)
    ra[ra < 3] = 0
    # Lanczos ringing leaves detached, barely visible (alpha < ~6) islands a
    # couple of px off the edge: drop every island that never gets solid.
    lab, n = ndi.label(ra > 0, structure=EIGHT)
    if n:
        peak = ndi.maximum(ra, lab, np.arange(1, n + 1))
        ra[np.isin(lab, np.flatnonzero(peak < 32) + 1)] = 0
    out = np.zeros((size[1], size[0], 4), np.float32)
    nz = ra > 0
    for c in range(3):
        out[..., c][nz] = res[c][nz] / (ra[nz] / 255.0)
    out[..., 3] = ra
    return np.clip(np.rint(out), 0, 255).astype(np.uint8)


def bbox(mask: np.ndarray):
    ys, xs = np.where(mask)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def center_on_canvas(arr: np.ndarray, canvas: int) -> np.ndarray:
    h, w = arr.shape[:2]
    out = np.zeros((canvas, canvas, 4), np.uint8)
    x, y = (canvas - w) // 2, (canvas - h) // 2
    out[y:y + h, x:x + w] = arr
    return out


def cut_piece(img: np.ndarray, lab: np.ndarray, owner: np.ndarray, ids,
              keep_radius: float, lv, erode: float = 0.0) -> np.ndarray:
    """Extract the shape made of solid components `ids`, cleaned and cropped.

    Only pixels within `keep_radius` of the shape's own solid pixels survive,
    and only where this shape is the nearest one, so neither far-away specks
    nor a neighbouring emblem can leak in.
    """
    alpha = img[..., 3]
    mine = np.isin(lab, ids)
    dist = ndi.distance_transform_edt(~mine)
    soft_lab, _ = ndi.label((alpha >= SOFT_ALPHA) & (dist <= SOFT_RADIUS),
                            structure=EIGHT)
    soft = np.isin(soft_lab, np.unique(soft_lab[mine])) & (soft_lab > 0)
    region = ((dist <= keep_radius) | soft) & np.isin(owner, ids)
    x0, y0, x1, y1 = bbox(region)
    sl = (slice(y0, y1), slice(x0, x1))
    a_src = np.where(region[sl], alpha[sl], 0)
    rgb, a = rematte(img[sl][..., :3], a_src)
    a = levels(a, *lv)
    if erode > 0:
        a = (1 - erode) * a + erode * ndi.grey_erosion(a, footprint=EIGHT)
    a = np.clip(np.rint(a), 0, 255).astype(np.uint8)
    out = np.dstack([rgb, a])
    bx0, by0, bx1, by1 = bbox(a > 0)
    return out[by0:by1, bx0:bx1]


def owner_map(lab: np.ndarray) -> np.ndarray:
    """For every pixel, the label of the nearest solid component."""
    idx = ndi.distance_transform_edt(lab == 0, return_distances=False,
                                     return_indices=True)
    return lab[idx[0], idx[1]]


# ------------------------------------------------------------------ steps --
def copy_originals() -> None:
    for src, dst in WOLHA.items():
        d = OUT / "wolha" / dst
        d.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SRC / src, d)  # byte-identical: art is never touched
        print(f"wolha/{dst:20s} {Image.open(d).size}  (byte copy)")
    d = OUT / "letter" / "paper.png"
    d.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(SRC / "letters.png", d)
    print(f"letter/paper.png      {Image.open(d).size}  (byte copy)")


def build_frames() -> None:
    for src, dst in FRAMES.items():
        im = Image.open(SRC / src).convert("RGB")
        d = OUT / "frame" / dst
        d.parent.mkdir(parents=True, exist_ok=True)
        im.resize(FRAME_SIZE, Image.LANCZOS).save(d, optimize=True)
        print(f"frame/{dst:20s} {im.size} -> {FRAME_SIZE}")


def build_ilgan() -> None:
    build_sheet("korean10.png", ILGAN, ILGAN_GRID, "ilgan")


def build_lucky() -> None:
    build_sheet("lucky10.png", LUCKY, LUCKY_GRID, "lucky")


def build_sheet(source: str, names: list[str], grid: tuple[int, int], group: str) -> None:
    """Cut a cols x rows sheet of cut-outs into one square picture each."""
    img = load_rgba(SRC / source)
    h, w = img.shape[:2]
    cols, rows = grid
    lab, ids = solid_components(img[..., 3])
    owner = owner_map(lab)
    # group components per grid cell by centroid (raindrops / bubbles are
    # separate components that belong to the emblem of their cell)
    cells: dict[int, list[int]] = {i: [] for i in range(cols * rows)}
    for i, (cy, cx) in zip(ids, ndi.center_of_mass(lab > 0, lab, ids)):
        cells[int(cy * rows / h) * cols + int(cx * cols / w)].append(i)
    inner = round(ILGAN_CANVAS * (1 - 2 * ILGAN_PAD))
    for n, name in enumerate(names):
        assert cells[n], f"no picture found in grid cell {n} ({name})"
        piece = cut_piece(img, lab, owner, cells[n], ILGAN_KEEP_RADIUS,
                          ILGAN_LEVELS, ILGAN_ERODE)
        ph, pw = piece.shape[:2]
        s = inner / max(pw, ph)
        size = (max(1, round(pw * s)), max(1, round(ph * s)))
        save_png(center_on_canvas(resize_rgba(piece, size), ILGAN_CANVAS),
                 OUT / group / f"{name}.png")
        print(f"{group}/{name:14s} pieces={len(cells[n])} src={pw}x{ph} "
              f"scale={s:.2f} -> {ILGAN_CANVAS}x{ILGAN_CANVAS}")


def build_ohaeng() -> None:
    img = load_rgba(SRC / "emblm.png")
    lab, ids = solid_components(img[..., 3])
    owner = owner_map(lab)
    objs = ndi.find_objects(lab)
    ids = sorted(ids, key=lambda i: objs[i - 1][1].start)
    assert len(ids) == len(OHAENG), f"expected 5 circles, found {len(ids)}"
    canvas = OHAENG_DIAMETER + 2 * OHAENG_PAD
    for i, name in zip(ids, OHAENG):
        piece = cut_piece(img, lab, owner, [i], 2.0, OHAENG_LEVELS)
        ph, pw = piece.shape[:2]
        if OHAENG_NORMALIZE_CIRCLE:
            piece = resize_rgba(piece, (OHAENG_DIAMETER, OHAENG_DIAMETER))
        save_png(center_on_canvas(piece, canvas), OUT / "ohaeng" / f"{name}.png")
        print(f"ohaeng/{name:5s} src={pw}x{ph} -> {canvas}x{canvas}")


def build_seal() -> None:
    img = load_rgba(SRC / "seal-original.webp")
    alpha = img[..., 3]
    ink = alpha >= SEAL_INK_T
    lab, n = ndi.label(ink, structure=EIGHT)
    areas = ndi.sum(ink, lab, np.arange(1, n + 1))
    # stamp = every ink blob within reach of the big body; lone far-away
    # blobs (there are none above the ink threshold today) would be dropped
    big = np.isin(lab, [i for i, a in enumerate(areas, 1) if a >= 2000])
    near = ndi.distance_transform_edt(~big) <= 24
    keep_ids = [i for i in range(1, n + 1)
                if near[lab == i].any()]
    stamp = np.isin(lab, keep_ids)
    region = ndi.distance_transform_edt(~stamp) <= SEAL_KEEP_RADIUS
    a = np.where(region & (alpha >= SEAL_MIN_ALPHA), alpha, 0).astype(np.uint8)
    # faint dust right next to the stamp that never reaches ink strength
    dust, nd = ndi.label(a > 0, structure=EIGHT)
    peak = ndi.maximum(a, dust, np.arange(1, nd + 1))
    a[np.isin(dust, np.flatnonzero(peak < SEAL_INK_T) + 1)] = 0
    out = np.dstack([img[..., :3], a])
    x0, y0, x1, y1 = bbox(a > 0)
    p = SEAL_PAD
    out = out[max(0, y0 - p):y1 + p, max(0, x0 - p):x1 + p]
    save_png(out, OUT / "letter" / "seal.png")
    print(f"letter/seal.png       {img.shape[1]}x{img.shape[0]} -> "
          f"{out.shape[1]}x{out.shape[0]}")


def build_letter_slices() -> None:
    """Cut the letter paper into three pieces so a long letter can grow.

    The top piece carries the moon motif, the bottom piece the red thread.
    The middle piece is plain paper whose torn edges sit at the same x at
    its first and last row, so it repeats vertically without a visible step.
    """
    paper = Image.open(OUT / "letter" / "paper.png")
    width, height = paper.size
    for name, (y0, y1) in {
        "paper-top": (0, LETTER_MID_ROWS[0]),
        "paper-mid": LETTER_MID_ROWS,
        "paper-bottom": (LETTER_MID_ROWS[1], height),
    }.items():
        part = paper.crop((0, y0, width, y1))
        part.save(OUT / "letter" / f"{name}.png")
        print(f"letter/{name}.png  {part.size[0]}x{part.size[1]}")


GROUPS = {
    "wolha": copy_originals, "frame": build_frames, "ilgan": build_ilgan,
    "ohaeng": build_ohaeng, "seal": build_seal, "letter": build_letter_slices,
    "lucky": build_lucky,
}


def main() -> None:
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    for name, build in GROUPS.items():
        if only in (None, name):
            build()


if __name__ == "__main__":
    main()
