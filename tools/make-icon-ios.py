# 生成 iOS App Store 图标：1024×1024、直角、无透明
from PIL import Image, ImageDraw, ImageFont
import os

OUT = r'D:\本机电脑查询\restart-life-app\store-assets\ios'
os.makedirs(OUT, exist_ok=True)

INK = (38, 40, 43)
PAPER = (255, 255, 255)
ORANGE = (217, 123, 46)


def font(size):
    for p in [r'C:\Windows\Fonts\msyhbd.ttc', r'C:\Windows\Fonts\msyh.ttc', r'C:\Windows\Fonts\simhei.ttf']:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


S = 1024
img = Image.new('RGB', (S, S), INK)  # RGB：无 alpha，满足 iOS 要求
d = ImageDraw.Draw(img)

f = font(int(560))
text = '奇'
bbox = d.textbbox((0, 0), text, font=f)
tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
d.text(((S - tw) / 2 - bbox[0], (S - th) / 2 - bbox[1]), text, font=f, fill=PAPER)

r = 38
cx, cy = S - 170, S - 170
d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ORANGE)

path = os.path.join(OUT, 'icon-1024.png')
img.save(path, 'PNG', optimize=True)

chk = Image.open(path)
print('输出', path, chk.size, chk.mode, os.path.getsize(path), 'bytes')
