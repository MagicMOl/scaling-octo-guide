# Google Play 特色图形：1024×500
from PIL import Image, ImageDraw, ImageFont
import os

OUT = r'D:\本机电脑查询\restart-life-app\store-assets\google-play'
os.makedirs(OUT, exist_ok=True)

W, H = 1024, 500
INK = (35, 37, 41)
PAPER = (246, 247, 248)
GREY = (170, 174, 180)
ORANGE = (217, 123, 46)


def font(size, bold=True):
    paths = [r'C:\Windows\Fonts\msyhbd.ttc', r'C:\Windows\Fonts\msyh.ttc'] if bold else \
            [r'C:\Windows\Fonts\msyh.ttc', r'C:\Windows\Fonts\msyhbd.ttc']
    for p in paths:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


img = Image.new('RGB', (W, H), INK)
d = ImageDraw.Draw(img)

# 左侧符号
f_glyph = font(230)
glyph = '奇'
bb = d.textbbox((0, 0), glyph, font=f_glyph)
gw, gh = bb[2] - bb[0], bb[3] - bb[1]
gx, gy = 96, (H - gh) / 2 - bb[1] - 6
d.text((gx, gy), glyph, font=f_glyph, fill=PAPER)

# 右上角橙点（品牌标记）
r = 8
d.ellipse([W - 96, 72, W - 96 + r * 2, 72 + r * 2], fill=ORANGE)

# 右侧文字
tx = 96 + gw + 66
f_name = font(64)
f_tag = font(28, bold=False)
f_sub = font(22, bold=False)

name = '奇思妙想'
d.text((tx, 168), name, font=f_name, fill=PAPER)

tag = '记一句灵感，看它值不值得做'
d.text((tx, 254), tag, font=f_tag, fill=(226, 228, 231))

tag2 = '再拆成能开工的清单'
d.text((tx, 296), tag2, font=f_tag, fill=(226, 228, 231))

note = '不涉及资金往来与投资建议'
d.text((tx, 366), note, font=f_sub, fill=GREY)

path = os.path.join(OUT, 'feature-1024x500.png')
img.save(path, 'PNG', optimize=True)
print('output', path, img.size, os.path.getsize(path), 'bytes')
