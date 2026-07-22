from PIL import Image, ImageDraw

PAPER = (243, 236, 221, 255)   # #F3ECDD
INK   = (35, 50, 74, 255)      # #23324A
SEAL  = (122, 46, 46, 255)     # #7A2E2E


def make_icon(size, maskable, filename):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    if maskable:
        draw.rectangle([0, 0, size, size], fill=PAPER)
        pad = size * 0.26
    else:
        draw.rounded_rectangle([0, 0, size, size], radius=size * 0.22, fill=PAPER)
        pad = size * 0.18

    cx, cy = size / 2, size / 2
    w = size - 2 * pad

    # stylised nib (kite shape)
    top = (cx, cy - w * 0.5)
    left = (cx - w * 0.30, cy + w * 0.05)
    right = (cx + w * 0.30, cy + w * 0.05)
    bottom = (cx, cy + w * 0.5)
    draw.polygon([top, right, bottom, left], fill=INK)

    # slit line
    draw.line([(cx, cy - w * 0.12), (cx, cy + w * 0.40)], fill=PAPER, width=max(2, int(size * 0.018)))

    # ink-drop accent
    r = size * 0.05
    dx, dy = cx - w * 0.36, cy - w * 0.40
    draw.ellipse([dx - r, dy - r, dx + r, dy + r], fill=SEAL)

    img.convert('RGB' if maskable else 'RGBA').save(filename)


make_icon(192, False, 'icons/icon-192.png')
make_icon(512, False, 'icons/icon-512.png')
make_icon(180, False, 'icons/icon-180.png')
make_icon(192, True, 'icons/icon-maskable-192.png')
make_icon(512, True, 'icons/icon-maskable-512.png')
print('done')
