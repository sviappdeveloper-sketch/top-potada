"""Top Potada 3D giriş sahnesi (Blender bpy, Cycles).
Kullanım: python sahne.py [still FRAME | anim BAS SON] [genislik yukseklik ornek]"""
import bpy, math, sys, random, os
D = os.environ.get('V3D_DIR', '/home/claude/v3d')
from mathutils import Vector, Euler

random.seed(7)
FPS = 30
END = 168
ARGS = sys.argv[1:]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

reset()
sc = bpy.context.scene
sc.render.fps = FPS
sc.frame_start, sc.frame_end = 1, END

# ---------------- yardımcılar ----------------
def mat(name, col, rough=.5, sss=0, sheen=0, metal=0, emit=None, emit_s=0, coat=0, spec=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (1, .35, .2)
        b.inputs['Subsurface Scale'].default_value = .05
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    if coat:
        b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_s
    return m

def smooth(o, sub=2):
    if o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
        if sub:
            md = o.modifiers.new('sub', 'SUBSURF'); md.levels = sub; md.render_levels = sub
    return o

def sphere(name, loc, scale, m, seg=32, sub=1, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale
    o.data.materials.append(m); smooth(o, sub)
    if parent: setpar(o, parent)
    return o

def capsule(name, p1, p2, r1, r2, m, parent=None):
    """p1->p2 arasında konik kapsül"""
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1; L = d.length
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1, depth=1, location=(0, 0, 0))
    o = bpy.context.object; o.name = name
    me = o.data
    for v in me.vertices:
        t = v.co.z + .5
        r = r1 + (r2 - r1) * t
        v.co.x *= r; v.co.y *= r; v.co.z = t * L
    # uçlara yarım küre
    o.data.materials.append(m)
    smooth(o, 0)
    q = d.to_track_quat('Z', 'Y')
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q; o.location = p1
    c1 = sphere(name + '_a', p1, (r1, r1, r1), m, 24, 1)
    c2 = sphere(name + '_b', p2, (r2, r2, r2), m, 24, 1)
    md = o.modifiers.new('sub', 'SUBSURF'); md.levels = 1; md.render_levels = 2
    if parent:
        for x in (o, c1, c2): setpar(x, parent)
    return o, c1, c2

def only(o):
    for x in bpy.context.view_layer.objects: x.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)

def setpar(o, p):
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy(); o.parent = p; o.matrix_world = mw

def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None); sc.collection.objects.link(o); o.location = loc
    o.empty_display_size = .1
    if parent: setpar(o, parent)
    return o

def key(o, f, loc=None, rot=None, sca=None):
    if loc is not None: o.location = loc; o.keyframe_insert('location', frame=f)
    if rot is not None:
        o.rotation_mode = 'XYZ'; o.rotation_euler = [math.radians(a) for a in rot]; o.keyframe_insert('rotation_euler', frame=f)
    if sca is not None: o.scale = sca; o.keyframe_insert('scale', frame=f)

# ---------------- malzemeler ----------------
SKIN = mat('cilt', (.72, .40, .24), .4, sss=.2)
SKIN_D = mat('cilt_k', (.62, .33, .20), .5, sss=.2)
WHITE_EYE = mat('goz_ak', (.96, .96, .95), .12, coat=.6)
IRIS = mat('iris', (.33, .17, .05), .2, coat=1)
PUPIL = mat('gozbebek', (.01, .01, .01), .1, coat=1)
SHINE = mat('parilti', (1, 1, 1), .1, emit=(1, 1, 1), emit_s=6)
HAIR = mat('sac', (.045, .025, .015), .55)
BROW = mat('kas', (.05, .03, .02), .6)
MOUTH = mat('agiz', (.28, .03, .04), .5)
TONGUE = mat('dil', (.62, .12, .12), .45, sss=.2)
TEETH = mat('dis', (.97, .96, .92), .25)
JERSEY = mat('forma', (.95, .22, .01), .5, sheen=.4)
TRIM = mat('serit', (.97, .96, .93), .5, sheen=.4)
SHORTS = mat('sort', (.02, .05, .16), .5, sheen=.5)
SOCK = mat('corap', (.95, .95, .93), .7, sheen=.4)
SHOE = mat('ayakkabi', (.97, .97, .97), .35, coat=.3)
SHOE_O = mat('ayakkabi_t', (.91, .30, .03), .35, coat=.3)
SOLE = mat('taban', (.12, .12, .14), .6)
BAND = mat('bant', (.97, .96, .93), .6, sheen=.4)
NAVY = mat('direk', (.13, .22, .33), .35, metal=.3, coat=.5)
RIMM = mat('cember', (.95, .32, .05), .3, metal=.6)
NET = mat('file', (.97, .97, .97), .6)
BOARD = mat('pano', (.97, .97, .97), .2, coat=.8)

# top malzemesi: turuncu + siyah dikişler (nesne koordinatlarından)
def ball_mat():
    m = bpy.data.materials.new('top'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .55
    tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    def m1(op, a, bv=None, val=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        if isinstance(a, float): n.inputs[0].default_value = a
        else: L.new(a, n.inputs[0])
        if bv is not None:
            if isinstance(bv, float): n.inputs[1].default_value = bv
            else: L.new(bv, n.inputs[1])
        return n.outputs[0]
    X, Y, Z = sep.outputs[0], sep.outputs[1], sep.outputs[2]
    w = .035
    l1 = m1('LESS_THAN', m1('ABSOLUTE', X), w)
    l2 = m1('LESS_THAN', m1('ABSOLUTE', Z), w)
    # eğri dikişler: |y| ~ .62 + .3*z^2
    cy = m1('ADD', m1('MULTIPLY', m1('MULTIPLY', Z, Z), .45), .55)
    l3 = m1('LESS_THAN', m1('ABSOLUTE', m1('SUBTRACT', m1('ABSOLUTE', Y), cy)), w * 1.05)
    s = m1('MAXIMUM', m1('MAXIMUM', l1, l2), l3)
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    L.new(s, mix.inputs['Factor'])
    mix.inputs['A'].default_value = (.86, .30, .05, 1)
    mix.inputs['B'].default_value = (.03, .02, .02, 1)
    L.new(mix.outputs['Result'], b.inputs['Base Color'])
    # kabarcıklı yüzey
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 180
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25
    L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
BALLM = ball_mat()

def court_mat():
    m = bpy.data.materials.new('saha'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .4; b.inputs['Coat Weight'].default_value = .12; b.inputs['Specular IOR Level'].default_value = .3
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    # tahta şeritler
    wv = N.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'X'
    wv.inputs['Scale'].default_value = 3.2; wv.inputs['Distortion'].default_value = 2; wv.inputs['Detail Scale'].default_value = 3
    L.new(tc.outputs['Object'], wv.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (.45, .16, .07, 1)
    ramp.color_ramp.elements[1].color = (.58, .24, .11, 1)
    L.new(wv.outputs['Fac'], ramp.inputs[0])
    # beyaz çizgiler (üç sayı çizgisi gibi bir yay ve orta çizgi)
    def m1(op, a, bv=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        if isinstance(a, float): n.inputs[0].default_value = a
        else: L.new(a, n.inputs[0])
        if bv is not None:
            if isinstance(bv, float): n.inputs[1].default_value = bv
            else: L.new(bv, n.inputs[1])
        return n.outputs[0]
    X, Y = sep.outputs[0], sep.outputs[1]
    dx = m1('SUBTRACT', X, 2.6)
    rr = m1('SQRT', m1('ADD', m1('MULTIPLY', dx, dx), m1('MULTIPLY', Y, Y)))
    arc = m1('LESS_THAN', m1('ABSOLUTE', m1('SUBTRACT', rr, 3.4)), .045)
    key_ = m1('LESS_THAN', m1('ABSOLUTE', m1('SUBTRACT', rr, 1.45)), .045)
    lines = m1('MAXIMUM', arc, key_)
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    L.new(lines, mix.inputs['Factor']); L.new(ramp.outputs['Color'], mix.inputs['A'])
    mix.inputs['B'].default_value = (.98, .95, .9, 1)
    L.new(mix.outputs['Result'], b.inputs['Base Color'])
    return m
COURT = court_mat()

# ---------------- karakter ----------------
ROOT = empty('kok', (0, 0, 0))          # yere basan kök (zıplama burada)
HIP = empty('kalca', (0, 0, .78), ROOT)  # gövde eğilmesi
CHEST = empty('gogus', (0, 0, 1.22), HIP)
NECK = empty('boyun', (0, 0, 1.36), CHEST)
HEAD = empty('bas', (0, 0, 1.62), NECK)

# gövde (forma)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=1, location=(0, 0, 0))
torso = bpy.context.object; torso.name = 'govde'
for v in torso.data.vertices:
    t = v.co.z + .5            # 0 alt, 1 üst
    rx = .25 + .07 * t ** 1.5 - .05 * max(0, t - .85) / .15
    ry = .18 + .03 * math.sin(t * math.pi)
    v.co.x *= rx; v.co.y *= ry; v.co.z = .74 + t * .62
torso.data.materials.append(JERSEY); smooth(torso, 2); setpar(torso, CHEST)
# yaka ve kol ağızları (beyaz şerit)
sphere('yaka', (0, -.13, 1.33), (.11, .05, .05), TRIM, 24, 1, CHEST)
sphere('yaka_ic', (0, -.15, 1.335), (.085, .04, .04), SKIN, 24, 1, CHEST)
# forma numarası
FONT = D + '/RussoOne-Regular.ttf'
fnt = bpy.data.fonts.load(FONT)
def text_obj(txt, size, loc, rot, m, ext=.01, bev=0, parent=None, name='yazi'):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = txt; cu.font = fnt; cu.size = size
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = ext; cu.bevel_depth = bev; cu.bevel_resolution = 3
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot; o.data.materials.append(m)
    if parent: setpar(o, parent)
    return o
num = text_obj('7', .26, (0, -.205, 1.06), (math.radians(90), 0, 0), TRIM, ext=.006, parent=CHEST, name='numara')
sw = num.modifiers.new('sw', 'SHRINKWRAP') if False else None

# şort
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=1, location=(0, 0, 0))
sh = bpy.context.object; sh.name = 'sort'
for v in sh.data.vertices:
    t = v.co.z + .5
    v.co.x *= .27 + .02 * t; v.co.y *= .2; v.co.z = .58 + t * .24
sh.data.materials.append(SHORTS); smooth(sh, 2); setpar(sh, HIP)
for sx in (-1, 1):
    capsule('sort_bacak', (sx * .14, 0, .66), (sx * .155, -.01, .47), .135, .125, SHORTS, parent=HIP)
    # turuncu yan şerit

# boyun
capsule('boyun', (0, 0, 1.3), (0, 0, 1.45), .075, .07, SKIN, parent=NECK)

# baş
headm = sphere('kafa', (0, 0, 1.70), (.33, .30, .32), SKIN, 48, 2, HEAD)
# çene/yanak dolgunluğu
sphere('cene', (0, -.06, 1.60), (.25, .22, .18), SKIN, 32, 2, HEAD)
for sx in (-1, 1):
    sphere('yanak', (sx * .15, -.19, 1.60), (.085, .06, .065), SKIN, 24, 1, HEAD)
    sphere('kulak', (sx * .325, 0, 1.68), (.05, .075, .085), SKIN, 24, 1, HEAD)
# burun
sphere('burun', (0, -.31, 1.665), (.05, .045, .042), SKIN, 24, 1, HEAD)
# gözler
EYES = []
for sx in (-1, 1):
    ex, ey, ez = sx * .118, -.245, 1.745
    e = sphere('goz', (ex, ey, ez), (.085, .07, .1), WHITE_EYE, 32, 1, HEAD)
    piv = empty('goz_piv', (ex, ey, ez), HEAD)
    ir = sphere('iris', (ex + sx * .006, ey - .066, ez - .005), (.055, .018, .06), IRIS, 24, 1, piv)
    pu = sphere('bebek', (ex + sx * .006, ey - .079, ez - .005), (.03, .008, .034), PUPIL, 24, 1, piv)
    sh1 = sphere('isik', (ex + sx * .006 - .02, ey - .088, ez + .022), (.013, .005, .014), SHINE, 12, 0, piv)
    EYES.append(piv)
    # göz kapağı (üst)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=(ex, ey + .004, ez + .004))
    lid = bpy.context.object; lid.name = 'kapak'; lid.scale = (.092, .077, .106); only(lid)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    for v in lid.data.vertices: v.select = v.co.z < .35
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT')
    lid.rotation_euler = (math.radians(-12), 0, 0)
    lid.data.materials.append(SKIN); smooth(lid, 1)
    so = lid.modifiers.new('kal', 'SOLIDIFY'); so.thickness = .1
    lid.modifiers.move(1, 0)
    setpar(lid, HEAD)
    # kaş
    bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0))
    br = bpy.context.object; br.name = 'kas'
    pts = br.data.splines[0].bezier_points
    pts[0].co = (ex - sx * .065, -.30, ez + .125); pts[1].co = (ex + sx * .06, -.285, ez + .135)
    pts[0].handle_left = pts[0].co + Vector((0, 0, -.01)); pts[0].handle_right = pts[0].co + Vector((sx * .04, -.005, .03))
    pts[1].handle_left = pts[1].co + Vector((-sx * .04, -.01, .015)); pts[1].handle_right = pts[1].co + Vector((sx * .02, 0, -.01))
    br.data.bevel_depth = .016; br.data.bevel_resolution = 4; br.data.use_fill_caps = True
    br.data.materials.append(BROW); setpar(br, HEAD)

# ağız: gülümseyen D şekli, kafaya sarılı
def mouth_shape(name, pts2d, m, off, z0=1.555, parent=HEAD):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    sp = cu.splines.new('POLY'); sp.points.add(len(pts2d) - 1)
    for i, (x, z) in enumerate(pts2d): sp.points[i].co = (x, z, 0, 1)
    sp.use_cyclic_u = True
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o)
    o.rotation_euler = (math.radians(90), 0, 0); o.location = (0, -.45, z0)
    only(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.subdivide(number_cuts=4); bpy.ops.object.mode_set(mode='OBJECT')
    w = o.modifiers.new('sw', 'SHRINKWRAP'); w.target = headm; w.wrap_method = 'PROJECT'
    w.use_project_y = True; w.use_negative_direction = True; w.use_positive_direction = True; w.offset = off
    s = o.modifiers.new('kal', 'SOLIDIFY'); s.thickness = .006
    o.data.materials.append(m); smooth(o, 0); setpar(o, parent)
    return o
def arc_pts(n, w, top, bot):
    up = [(-w + 2 * w * i / n, top + .018 * math.sin(math.pi * i / n) * -1 + .02 * ((2 * i / n - 1) ** 2)) for i in range(n + 1)]
    lo = [(w * math.cos(math.pi * i / n), bot * math.sin(math.pi * i / n) + top * .0) for i in range(1, n)]
    lo = [(x, top - (top - bot) * math.sin(math.pi * i / n)) for i, (x, _) in enumerate(lo, 1)]
    return up + lo
mouth = mouth_shape('agiz', arc_pts(20, .11, 0, -.09), MOUTH, .003, z0=1.59)
teeth = mouth_shape('dis', [(x * .82, z * .55 - .004) for (x, z) in arc_pts(20, .11, 0, -.045)], TEETH, .006, z0=1.59)
tongue = mouth_shape('dil', [(x * .5, z * .35 - .055) for (x, z) in arc_pts(16, .1, 0, -.07)], TONGUE, .005, z0=1.59)

# saç: kıvırcık küreler + bant
for i in range(70):
    th = random.uniform(0, 2 * math.pi); ph = random.uniform(0, math.radians(78))
    if math.sin(th) < -.25 and ph > math.radians(48): continue   # alın açık kalsın
    r = random.uniform(.06, .085)
    x = .335 * math.sin(ph) * math.cos(th); y = .31 * math.sin(ph) * math.sin(th); z = 1.70 + .33 * math.cos(ph) + .02
    sphere('sac', (x, y, z), (r, r, r * .9), HAIR, 16, 1, HEAD)
bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.12, location=(0, 0, 1.86))
band = bpy.context.object; band.name = 'bant'; band.scale = (.335, .312, .26); band.rotation_euler = (math.radians(-8), 0, 0)
band.data.materials.append(BAND); smooth(band, 1); setpar(band, HEAD)
bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.05, location=(0, 0, 1.86))
b2 = bpy.context.object; b2.scale = (.345, .322, .26); b2.rotation_euler = (math.radians(-8), 0, 0)
b2.data.materials.append(SHOE_O); smooth(b2, 1); setpar(b2, HEAD)

# kollar: omuz > dirsek > el
ARMS = {}
for side, sx in (('sol', -1), ('sag', 1)):
    sh_ = empty('omuz_' + side, (sx * .3, 0, 1.25), CHEST)
    capsule('ust_kol', (sx * .31, 0, 1.25), (sx * .34, 0, .99), .09, .072, SKIN, parent=sh_)
    el_ = empty('dirsek_' + side, (sx * .34, 0, .98), sh_)
    capsule('alt_kol', (sx * .34, 0, .99), (sx * .35, -.02, .77), .07, .058, SKIN, parent=el_)
    hd = empty('el_' + side, (sx * .35, -.02, .72), el_)
    sphere('avuc', (sx * .35, -.02, .71), (.075, .052, .082), SKIN, 24, 1, hd)
    for k in range(4):
        sphere('parmak', (sx * .35 + (k - 1.5) * .028 * 1, -.045, .655), (.017, .02, .035), SKIN, 12, 1, hd)
    sphere('basparmak', (sx * .35 - sx * .045, -.05, .705), (.02, .02, .03), SKIN, 12, 1, hd)
    # bileklik
    bpy.ops.mesh.primitive_torus_add(major_radius=.06, minor_radius=.022, location=(sx * .35, -.02, .785))
    o = bpy.context.object; o.data.materials.append(BAND if side == 'sol' else SHOE_O); smooth(o, 1); setpar(o, el_)
    ARMS[side] = (sh_, el_, hd)

# bacaklar
LEGS = {}
for side, sx in (('sol', -1), ('sag', 1)):
    hp = empty('kalca_' + side, (sx * .14, 0, .62), HIP)
    capsule('uyluk', (sx * .14, 0, .6), (sx * .15, 0, .36), .11, .085, SKIN, parent=hp)
    kn = empty('diz_' + side, (sx * .15, 0, .36), hp)
    capsule('baldir', (sx * .15, 0, .36), (sx * .15, .01, .12), .085, .062, SKIN, parent=kn)
    capsule('corap', (sx * .15, .01, .22), (sx * .15, .01, .09), .062, .058, SOCK, parent=kn)
    an = empty('bilek_' + side, (sx * .15, .01, .08), kn)
    # ayakkabı
    bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * .15, -.05, .06))
    s_ = bpy.context.object; s_.name = 'ayakkabi'; s_.scale = (.13, .27, .1)
    bv = s_.modifiers.new('bev', 'BEVEL'); bv.width = .04; bv.segments = 4
    s_.data.materials.append(SHOE); smooth(s_, 2); setpar(s_, an)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * .15, -.05, .018))
    so_ = bpy.context.object; so_.scale = (.14, .285, .04)
    bv = so_.modifiers.new('bev', 'BEVEL'); bv.width = .015; bv.segments = 3
    so_.data.materials.append(SOLE); smooth(so_, 1); setpar(so_, an)
    # turuncu swoosh benzeri değil: yan şerit
    sphere('ayakkabi_serit', (sx * .215, -.04, .075), (.01, .1, .03), SHOE_O, 16, 1, an)
    sphere('ayakkabi_burun', (sx * .15, -.17, .055), (.07, .05, .045), SHOE_O, 16, 1, an)
    LEGS[side] = (hp, kn, an)

# ---------------- top ----------------
BALL = sphere('top', (0, 0, 0), (.15, .15, .15), BALLM, 48, 2)
BALL.rotation_mode = 'XYZ'

# ---------------- saha, pota, çevre ----------------
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
fl = bpy.context.object; fl.name = 'zemin'; fl.data.materials.append(COURT)

HX = 3.0   # pota direği x
RIM_C = Vector((HX - .85, 0, 2.55))
# direk (ikondaki gibi lacivert kıvrık)
capsule('direk', (HX + .45, .35, 0), (HX + .45, .35, 2.95), .1, .09, NAVY)
bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0))
arm = bpy.context.object
p = arm.data.splines[0].bezier_points
p[0].co = (HX + .45, .35, 2.9); p[0].handle_left = (HX + .45, .35, 2.6); p[0].handle_right = (HX + .45, .35, 3.35)
p[1].co = (HX - .2, .0, 3.15); p[1].handle_left = (HX + .2, .2, 3.4); p[1].handle_right = (HX - .4, -.1, 3.05)
arm.data.bevel_depth = .085; arm.data.bevel_resolution = 6; arm.data.materials.append(NAVY)
capsule('direk_ped', (HX + .45, .35, .05), (HX + .45, .35, 1.1), .16, .16, mat('ped', (.16, .45, .62), .5, sheen=.4))
# pano
bpy.ops.mesh.primitive_cube_add(size=1, location=(HX - .3, 0, 2.95))
bd = bpy.context.object; bd.scale = (.06, 1.5, 1.0)
bv = bd.modifiers.new('bev', 'BEVEL'); bv.width = .03; bv.segments = 3
bd.data.materials.append(BOARD)
bpy.ops.mesh.primitive_cube_add(size=1, location=(HX - .34, 0, 2.85))
sq = bpy.context.object; sq.scale = (.01, .62, .46); sq.data.materials.append(RIMM)
bpy.ops.mesh.primitive_cube_add(size=1, location=(HX - .345, 0, 2.85))
sq2 = bpy.context.object; sq2.scale = (.01, .54, .38); sq2.data.materials.append(BOARD)
# çember
bpy.ops.mesh.primitive_torus_add(major_radius=.36, minor_radius=.028, location=RIM_C)
rim = bpy.context.object; rim.data.materials.append(RIMM); smooth(rim, 1)
capsule('cember_kol', (HX - .49, 0, 2.55), (HX - .32, 0, 2.6), .03, .03, RIMM)
# file: koni tel kafes
bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=.36, radius2=.24, depth=.55, location=(RIM_C.x, 0, RIM_C.z - .275), end_fill_type='NOTHING')
net = bpy.context.object; net.name = 'file'; only(net)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.subdivide(number_cuts=3); bpy.ops.object.mode_set(mode='OBJECT')
wf = net.modifiers.new('tel', 'WIREFRAME'); wf.thickness = .012
net.data.materials.append(NET)
NET_OBJ = net

# tribün ve seyirciler (arkada, alan derinliğiyle bulanık)
CROWD_COLS = [(.91, .3, .03), (.13, .22, .33), (.95, .95, .9), (.9, .7, .1), (.2, .5, .7), (.7, .15, .2), (.25, .6, .3)]
cm = [mat('kalabalik%d' % i, c, .6, sheen=.3) for i, c in enumerate(CROWD_COLS)]
skins = [mat('k_cilt%d' % i, c, .5) for i, c in enumerate([(.8, .5, .33), (.55, .32, .2), (.92, .7, .55), (.35, .2, .12)])]
stand = mat('tribun', (.12, .14, .2), .6)
CROWD = []
for row in range(6):
    zz = .6 + row * .55; yy = 7.5 + row * .9
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, yy + .3, zz - .45)); o = bpy.context.object
    o.scale = (30, .9, .5); o.data.materials.append(stand)
    for i in range(46):
        x = -14 + i * .62 + random.uniform(-.15, .15) + (row % 2) * .3
        if random.random() < .08: continue
        body = sphere('seyirci', (x, yy, zz), (.2, .16, .28), random.choice(cm), 10, 0)
        hd = sphere('seyirci_bas', (x, yy, zz + .38), (.13, .13, .14), random.choice(skins), 10, 0)
        CROWD.append((body, hd, random.uniform(0, 6.28), random.uniform(.8, 1.4)))
# ışık direkleri / spotlar (sıcak parlak noktalar)
BULB = mat('ampul', (1, 1, 1), .2, emit=(1, .85, .55), emit_s=40)
for i in range(36):
    sphere('ampul', (-14 + i * .8, 12.6, 4.1 + .15 * math.sin(i)), (.07, .07, .07), BULB, 8, 0)

# gökyüzü: gün batımı degrade + büyük güneş (ikondaki gibi)
w = bpy.data.worlds.new('dunya'); sc.world = w; w.use_nodes = True
N = w.node_tree.nodes; L = w.node_tree.links
bg = N['Background']
tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sep.inputs[0])
ramp = N.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position = .5; ramp.color_ramp.elements[0].color = (1.0, .42, .12, 1)
ramp.color_ramp.elements[1].position = .7; ramp.color_ramp.elements[1].color = (.12, .10, .35, 1)
L.new(sep.outputs[2], ramp.inputs[0]); L.new(ramp.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = .6
sun_disc = sphere('gunes', (-3, 40, 9), (5, .5, 5), mat('gunesm', (1, .8, .5), .5, emit=(1, .6, .3), emit_s=2.2), 32, 0)

# ışıklar
def light(name, kind, loc, energy, col, size=1, rot=None, target=None):
    ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = col
    if kind == 'AREA': ld.size = size
    o = bpy.data.objects.new(name, ld); sc.collection.objects.link(o); o.location = loc
    if target is not None:
        c = o.constraints.new('TRACK_TO'); c.target = target; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    return o
TGT = empty('isik_hedef', (.5, 0, 1.2))
light('ana', 'AREA', (-2.5, -4.5, 4.5), 600, (1, .9, .78), 3.0, target=TGT)
light('dolgu', 'AREA', (3.5, -4, 2), 120, (.75, .8, 1), 4, target=TGT)
light('arka', 'AREA', (1, 4, 4), 1400, (1, .55, .25), 2.0, target=TGT)
light('pota_isik', 'AREA', (HX - 2.5, -2.5, 5), 400, (1, .95, .9), 2, target=empty('pt', tuple(RIM_C)))
s = bpy.data.lights.new('gunes_isigi', 'SUN'); s.energy = .5; s.color = (1, .75, .5); s.angle = math.radians(3)
so = bpy.data.objects.new('gunes_isigi', s); sc.collection.objects.link(so); so.rotation_euler = (math.radians(65), 0, math.radians(200))

# ---------------- animasyon ----------------
# zamanlama (kare): 1-62 top sürme; 62-78 çömelme; 78-96 zıplama ve atış; 96-128 top havada -> 120 file; 108 iniş; 120-168 sevinç
DR = list(range(1, 63, 15))   # sektirme döngüsü başlangıçları
r_sh, r_el, r_hd = ARMS['sag']; l_sh, l_el, l_hd = ARMS['sol']

def pose_arm(sh_, el_, f, s_rot, e_rot):
    key(sh_, f, rot=s_rot); key(el_, f, rot=e_rot)

# kök: hafif yaylanma, sonra zıplama
for f, z, x in [(1, 0, 0), (62, 0, 0), (72, 0, 0), (78, 0, .05), (90, .75, .5), (96, .82, .7), (106, .2, .95), (110, 0, 1.0), (168, 0, 1.0)]:
    key(ROOT, f, loc=(x, 0, z))
key(ROOT, 1, rot=(0, 0, -12)); key(ROOT, 62, rot=(0, 0, -12)); key(ROOT, 78, rot=(0, 0, -30)); key(ROOT, 110, rot=(0, 0, -18)); key(ROOT, 168, rot=(0, 0, -10))
# kalça: dizler büküldükçe aşağı
for f, z, tilt in [(1, .78, 6), (62, .78, 6), (74, .62, 18), (78, .66, 10), (86, .8, -4), (106, .78, 0), (110, .64, 14), (116, .76, 0), (168, .78, 0)]:
    key(HIP, f, loc=(0, 0, z), rot=(tilt, 0, 0))
# sektirme sırasında hafif yaylanma
for f in range(1, 62, 15):
    key(HIP, f + 7, loc=(0, 0, .74), rot=(9, 0, 0))
# bacaklar
for side, sx in (('sol', -1), ('sag', 1)):
    hp, kn, an = LEGS[side]
    for f, h, k in [(1, -8, 12), (62, -8, 12), (74, -38, 70), (78, -30, 50), (86, 10, 5), (96, -35, 60), (104, -10, 20), (110, -40, 72), (116, -8, 12), (168, -5, 8)]:
        key(hp, f, rot=(h + (6 if sx > 0 else -6) * 0, 0, 0)); key(kn, f, rot=(k, 0, 0)); key(an, f, rot=(-k * .5 - h * .4, 0, 0))
# kollar
# sağ kol sektiriyor (top sağ elde), sol kol denge
for i, f in enumerate(range(1, 62, 15)):
    pose_arm(r_sh, r_el, f, (-35, 0, 10), (-40, 0, 0))
    pose_arm(r_sh, r_el, f + 7, (-10, 0, 14), (-10, 0, 0))
    pose_arm(l_sh, l_el, f, (-15, 0, -14), (-35, 0, 0))
    pose_arm(l_sh, l_el, f + 7, (-22, 0, -16), (-40, 0, 0))
pose_arm(r_sh, r_el, 62, (-35, 0, 10), (-40, 0, 0))
pose_arm(r_sh, r_el, 74, (-70, 0, 15), (-95, 0, 0))
pose_arm(l_sh, l_el, 74, (-70, 0, -20), (-95, 0, 0))
pose_arm(r_sh, r_el, 86, (-165, 0, 5), (-40, 0, 0))
pose_arm(l_sh, l_el, 86, (-150, 0, -10), (-50, 0, 0))
pose_arm(r_sh, r_el, 92, (-172, 0, 0), (-5, 0, 0))     # bırakış
pose_arm(l_sh, l_el, 92, (-140, 0, -15), (-30, 0, 0))
pose_arm(r_sh, r_el, 104, (-120, 0, 10), (-20, 0, 0))
pose_arm(l_sh, l_el, 104, (-60, 0, -25), (-30, 0, 0))
pose_arm(r_sh, r_el, 112, (-40, 0, 25), (-60, 0, 0))
pose_arm(l_sh, l_el, 112, (-40, 0, -25), (-60, 0, 0))
# sevinç: iki kol yukarı, yumruklar
for f, a in [(122, 0), (130, 1), (138, 0), (146, 1), (154, 0), (162, 1), (168, 0)]:
    pose_arm(r_sh, r_el, f, (-160 - 10 * a, 0, 35 + 10 * a), (-20 - 15 * a, 0, 0))
    pose_arm(l_sh, l_el, f, (-160 - 10 * a, 0, -35 - 10 * a), (-20 - 15 * a, 0, 0))
# gövde ve baş
for f, cr, hr in [(1, (4, 0, 0), (-6, 0, 10)), (40, (4, 0, 0), (-4, 0, 18)), (62, (6, 0, 0), (-2, 0, 25)), (74, (20, 0, 0), (-10, 0, 30)), (86, (-6, 0, 0), (-18, 0, 30)),
                  (96, (-8, 0, 0), (-20, 0, 35)), (112, (8, 0, 0), (-10, 0, 25)), (122, (-8, 0, 0), (-14, 0, 0)), (168, (-6, 0, 0), (-10, 0, -5))]:
    key(CHEST, f, rot=cr); key(HEAD, f, rot=hr)
# gözler potaya bakar
for e in EYES:
    for f, r in [(1, (0, 0, 8)), (50, (0, 0, 8)), (58, (0, 0, 28)), (110, (0, 0, 25)), (120, (0, 0, 0)), (168, (0, 0, 0))]:
        key(e, f, rot=r)

# top yolu (dünya koordinatı): sektirme sonra yay
def hand_pos_guess(f):
    # kök x/z + sağ el yaklaşığı
    return None
for i, f in enumerate(range(1, 62, 15)):
    key(BALL, f, loc=(.42, -.12, .62)); key(BALL, f + 7, loc=(.44, -.15, .15)); key(BALL, f + 14, loc=(.42, -.12, .6))
key(BALL, 62, loc=(.42, -.12, .62))
key(BALL, 74, loc=(.05, -.32, .95))
key(BALL, 86, loc=(.55, -.08, 2.35))
key(BALL, 92, loc=(.75, -.02, 2.75))
# serbest uçuş 92 -> 118 çember merkezinin hemen üstü, 126 fileden geçiş
P0 = Vector((.75, -.02, 2.75)); P1 = Vector((RIM_C.x, 0, RIM_C.z + .05))
T = 26
for k in range(T + 1):
    t = k / T
    x = P0.x + (P1.x - P0.x) * t
    z = P0.z + (P1.z - P0.z) * t + 1.35 * math.sin(math.pi * t) * 1.0
    key(BALL, 92 + k, loc=(x, 0, z))
key(BALL, 126, loc=(RIM_C.x, 0, RIM_C.z - .5))
key(BALL, 134, loc=(RIM_C.x - .1, 0, .15))
key(BALL, 142, loc=(RIM_C.x - .35, -.05, .55))
key(BALL, 150, loc=(RIM_C.x - .55, -.1, .15))
key(BALL, 156, loc=(RIM_C.x - .7, -.1, .35))
key(BALL, 162, loc=(RIM_C.x - .82, -.1, .15))
key(BALL, 168, loc=(RIM_C.x - .9, -.1, .15))
key(BALL, 1, rot=(0, 0, 0)); key(BALL, 168, rot=(-720, 180, 0))
# file sallanması
for f, s_ in [(1, 1), (118, 1), (121, (1.12)), (124, .9), (128, 1.06), (134, .97), (140, 1)]:
    key(NET_OBJ, f, sca=(1, 1, s_) if not isinstance(s_, tuple) else s_)

# seyirci zıplaması (gol sonrası coşku)
for body, hd, ph, sp in CROWD:
    base_b, base_h = body.location.copy(), hd.location.copy()
    for f in range(1, END + 1, 4):
        amp = .03 if f < 118 else .22
        dz = abs(math.sin(ph + f / FPS * 6 * sp)) * amp
        key(body, f, loc=base_b + Vector((0, 0, dz))); key(hd, f, loc=base_h + Vector((0, 0, dz)))

# 3D başlık: TOP POTADA (sonda yukarıdan düşer)
TITLE_M = mat('baslik', (.98, .25, .01), .3, coat=.8)
TITLE_M2 = mat('baslik_k', (.98, .96, .92), .35, coat=.4)
TITLE = empty('baslik_kok', (0, 0, 0))
t1 = text_obj('TOP', .62, (0, 0, .4), (math.radians(90), 0, 0), TITLE_M2, ext=.09, bev=.02, parent=TITLE, name='bas1')
t2 = text_obj('POTADA', .62, (0, 0, -.32), (math.radians(90), 0, 0), TITLE_M, ext=.09, bev=.02, parent=TITLE, name='bas2')

# ---------------- kamera ----------------
cam_d = bpy.data.cameras.new('kamera'); cam_d.lens = 32
cam = bpy.data.objects.new('kamera', cam_d); sc.collection.objects.link(cam); sc.camera = cam
CT = empty('kamera_hedef', (0, 0, 1))
c = cam.constraints.new('TRACK_TO'); c.target = CT; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
cam_d.dof.use_dof = True; cam_d.dof.focus_object = CT; cam_d.dof.aperture_fstop = 2.2
# çekimler
for f, cl, tl, lens in [
    (1, (.25, -2.0, .45), (.25, 0, 1.05), 22),     # topa ve ellere yakın, aşağıdan
    (30, (-.5, -2.4, .8), (.25, 0, 1.2), 24),
    (60, (-.9, -3.2, 1.6), (.1, 0, 1.55), 30),     # yüz
    (76, (-1.2, -4.2, 1.3), (.6, 0, 1.4), 26),
    (96, (-.2, -5.6, 1.6), (1.4, 0, 2.2), 24),     # geniş: oyuncu + pota
    (120, (.8, -4.6, 1.5), (RIM_C.x - .2, 0, 2.2), 28),
    (138, (.2, -4.9, 1.4), (1.1, 0, 1.6), 26),
    (168, (.2, -5.4, 1.5), (1.0, 0, 1.75), 26)]:
    key(cam, f, loc=cl); key(CT, f, loc=tl)
    cam_d.lens = lens; cam_d.keyframe_insert('lens', frame=f)
# başlık kameraya göre konumlanır: kameranın önünde, üstte
cam_f = 168
TITLE.rotation_mode = 'XYZ'
for f, z, sc_ in [(1, 9, .01), (128, 9, 1.0), (136, 2.95, 1.0), (140, 3.15, 1.06), (144, 3.0, 1.0), (168, 3.05, 1.0)]:
    key(TITLE, f, loc=(.9, -1.7, z), sca=(sc_, sc_, sc_), rot=(0, 0, 0))

# yumuşak eğriler
for o in bpy.data.objects:
    ad = o.animation_data
    if ad and ad.action:
        try:
            for fc in ad.action.fcurves:
                for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'
        except Exception:
            pass
# top uçuşu ve sektirme: doğrusal kareler için
try:
    for fc in BALL.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            if 92 <= kp.co.x <= 118: kp.interpolation = 'LINEAR'
except Exception:
    pass

# ---------------- render ----------------
r = sc.render
r.engine = 'CYCLES'
sc.cycles.device = 'CPU'
W, H, S = 540, 960, 16
if len(ARGS) >= 3 and ARGS[0] == 'anim':
    rest = ARGS[3:]
else:
    rest = ARGS[2:]
if len(rest) >= 3: W, H, S = int(rest[0]), int(rest[1]), int(rest[2])
r.resolution_x, r.resolution_y = W, H
sc.cycles.samples = S
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.cycles.use_adaptive_sampling = True
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'Medium High Contrast'; sc.view_settings.exposure = -0.35
r.film_transparent = False
r.image_settings.file_format = 'PNG'
r.use_persistent_data = True
sc.cycles.max_bounces = 4
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
OUT = D + '/kare/'
if ARGS and ARGS[0] == 'still':
    for f in ARGS[1].split(','):
        sc.frame_set(int(f)); r.filepath = OUT + 'still_%03d.png' % int(f)
        bpy.ops.render.render(write_still=True)
elif ARGS and ARGS[0] == 'anim':
    sc.frame_start, sc.frame_end = int(ARGS[1]), int(ARGS[2])
    r.filepath = OUT + 'f_'
    bpy.ops.render.render(animation=True)
elif ARGS and ARGS[0] == 'save':
    bpy.ops.wm.save_as_mainfile(filepath='/home/claude/v3d/sahne.blend')
