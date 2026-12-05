from pathlib import Path

from PIL import Image

SRC = Path(
    r"C:\Users\Kali\.cursor\projects\c-Users-Kali-Workspace-portfolio\assets"
    r"\composer-annotation-068fded1-acec-4090-ab51-f66fb26da69d.png"
)
OUT_DIR = Path(r"c:\Users\Kali\Workspace\portfolio\components\pkg")
OUT_DIR.mkdir(parents=True, exist_ok=True)

CROPS: list[tuple[str, tuple[int, int, int, int]]] = [
    ("watering-can", (10, 20, 330, 340)),
    ("spray-bottle", (335, 20, 520, 340)),
    ("plant-fertilizer-bottle", (540, 20, 720, 340)),
    ("fertilizer-bag", (720, 20, 1015, 340)),
    ("trowel", (10, 340, 220, 675)),
    ("pruning-shears", (200, 330, 400, 680)),
    ("gardening-gloves", (405, 340, 615, 675)),
    ("potted-plant", (605, 340, 825, 675)),
    ("garden-hose", (800, 340, 1020, 675)),
]


def luma(r: int, g: int, b: int) -> float:
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def is_annotation_mark(r: int, g: int, b: int) -> bool:
    # Bright red annotation strokes + leftover yellow/brown/orange fringes.
    if r > 110 and r - g > 40 and r - b > 40:
        return True
    if r > 100 and g > 60 and b < 80 and r >= g and (r - b) > 35:
        return True
    return False


def heal_marks(im: Image.Image) -> Image.Image:
    """Heal annotation strokes by blending across the mark axis."""
    out = im.copy()
    px = out.load()
    w, h = out.size

    def sample(x: int, y: int) -> tuple[int, int, int, int] | None:
        if not (0 <= x < w and 0 <= y < h):
            return None
        r, g, b, a = px[x, y]
        if is_annotation_mark(r, g, b):
            return None
        return (r, g, b, a)

    def blend(
        a: tuple[int, int, int, int] | None,
        b: tuple[int, int, int, int] | None,
        t: float,
    ) -> tuple[int, int, int, int]:
        if a and b:
            return tuple(int(round(a[c] * (1 - t) + b[c] * t)) for c in range(4))  # type: ignore[return-value]
        if a:
            return a
        if b:
            return b
        return (0, 0, 0, 255)

    # Vertical strokes: heal left/right.
    for y in range(h):
        x = 0
        while x < w:
            if not is_annotation_mark(*px[x, y][:3]):
                x += 1
                continue
            start = x
            while x < w and is_annotation_mark(*px[x, y][:3]):
                x += 1
            left = None
            for lx in range(start - 1, max(-1, start - 14), -1):
                left = sample(lx, y)
                if left is not None:
                    break
            right = None
            for rx in range(x, min(w, x + 14)):
                right = sample(rx, y)
                if right is not None:
                    break
            width = max(1, x - start)
            for i, cx in enumerate(range(start, x)):
                px[cx, y] = blend(left, right, (i + 1) / (width + 1))

    # Horizontal strokes: heal up/down.
    for x in range(w):
        y = 0
        while y < h:
            if not is_annotation_mark(*px[x, y][:3]):
                y += 1
                continue
            start = y
            while y < h and is_annotation_mark(*px[x, y][:3]):
                y += 1
            up = None
            for uy in range(start - 1, max(-1, start - 14), -1):
                up = sample(x, uy)
                if up is not None:
                    break
            down = None
            for dy in range(y, min(h, y + 14)):
                down = sample(x, dy)
                if down is not None:
                    break
            height = max(1, y - start)
            for i, cy in enumerate(range(start, y)):
                px[x, cy] = blend(up, down, (i + 1) / (height + 1))

    return out


def extract(crop: Image.Image, pad: int = 10) -> Image.Image:
    px = crop.load()
    w, h = crop.size
    minx, miny, maxx, maxy = w, h, -1, -1
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if is_annotation_mark(r, g, b):
                continue
            if a > 8 and luma(r, g, b) > 14:
                minx = min(minx, x)
                maxx = max(maxx, x)
                miny = min(miny, y)
                maxy = max(maxy, y)
    if maxx < 0:
        return Image.new("RGBA", (1, 1), (0, 0, 0, 0))

    left = max(0, minx - pad)
    top = max(0, miny - pad)
    right = min(w, maxx + pad + 1)
    bottom = min(h, maxy + pad + 1)
    out = crop.crop((left, top, right, bottom)).convert("RGBA")
    opx = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = opx[x, y]
            if is_annotation_mark(r, g, b):
                opx[x, y] = (0, 0, 0, 0)
                continue
            value = luma(r, g, b)
            if value <= 10:
                opx[x, y] = (r, g, b, 0)
            elif value < 26:
                opx[x, y] = (r, g, b, int((value - 10) / 16 * a))
    return out


def main() -> None:
    sheet = heal_marks(Image.open(SRC).convert("RGBA"))
    sheet = heal_marks(sheet)

    for old in OUT_DIR.glob("*.png"):
        old.unlink()

    for name, box in CROPS:
        crop = extract(sheet.crop(box))
        path = OUT_DIR / f"{name}.png"
        crop.save(path)
        print("saved", path.name, crop.size)


if __name__ == "__main__":
    main()
