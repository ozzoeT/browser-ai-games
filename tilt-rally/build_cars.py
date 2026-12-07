"""Auto 3D di Kenney (Car Kit, CC0 - https://kenney.nl/assets/car-kit) per Tilt Rally.

Per ogni auto salva la scocca (con spoiler, griglia, sirene... gia' uniti) e le ruote separate, cosi' il gioco
puo' farle girare e sterzare. Il colore di ogni vertice viene preso dalla texture "colormap" di Kenney
(tavolozza condivisa); rotazioni e scale dei nodi vengono applicate alla geometria, le ruote tengono il loro perno.
Numeri compressi in base64: posizioni Int16 (/Q), normali Int8 (/127), indici Uint16, colori Uint16 (indice tavolozza).
Il risultato viene scritto in index.html tra i marcatori /*CARS*/ ... /*/CARS*/.
Uso: python build_cars.py <cartella "Models/GLB format" del Car Kit>
"""
import base64, json, os, re, struct, sys
import numpy as np
from PIL import Image

CARS = ['race', 'race-future', 'sedan-sports', 'hatchback-sports', 'police', 'taxi', 'suv-luxury', 'firetruck']
Q = 8000  # unita' del modello -> Int16 (le auto piu' grandi stanno entro +-4 unita')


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
        return np.array([np.frombuffer(B, dt, n, off + k * st) for k in range(a['count'])])
    return np.frombuffer(B, dt, a['count'] * n, off).reshape(a['count'], n)


def local(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], float).reshape(4, 4).T
    x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); s = nd.get('scale', [1, 1, 1]); t = nd.get('translation', [0, 0, 0])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M


b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()


def main():
    src = sys.argv[1]
    tex = np.array(Image.open(os.path.join(src, 'Textures', 'colormap.png')).convert('RGB')); th, tw = tex.shape[:2]
    pal, pi, geos, gi, cars = [], {}, [], {}, {}

    def geo(P, N, I):
        g = {'p': b64(np.round(P * Q).astype('<i2')), 'n': b64(np.round(N * 127).astype('i1')), 'i': b64(I.astype('<u2'))}
        k = g['p'] + g['i']
        if k not in gi: gi[k] = len(geos); geos.append(g)
        return gi[k]

    for name in CARS:
        J, B = load(os.path.join(src, name + '.glb'))
        par = {c: i for i, nd in enumerate(J['nodes']) for c in nd.get('children', [])}
        def world(i):
            M = local(J['nodes'][i])
            while i in par: i = par[i]; M = local(J['nodes'][i]) @ M
            return M
        body = [[], [], [], []]; wheels = []
        for ni, nd in enumerate(J['nodes']):
            if 'mesh' not in nd: continue
            M = world(ni); isw = nd['name'].startswith('wheel')
            L = M[:3, :3]; Nm = np.linalg.inv(L).T; flip = np.linalg.det(L) < 0
            P, N, C, I = [], [], [], []
            for pr in J['meshes'][nd['mesh']]['primitives']:
                pos = acc(J, B, pr['attributes']['POSITION']).astype(float)
                nor = acc(J, B, pr['attributes']['NORMAL']).astype(float)
                uv = acc(J, B, pr['attributes']['TEXCOORD_0']).astype(float)
                ix = acc(J, B, pr['indices']).ravel().astype(int).reshape(-1, 3)
                if flip: ix = ix[:, ::-1]
                I.append(ix.ravel() + sum(len(p) for p in P))
                for u, v in uv:
                    key = '%02x%02x%02x' % tuple(int(c) for c in tex[min(th - 1, max(0, int(v % 1 * th))), min(tw - 1, max(0, int(u % 1 * tw)))][:3])
                    if key not in pi: pi[key] = len(pal); pal.append(key)
                    C.append(pi[key])
                p = pos @ L.T + (0 if isw else M[:3, 3]); n = nor @ Nm.T; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
                P.append(p); N.append(n)
            P, N, I = np.concatenate(P), np.concatenate(N), np.concatenate(I)
            if isw:
                t = M[:3, 3]
                wheels.append({'g': geo(P, N, I), 'c': b64(np.array(C, '<u2')), 't': [round(float(v), 4) for v in t],
                               'r': round(float(P[:, 1].max() - P[:, 1].min()) / 2, 4)})
            else:
                body[3].append(I + sum(len(p) for p in body[0])); body[0].append(P); body[1].append(N); body[2] += C
        P = np.concatenate(body[0]); N = np.concatenate(body[1]); I = np.concatenate(body[3])
        allP = np.vstack([P] + [np.array(w['t']) for w in wheels])
        cars[name] = {'body': {'g': geo(P, N, I), 'c': b64(np.array(body[2], '<u2'))}, 'wheels': wheels,
                      'size': [round(float(v), 3) for v in (P[:, 0].max() - P[:, 0].min(), P[:, 1].max(), P[:, 2].max() - P[:, 2].min())]}
        print('  + %-17s scocca %5d tri, %d ruote, misure %s' % (name, len(I) // 3, len(wheels), cars[name]['size']))
    data = {'q': Q, 'pal': pal, 'geo': geos, 'cars': cars}
    js = json.dumps(data, separators=(',', ':'))
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'index.html')
    html = open(f, encoding='utf-8').read()
    block = '/*CARS*/const CARS3D=%s;/*/CARS*/' % js
    if '/*CARS*/' not in html: raise SystemExit('marcatore /*CARS*/ non trovato in index.html')
    html = re.sub(r'/\*CARS\*/.*?/\*/CARS\*/', lambda m: block, html, flags=re.S)
    open(f, 'w', encoding='utf-8', newline='').write(html)
    print('%d forme uniche, %d colori, scritto %s (%d KB di modelli)' % (len(geos), len(pal), f, len(js) // 1024))


if __name__ == '__main__':
    main()
