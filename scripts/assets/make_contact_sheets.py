#!/usr/bin/env python3
"""Render QA contact sheets for the cut-out assets in public/assets/.

    python3 -I scripts/assets/make_contact_sheets.py <output-dir>

Writes ilgan-navy.png, ilgan-ivory.png, ohaeng-navy.png, seal-ivory.png and
edges-zoom.png (3x nearest-neighbour crops, original sheet above / output
below) into <output-dir>.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets-src"
OUT = ROOT / "public" / "assets"
NAVY, IVORY = (16, 22, 53), (245, 233, 216)
ILGAN = ["gap-mok", "eul-mok", "byeong-hwa", "jeong-hwa", "mu-to",
         "gi-to", "gyeong-geum", "sin-geum", "im-su", "gye-su"]
OHAENG = ["mok", "hwa", "to", "geum", "su"]


def on(bg, im):
    base = Image.new("RGBA", im.size, bg + (255,))
    base.alpha_composite(im.convert("RGBA"))
    return base.convert("RGB")


def sheet(paths, cols, bg, cell, gap=12, label=24):
    rows = -(-len(paths) // cols)
    fg = (255, 255, 255) if sum(bg) < 380 else (40, 40, 40)
    line = tuple((c + f) // 2 for c, f in zip(bg, fg))
    W = cols * cell + (cols + 1) * gap
    H = rows * (cell + label) + (rows + 1) * gap
    out = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(out)
    for i, p in enumerate(paths):
        im = Image.open(p).convert("RGBA")
        im = on(bg, im).resize((cell, cell), Image.LANCZOS)
        x = gap + (i % cols) * (cell + gap)
        y = gap + (i // cols) * (cell + label + gap)
        out.paste(im, (x, y))
        # thin frame = the asset's canvas edge, to judge padding / centring
        d.rectangle([x - 1, y - 1, x + cell, y + cell], outline=line)
        d.text((x + 2, y + cell + 5), f"{p.parent.name}/{p.name}  "
               f"{Image.open(p).size[0]}x{Image.open(p).size[1]}", fill=fg)
    return out


def zoom(im, box, z=3, bg=NAVY):
    c = on(bg, im.crop(box))
    return c.resize((c.width * z, c.height * z), Image.NEAREST)


def edges(dst):
    src = Image.open(SRC / "korean10.png").convert("RGBA")
    # (label, box in the source sheet, output file, box in the output file)
    items = [
        ("eul-mok (flowering branch)", (440, 40, 620, 200), "eul-mok", (129, 20, 309, 180)),
        ("mu-to (mountain)", (1300, 90, 1480, 250), "mu-to", (24, 79, 204, 239)),
        ("im-su | gye-su gap", (1230, 640, 1410, 800), None, None),
    ]
    tiles = []
    for label, sbox, name, obox in items:
        top = zoom(src, sbox)
        if name:
            bot = zoom(Image.open(OUT / "ilgan" / f"{name}.png").convert("RGBA"), obox)
        else:  # show both neighbours' outputs side by side at their own scale
            a = Image.open(OUT / "ilgan" / "im-su.png").convert("RGBA")
            b = Image.open(OUT / "ilgan" / "gye-su.png").convert("RGBA")
            bot = Image.new("RGB", top.size, NAVY)
            bot.paste(zoom(a, (310, 150, 400, 310)), (0, 0))
            bot.paste(zoom(b, (0, 150, 90, 310)), (270, 0))
        tiles.append((label, top, bot))
    gap, lab = 10, 20
    tw, th = tiles[0][1].size
    W = len(tiles) * tw + (len(tiles) + 1) * gap
    H = 2 * (th + lab) + 3 * gap
    out = Image.new("RGB", (W, H), (60, 60, 60))
    d = ImageDraw.Draw(out)
    for i, (label, top, bot) in enumerate(tiles):
        x = gap + i * (tw + gap)
        d.text((x, gap + 3), f"SOURCE sheet 3x: {label}", fill=(255, 255, 255))
        out.paste(top, (x, gap + lab))
        d.text((x, 2 * gap + lab + th + 3), f"OUTPUT 3x: {label}", fill=(255, 255, 255))
        out.paste(bot, (x, 2 * gap + 2 * lab + th))
    out.save(dst)


def main():
    dst = Path(sys.argv[1])
    dst.mkdir(parents=True, exist_ok=True)
    il = [OUT / "ilgan" / f"{n}.png" for n in ILGAN]
    sheet(il, 5, NAVY, 300).save(dst / "ilgan-navy.png")
    sheet(il, 5, IVORY, 300).save(dst / "ilgan-ivory.png")
    oh = [OUT / "ohaeng" / f"{n}.png" for n in OHAENG]
    sheet(oh, 5, NAVY, 300).save(dst / "ohaeng-navy.png")
    seal = Image.open(OUT / "letter" / "seal.png").convert("RGBA")
    pad = 60
    canvas = Image.new("RGBA", (seal.width + 2 * pad, seal.height + 2 * pad), IVORY + (255,))
    canvas.alpha_composite(seal, (pad, pad))
    d = ImageDraw.Draw(canvas)
    d.rectangle([pad - 1, pad - 1, pad + seal.width, pad + seal.height], outline=(200, 185, 165))
    d.text((pad, 20), f"letter/seal.png  {seal.width}x{seal.height}", fill=(40, 40, 40))
    canvas.convert("RGB").save(dst / "seal-ivory.png")
    edges(dst / "edges-zoom.png")
    for p in sorted(dst.glob("*.png")):
        print(p, Image.open(p).size)


if __name__ == "__main__":
    main()
