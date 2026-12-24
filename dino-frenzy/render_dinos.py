"""Rende in sprite i dinosauri 3D (modelli Quaternius CC0 migliorati, progetto Documents/dinosauri-3d).
   blender -b --factory-startup -P render_dinos.py -- <cartella_uscita> [specie...]
   Poi: python build_dinos.py <cartella_uscita>   (compone gli atlanti e li inserisce in index.html)"""
import sys, json, os, math
sys.path.insert(0, os.path.expanduser('~/Documents/dinosauri-3d/scripts'))
from q_lib import *
import numpy as np, bmesh
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--')+1:]; OUT = a[0]; PX = 1.7                    # pixel per unita' di gioco
# file, posizione sella lungo il corpo (y canonica), altezza sella voluta nel gioco, x della sella nel gioco
CFG = {'rex': ('trex', -3.0, 108, -8), 'tri': ('trice', -0.3, 100, -10), 'ste': ('stego', 0.6, 98, -6), 'rap': ('raptor', -1.2, 94, -8)}
YAW, ELEV = 14, 9
for gid in a[1:] or CFG:
    key, ys, hs, xs = CFG[gid]
    if gid == 'ste':                                              # quali facce sono placche: dai materiali del modello originale
        arm, me = importa(f'{ROOT}/risorse/quaternius/glb/{SPECIE[key]}.glb'); azione(arm, 'idle'); bpy.context.scene.frame_set(0); C0 = canonica(arm)
        ev = me.evaluated_get(bpy.context.evaluated_depsgraph_get()); M = C0 @ ev.matrix_world; ib = [m.name.split('.')[0] for m in me.data.materials].index('Brown')
        PLACCHE = (([M @ v.co for v in ev.data.vertices], [p.vertices[:] for p in ev.data.polygons]), [p.material_index == ib for p in me.data.polygons])
    bpy.ops.wm.open_mainfile(filepath=f'{ROOT}/q_{key}.blend'); sc = bpy.context.scene
    me = bpy.data.objects[f'{key}_ricco']; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for o in list(bpy.data.objects):
        if o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o)
        else: o.hide_render = o is not me
    act = azione(arm, 'idle'); sc.frame_set(0); CAN = canonica(arm); inv = CAN.inverted()
    def punti():
        ev = me.evaluated_get(bpy.context.evaluated_depsgraph_get()); M = CAN @ ev.matrix_world; n = len(ev.data.vertices)
        c = np.empty(n*3); ev.data.vertices.foreach_get('co', c); m = np.array(M); return c.reshape(-1, 3)@m[:3, :3].T+m[:3, 3]
    P = punti()
    if gid == 'ste':                                              # appiattisce le placche dove siede il cavaliere
        bvo = BVHTree.FromPolygons(*PLACCHE[0]); tipo = PLACCHE[1]; pl = np.array([tipo[bvo.find_nearest(Vector(p))[2]] for p in P])
        vic = [[] for _ in P]
        for e in me.data.edges: i, j = e.vertices; vic[i].append(j); vic[j].append(i)
        visti = set(); tolte = 0
        for v0 in np.where(pl)[0]:
            if v0 in visti: continue
            st = [v0]; comp = []; visti.add(v0)
            while st:
                v = st.pop(); comp.append(v)
                for w_ in vic[v]:
                    if pl[w_] and w_ not in visti: visti.add(w_); st.append(w_)
            if abs(P[comp][:, 1].mean()-ys) > 2.6 or P[comp][:, 2].max() < 6: continue
            bordo = [i for i in comp if any(not pl[j] for j in vic[i])] or comp
            alti = sorted(bordo, key=lambda i: -P[i][2])[:max(3, len(bordo)//2)]          # attacco sul dorso, non radici dentro il corpo
            giu = sum((me.data.vertices[int(i)].co.copy() for i in alti), Vector())/len(alti); tolte += 1
            for i in comp: me.data.vertices[int(i)].co = giu
        me.data.update(); bpy.context.view_layer.update(); P = punti(); print('[r] placche appiattite', tolte)
    me.data.calc_loop_triangles(); T = [t.vertices[:] for t in me.data.loop_triangles]; bvh = BVHTree.FromPolygons(P.tolist(), T)
    def sopra(y):
        h = bvh.ray_cast(Vector((0, y, 100)), Vector((0, 0, -1))); return list(T[h[2]]), h[0]
    d = .07*np.ptp(P[:, 1]); s0, h0 = sopra(ys); s1, _ = sopra(ys+d); s2, _ = sopra(ys-d)
    muso = np.argsort(P[:, 1])[:12]; cv = Vector((-math.cos(math.radians(YAW)), -math.sin(math.radians(YAW)), math.tan(math.radians(ELEV)))).normalized()
    right = Vector((0, 0, 1)).cross(cv).normalized(); up = cv.cross(right)
    K = hs/(h0.z*up.z); O = Vector((0, ys, 0)); O = O - right*(xs/K)                      # O = punto a terra (0,0) del gioco
    proj = lambda p: (float((Vector(p)-O).dot(right)*K), float(-(Vector(p)-O).dot(up)*K))  # y verso il basso come nel canvas
    corpo_z = lambda: (CAN @ arm.matrix_world @ arm.pose.bones['Hips'].head).z
    z0 = corpo_z()
    # luci e resa: piu' vive, il gioco e' un cartone
    luci(1.0); w = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); w.inputs[0].default_value = (.86, .88, 1, 1); w.inputs[1].default_value = .95
    sole = next(o for o in bpy.data.objects if o.type == 'LIGHT'); sole.data.energy = 3.4; sole.rotation_euler = (inv.to_3x3() @ Vector((.62, .30, -.85))).to_track_quat('-Z', 'Y').to_euler()
    sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    def rec(n): act = azione(arm, n); return act.frame_range
    piano = []
    k0, k1 = rec('run'); piano += [('run', 'run', k0+(k1-k0)*i/16, 0) for i in range(16)]
    if gid == 'rex': piano += [('urlo', 'run', k0+(k1-k0)*i/16, 26) for i in range(16)]    # corsa a bocca spalancata
    k0, k1 = rec('idle'); piano += [('idle', 'idle', k0+(k1-k0)*i/16, 0) for i in range(16)]
    k0, k1 = rec('jump'); piano += [('aria', 'jump', k0+(k1-k0)*f, 0) for f in (.30, .40, .50, .60)]
    meta = []; bpy.ops.object.select_all(action='DESELECT')
    for i, (gruppo, an, f, bocca) in enumerate(piano):
        azione(arm, an); sc.frame_set(int(f), subframe=f-int(f)); extra = None
        if bocca:                                                     # rotazione in piu' della mandibola
            pb = arm.pose.bones['Jaw']; lat = (arm.pose.bones['Head'].matrix @ arm.data.bones['Head'].matrix_local.inverted()).to_3x3().normalized() @ Vector((1, 0, 0)); h = pb.matrix.to_translation()
            nuova = Matrix.Translation(h) @ Matrix.Rotation(math.radians(bocca), 4, lat) @ Matrix.Translation(-h) @ pb.matrix; arm.animation_data.action = None; pb.matrix = nuova; bpy.context.view_layer.update()
        Q = punti(); dz = corpo_z()-z0 if gruppo == 'aria' else 0; Q[:, 2] -= dz
        xy = np.array([proj(q) for q in Q]); lo = xy.min(0)-3; hi = xy.max(0)+3
        cx, cy = (lo+hi)/2; wd, hg = hi-lo; W, H = int(math.ceil(wd*PX)), int(math.ceil(hg*PX))
        ctr = O + right*(cx/K) - up*(cy/K) + Vector((0, 0, dz)); raggio = W/PX/K/2.1 if W >= H else H/PX/K/2.1
        render(inv @ ctr, raggio, inv.to_3x3() @ cv, f'{OUT}/{gid}_{i:02d}.png', (W, H))
        p0, p1, p2 = (proj(Q[s].mean(0)) for s in (s0, s1, s2)); mz = proj(Q[muso].mean(0))
        meta.append(dict(g=gruppo, x=cx-W/PX/2, y=cy-H/PX/2, w=W, h=H, s=p0, a=math.atan2(p2[1]-p1[1], p2[0]-p1[0]), m=mz))
    json.dump(dict(px=PX, frames=meta), open(f'{OUT}/{gid}.json', 'w')); print('[r]', gid, len(meta), 'fotogrammi, K', round(K, 2), 'estensione', [round(min(m['x'] for m in meta)), round(max(m['x']+m['w']/PX for m in meta)), round(min(m['y'] for m in meta)), round(max(m['y']+m['h']/PX for m in meta))])
