"""Generate FormReady India PNG icons (requires Pillow: pip install Pillow)."""
from PIL import Image, ImageDraw
import os
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'extension', 'icons')
os.makedirs(out, exist_ok=True)
S = 512
img = Image.new('RGBA', (S, S), (0,0,0,0))
d = ImageDraw.Draw(img)
# rounded square background, indigo gradient-ish (two layers)
d.rounded_rectangle([8,8,S-8,S-8], radius=110, fill=(79,70,229,255))
d.rounded_rectangle([8,S//2,S-8,S-8], radius=110, fill=(67,56,202,255))
d.rectangle([8,S//2,S-8,S-120], fill=(67,56,202,255))
# document
d.rounded_rectangle([150,86,362,426], radius=26, fill=(255,255,255,255))
# folded corner
d.polygon([(300,86),(362,148),(300,148)], fill=(199,210,254,255))
# photo box on document
d.rounded_rectangle([182,140,262,240], radius=12, outline=(249,115,22,255), width=10)
d.ellipse([206,162,238,194], fill=(249,115,22,255))
d.polygon([(188,234),(222,196),(244,218),(256,206),(256,234)], fill=(249,115,22,255))
# text lines
for i,y in enumerate([282,318,354]):
    d.rounded_rectangle([182,y,182+(150 if i<2 else 104),y+16], radius=8, fill=(203,213,225,255))
# green check badge
d.ellipse([306,318,442,454], fill=(22,163,74,255), outline=(255,255,255,255), width=12)
d.line([(340,388),(366,414),(412,356)], fill=(255,255,255,255), width=26, joint='curve')
for size in (16,32,48,128):
    img.resize((size,size), Image.LANCZOS).save(f'{out}/icon{size}.png')
img.save(os.path.join(out, 'icon512.png'))
print('icons done')
