"""Lottatori MakeHuman / MPFB 2 (asset CC0: github.com/makehumancommunity/mpfb2 + makehuman_system_assets) per index_v2.html.

1) in Blender: blender -b --python mpfb_blender.py -- <cartella>   (corpi, capelli, occhi, scheletro game_engine -> .npz)
2) qui:        python build_mpfb.py <cartella>                    (dipinge tute, emblemi, maschere; scrive models3d.js)

Ogni lottatore diventa una sola mesh con una texture-atlante (più la versione "alt" con i colori alternativi), i pesi
delle 53 ossa game_engine vengono raccolti nelle 14 ossa del gioco (come build_quaternius.py) e la parte "corpo" viene
messa per prima nell'indice: index_v2.html disegna il contorno a inchiostro solo su quella (extras.lineTris).
"""
import base64, io, json, math, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

INK = (11, 7, 16)
# colori come CHARS in index_v2.html; 'stripe' = riga laterale, 'mask' = mascherina, 'emblem' = simbolo sul petto
LOOK = {
    'kaira': dict(col=dict(skin='#f0c29a', top='#f4f1ea', sleeve='#f4f1ea', fore='#f4f1ea', pants='#22243a', shin='#d8342a', shoe='#d8342a',
                           glove='#d8342a', belt='#22243a', accent='#d8342a', hair='#2b1b17', stripe='#d8342a', emblem='#d8342a', emblemBg='#f4f1ea'),
                  alt=dict(top='#2a3a72', sleeve='#2a3a72', fore='#2a3a72', pants='#f4f1ea', belt='#2a3a72', shin='#ffc21e', shoe='#ffc21e',
                           glove='#ffc21e', accent='#ffc21e', stripe='#ffc21e', emblem='#ffc21e', emblemBg='#2a3a72'),
                  emblem='sun', collar=True),
    'jin': dict(col=dict(skin='#d9a57c', top='#f08a1e', sleeve='#f08a1e', fore='#1c1c28', pants='#1c1c28', shin='#f08a1e', shoe='#1c1c28',
                         glove='#1c1c28', belt='#1c1c28', accent='#ffe23a', hair='#1a1410', stripe='#ffe23a', mask='#1c1c28',
                         emblem='#1c1c28', emblemBg='#ffe23a'),
                alt=dict(top='#2ab0c8', sleeve='#2ab0c8', shin='#2ab0c8', accent='#f4f1ea', stripe='#f4f1ea', emblemBg='#f4f1ea'),
                emblem='bolt', collar=True),
    'bruno': dict(col=dict(skin='#c98d62', top='#2f8a4a', sleeve=None, fore=None, pants='#34394f', shin='#34394f', shoe='#5a3a22',
                           glove='#e8e2d4', belt='#5a3a22', accent='#ffc531', hair='#3a2414', emblem='#1c1c28', emblemBg='#ffc531'),
                  alt=dict(top='#a8262a', pants='#2a2a30', shin='#2a2a30'),
                  emblem='B', tank=True, glove_t=.8, boot_t=.62),
    'lyra': dict(col=dict(skin='#f3d2c0', top='#2a6fd0', sleeve='#2a6fd0', fore='#2a6fd0', pants='#2a6fd0', shin='#f2f4f8', shoe='#f2f4f8',
                          glove='#f2f4f8', belt='#f2f4f8', accent='#f2f4f8', hair='#a8401e', stripe='#f2f4f8', mask='#c8263a',
                          emblem='#f2f4f8', emblemBg='#c8263a'),
                 alt=dict(top='#c8263a', sleeve='#c8263a', fore='#c8263a', pants='#c8263a', accent='#ffd21e', belt='#ffd21e',
                          emblemBg='#ffd21e', emblem='#c8263a', mask='#1f58a8'),
                 emblem='star', collar=True),
}

# atlante: rettangoli [u0, v0, u1, v1] (origine in alto a sinistra)
AT = 1024
RECT = {'body': (0, 0, .75, 1), 'hair': (.75, 0, 1, .5), 'brows': (.75, .5, 1, .625), 'lashes': (.75, .625, 1, .75), 'eyes': (.75, .75, .875, .875),
        'shoes': (.75, .875, 1, 1)}
ORDER = ['body', 'shoes', 'eyes', 'brows', 'lashes', 'hair']       # corpo e stivali (opachi) prima: hanno il contorno

# ossa game_engine -> gruppi per la pittura e ossa del gioco
# ossa del gioco: [hips, torso, chest, hipF, kneeF, hipB, kneeB, shF, elF, shB, elB, neck, handF, handB]
def group(b):
    s = b.rsplit('_', 1)[-1] if b.endswith(('_l', '_r')) else ''
    n = b[:-2] if s else b
    if n in ('neck_01', 'head'): return 'head', s
    if n == 'upperarm': return 'ua', s
    if n == 'lowerarm': return 'la', s
    if n == 'hand' or n.split('_')[0] in ('thumb', 'index', 'middle', 'ring', 'pinky'): return 'hd', s
    if n == 'thigh': return 'th', s
    if n == 'calf': return 'cf', s
    if n in ('foot', 'ball'): return 'ft', s
    return 'torso', ''


GAME = {('torso', ''): 0, ('head', ''): 11}
for s, (hip, knee, sh, el, hand) in {'r': (3, 4, 7, 8, 12), 'l': (5, 6, 9, 10, 13)}.items():   # x>0 (sinistra) = lato "dietro"
    GAME.update({('th', s): hip, ('cf', s): knee, ('ft', s): knee, ('ua', s): sh, ('la', s): el, ('hd', s): hand})
PG = ['torso', 'head'] + [g + '_' + s for s in 'lr' for g in ('ua', 'la', 'hd', 'th', 'cf', 'ft')]


def hexrgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def raster(uv, tri, W, H, vals):
    """riempie una griglia W x H interpolando vals (n, k) sui triangoli in UV; ritorna (vals_grid, coperto)"""
    out = np.zeros((H, W, vals.shape[1]), np.float32); hit = np.zeros((H, W), bool)
    px = uv * [W, H] - .5
    for t in tri:
        a, b, c = px[t]
        x0, x1 = int(max(0, math.floor(min(a[0], b[0], c[0])))), int(min(W - 1, math.ceil(max(a[0], b[0], c[0]))))
        y0, y1 = int(max(0, math.floor(min(a[1], b[1], c[1])))), int(min(H - 1, math.ceil(max(a[1], b[1], c[1]))))
        if x1 < x0 or y1 < y0: continue
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-12: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        l1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d
        l2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
        l0 = 1 - l1 - l2
        m = (l0 >= -.02) & (l1 >= -.02) & (l2 >= -.02)
        if not m.any(): continue
        v = l0[m, None] * vals[t[0]] + l1[m, None] * vals[t[1]] + l2[m, None] * vals[t[2]]
        out[Y[m], X[m]] = v; hit[Y[m], X[m]] = True
    return out, hit


def dilate(img, hit, n):
    """spande i colori ai bordi delle isole UV (niente cuciture scure col filtro lineare)"""
    img = img.copy(); hit = hit.copy()
    for _ in range(n):
        acc = np.zeros_like(img); cnt = np.zeros(hit.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(np.roll(hit, dy, 0), dx, 1); acc += np.roll(np.roll(img, dy, 0), dx, 1) * sh[..., None]; cnt += sh
        new = (~hit) & (cnt > 0)
        img[new] = acc[new] / cnt[new, None]; hit |= new
    return img


def emblem_mask(kind, n=256):
    """maschera (n x n, 0..1) dell'emblema: centro = centro del petto, lato = 2R"""
    im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); c = n / 2
    if kind == 'sun':
        d.ellipse([c - n * .2, c - n * .2, c + n * .2, c + n * .2], 255)
        for k in range(12):
            a = k * math.pi / 6; r0, r1, w = n * .26, n * .42, .13
            d.polygon([(c + r0 * math.cos(a - w), c + r0 * math.sin(a - w)), (c + r1 * math.cos(a), c + r1 * math.sin(a)),
                       (c + r0 * math.cos(a + w), c + r0 * math.sin(a + w))], 255)
    elif kind == 'star':
        pts = [(c + (n * .42 if k % 2 == 0 else n * .17) * math.sin(k * math.pi / 5), c - (n * .42 if k % 2 == 0 else n * .17) * math.cos(k * math.pi / 5)) for k in range(10)]
        d.polygon(pts, 255)
    elif kind == 'bolt':
        d.polygon([(c + n * .14, c - n * .48), (c - n * .3, c + n * .1), (c - n * .02, c + n * .06), (c - n * .16, c + n * .48),
                   (c + n * .3, c - n * .1), (c + n * .02, c - n * .06)], 255)
    elif kind == 'B':
        try: f = ImageFont.truetype('arialbd.ttf', int(n * .72))
        except OSError: f = ImageFont.load_default()
        d.text((c, c), 'B', fill=255, font=f, anchor='mm')
    return np.asarray(im.filter(ImageFilter.GaussianBlur(1)), np.float32) / 255


def paint_body(P, UV, W, bones, J, look, cols, skin_img):
    """colori della tuta per ogni texel del corpo, decisi in 3D (posizione a riposo + osso dominante)"""
    bw, bh = int(AT * RECT['body'][2]), int(AT * RECT['body'][3])
    gi = np.zeros((len(bones), len(PG)), np.float32)
    for b, n in enumerate(bones):
        g, s = group(n); gi[b, PG.index(g if g in ('torso', 'head') else g + '_' + s)] = 1
    G = W @ gi
    vals = np.c_[P, G, UV]
    grid, hit = raster(UV, TRI_BODY, bw, bh, vals)
    p = grid[..., :3]; g = grid[..., 3:3 + len(PG)]; uv0 = grid[..., 3 + len(PG):]
    lab = np.array(PG)[np.argmax(g, -1)]
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    j = lambda n: np.array(J[n], np.float32)
    H = j('head')[1] + .2 - 0
    pel, nk = j('pelvis'), j('neck_01')
    C = {k: hexrgb(v) for k, v in cols.items() if v}
    skin = C['skin']
    # pelle: texture MakeHuman ricolorata verso il tono del personaggio
    S = np.asarray(skin_img.convert('RGB'), np.float32)
    sx = np.clip((uv0[..., 0] * S.shape[1]).astype(int), 0, S.shape[1] - 1); sy = np.clip((uv0[..., 1] * S.shape[0]).astype(int), 0, S.shape[0] - 1)
    st = S[sy, sx]
    ref = np.median(st[hit & (lab == 'head')], 0)
    skinc = np.clip(st * (skin / ref), 0, 255)
    out = np.zeros((bh, bw, 3), np.float32); key = np.full((bh, bw), '', object)
    def put(m, name):
        m = m & hit
        out[m] = C[name] if name != 'skin' else skinc[m]; key[m] = name
    put(np.ones_like(hit), 'skin')
    waist = pel[1] + .085
    # busto: maglia sopra la vita, cintura, pantaloni sotto
    tor = lab == 'torso'
    top_hi = nk[1] - (.035 if look.get('collar') else .07)
    put(tor & (y >= waist) & (y < top_hi + .03 * (np.abs(x) > .07)), 'top')
    put(tor & (y < waist - .03), 'pants')
    put(tor & (y >= waist - .03) & (y < waist), 'belt')
    if look.get('collar'): put((lab == 'head') & (y < nk[1] + .035) & (y > nk[1] - .06), 'top')
    if look.get('tank'):                                      # canotta: giromanica largo e scollo davanti
        # sagoma a curve morbide (niente gradini): spalline larghe che salgono fino al trapezio,
        # giromanica profondo e arrotondato, scollo a U davanti e più alto dietro
        shx, shy = abs(j('upperarm_l')[0]), j('upperarm_l')[1]
        sst = lambda t: (lambda c: c * c * (3 - 2 * c))(np.clip(t, 0, 1))
        ax = np.abs(x)
        xs_in, xs_out = shx * .34, shx * .56                  # bordo interno/esterno della spallina
        edge = xs_out + (shx * 1.15 - xs_out) * sst((shy - .02 - y) / .22)
        zc = pel[2] + .01
        y0 = (shy - .04) + ((shy - .075) - (shy - .04)) * sst((z - zc + .05) / .1)   # fondo dello scollo: dietro -> davanti
        neck = y0 + (nk[1] + .03 - y0) * np.clip(ax / xs_in, 0, 1) ** 3 + 9 * (ax >= xs_in)
        covered = (ax < edge) & ((y < neck) | (ax >= xs_in))
        stop = top_hi + .03 * sst((ax - .05) / .05)           # cima della spallina senza gradino
        put(tor & (y >= waist) & (y < stop), 'top')
        put(tor & (y >= waist) & (~covered | (y >= stop)), 'skin')
        put(lab == 'head', 'skin')
    for s in 'lr':
        sh, el, wr = j('upperarm_' + s), j('lowerarm_' + s), j('hand_' + s)
        hip, kn, an = j('thigh_' + s), j('calf_' + s), j('foot_' + s)
        put(lab == 'ua_' + s, 'sleeve' if C.get('sleeve') is not None else 'skin')
        u = wr - el; t = ((p - el) @ u) / (u @ u)
        la = lab == 'la_' + s
        put(la, 'fore' if C.get('fore') is not None else 'skin')
        put(la & (t > look.get('glove_t', .62)), 'glove'); put(lab == 'hd_' + s, 'glove')
        put(lab == 'th_' + s, 'pants')
        u = an - kn; t = ((p - kn) @ u) / (u @ u)
        cf = lab == 'cf_' + s
        put(cf, 'pants'); put(cf & (t > look.get('boot_t', .4)), 'shin'); put(lab == 'ft_' + s, 'shoe')
    # righe laterali su braccia, busto e gambe
    if 'stripe' in C:
        for s, sg in (('l', 1), ('r', -1)):
            for a, b, part, lim in (('upperarm', 'lowerarm', 'ua', None), ('lowerarm', 'hand', 'la', look.get('glove_t', .62)),
                                    ('thigh', 'calf', 'th', None), ('calf', 'foot', 'cf', look.get('boot_t', .4))):
                A, B = j(a + '_' + s), j(b + '_' + s); u = (B - A) / np.linalg.norm(B - A)
                d = (p - A) - ((p - A) @ u)[..., None] * u; dn = d / (np.linalg.norm(d, axis=-1, keepdims=True) + 1e-9)
                t = ((p - A) @ u) / np.linalg.norm(B - A)
                lat = np.array([sg, 0, 0], np.float32); lat = lat - (lat @ u) * u; lat /= np.linalg.norm(lat)
                m = (lab == part + '_' + s) & (dn @ lat > .94)
                if lim is not None: m &= t < lim
                put(m, 'stripe')
            zc = np.median(z[hit & tor & (y > waist) & (y < top_hi)])
            dv = np.stack([x, z - zc], -1); dv /= np.linalg.norm(dv, axis=-1, keepdims=True) + 1e-9
            put(tor & (y > pel[1] - .1) & (y < j('upperarm_l')[1] - .06) & (dv[..., 0] * sg > .965), 'stripe')
    # emblema sul petto
    R = .075; cy = j('upperarm_l')[1] - (.165 if look.get('tank') else .115)
    zf = np.percentile(z[hit & tor & (np.abs(y - cy) < .03) & (np.abs(x) < .03)], 90)
    em = emblem_mask(look['emblem']); n = em.shape[0]
    front = tor & (z > zf - .06) & (np.abs(x) < R * 1.05) & (np.abs(y - cy) < R * 1.05)
    put(front & (np.hypot(x, y - cy) < R), 'emblemBg')
    ex = np.clip(((x / R + 1) / 2 * n).astype(int), 0, n - 1); ey = np.clip(((1 - (y - cy) / R) / 2 * n).astype(int), 0, n - 1)
    put(front & (np.hypot(x, y - cy) < R * .92) & (em[ey, ex] > .5), 'emblem')
    # mascherina sugli occhi
    if 'mask' in C:
        ey0 = EYE_Y; hz = j('head')[2]
        band = .028 - .012 * np.clip(np.abs(x) / .07, 0, 1) ** 2
        put((lab == 'head') & (z > hz + .02) & (np.abs(y - ey0 - .004) < band) & (np.abs(x) < .072), 'mask')
    # contorno a inchiostro tra zone di colore diverso
    col_id = np.zeros(key.shape, np.int32); names = {}
    for nme in np.unique(key[hit]):
        cc = tuple(C[nme]) if nme != 'skin' else ('skin',)
        col_id[key == nme] = names.setdefault(cc, len(names) + 1)
    edge = np.zeros_like(hit)
    for dy, dx in ((1, 0), (0, 1), (1, 1), (1, -1)):
        o = np.roll(np.roll(col_id, dy, 0), dx, 1); oh = np.roll(np.roll(hit, dy, 0), dx, 1)
        edge |= hit & oh & (o != col_id)
    out[edge] = out[edge] * .25 + np.array(INK) * .75
    return dilate(out, hit, 6), hit


def recolor(img, col, dark=1.0, contrast=.8):
    a = np.asarray(img.convert('RGBA'), np.float32)
    lum = a[..., :3].mean(-1); m = a[..., 3] > 128
    ref = max(float(np.median(lum[m])) if m.any() else 128, 24)
    rgb = np.clip(hexrgb(col) * dark * (lum / ref)[..., None] ** contrast, 0, 255)
    return np.dstack([rgb, a[..., 3]])


def build(cid, src):
    global TRI_BODY, EYE_Y
    meta = json.load(open(os.path.join(src, cid + '.json'))); D = np.load(os.path.join(src, cid + '.npz'))
    bones, J = meta['bones'], meta['joints']
    parts = {m['kind']: dict(m, P=D['P%d' % i], UV=D['UV%d' % i], W=D['W%d' % i], I=D['I%d' % i]) for i, m in enumerate(meta['parts'])}
    EYE_Y = float(np.median(parts['eyes']['P'][:, 1]))
    look = LOOK[cid]
    atl = []
    for alt in (False, True):
        cols = dict(look['col'], **(look['alt'] if alt else {}))
        A = np.zeros((AT, AT, 4), np.float32); A[..., 3] = 255
        b = parts['body']; TRI_BODY = b['I'].reshape(-1, 3)
        body, _ = paint_body(b['P'], b['UV'], b['W'], bones, J, look, cols, Image.open(b['tex']))
        r = RECT['body']; A[int(r[1] * AT):int(r[3] * AT), int(r[0] * AT):int(r[2] * AT), :3] = body
        for k in ('hair', 'brows', 'lashes', 'eyes', 'shoes'):
            r = RECT[k]; w, h = int((r[2] - r[0]) * AT), int((r[3] - r[1]) * AT)
            im = Image.open(parts[k]['tex']).convert('RGBA').resize((w, h), Image.LANCZOS)
            if k == 'hair': px = recolor(im, cols['hair'], .75)
            elif k == 'brows': px = recolor(im, cols['hair'], .7)
            elif k == 'shoes': px = recolor(im, cols['shoe'], 1.0, .35); px[..., 3] = 255
            elif k == 'lashes': px = np.asarray(im, np.float32).copy(); px[..., :3] = INK
            else: px = np.asarray(im, np.float32).copy(); px[..., 3] = 255
            A[int(r[1] * AT):int(r[1] * AT) + h, int(r[0] * AT):int(r[0] * AT) + w] = px
        im = Image.fromarray(np.nan_to_num(A).round().clip(0, 255).astype(np.uint8)).quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        bio = io.BytesIO(); im.save(bio, 'PNG', optimize=True); atl.append(bio.getvalue())
        if os.environ.get('MPFB_DEBUG'): im.save(os.path.join(src, '%s_%d.png' % (cid, alt)))
    # mesh unica: corpo per primo (contorno), poi occhi, sopracciglia, ciglia, capelli
    cat = np.array([GAME[group(n)] if group(n) in GAME else 0 for n in bones])
    pos, uv, w14, idx, nv, line = [], [], [], [], 0, 0
    for k in ORDER:
        q = parts[k]; r = RECT[k]
        pos.append(q['P']); uv.append(np.c_[r[0] + q['UV'][:, 0].clip(0, 1) * (r[2] - r[0]), r[1] + q['UV'][:, 1].clip(0, 1) * (r[3] - r[1])])
        w = np.zeros((len(q['P']), 14), np.float32)
        for b in range(len(bones)): w[:, cat[b]] += q['W'][:, b]
        w[w.sum(1) == 0, 11 if k != 'body' else 0] = 1
        w14.append(w); idx.append(q['I'].ravel() + nv); nv += len(q['P'])
        if k in ('body', 'shoes'): line += len(q['I'].ravel())
    pos = np.vstack(pos).astype(np.float32); uv = np.vstack(uv).astype(np.float32); w14 = np.vstack(w14); idx = np.concatenate(idx).astype(np.uint32)
    top = np.argsort(-w14, 1)[:, :4]; tw = np.take_along_axis(w14, top, 1); tw /= tw.sum(1, keepdims=True)
    ext = lambda n: [round(float(v), 5) for v in J[n]]
    joints = {'hips': ext('pelvis'), 'neck': ext('neck_01'), 'head': ext('head')}
    for s, sd in (('l', 'B'), ('r', 'F')):
        joints[sd] = {k: ext(n + '_' + s) for k, n in (('sh', 'upperarm'), ('el', 'lowerarm'), ('wr', 'hand'),
                                                       ('hip', 'thigh'), ('knee', 'calf'), ('ank', 'foot'))}
    blobs = [pos.tobytes(), uv.tobytes(), top.astype(np.uint8).tobytes(), tw.astype(np.float32).tobytes(), idx.tobytes()] + atl
    bin_, views = b'', []
    for bl in blobs:
        views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(bl)}); bin_ += bl + b'\0' * (-len(bl) % 4)
    n = len(pos)
    G_ = {'asset': {'version': '2.0', 'generator': 'build_mpfb.py', 'copyright': 'MakeHuman / MPFB system assets (CC0)'},
          'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
          'buffers': [{'byteLength': len(bin_)}], 'bufferViews': views,
          'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': n, 'type': 'VEC3', 'min': pos.min(0).tolist(), 'max': pos.max(0).tolist()},
                        {'bufferView': 1, 'componentType': 5126, 'count': n, 'type': 'VEC2'},
                        {'bufferView': 2, 'componentType': 5121, 'count': n, 'type': 'VEC4'},
                        {'bufferView': 3, 'componentType': 5126, 'count': n, 'type': 'VEC4'},
                        {'bufferView': 4, 'componentType': 5125, 'count': len(idx), 'type': 'SCALAR'}],
          'images': [{'bufferView': 5, 'mimeType': 'image/png'}, {'bufferView': 6, 'mimeType': 'image/png'}],
          'textures': [{'source': 0}, {'source': 1}],
          'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}}, 'alphaMode': 'MASK', 'extras': {'altTexture': 1}}],
          'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'TEXCOORD_0': 1, 'JOINTS_0': 2, 'WEIGHTS_0': 3}, 'indices': 4, 'material': 0}],
                      'extras': {'joints': joints, 'lineTris': line}}]}
    js = json.dumps(G_, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    return (b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<I', len(js)) + b'JSON' + js
            + struct.pack('<I', len(bin_)) + b'BIN\0' + bin_)


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mpfb_out')
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models3d.js')
    parts = []
    for cid in LOOK:
        glb = build(cid, src)
        if os.environ.get('MPFB_DEBUG'): open(os.path.join(src, cid + '.glb'), 'wb').write(glb)
        parts.append('"%s":"%s"' % (cid, base64.b64encode(glb).decode()))
        print('  + %-6s %4d KB' % (cid, len(glb) // 1024))
    with open(out, 'w') as fh:
        fh.write('// Lottatori: corpi MakeHuman/MPFB (asset CC0, github.com/makehumancommunity/mpfb2), tute dipinte da build_mpfb.py\n')
        fh.write('window.GLB3D={' + ',\n'.join(parts) + '};\n')
    print('scritto', out, os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
