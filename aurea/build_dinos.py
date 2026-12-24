"""Packs the improved Quaternius dinosaurs (CC0) into dinos3d.js for Aurea.
   python build_dinos.py        needs Pillow + numpy, Blender, and the models in Documents/dinosauri-3d
   Herd species are decimated in Blender first: dozens of them are on screen at once."""
import sys, os, json, struct, base64, io, subprocess, tempfile
SRC = os.path.expanduser('~/Documents/dinosauri-3d').replace(os.sep, '/'); BLENDER = r'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
# species: (triangles kept, clips, colour size, normal size)
CFG = {'trex': (1, ['Idle', 'Walk', 'Run', 'Roar'], 1536, 1024), 'trice': (1, ['Idle', 'Walk', 'Run'], 1536, 1024), 'raptor': (1, ['Idle', 'Walk', 'Run', 'Jump'], 1536, 1024),
       'apato': (.6, ['Idle'], 1024, 512), 'stego': (.36, ['Idle', 'Walk', 'Run'], 1024, 512), 'para': (.42, ['Idle', 'Walk', 'Run'], 1024, 512)}
if 'bpy' in sys.modules or 'blender' in os.path.basename(sys.executable).lower() or '--' in sys.argv:
    import bpy
    out = sys.argv[sys.argv.index('--')+1]
    for k, (ratio, *_) in CFG.items():
        if ratio == 1: continue
        bpy.ops.wm.open_mainfile(filepath=f'{SRC}/q_{k}.blend'); me = bpy.data.objects[f'{k}_ricco']; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        bpy.ops.object.select_all(action='DESELECT'); me.hide_set(False); me.select_set(True); bpy.context.view_layer.objects.active = me
        m = me.modifiers.new('dec', 'DECIMATE'); m.ratio = ratio; bpy.ops.object.modifier_move_to_index(modifier='dec', index=0); bpy.ops.object.modifier_apply(modifier='dec')
        arm.animation_data.action = None; arm.select_set(True); bpy.context.view_layer.objects.active = arm
        bpy.ops.export_scene.gltf(filepath=f'{out}/{k}.glb', use_selection=True, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_image_format='JPEG', export_jpeg_quality=92)
    sys.exit()
import numpy as np
from PIL import Image
tmp = tempfile.mkdtemp(); subprocess.run([BLENDER, '-b', '--factory-startup', '-P', os.path.abspath(__file__), '--', tmp], check=True, stdout=subprocess.DEVNULL)
DT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
CODE = {np.dtype(np.float32): 'f', np.dtype(np.uint16): 'H', np.dtype(np.int16): 'h', np.dtype(np.uint8): 'B', np.dtype(np.int8): 'b'}
res = {}
for k, (ratio, clips, cs, ns) in CFG.items():
    b = open(f'{SRC}/gioco/models/ricchi/{k}.glb' if ratio == 1 else f'{tmp}/{k}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); raw = b[28+n:]; buf = bytearray()
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = NC[a['type']]
        return np.frombuffer(raw, DT[a['componentType']], a['count']*c, v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, c)
    def put(a):
        a = np.ascontiguousarray(a)
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(a.tobytes()); return [CODE[a.dtype], o, int(a.size)]
    def pic(i, size, q):
        v = j['bufferViews'][j['images'][j['textures'][i]['source']]['bufferView']]; im = Image.open(io.BytesIO(raw[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']])).convert('RGB')
        if im.width > size: im = im.resize((size, size), Image.LANCZOS)
        o = io.BytesIO(); im.save(o, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,'+base64.b64encode(o.getvalue()).decode()
    sk = j['skins'][0]; name = lambda i: j['nodes'][i].get('name', str(i)).replace('.', '')
    nodes = [dict(n=name(i), c=x.get('children', []), t=x.get('translation', [0, 0, 0]), r=x.get('rotation', [0, 0, 0, 1]), s=x.get('scale', [1, 1, 1])) for i, x in enumerate(j['nodes'])]
    parts = []; tri = 0
    for p in j['meshes'][0]['primitives']:
        a = p['attributes']; uv = acc(a['TEXCOORD_0']); w = acc(a['WEIGHTS_0']).astype(np.float64); w = np.round(w/w.sum(1, keepdims=True)*255); w[np.arange(len(w)), w.argmax(1)] += 255-w.sum(1); idx = acc(p['indices']).ravel(); tri += len(idx)//3
        assert uv.min() >= -1e-4 and uv.max() <= 1.0001 and len(uv) < 65536, (k, uv.min(), uv.max())
        nr = np.zeros((len(uv), 4), np.int8); nr[:, :3] = np.round(acc(a['NORMAL'])*127)
        parts.append(dict(position=put(acc(a['POSITION'])), normal=put(nr), uv=put(np.round(uv.clip(0, 1)*65535).astype(np.uint16)), skinIndex=put(acc(a['JOINTS_0']).astype(np.uint8)), skinWeight=put(w.astype(np.uint8)), index=put(idx.astype(np.uint16))))
    an = {}
    for a in j['animations']:
        c = a['name'].split('_')[-1]
        if c not in clips: continue
        tr = []; times = {}
        for ch in a['channels']:
            s = a['samplers'][ch['sampler']]; t, v = acc(s['input'])[:, 0], acc(s['output']); path = ch['target']['path']
            if np.abs(v-v[0]).max() < 1e-5: t, v = t[:1], v[:1]
            key = t.tobytes(); times.setdefault(key, None)
            if times[key] is None: times[key] = put(t.astype(np.float32))
            tr.append([ch['target']['node'], path[0], times[key], put(np.round(v*32767).astype(np.int16) if path == 'rotation' else v.astype(np.float32))])
        an[c] = tr
    assert set(an) == set(clips), (k, list(an))
    m = j['materials']; tex = lambda m: m['pbrMetallicRoughness']['baseColorTexture']['index']
    res[k] = dict(nodes=nodes, roots=j['scenes'][0]['nodes'], joints=sk['joints'], inverse=put(acc(sk['inverseBindMatrices'])), parts=parts, clips=an, color=pic(tex(m[0]), cs, 84), bump=pic(m[0]['normalTexture']['index'], ns, 84), eye=pic(tex(m[1]), 128, 90), bin=base64.b64encode(bytes(buf)).decode())
    print(k, tri, 'tris', len(json.dumps(res[k]))//1024, 'KB', 'bin', len(buf)//1024)
o = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dinos3d.js')
open(o, 'w', newline='\n').write('// Dinosaur models: Quaternius (CC0), repainted and re-rigged. Generated by build_dinos.py\nwindow.DINO3D='+json.dumps(res, separators=(',', ':'))+';\n'); print(round(os.path.getsize(o)/1e6, 2), 'MB')
