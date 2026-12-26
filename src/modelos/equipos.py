# Modela los equipos y los exporta a GLB. Necesita models/x500_base/meshes/1345_prop_*.stl de PX4/PX4-gazebo-models; ajustar las rutas.
import bpy, math, sys, mathutils
from math import pi, sin, cos, radians as R
V = mathutils.Vector
def limpiar(): bpy.ops.wm.read_factory_settings(use_empty=True)
M = {}
def mat(n, c, met=0., rug=.5, emi=None, vid=0, coat=0.):
    if n in M and n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    f = lambda v: ((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92
    c = [f(int(c[i:i + 2], 16) / 255) for i in (1, 3, 5)]
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = met; b.inputs['Roughness'].default_value = rug
    if emi: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emi
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12
    M[n] = m; return m
def P(): return dict(
    blanco=mat('blanco', '#DDE1E4', 0, .42, coat=.25), gris=mat('gris', '#8C949B', 0, .5), osc=mat('osc', '#23272C', 0, .55), negro=mat('negro', '#101214', 0, .38), carb=mat('carb', '#17191C', .35, .34, coat=.6),
    alu=mat('alu', '#B9BEC4', 1, .3), acero=mat('acero', '#6E747A', 1, .38), nar=mat('nar', '#E8772A', 0, .45, coat=.2), amar=mat('amar', '#E9B52C', 0, .5), vidrio=mat('vidrio', '#0A1220', .1, .04, coat=1), lente=mat('lente', '#1B2F5A', .6, .06, coat=1),
    pant=mat('pant', '#8FC7DE', 0, .25, emi=.7), roja=mat('roja', '#FF3B30', 0, .3, emi=3), verde=mat('verde', '#38E07B', 0, .3, emi=3), madera=mat('madera', '#C08A4E', 0, .6), goma=mat('goma', '#1B1C1D', 0, .85), teal=mat('teal', '#21A9D8', 0, .4, coat=.3))
def fin(o, m, bis=0., seg=2, sub=0, suave=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if sub: x = o.modifiers.new('s', 'SUBSURF'); x.levels = x.render_levels = sub
    if bis: x = o.modifiers.new('b', 'BEVEL'); x.width = bis; x.segments = seg; x.limit_method = 'ANGLE'; x.angle_limit = R(35); x.harden_normals = False
    if suave:
        for p in o.data.polygons: p.use_smooth = True
        x = o.modifiers.new('w', 'WEIGHTED_NORMAL'); x.keep_sharp = True
    return o
def caja(m, l, s, r=(0, 0, 0), bis=.004, seg=2, **k):
    bpy.ops.mesh.primitive_cube_add(size=1, location=l, rotation=r); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fin(o, m, min(bis, min(s) * .45), seg, **k)
def cil(m, l, ra, h, r=(0, 0, 0), n=32, bis=.002, r2=None, seg=2):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=ra, depth=h, vertices=n, location=l, rotation=r)
    else: bpy.ops.mesh.primitive_cone_add(radius1=ra, radius2=r2, depth=h, vertices=n, location=l, rotation=r)
    return fin(bpy.context.object, m, min(bis, h * .4, ra * .4), seg)
def tubo(m, a, b, ra, n=16, r2=None):
    a, b = V(a), V(b); d = b - a; bpy.ops.mesh.primitive_cone_add(radius1=ra, radius2=ra if r2 is None else r2, depth=d.length, vertices=n, location=(a + b) / 2); o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); return fin(o, m, 0)
def barra(m, a, b, w, t, bis=.002, giro=0):
    a, b = V(a), V(b); d = b - a; o = caja(m, (0, 0, 0), (w, t, d.length), bis=bis); o.location = (a + b) / 2; o.rotation_mode = 'QUATERNION'; q = d.to_track_quat('Z', 'Y'); o.rotation_quaternion = q @ mathutils.Quaternion((0, 0, 1), giro); return o
def toro(m, l, R1, r, rot=(0, 0, 0), a=48, b=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=R1, minor_radius=r, major_segments=a, minor_segments=b, location=l, rotation=rot); return fin(bpy.context.object, m)
def esf(m, l, r, s=(1, 1, 1), n=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=n, ring_count=n // 2, location=l); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fin(o, m)
def curva(m, pts, ra, res=5):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = ra; c.bevel_resolution = res; c.resolution_u = 8; s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for q, p in zip(s.bezier_points, pts): q.co = p; q.handle_left_type = q.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o
def malla(m, vs, fs, **k):
    d = bpy.data.meshes.new('m'); d.from_pydata(vs, [], fs); d.update(); o = bpy.data.objects.new('m', d); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; return fin(o, m, **k)
def superficie(m, secs, n=40, exp=3.2, bis=0):
    # cuerpo suave: secciones (x, z, medio ancho, medio alto) como superelipses
    vs = []; fs = []
    for x, z, w, h in secs:
        for i in range(n): a = 2 * pi * i / n; c, s = cos(a), sin(a); vs.append((x, math.copysign(abs(c) ** (2 / exp), c) * w, z + math.copysign(abs(s) ** (2 / exp), s) * h))
    k = len(secs)
    for j in range(k - 1):
        for i in range(n): fs.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    fs.append(tuple(range(n))[::-1]); fs.append(tuple((k - 1) * n + i for i in range(n))); return malla(m, vs, fs, bis=bis)
def unir(nombre, objs, origen=None):
    bpy.ops.object.select_all(action='DESELECT'); 
    dg = bpy.context.evaluated_depsgraph_get(); nuevos = []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); q = bpy.data.objects.new(nombre, me); q.matrix_world = o.matrix_world.copy(); bpy.context.collection.objects.link(q); nuevos.append(q)
    for o in objs: bpy.data.objects.remove(o, do_unlink=True)
    for q in nuevos: q.select_set(True)
    bpy.context.view_layer.objects.active = nuevos[0]
    if len(nuevos) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = nombre; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if origen: bpy.context.scene.cursor.location = origen; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return o
def tripode(p, z, ap=.42, col='amar', metal=False):
    L = []; L.append(cil(p['alu'], (0, 0, z - .012), .082, .024, n=48)); L.append(cil(p['osc'], (0, 0, z - .045), .05, .05)); L.append(cil(p['alu'], (0, 0, z - .09), .018, .06))
    for i in range(3):
        a = i * 2 * pi / 3 + .5; d = V((cos(a), sin(a), 0)); t = V((-sin(a), cos(a), 0)); A = d * .072 + V((0, 0, z - .03)); B = d * ap; K = A.lerp(B, .52); K2 = A.lerp(B, .44)
        L.append(caja(p['osc'], A, (.05, .075, .05), (0, 0, a), .006))
        for s in (-1, 1): L.append(barra(p['madera'] if not metal else p['alu'], A + t * .030 * s, K + t * .023 * s, .026 if not metal else .02, .017, .004, a))
        L.append(barra(p[col], K2, B.lerp(K, .08), .034, .024, .005, a)); L.append(barra(p['osc'], K2.lerp(K, .4), K.lerp(B, .07), .075, .036, .006, a)); L.append(cil(p['negro'], K + d * .03, .014, .035, (0, pi / 2, a)))
        L.append(tubo(p['acero'], B.lerp(K, .09), B, .013, 14, .003)); L.append(barra(p['acero'], B.lerp(K, .10) + d * .0, B.lerp(K, .10) + d * .05, .03, .006))
    return L
def dron():
    p = P(); L = []; H = []
    L.append(superficie(p['blanco'], [(-.235, .0, .030, .022), (-.225, .002, .062, .040), (-.17, .006, .083, .054), (-.05, .010, .094, .060), (.07, .010, .092, .058), (.15, .004, .078, .050), (.205, -.006, .056, .037), (.225, -.010, .030, .020)], 56, 3.4))
    L.append(superficie(p['osc'], [(-.228, .040, .040, .010), (-.215, .046, .056, .026), (-.04, .054, .064, .034), (.055, .052, .058, .030), (.075, .046, .042, .012)], 48, 4.5))
    for y in (-.03, .03): L.append(caja(p['gris'], (-.10, y, .0885), (.20, .048, .006), bis=.003)); L.append(caja(p['nar'], (-.205, y, .0835), (.012, .030, .007), bis=.002))
    for i in range(4): L.append(caja(p['verde'], (.015, -.040 + i * .008, .0895), (.005, .004, .003), bis=.001))
    L.append(caja(p['negro'], (.0, 0, -.052), (.33, .11, .012), bis=.005))
    for i in range(7): 
        for s in (-1, 1): L.append(caja(p['negro'], (-.14 + i * .017, s * .0905, .018), (.008, .008, .026), bis=.002))
    # visión frontal y luces
    for s in (-1, 1): L.append(cil(p['negro'], (.216, s * .030, -.004), .012, .016, (0, pi / 2, 0))); L.append(cil(p['lente'], (.2255, s * .030, -.004), .008, .004, (0, pi / 2, 0)))
    L.append(caja(p['nar'], (.10, 0, .064), (.055, .10, .006), (0, .06, 0), .003))
    L.append(tubo(p['negro'], (-.18, .05, .05), (-.20, .055, .135), .0045)); L.append(tubo(p['negro'], (-.18, -.05, .05), (-.20, -.055, .135), .0045)); L.append(cil(p['blanco'], (-.03, 0, .098), .036, .018, bis=.006, n=40)); L.append(cil(p['gris'], (-.03, 0, .108), .026, .004, n=40))
    for sx in (1, -1):
        for sy in (1, -1):
            A = V((sx * .135, sy * .075, .012)); B = V((sx * .345, sy * .335, .035)); d = (B - A).normalized()
            L.append(barra(p['osc'], A - d * .02, A + d * .055, .046, .046, .010)); L.append(tubo(p['carb'], A, B, .0165, 28)); L.append(tubo(p['alu'], A + d * .056, A + d * .066, .0205, 28)); L.append(tubo(p['nar'], B - d * .052, B - d * .046, .0178, 28))
            L.append(cil(p['osc'], B + V((0, 0, .000)), .034, .040, bis=.008, n=40)); L.append(cil(p['acero'], B + V((0, 0, .026)), .0285, .014, n=40)); L.append(cil(p['negro'], B + V((0, 0, .043)), .031, .018, bis=.004, n=40))
            for k in range(12): a = k * pi / 6; L.append(cil(p['acero'], B + V((cos(a) * .0285, sin(a) * .0285, .0335)), .0025, .006, n=6, bis=0))
            L.append(cil(p['alu'], B + V((0, 0, .058)), .009, .014, n=24)); L.append(cil(p['roja'] if sx < 0 else p['verde'], B + d * .036 + V((0, 0, -.004)), .005, .012, n=12))
            hel = []
            bpy.ops.wm.stl_import(filepath='/home/claude/src/mod/px4/models/x500_base/meshes/1345_prop_%s.stl' % ('ccw' if sx * sy > 0 else 'cw')); o = bpy.context.object; bpy.ops.object.transform_apply(); bb = [V(c) for c in o.bound_box]; mi = V([min(c[i] for c in bb) for i in range(3)]); ma = V([max(c[i] for c in bb) for i in range(3)]); e = .37 / max(ma.x - mi.x, ma.y - mi.y); c0 = (mi + ma) / 2
            if len(o.data.polygons) > 3000: q = o.modifiers.new('d', 'DECIMATE'); q.ratio = 3000 / len(o.data.polygons)
            C = B + V((0, 0, .066)); o.scale = (e, e, e); o.location = C - c0 * e; fin(o, p['carb']); hel.append(o); hel.append(cil(p['acero'], C + V((0, 0, .006)), .007, .012, n=20)); H.append((hel, C))
    # tren de aterrizaje
    for s in (-1, 1):
        L.append(curva(p['carb'], [(.10, s * .065, -.04), (.115, s * .135, -.13), (.12, s * .165, -.215)], .0085)); L.append(curva(p['carb'], [(-.10, s * .065, -.04), (-.115, s * .135, -.13), (-.12, s * .165, -.215)], .0085)); L.append(tubo(p['carb'], (-.19, s * .166, -.222), (.19, s * .166, -.222), .0085, 18))
        for x in (-.165, .165): L.append(tubo(p['goma'], (x - .028, s * .166, -.222), (x + .028, s * .166, -.222), .0125, 18))
    # carga: LiDAR con cámara en gimbal
    L.append(cil(p['osc'], (.02, 0, -.066), .036, .022, n=40)); L.append(cil(p['alu'], (.02, 0, -.080), .028, .010, n=40)); L.append(caja(p['osc'], (.02, 0, -.094), (.05, .10, .018), bis=.007))
    for s in (-1, 1): L.append(caja(p['osc'], (.02, s * .054, -.128), (.040, .012, .078), bis=.005)); L.append(cil(p['alu'], (.02, s * .0625, -.145), .017, .008, (pi / 2, 0, 0), n=32))
    L.append(caja(p['blanco'], (.022, 0, -.146), (.108, .088, .070), bis=.012, seg=4)); L.append(caja(p['vidrio'], (.030, 0, -.1815), (.070, .064, .006), bis=.003)); L.append(caja(p['vidrio'], (.0765, .016, -.140), (.006, .046, .042), bis=.003)); L.append(cil(p['negro'], (.080, -.025, -.143), .0165, .020, (0, pi / 2, 0), n=36)); L.append(cil(p['lente'], (.0905, -.025, -.143), .0125, .004, (0, pi / 2, 0), n=36)); L.append(toro(p['nar'], (.0905, -.025, -.143), .0145, .0014, (0, pi / 2, 0))); L.append(caja(p['nar'], (-.033, 0, -.146), (.004, .06, .012), bis=.001))
    unir('dron', L); [unir(f'helice{i}', h, c) for i, (h, c) in enumerate(H)]
def estacion():
    p = P(); z = 1.42; L = tripode(p, z); T = []
    L.append(cil(p['osc'], (0, 0, z + .008), .070, .012, n=3, bis=.006)); L.append(cil(p['acero'], (0, 0, z + .042), .066, .010, n=3, bis=.004))
    for i in range(3): a = i * 2 * pi / 3 + pi / 3; L.append(cil(p['negro'], (cos(a) * .052, sin(a) * .052, z + .025), .0125, .022, n=20))
    L.append(cil(p['alu'], (0, 0, z + .052), .052, .012, n=48)); L.append(cil(p['osc'], (0, 0, z + .068), .062, .022, n=56, bis=.005))
    L.append(caja(p['blanco'], (0, 0, z + .108), (.150, .185, .062), bis=.016, seg=4)); L.append(caja(p['nar'], (0, 0, z + .0775), (.151, .186, .006), bis=.002))
    # teclado y pantalla por ambos lados
    for s in (-1, 1):
        L.append(caja(p['osc'], (s * .083, 0, z + .108), (.024, .168, .070), (0, s * -.22, 0), .006, 3)); L.append(caja(p['pant'], (s * .0965, -.030, z + .112), (.003, .078, .046), (0, s * -.22, 0), .001))
        for r in range(4):
            for c in range(3): L.append(caja(p['gris'], (s * (.0985 - (r - 1.5) * .0028 * -1), .030 + c * .016, z + .131 - r * .0125), (.004, .011, .008), (0, s * -.22, 0), .0015))
    for s in (-1, 1): L.append(caja(p['blanco'], (0, s * .0825, z + .210), (.092, .034, .180), bis=.013, seg=4)); L.append(caja(p['osc'], (0, s * .1005, z + .205), (.066, .008, .120), bis=.004)); L.append(cil(p['osc'], (0, s * .108, z + .232), .021, .018, (pi / 2, 0, 0), n=36, bis=.004)); L.append(cil(p['alu'], (0, s * .118, z + .232), .013, .006, (pi / 2, 0, 0), n=30))
    L.append(cil(p['negro'], (.0, -.122, z + .160), .015, .026, (pi / 2, 0, 0), n=24)); L.append(cil(p['acero'], (0, -.137, z + .160), .010, .008, (pi / 2, 0, 0), n=24)); L.append(caja(p['gris'], (0, .106, z + .15), (.05, .006, .05), bis=.002))
    L.append(curva(p['osc'], [(0, -.082, z + .295), (0, -.074, z + .336), (0, 0, z + .348), (0, .074, z + .336), (0, .082, z + .295)], .0105)); L.append(cil(p['blanco'], (0, 0, z + .352), .0155, .10, (pi / 2, 0, 0), n=28, bis=.006))
    c = z + .232; T += [caja(p['blanco'], (0, 0, c), (.105, .112, .088), bis=.018, seg=4), cil(p['blanco'], (.070, 0, c), .036, .060, (0, pi / 2, 0), n=48, bis=.005), cil(p['negro'], (.104, 0, c), .038, .014, (0, pi / 2, 0), n=48, bis=.004), cil(p['lente'], (.1105, 0, c), .031, .004, (0, pi / 2, 0), n=48), toro(p['nar'], (.111, 0, c), .0345, .0016, (0, pi / 2, 0)), cil(p['osc'], (-.075, 0, c), .023, .060, (0, pi / 2, 0), n=40, bis=.004), cil(p['negro'], (-.108, 0, c), .017, .022, (0, pi / 2, 0), n=32, bis=.005), tubo(p['osc'], (-.035, 0, c + .056), (.045, 0, c + .056), .007), caja(p['vidrio'], (.0535, .036, c + .024), (.003, .018, .012), bis=.001), toro(p['acero'], (-.060, 0, c), .0245, .003, (0, pi / 2, 0))]
    unir('estacion', L); unir('anteojo', T, (0, 0, c))
def escaner():
    p = P(); z = 1.30; L = tripode(p, z, .40, 'osc', True); G = []; m = V((0, 0, 0))
    L.append(cil(p['osc'], (0, 0, z + .014), .060, .028, n=48, bis=.006)); L.append(cil(p['teal'], (0, 0, z + .031), .056, .005, n=48))
    G.append(caja(p['osc'], (0, 0, z + .058), (.125, .185, .046), bis=.014, seg=4))
    for s in (-1, 1): G.append(caja(p['blanco'], (0, s * .068, z + .185), (.118, .050, .225), bis=.020, seg=5)); G.append(caja(p['osc'], (0, s * .0945, z + .185), (.080, .006, .165), bis=.003)); G.append(cil(p['negro'], (.052, s * .068, z + .262), .013, .018, (0, pi / 2, 0), n=30)); G.append(cil(p['lente'], (.062, s * .068, z + .262), .0095, .003, (0, pi / 2, 0), n=30)); G.append(cil(p['negro'], (.052, s * .068, z + .120), .013, .018, (0, pi / 2, 0), n=30)); G.append(cil(p['lente'], (.062, s * .068, z + .120), .0095, .003, (0, pi / 2, 0), n=30))
    G.append(caja(p['nar'], (0, .0985, z + .215), (.055, .003, .006), bis=.001)); G.append(caja(p['pant'], (-.0605, .068, z + .19), (.003, .036, .066), bis=.001)); G.append(cil(p['verde'], (-.0605, .068, z + .135), .007, .004, (0, pi / 2, 0), n=20)); G.append(curva(p['osc'], [(0, -.07, z + .29), (0, -.05, z + .325), (0, .05, z + .325), (0, .07, z + .29)], .008))
    E_ = [cil(p['acero'], (0, 0, z + .200), .040, .078, (pi / 2, 0, 0), n=56, bis=.004), caja(p['lente'], (.020, 0, z + .220), (.052, .060, .004), (0, .785, 0), .001), cil(p['negro'], (0, 0, z + .200), .016, .088, (pi / 2, 0, 0), n=30)]
    unir('tripode_escaner', L); unir('escaner', G, (0, 0, z)); unir('espejo', E_, (0, 0, z + .200))
def gnss():
    p = P(); L = []; L.append(tubo(p['carb'], (0, 0, .06), (0, 0, 1.92), .014, 24)); L.append(tubo(p['acero'], (0, 0, .06), (0, 0, 0), .010, 16, .002)); 
    for z in (.35, .85, 1.35): L.append(cil(p['nar'], (0, 0, z), .0146, .10, n=24, bis=0))
    L.append(cil(p['osc'], (0, 0, 1.94), .022, .05, n=30)); L.append(cil(p['osc'], (0, 0, 1.985), .072, .045, n=64, bis=.012, seg=4)); L.append(cil(p['nar'], (0, 0, 2.011), .0745, .006, n=64)); L.append(cil(p['blanco'], (0, 0, 2.036), .074, .046, n=64, bis=.020, seg=6)); L.append(tubo(p['negro'], (.045, 0, 1.965), (.045, 0, 1.86), .005))
    for i in range(3): L.append(cil(p['verde'], (cos(i * .3 - .3) * .072, sin(i * .3 - .3) * .072, 1.985), .003, .004, (0, pi / 2, i * .3 - .3), n=10, bis=0))
    L.append(caja(p['osc'], (.045, 0, 1.22), (.05, .03, .03), bis=.004)); L.append(caja(p['osc'], (.088, 0, 1.25), (.018, .088, .165), (0, -.5, 0), .009, 3)); L.append(caja(p['pant'], (.0975, 0, 1.2553), (.003, .076, .135), (0, -.5, 0), .001))
    for s in (-1, 1): L.append(tubo(p['alu'], (0, s * .02, 1.45), (-.42, s * .34, 0), .0085)); L.append(cil(p['negro'], (-.13, s * .115, 1.0), .013, .05, (0, .3, 0)))
    L.append(caja(p['negro'], (0, 0, 1.45), (.05, .06, .05), bis=.008)); unir('gnss', L)
if __name__ == '__main__':
    for n, f in (('dron', dron), ('estacion', estacion), ('escaner', escaner), ('gnss', gnss)):
        limpiar(); M.clear(); f(); print(n, sum(len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects))
        bpy.ops.export_scene.gltf(filepath=f'/home/claude/src/mod/{n}.glb', export_format='GLB', export_apply=True, export_texcoords=False, export_yup=True); bpy.ops.wm.save_as_mainfile(filepath=f'/home/claude/src/mod/{n}.blend')
