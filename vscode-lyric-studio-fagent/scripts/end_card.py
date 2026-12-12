#!/usr/bin/env python3
"""Render the 1080x1920 terminal-window end card for a lyric edit.

    python3 scripts/end_card.py out.png --font assets/CascadiaCode.ttf --slug about-you

Requires Pillow and `toilet` (toilet-fonts) for the ASCII wordmark. Falls back to
plain text when toilet is missing so the card still renders.
"""
import argparse
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
GRAD_FROM = (240, 60, 160)
GRAD_TO = (45, 210, 235)
TEAL = (45, 212, 191)


def ascii_wordmark(word: str) -> list[str]:
    try:
        out = subprocess.run(
            ["toilet", "-f", "mono9", "-w", "60", word],
            capture_output=True, text=True, check=True,
        ).stdout.split("\n")
        lines = [ln.rstrip() for ln in out if ln.strip()]
        if lines:
            return lines
    except (OSError, subprocess.CalledProcessError):
        pass
    return [word]


def gradient_text(lines: list[str], font, char_w: float,
                  width: int, height: int) -> tuple[Image.Image, Image.Image]:
    mask = Image.new("L", (width, height), 0)
    md = ImageDraw.Draw(mask)
    line_h = int(font.size * 1.14)
    for i, ln in enumerate(lines):
        md.text((0, i * line_h), ln, font=font, fill=255)

    grad = Image.new("RGB", (width, height), (0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for x in range(width):
        t = x / max(1, width - 1)
        gd.line(
            [(x, 0), (x, height)],
            fill=tuple(int(GRAD_FROM[i] * (1 - t) + GRAD_TO[i] * t) for i in range(3)),
        )
    return mask, grad


def build(out_path: str, font_path: str, slug: str, handle: str, site: str) -> None:
    img = Image.new("RGB", (W, H), (3, 4, 7))
    d = ImageDraw.Draw(img)

    px, py, pw, ph = 54, 470, 972, 980
    d.rounded_rectangle([px, py, px + pw, py + ph], radius=18,
                        fill=(6, 8, 13), outline=(22, 27, 36), width=2)
    d.rounded_rectangle([px, py, px + pw, py + 72], radius=18, fill=(10, 13, 20))
    d.rectangle([px, py + 52, px + pw, py + 72], fill=(10, 13, 20))
    d.line([(px, py + 72), (px + pw, py + 72)], fill=(22, 27, 36), width=2)
    for i, col in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        d.ellipse([px + 26 + i * 30, py + 28, px + 44 + i * 30, py + 46], fill=col)

    f_title = ImageFont.truetype(font_path, 26)
    f_body = ImageFont.truetype(font_path, 30)
    f_art = ImageFont.truetype(font_path, 30)
    f_big = ImageFont.truetype(font_path, 54)

    d.text((px + 150, py + 22), f"{site} — zsh — 120\u00d736", font=f_title, fill=(140, 150, 165))

    prompt = f"~/{slug} \u2192 "
    y = py + 116
    d.text((px + 34, y), prompt, font=f_body, fill=TEAL)
    d.text((px + 34 + d.textlength(prompt, font=f_body), y),
           f"bun run {slug}.ts", font=f_body, fill=(235, 240, 248))

    art = ascii_wordmark("JAKY")
    line_h = 34
    art_w = int(d.textlength("X", font=f_art) * max(len(ln) for ln in art))
    ax = px + max(24, (pw - art_w) // 2)
    ay = py + 212

    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    for i, ln in enumerate(art):
        md.text((ax, ay + i * line_h), ln, font=f_art, fill=255)

    grad = Image.new("RGB", (W, H), (0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for x in range(W):
        t = x / (W - 1)
        gd.line([(x, 0), (x, H)],
                fill=tuple(int(GRAD_FROM[i] * (1 - t) + GRAD_TO[i] * t) for i in range(3)))

    glow = mask.filter(ImageFilter.GaussianBlur(26))
    img = Image.composite(Image.blend(img, grad, 0.45), img,
                          glow.point(lambda p: min(255, int(p * 1.4))))
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)

    y = ay + len(art) * line_h + 56
    d.text((px + 34, y), f"// {handle} \u00b7 {site}", font=f_body, fill=(124, 138, 160))
    y += 52
    d.text((px + 34, y), "\u2713 ", font=f_body, fill=(52, 211, 153))
    d.text((px + 34 + d.textlength("\u2713 ", font=f_body), y),
           f"done — 0 errors \u00b7 see you at {site}", font=f_body, fill=(200, 210, 225))

    y += 76
    d.line([(px + 34, y), (px + pw - 34, y)], fill=(22, 27, 36), width=2)
    y += 40
    d.text((px + 34, y), site, font=f_big, fill=(240, 246, 255))
    d.text((px + 34 + d.textlength(f"{site}   ", font=f_big), y + 20),
           handle, font=f_title, fill=TEAL)
    y += 92
    d.text((px + 34, y), "exit 0", font=f_body, fill=(110, 122, 140))
    cx = px + 34 + d.textlength("exit 0  ", font=f_body)
    d.rectangle([cx, y - 2, cx + 16, y + 30], fill=(200, 210, 225))

    scan = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scan)
    for yy in range(0, H, 4):
        sd.line([(0, yy), (W, yy)], fill=(0, 0, 0, 34))
    img = Image.alpha_composite(img.convert("RGBA"), scan).convert("RGB")

    vign = Image.new("L", (W, H), 0)
    ImageDraw.Draw(vign).ellipse([-W * 0.35, -H * 0.3, W * 1.35, H * 1.3], fill=255)
    img = Image.composite(img, Image.new("RGB", (W, H), (0, 0, 0)),
                          vign.filter(ImageFilter.GaussianBlur(240)))

    img.save(out_path)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--font", default="assets/CascadiaCode.ttf")
    ap.add_argument("--slug", default="about-you")
    ap.add_argument("--handle", default="@jakisoft")
    ap.add_argument("--site", default="jaky.dev")
    a = ap.parse_args()
    build(a.out, a.font, a.slug, a.handle, a.site)
    print("saved", a.out)
