# Uso: python arbol.py ANCHO MUESTRAS SALIDA. Genera el render y data/arbol.json; ajustar la ruta S.
import bpy, math, json, sys, re, numpy as np, mathutils
from bpy_extras.object_utils import world_to_camera_view
from scipy.spatial import cKDTree
RES, SPP, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
rng = np.random.default_rng(11); V = mathutils.Vector; pi = math.pi
S = '/home/claude/ayam-arias.github.io/'
C0 = np.array([0, 0, 4.35]); RC = np.array([3.45, 3.0, 2.55])
# ---------- crecimiento por colonización del espacio ----------
def crecer(ini, atr, paso, di, dk, n=400, sesgo=(0, 0, 0)):
    P = [np.array(p, float) for p in ini]; pa = [-1] + list(range(len(ini) - 1)); A = atr.copy(); ses = np.array(sesgo)
    for _ in range(n):
        if not len(A): break
        T = cKDTree(np.array(P)); d, i = T.query(A); ok = d < di
        if not ok.any(): break
        D = {}
        for a, k in zip(A[ok], i[ok]): v = a - P[k]; D.setdefault(k, []).append(v / (np.linalg.norm(v) + 1e-9))
        nn = 0
        for k, vs in D.items():
            v = np.sum(vs, 0); v = v / (np.linalg.norm(v) + 1e-6) + ses + rng.normal(0, .16, 3); v /= np.linalg.norm(v); q = P[k] + v * paso
            if T.query(q)[0] < paso * .45: continue
            P.append(q); pa.append(k); nn += 1
        if not nn: break
        d, _ = cKDTree(np.array(P)).query(A); A = A[d > dk]
    return np.array(P), np.array(pa)
def radios(P, pa, tip, e):
    r = np.zeros(len(P)); h = np.bincount(pa[pa >= 0], minlength=len(P)); ac = np.where(h == 0, tip ** e, 0.)
    for k in range(len(P) - 1, 0, -1): ac[pa[k]] += ac[k]
    return ac ** (1 / e), h
PAD = [(-3.15, 3.02), (-1.62, 2.98), (1.66, 3.0), (3.2, 3.08), (-3.72, 4.05), (-1.95, 4.12), (-.08, 3.98), (1.86, 4.08), (3.66, 4.12), (-2.92, 5.12), (-1.12, 5.10), (.78, 5.14), (2.72, 5.08), (-1.66, 6.02), (.04, 6.22), (1.72, 5.98)]
PAD = [np.array((x, -.55 + .5 * math.sin(i * 2.4) - .25 * (z < 3.3), z)) for i, (x, z) in enumerate(PAD)]; TAM = np.array((.98, .86, .40)); FON = [np.array(p) for p in ((-2.6, 1.5, 3.5), (0, 1.9, 3.3), (2.5, 1.6, 3.6), (-2.7, 1.2, 4.6), (.9, 1.7, 4.6), (2.9, 1.1, 4.7), (-.4, 1.4, 5.6), (1.6, 1.2, 5.6), (-.9, 1.8, 4.3))]
A = []
for i, p in enumerate(PAD + FON):
    n = 330 if i < 16 else 240; u = rng.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; q = p + u * (rng.uniform(0, 1, n) ** .4)[:, None] * TAM * (1 if i < 16 else 1.05); q[:, 2] = np.maximum(q[:, 2], p[2] - .20); A.append(q)
A = np.concatenate(A)
tr = [(.05 * math.sin(z * 2.1), .04 * math.cos(z * 1.7), z) for z in np.arange(0, 1.75, .12)]
P, pa = crecer(tr, A, .105, 2.6, .17, sesgo=(0, 0, .10)); r, h = radios(P, pa, .0060, 1.92)
n = 1500; a = rng.uniform(0, 2 * pi, n); q = rng.uniform(.05, 1, n) ** .6; B = np.stack([np.cos(a) * q * 3.1, np.sin(a) * q * 2.4, -.12 - 1.75 * (1 - q ** 1.7) * rng.uniform(.15, 1, n) - .25 * q], 1)
R_, rp = crecer([(0, 0, .22), (0, 0, .1), (0, 0, 0)], B, .11, 1.7, .26, sesgo=(0, 0, -.05)); rr, rh = radios(R_, rp, .0075, 1.75)
print('ramas', len(P), 'raices', len(R_), 'tronco', r[0], rr[0])
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
def cadenas(P, pa, r):
    hij = {}; [hij.setdefault(p, []).append(k) for k, p in enumerate(pa) if p >= 0]; out = []; pila = [(0, -1)]
    while pila:
        k, ant = pila.pop(); c = [ant] if ant >= 0 else []; c.append(k)
        while k in hij: hs = sorted(hij[k], key=lambda j: -r[j]); [pila.append((j, k)) for j in hs[1:]]; k = hs[0]; c.append(k)
        out.append(c)
    return out
def curvas(nom, sets, res):
    c = bpy.data.curves.new(nom, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = res; c.use_fill_caps = True
    for pts, rs in sets:
        s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.order_u = 3; s.use_endpoint_u = True; s.resolution_u = 2
        for w, p, x in zip(s.points, pts, rs): w.co = (*p, 1); w.radius = max(x, .0035)
    o = bpy.data.objects.new(nom, c); col.objects.link(o); return o
def suav(X):
    Y = X.copy()
    for _ in range(3): Y[1:-1] = (Y[:-2] + 2 * Y[1:-1] + Y[2:]) / 4
    return Y
gr, fi = [], []
for Q, qa, qr in ((P, pa, r), (R_, rp, rr)):
    for c in cadenas(Q, qa, qr):
        x = np.array(c); rs = qr[x].copy()
        if len(x) > 1 and rs[0] > rs[1] * 1.3: rs[0] = rs[1] * 1.25
        if len(x) < 3: continue
        X = suav(Q[x]); g = rs > .030; j = int(g.sum())
        if j > 2: gr.append((X[:j + 1], rs[:j + 1])); 
        if len(x) - j > 1: fi.append((X[max(0, j - 1):], rs[max(0, j - 1):]))
# tronco nervudo: cordones que nacen en las raíces y suben torcidos
for k in range(8):
    a0 = 2 * pi * k / 8 + rng.uniform(-.22, .22); u = np.linspace(0, 1, 15); lr = rng.uniform(1.5, 2.3); R = .24 + lr * u ** 1.25; z = .42 - .62 * u ** .8 - .42 * u ** 3 + .05 * np.sin(u * 9 + k); an = a0 - .35 * u + .12 * np.sin(u * 6 + k * 2); raiz = np.stack([np.cos(an) * R, np.sin(an) * R * .85, z], 1); ra_ = .155 * (1 - u) ** .9 + .014
    t = np.linspace(0, 1, 16)[1:]; an2 = a0 + 1.5 * t; R2 = .24 - .075 * np.sin(pi * np.minimum(t * 1.3, 1)) - .10 * t ** 2; zz = .42 + t * (1.75 + .5 * rng.random()); ej = P[np.argmin(np.abs(P[:60, 2][:, None] - np.minimum(zz, 1.72)[None]), 0), :2]; alto = np.stack([np.cos(an2) * R2 + ej[:, 0], np.sin(an2) * R2 + ej[:, 1], zz], 1); rb = .150 * (1 - t ** 1.6 * .93)
    gr.append((np.concatenate([raiz[::-1], alto]), np.concatenate([ra_[::-1], rb])))
    for j_ in (6, 9, 11):   # raicillas laterales
        q0 = raiz[j_]; dd = np.array((math.cos(an[j_] + rng.choice((-1, 1)) * .9), math.sin(an[j_] + rng.choice((-1, 1)) * .9), -.55)); s_ = np.linspace(0, 1, 9)[:, None]; fi.append((q0 + dd * s_ * rng.uniform(.6, 1.2) + np.cumsum(rng.normal(0, .028, (9, 3)), 0) * (s_ > 0), np.linspace(ra_[j_] * .55, .006, 9)))
def malla(o): bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH'); return bpy.context.object
T = malla(curvas('grueso', gr, 5)); m = T.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .017; m = T.modifiers.new('s', 'SMOOTH'); m.iterations = 5; m.factor = .5
tx = bpy.data.textures.new('n', 'CLOUDS'); tx.noise_scale = .16; tx.noise_depth = 4; m = T.modifiers.new('d', 'DISPLACE'); m.texture = tx; m.strength = .04; m.mid_level = .5; T = malla(T); Fi = malla(curvas('fino', fi, 2))
for o in (T, Fi):
    for p in o.data.polygons: p.use_smooth = True
def nodos(m): m.use_nodes = True; return m.node_tree, m.node_tree.nodes, m.node_tree.links
cor = bpy.data.materials.new('corteza'); nt, N, K = nodos(cor); b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .85
tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (15, 15, 1.9); K.new(tc.outputs['Object'], mp.inputs[0]); vo = N.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 1.6; no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 2.2; no.inputs['Detail'].default_value = 9
K.new(mp.outputs[0], no.inputs['Vector']); mx = N.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = (1.3, 1.3, 1.3); K.new(no.outputs['Color'], mx.inputs[0]); K.new(mp.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], vo.inputs['Vector'])
ra = N.new('ShaderNodeValToRGB'); ra.color_ramp.elements[0].color = (.060, .038, .024, 1); ra.color_ramp.elements[1].position = .22; ra.color_ramp.elements[1].color = (.225, .150, .100, 1); K.new(vo.outputs[0], ra.inputs[0]); K.new(ra.outputs[0], b.inputs['Base Color'])
bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .85; bu.inputs['Distance'].default_value = .05; ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .35; K.new(no.outputs[0], ad.inputs[0]); K.new(vo.outputs[0], ad.inputs[2]); K.new(ad.outputs[0], bu.inputs['Height']); K.new(bu.outputs[0], b.inputs['Normal'])
for o in (T, Fi): o.data.materials.clear(); o.data.materials.append(cor)
# ---------- follaje ----------
tips = P[(r < .0125) & (P[:, 2] > 2.5)]; tips = tips[np.min([(((tips - p) / TAM) ** 2).sum(1) for p in PAD + FON], 0) < 1.5]; nl = 34000; c = tips[rng.integers(0, len(tips), nl)] + rng.normal(0, 1, (nl, 3)) * (.085, .085, .05); 
base = np.array([(0, 0, 0), (.32, .26, .05), (.72, .20, .04), (1, 0, -.06), (.72, -.20, .04), (.32, -.26, .05), (.5, 0, -.03)]); tri = np.array([(0, 6, 1), (1, 6, 2), (2, 6, 3), (3, 6, 4), (4, 6, 5), (5, 6, 0)])
cen = np.array(PAD + FON); sal = (c - cen[cKDTree(cen).query(c)[1]]) / TAM + (0, 0, .5); sal /= np.linalg.norm(sal, axis=1)[:, None]; d1 = sal * .8 + rng.normal(0, .65, (nl, 3)) + (0, 0, -.25); d1 /= np.linalg.norm(d1, axis=1)[:, None]; up = sal * .5 + np.array((0, 0, 1.)) + rng.normal(0, .5, (nl, 3)); d2 = np.cross(up, d1); d2 /= np.linalg.norm(d2, axis=1)[:, None]; d3 = np.cross(d1, d2); sz = rng.uniform(.075, .135, nl)[:, None, None]
vs = c[:, None] + sz * (base[None, :, 0:1] * d1[:, None] + base[None, :, 1:2] * d2[:, None] + base[None, :, 2:3] * d3[:, None]); fs = (tri[None] + 7 * np.arange(nl)[:, None, None]).reshape(-1, 3)
me = bpy.data.meshes.new('hojas'); me.from_pydata(vs.reshape(-1, 3), [], fs.tolist()); ca = me.color_attributes.new('tono', 'FLOAT_COLOR', 'POINT')
pal = np.array([(.055, .16, .035), (.10, .25, .045), (.17, .33, .06), (.03, .105, .035), (.30, .36, .06)]); k = rng.choice(5, nl, p=[.3, .3, .2, .15, .05]); tono = np.repeat(pal[k] * rng.uniform(.8, 1.25, (nl, 1)), 7, 0); ca.data.foreach_set('color', np.c_[tono, np.ones(len(tono))].ravel())
ho = bpy.data.objects.new('hojas', me); col.objects.link(ho); mh = bpy.data.materials.new('hoja'); nt, N, K = nodos(mh); b = N['Principled BSDF']; at = N.new('ShaderNodeAttribute'); at.attribute_name = 'tono'; K.new(at.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .42
tl = N.new('ShaderNodeBsdfTranslucent'); br = N.new('ShaderNodeMixRGB'); br.blend_type = 'MULTIPLY'; br.inputs[0].default_value = 1; br.inputs[2].default_value = (2.0, 2.1, .8, 1); K.new(at.outputs['Color'], br.inputs[1]); K.new(br.outputs[0], tl.inputs[0]); ms = N.new('ShaderNodeMixShader'); ms.inputs[0].default_value = .42; K.new(b.outputs[0], ms.inputs[1]); K.new(tl.outputs[0], ms.inputs[2]); K.new(ms.outputs[0], N['Material Output'].inputs[0]); me.materials.append(mh)
# ---------- cámara ----------
cd = bpy.data.cameras.new('c'); cd.lens = 79; cam = bpy.data.objects.new('c', cd); cam.location = (0, -21.5, 2.72); cam.rotation_euler = (pi / 2, 0, 0); col.objects.link(cam); sc.camera = cam; sc.render.resolution_x = int(RES * 1.0); sc.render.resolution_y = int(RES * .98); bpy.context.view_layer.update()
pr = lambda p: (lambda q: (round(q.x, 4), round(1 - q.y, 4)))(world_to_camera_view(sc, cam, V(p)))
# ---------- frutos: un certificado cada uno, agrupados por área alrededor de la copa ----------
ce = [x for x in json.load(open(S + 'data/certificados.json')) if x.get('tipo') not in ('documento', 'titulo')]; cu = {}
for x in ce:
    for a in x['areas']: cu[a] = cu.get(a, 0) + 1
ex = lambda a: re.search('Títulos|Reconocimientos', a); G = {}
for x in ce: l = [a for a in x['areas'] if not ex(a)] or x['areas']; G.setdefault(min(l, key=lambda a: cu[a]) if not all(ex(a) for a in l) else 'Diplomados y premios', []).append(x['archivo'])
azul = ['Geomática y SIG', 'Teledetección y Observación de la Tierra', 'Topografía, Geodesia e Instrumental', 'RPAS y Operaciones Aéreas']; nara = ['GeoAI y Programación Geoespacial', 'Ciencia de Datos e IA', 'Desarrollo Web, UX y Programación', 'BIM y Diseño de Infraestructura (AEC)']; oro = ['Diplomados y premios', 'Educación y Docencia', 'Habilidades Transversales y Desarrollo Profesional', 'Negocios, Emprendimiento y Marca Personal']
orden = nara + azul + [a for a in G if a not in nara + azul + oro] + oro; orden = [a for a in orden if a in G]; tot = sum(max(3.5, len(G[a]) ** .8) for a in orden); ang = pi * 1.10; J = {'areas': [], 'frutos': {}}; X = []
COL = {'n': (1, .13, .01), 'a': (.0, .24, .95), 'o': (1, .45, .01), 'v': (.30, .95, .55)}
slot = sorted(range(16), key=lambda i: PAD[i][0] + .001 * PAD[i][2]); gru = [nara, azul, [a for a in orden if a not in nara + azul + oro], oro]; ls = [a for g_ in gru for a in g_ if a in orden]
# izquierda: datos e IA; arriba: geomática y ambiente; derecha: docencia. Se asigna por columnas de la copa
pos = {0: [4, 0, 9, 1], 1: [13, 10, 5, 14], 2: [6, 11, 15, 7, 2], 3: [12, 8, 3]}; asig = {}
libre = [i for v in pos.values() for i in v]
for gi, g_ in enumerate(gru):
    for a in g_:
        if a in orden: c_ = [i for i in pos[gi] if i in libre] or [i for i in libre]; asig[a] = c_[0]; libre.remove(c_[0])
for a in orden:
    f = 'n' if a in nara else 'a' if a in azul else 'o' if a in oro else 'v'; p0 = PAD[asig[a]]; pts = []; tr_ = 0; nn = len(G[a]) + 10
    while len(pts) < nn and tr_ < 40000:
        tr_ += 1; t = rng.uniform(0, 2 * pi); q = rng.uniform(0, 1) ** .5; x, z = math.cos(t) * q, math.sin(t) * q; p = p0 + np.array((x * TAM[0] * 1.02, -math.sqrt(max(0, 1 - q * q)) * TAM[1] - .13, z * TAM[2] * 1.12 + .04)); dm = .245 if tr_ < 4000 else .19 if tr_ < 15000 else .14
        if any(np.hypot(p[0] - e[0], p[2] - e[2]) < dm for e in pts): continue
        pts.append(p)
    for arch, p in zip(G[a], pts): X.append((p, f)); J['frutos'][arch] = [*pr(p), f]
    J['areas'].append(dict(area=a, color=f, x=pr(p0)[0], y=pr(p0 + np.array((0, -.8, -TAM[2] - .16)))[1], libres=[pr(p) for p in pts[len(G[a]):]]))
print({a: len(G[a]) for a in orden}, 'frutos', len(X), 'de', len(ce))
for f, c_ in COL.items():
    mf = bpy.data.materials.new('f' + f); nt, N, K = nodos(mf); b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (*c_, 1); b.inputs['Roughness'].default_value = .12; b.inputs['Coat Weight'].default_value = 1; b.inputs['Emission Color'].default_value = (*c_, 1); b.inputs['Emission Strength'].default_value = .8
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.050, segments=24, ring_count=14, location=(0, 0, -99)); o = bpy.context.object; o.data.materials.append(mf); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    for p, g in X:
        if g == f: e = bpy.data.objects.new('f', o.data); e.location = p; e.scale = [rng.uniform(.88, 1.15)] * 3; col.objects.link(e)
J['raices'] = [pr((-2.35, -1, -.62)), pr((0, -1, -1.72)), pr((2.35, -1, -.62))]; json.dump(J, open(OUT + '.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# ---------- luz ----------
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.42, .55, .80, 1); bg.inputs[1].default_value = .55
su = bpy.data.lights.new('s', 'SUN'); su.energy = 4.2; su.color = (1, .80, .58); su.angle = .03; o = bpy.data.objects.new('s', su); o.rotation_euler = (math.radians(48), 0, math.radians(-42)); col.objects.link(o)
su = bpy.data.lights.new('s2', 'SUN'); su.energy = 3.0; su.color = (1, .62, .36); o = bpy.data.objects.new('s2', su); o.rotation_euler = (math.radians(-62), 0, math.radians(-38)); col.objects.link(o)
ar = bpy.data.lights.new('a', 'AREA'); ar.energy = 260; ar.size = 6; ar.color = (.6, .8, 1); o = bpy.data.objects.new('a', ar); o.location = (4.5, -7, -1.5); o.rotation_euler = (V((0, 0, .4)) - o.location).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(o)
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.cycles.transparent_max_bounces = 4; sc.render.film_transparent = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = OUT + '.png'; bpy.ops.render.render(write_still=True)
