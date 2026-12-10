"""Auto cartoon fatte in Blender (macchinine_toon.py) aggiunte a Tilt Rally, dopo quelle di Kenney.

Legge i GLB "car_<nome>_toon.glb": scocca "Body" e ruote "wheel_*" con il loro perno. I gusci "*_outline" del GLB
non servono: il contorno nero lo costruisce il gioco (outlineGeo) gonfiando la forma lungo le normali. Il colore di ogni vertice (COLOR_0: vernice con ombre e
AO gia' cotte) va nella tavolozza condivisa, in sRGB, arrotondato per tenerla piccola.
Assi: nel GLB il muso guarda +X, nel gioco +Z -> (x, y, z) diventa (-z, y, x); scala S per stare con le auto Kenney.
Le auto vengono aggiunte al blocco /*CARS*/ ... /*/CARS*/ di index.html; rilanciarlo le sostituisce
(il blocco ricorda dove iniziano: "toon": {"pal": .., "geo": ..}).
Uso: python build_toon_cars.py <cartella glb_toon_vc>   (GLB a colori nei vertici: export_all_toon(..., textured=False))
"""
import base64, json, os, re, struct, sys
import numpy as np

TOON = ['sport', 'hatch', 'taxi', 'police', 'pickup', 'jeep']
S = 0.75      # metri Blender -> unita' Kenney
STEP = 6      # arrotondamento dei colori sRGB (0-255) per la tavolozza


def load(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + jl]), b[20 + jl + 8:]


def acc(J, B, i):
    a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
    st = bv.get('byteStride', n * dt.itemsize); off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    if st != n * dt.itemsize:
        out = np.array([np.frombuffer(B, dt, n, off + k * st) for k in range(a['count'])])
    else:
        out = np.frombuffer(B, dt, a['count'] * n, off).reshape(a['count'], n)
    if a.get('normalized'):
        out = out.astype(float) / {5123: 65535.0, 5121: 255.0}[a['componentType']]
    return out


def local(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], float).reshape(4, 4).T
    x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); s = nd.get('scale', [1, 1, 1]); t = nd.get('translation', [0, 0, 0])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M


b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
conv = lambda v: np.stack([-v[:, 2], v[:, 1], v[:, 0]], 1)  # muso +X -> +Z


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def main():
    src = sys.argv[1]
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'index.html')
    html = open(f, encoding='utf-8').read()
    m = re.search(r'/\*CARS\*/const CARS3D=(.*?);/\*/CARS\*/', html, re.S)
    if not m: raise SystemExit('marcatore /*CARS*/ non trovato in index.html')
    data = json.loads(m.group(1))
    if 'toon' in data:  # rilancio: togli le auto toon precedenti
        data['pal'] = data['pal'][:data['toon']['pal']]; data['geo'] = data['geo'][:data['toon']['geo']]
        data['cars'] = {k: v for k, v in data['cars'].items() if not k.startswith('toon-')}
    data['toon'] = {'pal': len(data['pal']), 'geo': len(data['geo'])}
    Q, pal, geos = data['q'], data['pal'], data['geo']
    pi = {h: i for i, h in enumerate(pal)}

    def pidx(rgb):
        out = []
        for c in rgb:
            h = '%02x%02x%02x' % tuple(int(min(255, round(v * 255 / STEP) * STEP)) for v in c)
            if h not in pi: pi[h] = len(pal); pal.append(h)
            out.append(pi[h])
        return np.array(out, '<u2')

    gi = {}

    def geo(P, N, I):
        if len(P) > 65535: raise SystemExit('troppi vertici per Uint16: %d' % len(P))
        if np.abs(P).max() * Q > 32767: raise SystemExit('modello troppo grande per Int16')
        g = {'p': b64(np.round(P * Q).astype('<i2')), 'n': b64(np.round(N * 127).astype('i1')), 'i': b64(I.astype('<u2'))}
        k = g['p'] + g['i']   # ruote uguali -> una forma sola
        if k not in gi: gi[k] = len(geos); geos.append(g)
        return gi[k]

    for name in TOON:
        J, B = load(os.path.join(src, 'car_%s_toon.glb' % name))
        par = {c: i for i, nd in enumerate(J['nodes']) for c in nd.get('children', [])}

        def world(i):
            M = local(J['nodes'][i])
            while i in par: i = par[i]; M = local(J['nodes'][i]) @ M
            return M

        parts = {}
        for ni, nd in enumerate(J['nodes']):
            if 'mesh' not in nd: continue
            nm = nd['name']
            if nm.endswith('_outline'): continue
            base = nm
            isw = base.startswith('wheel')
            M = world(ni); L = M[:3, :3]; Nm = np.linalg.inv(L).T
            piv = M[:3, 3]
            P, N, C, I = [], [], [], []
            for pr in J['meshes'][nd['mesh']]['primitives']:
                pos = acc(J, B, pr['attributes']['POSITION']).astype(float)
                nor = acc(J, B, pr['attributes']['NORMAL']).astype(float)
                if 'COLOR_0' in pr['attributes']:
                    col = srgb(acc(J, B, pr['attributes']['COLOR_0'])[:, :3].astype(float))
                else:
                    col = np.full((len(pos), 3), 0.07)
                I.append(acc(J, B, pr['indices']).ravel().astype(int) + sum(len(p) for p in P))
                p = (np.c_[pos, np.ones(len(pos))] @ M.T)[:, :3]
                if isw: p = p - piv
                n = nor @ Nm.T; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
                P.append(conv(p) * S); N.append(conv(n)); C.append(col)
            P, N, I, C = np.concatenate(P), np.concatenate(N), np.concatenate(I), np.concatenate(C)
            part = parts[base] = {'g': geo(P, N, I), 'c': b64(pidx(C)), 'P': P}
            if isw: part['t'] = [round(float(v), 4) for v in conv(piv[None])[0] * S]
        body = parts.pop('Body'); P = body.pop('P')
        wheels = []
        for k in sorted(parts):
            w = parts[k]; WP = w.pop('P')
            w['r'] = round(float(WP[:, 1].max() - WP[:, 1].min()) / 2, 4)
            wheels.append(w)
        size = [round(float(v), 3) for v in (P[:, 0].max() - P[:, 0].min(), P[:, 1].max(), P[:, 2].max() - P[:, 2].min())]
        data['cars']['toon-' + name] = {'body': body, 'wheels': wheels, 'size': size}
        print('  + toon-%-7s scocca %5d vertici, %d ruote, misure %s' % (name, len(P), len(wheels), size))

    js = json.dumps(data, separators=(',', ':'))
    html = html[:m.start()] + '/*CARS*/const CARS3D=%s;/*/CARS*/' % js + html[m.end():]
    open(f, 'w', encoding='utf-8', newline='').write(html)
    print('%d forme, %d colori, scritto %s (%d KB di modelli)' % (len(geos), len(pal), f, len(js) // 1024))


if __name__ == '__main__':
    main()
