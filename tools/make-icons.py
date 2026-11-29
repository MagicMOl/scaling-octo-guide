# 生成 PWA 图标：纸底 + 胶片框 + 25
from PIL import Image, ImageDraw, ImageFont
import os

OUT = r'D:\本机电脑查询\restart-life-app\design-demos\icons'
os.makedirs(OUT, exist_ok=True)

PAPER = (246, 239, 226, 255)
INK = (28, 25, 19, 255)
ORANGE = (217, 123, 46, 255)


def load_font(size):
    for p in [r'C:\Windows\Fonts\msyh.ttc', r'C:\Windows\Fonts\msyhbd.ttc',
              r'C:\Windows\Fonts\simhei.ttf', r'C:\Windows\Fonts\arialbd.ttf']:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def draw(size):
    img = Image.new('RGBA', (size, size), PAPER)
    d = ImageDraw.Draw(img)
    s = size / 512.0

    # 胶片外框
    pad = int(28 * s)
    box = [pad, pad, size - pad, size - pad]
    r = int(26 * s)
    d.rounded_rectangle(box, radius=r, outline=INK, width=max(2, int(10 * s)))

    # 上下齿孔
    hole_w, hole_h = int(34 * s), int(20 * s)
    for i in range(5):
        x = pad + int(30 * s) + i * int(78 * s)
        d.rounded_rectangle([x, pad + int(16 * s), x + hole_w, pad + int(16 * s) + hole_h],
                            radius=int(4 * s), fill=INK)
        y = size - pad - int(16 * s) - hole_h
        d.rounded_rectangle([x, y, x + hole_w, y + hole_h], radius=int(4 * s), fill=INK)

    # 中间数字 25
    f = load_font(int(210 * s))
    text = '25'
    bbox = d.textbbox((0, 0), text, font=f)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((size - tw) / 2 - bbox[0], (size - th) / 2 - bbox[1]), text, font=f, fill=INK)

    # 一点橙色：底片上的显影痕迹
    d.ellipse([size - int(120 * s), size - int(120 * s), size - int(70 * s), size - int(70 * s)], fill=ORANGE)
    return img


for px in (192, 512):
    img = draw(px)
    img.convert('RGB').save(os.path.join(OUT, f'icon-{px}.png'), 'PNG', optimize=True)
    print('icon', px)
