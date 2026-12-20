"""Top Potada 3D giriş v2 (karaktersiz): karanlık salon, ışıklar yanar, alevli top potaya girer, metal TOP POTADA yazısı.
python arena.py still 1,40,... [W H S]  |  anim BAS SON [W H S]"""
import bpy, math, sys, random, os
from mathutils import Vector
D = os.environ.get('V3D_DIR', '/home/claude/v3d')
random.seed(11)
FPS, END = 30, 168
A = sys.argv[1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.fps = FPS; sc.frame_start, sc.frame_end = 1, END

def upd(): bpy.context.view_layer.update()
def only(o):
    for x in bpy.context.view_layer.objects: x.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
def smooth(o, sub=0):
    for p in o.data.polygons: p.use_smooth = True
    if sub:
        m = o.modifiers.new('sub', 'SUBSURF'); m.levels = sub; m.render_levels = sub
    return o
def pbr(name, col, rough=.5, metal=0, coat=0, emit=None, es=0, spec=.5):
    m = bpy.data.materials.new(name); b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    b.inputs['Specular IOR Level'].default_value = spec
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = es
    return m
def emis(name, col, s):
    """saf ışık yayan malzeme; gücü sonradan anahtarlanabilir"""
    m = bpy.data.materials.new(name); nt = m.node_tree; N = nt.nodes
    for n in list(N): N.remove(n)
    e = N.new('ShaderNodeEmission'); o = N.new('ShaderNodeOutputMaterial')
    e.inputs['Color'].default_value = (*col, 1); e.inputs['Strength'].default_value = s
    nt.links.new(e.outputs[0], o.inputs[0]); return m, e
def soft_beam(name, col, s):
    """kenarlarda kaybolan, saydam ışık huzmesi"""
    m = bpy.data.materials.new(name); nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N): N.remove(n)
    out = N.new('ShaderNodeOutputMaterial'); mix = N.new('ShaderNodeMixShader')
    tr = N.new('ShaderNodeBsdfTransparent'); em = N.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*col, 1); em.inputs['Strength'].default_value = s
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .6
    inv = N.new('ShaderNodeMath'); inv.operation = 'POWER'; inv.inputs[1].default_value = 2.5
    L.new(lw.outputs['Facing'], inv.inputs[0])
    sub = N.new('ShaderNodeMath'); sub.operation = 'SUBTRACT'; sub.inputs[0].default_value = 1
    L.new(inv.outputs[0], sub.inputs[1])
    # yukarıdan aşağı sönümlenme
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sep.inputs[0])
    mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L.new(sub.outputs[0], mul.inputs[0]); L.new(sep.outputs[2], mul.inputs[1])
    mul2 = N.new('ShaderNodeMath'); mul2.operation = 'MULTIPLY'; mul2.inputs[1].default_value = .55; L.new(mul.outputs[0], mul2.inputs[0])
    L.new(mul2.outputs[0], mix.inputs['Fac']); L.new(tr.outputs[0], mix.inputs[1]); L.new(em.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs[0]); m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    return m, em, mul2
def key_val(sock, f, v):
    sock.default_value = v; sock.keyframe_insert('default_value', frame=f)
def key(o, f, loc=None, rot=None, sca=None):
    if loc is not None: o.location = loc; o.keyframe_insert('location', frame=f)
    if rot is not None: o.rotation_euler = [math.radians(a) for a in rot]; o.keyframe_insert('rotation_euler', frame=f)
    if sca is not None: o.scale = sca if isinstance(sca, (tuple, list)) else (sca, sca, sca); o.keyframe_insert('scale', frame=f)
def sphere(name, loc, r, m, seg=24, sub=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = r if isinstance(r, tuple) else (r, r, r)
    o.data.materials.append(m); smooth(o, sub); return o
def box(name, loc, sc_, m, bev=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name; o.scale = sc_
    if bev:
        b = o.modifiers.new('bev', 'BEVEL'); b.width = bev; b.segments = 3
    o.data.materials.append(m); return o

# ---------------- sahne ----------------
# zemin: koyu cilalı parke
def floor_mat():
    m = bpy.data.materials.new('parke'); nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .18; b.inputs['Coat Weight'].default_value = .6
    tc = N.new('ShaderNodeTexCoord')
    wv = N.new('ShaderNodeTexWave'); wv.bands_direction = 'X'; wv.inputs['Scale'].default_value = 2.2; wv.inputs['Distortion'].default_value = 3
    L.new(tc.outputs['Object'], wv.inputs['Vector'])
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.20, .08, .03, 1); r.color_ramp.elements[1].color = (.36, .15, .06, 1)
    L.new(wv.outputs['Fac'], r.inputs[0])
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    def mth(op, a, bb=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, bb)):
            if v is None: continue
            if isinstance(v, float): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    X, Y = sep.outputs[0], sep.outputs[1]
    dy = mth('SUBTRACT', Y, .0)
    d = mth('POWER', mth('ADD', mth('MULTIPLY', X, X), mth('MULTIPLY', dy, dy)), .5)
    arc = mth('LESS_THAN', mth('ABSOLUTE', mth('SUBTRACT', d, 6.75)), .05)
    key_ = mth('LESS_THAN', mth('ABSOLUTE', mth('SUBTRACT', d, 1.8)), .05)
    mid = mth('LESS_THAN', mth('ABSOLUTE', mth('SUBTRACT', Y, 14.0)), .05)
    ln = mth('MAXIMUM', mth('MAXIMUM', arc, key_), mid)
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(ln, mx.inputs['Factor']); L.new(r.outputs['Color'], mx.inputs['A'])
    mx.inputs['B'].default_value = (.85, .8, .72, 1); L.new(mx.outputs['Result'], b.inputs['Base Color'])
    return m
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 10, 0)); fl = bpy.context.object; fl.data.materials.append(floor_mat())

# tribünler: iki yanda ve uzakta, karanlıkta silüet seyirciler
stand = pbr('tribun', (.03, .035, .05), .7)
cm = [pbr('s%d' % i, c, .7) for i, c in enumerate([(.5, .12, .03), (.06, .1, .25), (.4, .4, .42), (.45, .32, .05), (.12, .3, .45), (.35, .06, .1)])]
FLASH_M = []
crowd = []
def stands(side):
    for row in range(7):
        z = .5 + row * .55
        if side in 'LR':
            xx = (-9.0 - row * .8) if side == 'L' else (9.0 + row * .8)
            box('basamak', (xx, 10, z - .4), (.8, 28, .5), stand)
            pts = [(xx + random.uniform(-.1, .1), -4 + i * .6 + random.uniform(-.1, .1), z) for i in range(46)]
        elif side == 'F':
            yy = -7 - row * .8
            box('basamak', (0, yy, z - .4), (18, .8, .5), stand)
            pts = [(-9 + i * .6 + random.uniform(-.1, .1), yy, z) for i in range(30)]
        else:
            yy = 27 + row * .8
            box('basamak', (0, yy, z - .4), (18, .8, .5), stand)
            pts = [(-9 + i * .6 + random.uniform(-.1, .1), yy, z) for i in range(30)]
        for p in pts:
            if random.random() < .12: continue
            b = sphere('seyirci', p, (.19, .17, .27), random.choice(cm), 8)
            h = sphere('bas', (p[0], p[1], p[2] + .36), .12, cm[2], 8)
            crowd.append((b, h))
stands('L'); stands('R'); stands('B'); stands('F')

# tavan ışıkları: 8 projektör, sırayla yanar
LIGHT_ON = [6, 11, 16, 21, 26, 31, 36, 41]
lamps = []
pos = [(-6, 2), (6, 2), (-6, 9), (6, 9), (-6, 16), (6, 16), (-3, 22), (3, 22)]
for k, (x, y) in enumerate(pos):
    f = LIGHT_ON[k]
    em_m, em_n = emis('lamba%d' % k, (1, .93, .8), 0)
    box('lamba_kasa', (x, y, 11.2), (1.4, .8, .3), pbr('kasa', (.05, .05, .06), .4, metal=.6))
    l_ = box('lamba', (x, y, 11.03), (1.2, .6, .05), em_m)
    key_val(em_n.inputs['Strength'], 1, 0); key_val(em_n.inputs['Strength'], f - 1, 0); key_val(em_n.inputs['Strength'], f, 60); key_val(em_n.inputs['Strength'], f + 3, 35)
    # huzme
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=2.6, radius2=.45, depth=11, location=(x * .85, y, 5.5))
    cone = bpy.context.object; cone.name = 'huzme'; smooth(cone)
    bm, bem, bmul = soft_beam('huzme%d' % k, (1, .78, .5), 1.0)
    cone.data.materials.append(bm)
    key_val(bmul.inputs[1], 1, 0); key_val(bmul.inputs[1], f - 1, 0); key_val(bmul.inputs[1], f, .22); key_val(bmul.inputs[1], f + 4, .09)
    # gerçek ışık
    ld = bpy.data.lights.new('spot%d' % k, 'SPOT'); ld.spot_size = math.radians(55); ld.spot_blend = .6; ld.color = (1, .9, .78)
    ld.energy = 0; ld.keyframe_insert('energy', frame=1); ld.keyframe_insert('energy', frame=f - 1)
    ld.energy = 5500; ld.keyframe_insert('energy', frame=f); ld.energy = 3800; ld.keyframe_insert('energy', frame=f + 4)
    lo = bpy.data.objects.new('spot%d' % k, ld); sc.collection.objects.link(lo); lo.location = (x, y, 10.8)
    lo.rotation_euler = (0, 0, 0)
    lamps.append(lo)

# pota: cam pano, turuncu çember, beyaz file
RIM = Vector((0, 0, 3.05))
glass = bpy.data.materials.new('cam'); gb = glass.node_tree.nodes['Principled BSDF']
gb.inputs['Transmission Weight'].default_value = 1; gb.inputs['Roughness'].default_value = .02; gb.inputs['IOR'].default_value = 1.45
gb.inputs['Base Color'].default_value = (.9, .95, 1, 1)
box('pano', (0, -.42, 3.5), (1.8, .04, 1.05), glass, bev=.01)
fr = pbr('pano_cerceve', (.95, .3, .03), .35, metal=.4, coat=.5)
for (px, pz, sx, sz) in [(0, 4.03, 1.84, .06), (0, 2.97, 1.84, .06), (-.92, 3.5, .06, 1.1), (.92, 3.5, .06, 1.1),
                         (0, 3.33, .62, .04), (-.29, 3.55, .04, .46), (.29, 3.55, .04, .46), (0, 3.77, .62, .04)]:
    box('cerceve', (px, -.44, pz), (sx, .06, sz), fr if sz > .05 or sx > .1 else pbr('beyaz', (.95, .95, .95), .3))
navy = pbr('direk', (.08, .14, .24), .3, metal=.5, coat=.6)
box('direk', (0, -1.9, 1.9), (.32, .32, 3.8), navy, bev=.04)
box('kol', (0, -1.15, 3.6), (.22, 1.5, .22), navy, bev=.03)
box('ped', (0, -1.9, .7), (.5, .5, 1.4), pbr('ped', (.16, .45, .62), .6), bev=.08)
rimm = pbr('cember', (1, .32, .02), .25, metal=.7)
bpy.ops.mesh.primitive_torus_add(major_radius=.23, minor_radius=.012, location=RIM); rim = bpy.context.object; rim.data.materials.append(rimm); smooth(rim)
box('cember_bag', (0, -.33, 3.05), (.05, .16, .03), rimm)
bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=.23, radius2=.15, depth=.45, location=(0, 0, 3.05 - .225), end_fill_type='NOTHING')
net = bpy.context.object; net.name = 'file'; only(net)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.subdivide(number_cuts=3); bpy.ops.object.mode_set(mode='OBJECT')
wf = net.modifiers.new('tel', 'WIREFRAME'); wf.thickness = .007
net.data.materials.append(pbr('file', (.97, .97, .97), .6))
# file salınımı: ofset yerine aşağı esneme
net_piv_z = 3.05
def net_key(f, sz, sx=1.0):
    net.scale = (sx, sx, sz); net.location = (0, 0, 3.05 - .225 * sz); net.keyframe_insert('scale', frame=f); net.keyframe_insert('location', frame=f)
for f, sz, sx in [(1, 1, 1), (99, 1, 1), (102, 1.35, .9), (106, .85, 1.05), (110, 1.15, .96), (115, .94, 1.02), (121, 1.04, 1), (128, 1, 1)]:
    net_key(f, sz, sx)

# ---------------- top ve alev izi ----------------
def ball_mat():
    m = bpy.data.materials.new('top'); nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .5
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    def mth(op, a, bb=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, bb)):
            if v is None: continue
            if isinstance(v, float): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    X, Y, Z = sep.outputs
    w = .035
    s = mth('MAXIMUM', mth('MAXIMUM', mth('LESS_THAN', mth('ABSOLUTE', X), w), mth('LESS_THAN', mth('ABSOLUTE', Z), w)),
            mth('LESS_THAN', mth('ABSOLUTE', mth('SUBTRACT', mth('ABSOLUTE', Y), mth('ADD', mth('MULTIPLY', mth('MULTIPLY', Z, Z), .45), .55))), w))
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(s, mx.inputs['Factor'])
    mx.inputs['A'].default_value = (.85, .28, .04, 1); mx.inputs['B'].default_value = (.02, .015, .01, 1)
    L.new(mx.outputs['Result'], b.inputs['Base Color'])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 200; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .3
    L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    # alev parıltısı: topun kendisi hafif kızarır
    b.inputs['Emission Color'].default_value = (1, .35, .05, 1); b.inputs['Emission Strength'].default_value = 0
    return m, b
BM, BB = ball_mat()
BR = .12
ball = sphere('top', (0, 0, 0), BR, BM, 48, 2)
ball.rotation_mode = 'XYZ'

# yol: uzaktan kameraya doğru gelir, yay çizer, çembere girer
def path(t):
    """t: kare -> dünya konumu"""
    if t < 44: return Vector((2.5, 26, -5))  # görünmez
    if t <= 100:
        u = (t - 44) / 56
        p0 = Vector((2.2, 24, 1.2)); p1 = Vector((0, 0, 3.05 + .02))
        x = p0.x + (p1.x - p0.x) * u + .9 * math.sin(math.pi * u)
        y = p0.y + (p1.y - p0.y) * u
        z = p0.z + (p1.z - p0.z) * u + 5.2 * math.sin(math.pi * u) * (1 - .25 * u)
        return Vector((x, y, z))
    if t <= 112:
        u = (t - 100) / 12; return Vector((0, -.05 * u, 3.07 - 2.9 * u * u))
    u = min(1, (t - 112) / 30)
    return Vector((0, -.05 - .6 * u, .17 + .9 * abs(math.sin(u * math.pi * 2)) * (1 - u)))
for f in range(1, END + 1):
    key(ball, f, loc=tuple(path(f)))
key(ball, 1, rot=(0, 0, 0)); key(ball, 100, rot=(-1440, 0, 200)); key(ball, END, rot=(-1700, 0, 260))
for fc in ball.animation_data.action.fcurves if hasattr(ball.animation_data.action, 'fcurves') else []:
    for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
key_val(BB.inputs['Emission Strength'], 43, 0); key_val(BB.inputs['Emission Strength'], 48, 1.2); key_val(BB.inputs['Emission Strength'], 100, 1.5); key_val(BB.inputs['Emission Strength'], 112, 0)
# top ışığı
bl = bpy.data.lights.new('top_isik', 'POINT'); bl.color = (1, .45, .1); bl.shadow_soft_size = .3
blo = bpy.data.objects.new('top_isik', bl); sc.collection.objects.link(blo); blo.parent = ball
bl.energy = 0; bl.keyframe_insert('energy', frame=43); bl.energy = 90; bl.keyframe_insert('energy', frame=48)
bl.keyframe_insert('energy', frame=100); bl.energy = 0; bl.keyframe_insert('energy', frame=114)

# alev izi: topun geçmiş konumlarını izleyen, küçülen ışıklı kürecikler
NT = 34
cols = [(1, .7, .25), (1, .5, .1), (1, .32, .04), (.85, .15, .02), (.45, .05, .01)]
for i in range(NT):
    k = i / NT
    c = cols[min(len(cols) - 1, int(k * len(cols)))]
    m, e = emis('alev%d' % i, c, 9 * (1 - k) ** 1.3 + .8)
    s_ = sphere('alev', (0, 0, -5), BR, m, 12, 0)
    lag = .55 * (i + 1)
    for f in range(1, END + 1):
        t = f - lag
        vis = 44 + lag <= f <= 100 + lag * .3
        jit = Vector((random.uniform(-.04, .04), random.uniform(-.04, .04), random.uniform(-.02, .06))) * (k * 2)
        p = path(t) + jit + Vector((0, 0, .03 * i * k))
        sz = (1.5 - 1.1 * k) * BR * (1 if vis else .001) * (1 if f <= 100 else max(.001, 1 - (f - 100) / 10))
        s_.location = p; s_.scale = (sz * 1.15, sz * 1.15, sz * 1.15)
        s_.keyframe_insert('location', frame=f); s_.keyframe_insert('scale', frame=f)
# kıvılcımlar (gol anında)
SPK = []
sm, se = emis('kivilcim', (1, .7, .25), 25)
for i in range(40):
    s_ = sphere('kivilcim', (0, 0, -5), .015, sm, 6, 0)
    d = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(.2, 1.4))).normalized() * random.uniform(1.2, 2.6)
    for f in range(96, 126, 2):
        t = (f - 100) / FPS
        if f < 100: s_.location = (0, 0, -5); s_.scale = (.00001,) * 3
        else:
            p = RIM + d * t + Vector((0, 0, -4.9 * t * t)); s_.location = p; s_.scale = (.015 * max(.05, 1 - t * 1.4),) * 3
        s_.keyframe_insert('location', frame=f); s_.keyframe_insert('scale', frame=f)

# seyirci flaşları (gol sonrası)
fm_on = []
for i in range(36):
    b, h = random.choice(crowd)
    m, e = emis('flas%d' % i, (1, 1, 1), 0)
    s_ = sphere('flas', b.location + Vector((0, 0, .5)), .06, m, 8, 0)
    f0 = random.randint(102, 165)
    key_val(e.inputs['Strength'], f0 - 1, 0); key_val(e.inputs['Strength'], f0, 400); key_val(e.inputs['Strength'], f0 + 2, 0)
# seyirci zıplaması
for b, h in crowd[::2]:
    ph = random.uniform(0, 6.3); b0, h0 = b.location.copy(), h.location.copy()
    for f in range(100, END + 1, 4):
        dz = abs(math.sin(ph + f * .35)) * .2
        key(b, f, loc=b0 + Vector((0, 0, dz))); key(h, f, loc=h0 + Vector((0, 0, dz)))
    key(b, 99, loc=b0); key(h, 99, loc=h0)

# ---------------- metal başlık ----------------
fnt = bpy.data.fonts.load(D + '/RussoOne-Regular.ttf')
def metal_mat(name, col, rough=.12):
    m = bpy.data.materials.new(name); b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = .4; return m
CHROME = metal_mat('krom', (.92, .93, .96), .1)
GOLD = metal_mat('altin', (1.0, .42, .04), .16)
def txt(t, size, loc, m, name):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = t; cu.font = fnt; cu.size = size
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .09; cu.bevel_depth = .018; cu.bevel_resolution = 4
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (0, 0, 0); o.data.materials.append(m); return o
TITLE = bpy.data.objects.new('baslik', None); sc.collection.objects.link(TITLE)
t1 = txt('TOP', .55, (0, .36, 0), CHROME, 'b1'); t1.parent = TITLE
t2 = txt('POTADA', .55, (0, -.29, 0), GOLD, 'b2'); t2.parent = TITLE
# başlığa ışık (parlama için) ve parlayan bir kenar ışığı
tl = bpy.data.lights.new('baslik_isik', 'AREA'); tl.size = 4; tl.color = (1, .9, .8)
tlo = bpy.data.objects.new('baslik_isik', tl); sc.collection.objects.link(tlo)
tl.energy = 0; tl.keyframe_insert('energy', frame=118); tl.energy = 1500; tl.keyframe_insert('energy', frame=121); tl.energy = 700; tl.keyframe_insert('energy', frame=135)

# ---------------- kamera ----------------
cd = bpy.data.cameras.new('kam'); cd.lens = 24
cam = bpy.data.objects.new('kam', cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = bpy.data.objects.new('hedef', None); sc.collection.objects.link(tgt)
c = cam.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
cd.dof.use_dof = True; cd.dof.focus_object = tgt; cd.dof.aperture_fstop = 4
shots = [  # kare, kamera, hedef, lens
    (1, (-3.2, -7.5, 1.6), (.5, 12, 3.0), 20),
    (42, (-3.0, -7.0, 1.7), (.5, 14, 3.6), 20)]
for f, cl, tl_, ln in shots:
    key(cam, f, loc=cl); key(tgt, f, loc=tl_); cd.lens = ln; cd.keyframe_insert('lens', frame=f)
# top kameraya doğru gelirken kamera onu izler
for f in range(46, 101, 6):
    u = (f - 46) / 54
    cl = Vector((-3.0, -7.0, 1.7)).lerp(Vector((-1.9, -2.7, 2.35)), u ** 1.4)
    tp = path(f + 2); key(cam, f, loc=tuple(cl)); key(tgt, f, loc=tuple(tp))
    cd.lens = 20 + 8 * u; cd.keyframe_insert('lens', frame=f)
for f, cl, tl_, ln in [(102, (-1.9, -2.6, 2.3), (0, 0, 2.95), 28), (115, (-1.7, -3.4, 2.4), (0, 0, 2.9), 26),
                       (116, (-1.6, 5.6, 2.2), (0, 0, 3.4), 24), (168, (-1.1, 4.9, 2.3), (0, 0, 3.45), 25)]:
    key(cam, f, loc=cl); key(tgt, f, loc=tl_); cd.lens = ln; cd.keyframe_insert('lens', frame=f)
# gol anında sarsıntı
for f in range(100, 112):
    a = .05 * (1 - (f - 100) / 12)
    base = Vector(cam.location)
for f in (101, 103, 105, 107):
    sc.frame_set(f); p = Vector(cam.matrix_world.translation)
    a = .045 * (1 - (f - 100) / 10)
    key(cam, f, loc=tuple(p + Vector((random.uniform(-a, a), 0, random.uniform(-a, a)))))
# başlık kameranın önünde: kameradan fırlayıp yerine oturur
def title_key(f, dist, sc_, up=0):
    sc.frame_set(f); upd()
    cw = cam.matrix_world; fwd = -(cw.to_3x3() @ Vector((0, 0, 1))); upv = cw.to_3x3() @ Vector((0, 1, 0))
    p = cw.translation + fwd * dist + upv * up
    TITLE.location = p; TITLE.scale = (sc_,) * 3
    TITLE.rotation_mode = 'QUATERNION'; TITLE.rotation_quaternion = cw.to_quaternion()
    TITLE.keyframe_insert('location', frame=f); TITLE.keyframe_insert('scale', frame=f); TITLE.keyframe_insert('rotation_quaternion', frame=f)
    tlo.location = cw.translation + fwd * (dist - 2.5) + upv * (up + 1.5); tlo.rotation_euler = cam.matrix_world.to_euler()
    tlo.keyframe_insert('location', frame=f); tlo.keyframe_insert('rotation_euler', frame=f)
title_key(1, 40, .001, 1.6)
title_key(115, 40, .001, 1.6)
title_key(116, .5, .3, .2)
title_key(121, 3.0, 1.0, .62)
title_key(125, 2.8, 1.05, .62)
title_key(130, 2.95, 1.0, .62)
title_key(168, 2.85, 1.0, .62)
# başlık hafif dönüşle oturur


# dünya: karanlık, çok hafif mavi
w = bpy.data.worlds.new('d'); sc.world = w
w.node_tree.nodes['Background'].inputs['Color'].default_value = (.004, .005, .01, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1
# yansıma için kameranın arkasında yumuşak paneller (başlık metali parlasın)
for (x, z, s) in [(-4, 6, 6), (4, 4, 5)]:
    pm, pe = emis('panel', (1, .92, .85), 0)
    p_ = box('panel', (x, -12, z), (s, .1, s * .6), pm); p_.visible_camera = False
    key_val(pe.inputs['Strength'], 1, 0); key_val(pe.inputs['Strength'], 41, 0); key_val(pe.inputs['Strength'], 45, 2.5)
# saha ışığı: kenar (turuncu-mor)
for (x, col) in [(-8, (1, .4, .1)), (8, (.4, .3, 1))]:
    ld = bpy.data.lights.new('kenar', 'AREA'); ld.size = 6; ld.color = col
    ld.energy = 0; ld.keyframe_insert('energy', frame=40); ld.energy = 2500; ld.keyframe_insert('energy', frame=46)
    lo = bpy.data.objects.new('kenar', ld); sc.collection.objects.link(lo); lo.location = (x, 2, 5)
    cc = lo.constraints.new('TRACK_TO'); cc.target = tgt; cc.track_axis = 'TRACK_NEGATIVE_Z'; cc.up_axis = 'UP_Y'

for o in bpy.data.objects:
    if o.type == 'LIGHT':
        try: o.visible_camera = False
        except Exception: pass
# ---------------- render ----------------
r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'
W, H, S = 540, 960, 16
rest = A[3:] if A and A[0] == 'anim' else A[2:]
if len(rest) >= 3: W, H, S = int(rest[0]), int(rest[1]), int(rest[2])
r.resolution_x, r.resolution_y = W, H
sc.cycles.samples = S; sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True
sc.cycles.max_bounces = 6; sc.cycles.transparent_max_bounces = 16; sc.cycles.transmission_bounces = 6
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'Medium High Contrast'; sc.view_settings.exposure = -0.2
r.use_motion_blur = True; r.motion_blur_shutter = .5
r.use_persistent_data = True
r.image_settings.file_format = 'PNG'
OUT = D + '/kare/'
if A and A[0] == 'still':
    for f in A[1].split(','):
        sc.frame_set(int(f)); r.filepath = OUT + 'a_%03d.png' % int(f); bpy.ops.render.render(write_still=True)
elif A and A[0] == 'anim':
    sc.frame_start, sc.frame_end = int(A[1]), int(A[2]); r.filepath = OUT + 'f_'; bpy.ops.render.render(animation=True)
