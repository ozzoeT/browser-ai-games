"""Compone gli atlanti dei dinosauri (bordo cartoon, colori vivi, WebP) e li inserisce in index.html fra i segni DINO-SPRITES.
   python build_dinos.py <cartella con i png di render_dinos.py>      (serve Pillow + numpy)"""
import sys, json, base64, io, os
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
D = sys.argv[1]; HTML = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'index.html'); B = 4; OL = (42, 30, 46)
GR = {'run': 0, 'urlo': 1, 'idle': 2, 'aria': 3}; out = {}
for g in ('rex', 'tri', 'ste', 'rap'):
    J = json.load(open(f'{D}/{g}.json')); px = J['px']; fr = []
    for i, m in enumerate(J['frames']):
        im = Image.open(f'{D}/{g}_{i:02d}.png').convert('RGBA'); big = Image.new('RGBA', (im.width+2*B, im.height+2*B)); big.paste(im, (B, B))
        rgb = ImageEnhance.Brightness(ImageEnhance.Color(big.convert('RGB')).enhance(1.22)).enhance(1.08); al = big.getchannel('A')
        bordo = al.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.7))
        a = np.asarray(al, np.float32)[..., None]/255; o = np.asarray(bordo, np.float32)[..., None]/255; o = np.maximum(o, a)
        c = (np.asarray(rgb, np.float32)*a+np.array(OL, np.float32)*(o-a))/np.maximum(o, 1e-4)
        f = Image.fromarray(np.dstack([c, o*255]).clip(0, 255).astype(np.uint8)); bb = f.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
        fr.append((f.crop(bb), m, m['x']+(bb[0]-B)/px, m['y']+(bb[1]-B)/px))
    AW = 2400; x = y = rh = 0; pos = []
    for im, *_ in fr:
        if x+im.width > AW: x = 0; y += rh+2; rh = 0
        pos.append((x, y)); x += im.width+2; rh = max(rh, im.height)
    A = Image.new('RGBA', (AW, y+rh)); F = []
    for (im, m, ox, oy), (ax, ay) in zip(fr, pos):
        A.paste(im, (ax, ay)); F.append([GR[m['g']], ax, ay, im.width, im.height, round(ox, 1), round(oy, 1), round(m['s'][0], 1), round(m['s'][1], 1), round(m['a'], 3), round(m['m'][0], 1), round(m['m'][1], 1)])
    b = io.BytesIO(); A.save(b, 'WEBP', quality=82, method=6, alpha_quality=88); out[g] = dict(px=px, f=F, src='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()); print(g, len(F), A.size, round(len(b.getvalue())/1e6, 2), 'MB')
s = open(HTML, encoding='utf8').read(); a, z = '/*DINO-SPRITES*/', '/*FINE-SPRITES*/'; i, j = s.index(a)+len(a), s.index(z)
s = s[:i]+json.dumps(out, separators=(',', ':'))+s[j:]; open(HTML, 'w', encoding='utf8', newline='').write(s); print('index.html', round(len(s)/1e6, 2), 'MB')
