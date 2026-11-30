# 生成「做过」的应用图标：深底 + 白色「做」
from PIL import Image, ImageDraw, ImageFont
import os

OUT = r'D:\本机电脑查询\restart-life-app\design-demos\icons'
os.makedirs(OUT, exist_ok=True)

INK = (38, 40, 43, 255)     # #26282b
PAPER = (255, 255, 255, 255)
ORANGE = (217, 123, 46, 255)


def font(size, bold=True):
    cands = [r'C:\Windows\Fonts\msyhbd.ttc', r'C:\Windows\Fonts\msyh.ttc',
             r'C:\Windows\Fonts\simhei.ttf']
    for p in cands:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def draw(size):
    img = Image.new('RGBA', (size, size), INK)
    d = ImageDraw.Draw(img)
    s = size / 512.0

    f = font(int(300 * s))
    text = '做'
    bbox = d.textbbox((0, 0), text, font=f)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((size - tw) / 2 - bbox[0], (size - th) / 2 - bbox[1] - int(8 * s)), text, font=f, fill=PAPER)

    # 右下角一个小点：表示「已记录」，不是隐喻
    r = int(16 * s)
    cx, cy = size - int(74 * s), size - int(74 * s)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ORANGE)
    return img


for px in (192, 512):
    draw(px).convert('RGB').save(os.path.join(OUT, f'icon-{px}.png'), 'PNG', optimize=True)
    print('icon', px)
