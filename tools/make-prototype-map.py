# 把原型各屏拼成一张全景流程图
from PIL import Image, ImageDraw, ImageFont
import os

SRC = r'D:\本机电脑查询\restart-life-app\softcopyright-output\shots-v2'
OUT = r'D:\本机电脑查询\restart-life-app\crops9\prototype-map.png'

# (文件名, 阶段标签, 屏幕标题)
ITEMS = [
    ('01-cover.png',      '入口', '封面'),
    ('09-idea-list.png',  '①', '灵感库'),
    ('10-idea-compose.png','②', '记一条灵感'),
    ('11-idea-detail.png','③', 'AI 判断'),
    ('12-context.png',    '④', '背景卡'),
    ('02-project.png',    '⑤', '立项'),
    ('03-team.png',       '⑥', '团队'),
    ('04-invest.png',     '⑦', '启动资金预估'),
    ('05-tech.png',       '⑧', '开工清单'),
    ('06-order.png',      '⑨', '确认清单'),
    ('07-me.png',         '⑩', '我的'),
    ('13-privacy.png',    '—', '隐私中心'),
]

THUMB_W = 300
GAP = 34
TOP = 176
BOTTOM = 90
BG = (240, 241, 242)
INK = (32, 34, 38)
SUB = (120, 124, 130)

def font(size, bold=False):
    for p in ([r'C:\Windows\Fonts\msyhbd.ttc', r'C:\Windows\Fonts\msyh.ttc'] if bold
              else [r'C:\Windows\Fonts\msyh.ttc', r'C:\Windows\Fonts\msyhbd.ttc']):
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()

def load(name):
    im = Image.open(os.path.join(SRC, name)).convert('RGB')
    # 只保留手机主体：按比例裁掉多余留白
    w, h = im.size
    target_ratio = 402 / 874
    if w / h < target_ratio:
        new_w = int(h * target_ratio)
        left = (new_w - w) // 2
        canvas = Image.new('RGB', (new_w, h), BG)
        canvas.paste(im, (left, 0))
        im = canvas
    else:
        new_h = int(w / target_ratio)
        top = max(0, (h - new_h) // 2)
        im = im.crop((0, top, w, min(h, top + new_h)))
    return im.resize((THUMB_W, int(THUMB_W / target_ratio)), Image.LANCZOS)

thumbs = [load(n) for n, _, _ in ITEMS]
th = thumbs[0].height

W = GAP + len(thumbs) * (THUMB_W + GAP)
H = TOP + th + BOTTOM
canvas = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(canvas)

f_title = font(40, True)
f_sub = font(20)
f_stage = font(19, True)
f_cap = font(21, True)

d.text((GAP, 30), '做过 · 原型全貌', font=f_title, fill=INK)
d.text((GAP, 82), '入口 → 记灵感 → AI 判断 → 背景卡 → 立项 → 团队 → 启动资金预估 → 开工清单 → 确认清单 → 我的', font=f_sub, fill=SUB)

x = GAP
for i, ((name, stage, cap), im) in enumerate(zip(ITEMS, thumbs)):
    y = TOP
    # 卡片阴影
    sh = Image.new('RGB', (THUMB_W + 6, th + 6), BG)
    canvas.paste(sh, (x - 3, y + 3))
    canvas.paste(im, (x, y))
    d.rectangle([x, y, x + THUMB_W - 1, y + th - 1], outline=(214, 216, 220), width=2)

    # 阶段号（左上角圆点）
    if stage not in ('入口', '—'):
        d.ellipse([x + 10, y - 34, x + 46, y + 2], fill=INK)
        tw = d.textlength(stage, font=f_stage)
        d.text((x + 28 - tw / 2, y - 30), stage, font=f_stage, fill=(255, 255, 255))

    # 说明
    tw = d.textlength(cap, font=f_cap)
    d.text((x + (THUMB_W - tw) / 2, y + th + 24), cap, font=f_cap, fill=INK)

    # 箭头
    if i < len(thumbs) - 1:
        ax = x + THUMB_W + 8
        ay = y + th // 2
        d.line([ax, ay, ax + GAP - 16, ay], fill=(150, 154, 160), width=3)
        d.polygon([(ax + GAP - 16, ay - 6), (ax + GAP - 16, ay + 6), (ax + GAP - 4, ay)], fill=(150, 154, 160))

    x += THUMB_W + GAP

canvas.save(OUT, 'PNG')
print('输出', OUT, canvas.size)
