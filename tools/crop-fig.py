from PIL import Image
import os

SRC = r'D:\本机电脑查询\restart-life-app\crops9\fig-thumb.png'
OUT = r'D:\本机电脑查询\restart-life-app\crops9\fig-board.png'

img = Image.open(SRC).convert('RGB')
W, H = img.size
print('缩略图', W, H)

# 画板在左上角，裁一块并放大
box = (0, 0, int(W * 0.13), int(H * 0.30))
crop = img.crop(box)
scale = 4
crop = crop.resize((crop.width * scale, crop.height * scale), Image.LANCZOS)
crop.save(OUT, 'PNG')
print('输出', OUT, crop.size)
