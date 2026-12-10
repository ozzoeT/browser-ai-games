"""Gira DENTRO Blender (con l'estensione MPFB 2 e il pacchetto makehuman_system_assets CC0 installati).
Crea i corpi dei lottatori con MakeHuman/MPFB, aggiunge scheletro "game_engine", occhi, sopracciglia, ciglia e capelli,
e salva per ognuno un .npz con mesh a riposo (coordinate glTF: y in alto, davanti = +z), UV, pesi delle ossa,
articolazioni e i percorsi delle texture. build_mpfb.py poi dipinge le tute e scrive models3d.js.
Uso (PowerShell), con il profilo Blender isolato che contiene MPFB e gli asset:
  $env:BLENDER_USER_RESOURCES="C:/Users/teoar/ai-3d/mpfb_profile"
  & "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python mpfb_blender.py -- <cartella_output> [id ...]
Per ricreare il profilo: estensione MPFB 2 (src/mpfb di github.com/makehumancommunity/mpfb2, installata con
"blender --command extension install-file") e makehuman_system_assets_cc0.zip scompattato in
<profilo>/extensions/.user/user_default/mpfb/data.
"""
import bpy, importlib, json, os, sys
import numpy as np


def mpfb(path, key):
    for m in list(sys.modules):
        if m.endswith(path):
            return getattr(importlib.import_module(m), key)
    raise ImportError(path)


HumanService = mpfb('mpfb.services.humanservice', 'HumanService')
AssetService = mpfb('mpfb.services.assetservice', 'AssetService')
ExportService = mpfb('mpfb.services.exportservice', 'ExportService')
ObjectService = mpfb('mpfb.services.objectservice', 'ObjectService')
TargetService = mpfb('mpfb.services.targetservice', 'TargetService')
LocationService = mpfb('mpfb.services.locationservice', 'LocationService')

RACE = lambda a, c, f: {'asian': a, 'caucasian': c, 'african': f}
# fisico da supereroe: target MakeHuman (cartella/nome, '*' = sia l- che r-) e peso
HERO_M = {'torso/torso-vshape-incr': .7, 'torso/torso-muscle-pectoral-incr': .5, 'torso/torso-muscle-dorsi-incr': .6,
          'torso/measure-shoulder-dist-incr': .35, 'arms/*-upperarm-muscle-incr': .6, 'arms/*-upperarm-shoulder-muscle-incr': .6,
          'arms/*-lowerarm-muscle-incr': .4, 'legs/*-lowerleg-muscle-incr': .4, 'legs/*-upperleg-muscle-incr': .3,
          'neck/measure-neck-circ-incr': .4, 'stomach/stomach-tone-incr': .6, 'head/head-scale-vert-decr': .12, 'head/head-scale-horiz-decr': .08}
HERO_F = {'torso/torso-vshape-incr': .3, 'torso/measure-shoulder-dist-incr': .15, 'torso/measure-waist-circ-decr': .3,
          'arms/*-upperarm-shoulder-muscle-incr': .3, 'legs/*-lowerleg-muscle-incr': .25, 'legs/*-upperleg-muscle-incr': .2,
          'stomach/stomach-tone-incr': .6, 'head/head-scale-vert-decr': .1, 'head/head-scale-horiz-decr': .06}
BRUTE = dict(HERO_M, **{'torso/torso-vshape-incr': 1, 'torso/torso-muscle-pectoral-incr': 1, 'torso/torso-muscle-dorsi-incr': 1,
                        'torso/torso-scale-horiz-incr': .7, 'torso/torso-scale-depth-incr': .5, 'arms/measure-upperarm-circ-incr': .8,
                        'legs/measure-thigh-circ-incr': .5, 'legs/measure-calf-circ-incr': .5, 'torso/measure-shoulder-dist-incr': .7,
                        'arms/*-upperarm-muscle-incr': 1, 'arms/*-upperarm-shoulder-muscle-incr': 1, 'arms/*-lowerarm-muscle-incr': 1,
                        'arms/*-upperarm-scale-horiz-incr': .8, 'arms/*-lowerarm-scale-horiz-incr': .6, 'legs/*-upperleg-muscle-incr': .6,
                        'legs/*-lowerleg-muscle-incr': .6, 'neck/measure-neck-circ-incr': 1, 'neck/neck-scale-horiz-incr': .5,
                        'head/head-square': .6, 'head/head-scale-vert-decr': .1, 'head/head-scale-horiz-decr': 0})
# macro MakeHuman (0..1) e accessori di ogni lottatore
CAST = {
    'kaira': dict(macro=dict(gender=0.0, age=0.45, muscle=0.62, weight=0.42, proportions=0.9, height=0.5, cupsize=0.45, firmness=0.8,
                             race=RACE(.25, .7, .05)),
                  shape=HERO_F, skin='young_caucasian_female', hair='ponytail01', brows='eyebrow010', eyes='brown'),
    'jin': dict(macro=dict(gender=1.0, age=0.42, muscle=0.7, weight=0.36, proportions=0.9, height=0.42, cupsize=0.5, firmness=0.5,
                           race=RACE(.9, .1, 0)),
                shape=HERO_M, skin='young_asian_male', hair='short02', brows='eyebrow001', eyes='brown'),
    'bruno': dict(macro=dict(gender=1.0, age=0.55, muscle=1.0, weight=0.9, proportions=0.75, height=0.68, cupsize=0.5, firmness=0.5,
                             race=RACE(0, .55, .45)),
                  shape=BRUTE, skin='young_caucasian_male', hair='short04', brows='eyebrow002', eyes='brownlight'),
    'lyra': dict(macro=dict(gender=0.0, age=0.4, muscle=0.58, weight=0.36, proportions=1.0, height=0.72, cupsize=0.42, firmness=0.85,
                            race=RACE(0, 1, 0)),
                 shape=HERO_F, skin='young_caucasian_female', hair='braid01', brows='eyebrow011', eyes='green'),
}


def asset(sub, name):
    p = AssetService.find_asset_absolute_path(name, asset_subdir=sub)
    if not p: raise FileNotFoundError(sub + '/' + name)
    return p


def mhmat_tex(mhmat):
    d = os.path.dirname(mhmat)
    for ln in open(mhmat, encoding='utf-8', errors='ignore'):
        w = ln.split()
        if len(w) >= 2 and w[0] == 'diffuseTexture':
            p = w[1]
            for c in (p, os.path.join(d, p), os.path.join(d, os.path.basename(p))):
                if os.path.exists(c): return os.path.abspath(c)
    return None


def build(cid, cfg, out):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    base = HumanService.create_human(macro_detail_dict=cfg['macro'])
    troot = LocationService.get_mpfb_data('targets')
    for t, w in cfg['shape'].items():
        for tt in ([t.replace('*', 'l'), t.replace('*', 'r')] if '*' in t else [t]):
            f = os.path.join(troot, tt + '.target.gz')
            if not os.path.exists(f): print('  ! target mancante', tt); continue
            TargetService.load_target(base, f, weight=w)
    HumanService.add_builtin_rig(base, 'game_engine')
    kinds = {}
    for kind, sub, f in (('eyes', 'eyes', 'low-poly.mhclo'), ('brows', 'eyebrows', cfg['brows'] + '.mhclo'),
                         ('lashes', 'eyelashes', 'eyelashes02.mhclo'), ('hair', 'hair', cfg['hair'] + '.mhclo'),
                         ('shoes', 'clothes', 'shoes03.mhclo')):
        before = set(bpy.data.objects)
        HumanService.add_mhclo_asset(asset(sub, f), base, asset_type={'eyes': 'Eyes', 'brows': 'Eyebrows', 'lashes': 'Eyelashes', 'hair': 'Hair', 'shoes': 'Clothes'}[kind],
                                     subdiv_levels=0, material_type='GAMEENGINE')
        for o in set(bpy.data.objects) - before:
            if o.type == 'MESH': kinds[o.name] = kind
    tex = {'body': mhmat_tex(asset('skins', cfg['skin'] + '.mhmat')),
           'eyes': mhmat_tex(asset('eyes', 'materials/' + cfg['eyes'] + '.mhmat') or ''),
           'brows': mhmat_tex(asset('eyebrows', cfg['brows'] + '.mhmat')),
           'lashes': mhmat_tex(asset('eyelashes', 'eyelashes02.mhmat')),
           'hair': mhmat_tex(asset('hair', cfg['hair'] + '.mhmat')), 'shoes': mhmat_tex(asset('clothes', 'shoes03.mhmat'))}
    rig = ObjectService.find_object_of_type_amongst_nearest_relatives(base, 'Skeleton')
    rig.data.pose_position = 'REST'
    # le maschere dei vestiti / helper: tolgo i vertici helper con i loro modificatori (come l'export di MPFB)
    root = ExportService.create_character_copy(base, name_suffix='_x')
    xb = ObjectService.find_object_of_type_amongst_nearest_relatives(root, 'Basemesh')
    ExportService.bake_modifiers_remove_helpers(xb, bake_masks=True, bake_subdiv=False, remove_helpers=True, also_proxy=True)
    xrig = root if root.type == 'ARMATURE' else ObjectService.find_object_of_type_amongst_nearest_relatives(root, 'Skeleton')
    xrig.data.pose_position = 'REST'
    bones = [b.name for b in xrig.data.bones]
    G = lambda v: [v[0], v[2], -v[1]]                     # Blender (z su, davanti -y) -> glTF (y su, davanti +z)
    joints = {b.name: G(xrig.matrix_world @ b.head_local) for b in xrig.data.bones}
    data, meta = {}, []
    dg = bpy.context.evaluated_depsgraph_get()
    for o in [c for c in bpy.data.objects if c.type == 'MESH' and c.parent == xrig]:
        nm = o.name.lower()
        kind = 'body' if o == xb else next((k for k, s in (('brows', cfg['brows']), ('lashes', 'eyelashes'), ('eyes', 'low-poly'),
                                                           ('hair', cfg['hair']), ('shoes', 'shoes03')) if s in nm), None)
        if kind is None:
            print('  ? salto', o.name); continue
        for m in o.modifiers:
            if m.type == 'ARMATURE': m.show_viewport = False
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        me.calc_loop_triangles()
        nv = len(me.vertices)
        co = np.array([G(o.matrix_world @ v.co) for v in me.vertices], np.float32)
        W = np.zeros((nv, len(bones)), np.float32)
        gi = {g.index: bones.index(g.name) for g in o.vertex_groups if g.name in bones}
        for v in me.vertices:
            for g in v.groups:
                if g.group in gi: W[v.index, gi[g.group]] = g.weight
        uvl = me.uv_layers.active.data
        tris = np.array([[lt.loops[k] for k in range(3)] for lt in me.loop_triangles], np.int64)
        lv = np.array([l.vertex_index for l in me.loops], np.int64)
        luv = np.array([uvl[i].uv[:] for i in range(len(me.loops))], np.float32)
        # vertici distinti per (vertice, uv)
        key = np.c_[lv, np.round(luv * 1e5).astype(np.int64)]
        uk, inv = np.unique(key, axis=0, return_inverse=True)
        inv = inv.ravel()
        vid = uk[:, 0]
        uv = np.zeros((len(uk), 2), np.float32); uv[inv] = luv
        uv[:, 1] = 1 - uv[:, 1]                          # origine in alto a sinistra come glTF
        p = len(meta)
        data['P%d' % p] = co[vid]; data['UV%d' % p] = uv; data['W%d' % p] = W[vid]; data['I%d' % p] = inv[tris].astype(np.uint32)
        meta.append({'kind': kind, 'name': o.name, 'tex': tex.get(kind)})
        ev.to_mesh_clear()
        print('  %-6s %-28s v=%d t=%d' % (kind, o.name, len(uk), len(tris)))
    np.savez_compressed(os.path.join(out, cid + '.npz'), **data)
    json.dump({'parts': meta, 'bones': bones, 'joints': joints}, open(os.path.join(out, cid + '.json'), 'w'), indent=1)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = argv[0] if argv else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mpfb_out')
    os.makedirs(out, exist_ok=True)
    for cid in (argv[1:] or list(CAST)):
        print('==', cid); build(cid, CAST[cid], out)


main()
