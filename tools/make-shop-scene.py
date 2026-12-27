"""Renders the hobby shop behind and in front of the shopkeeper with Blender.

    python tools/make-shop-scene.py <product folder> <output folder> [samples] [shop|shop-counter]

Needs the bpy package. Writes shop.png and shop-counter.png (transparent), both
860 x 1520. The counter's back edge must stay at 66% of the height, where the
shopkeeper picture ends. Not a build step.
"""
import math
import random
import sys

import bpy

TEX, OUT = sys.argv[1], sys.argv[2]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 160
ONLY = sys.argv[4] if len(sys.argv) > 4 else None
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
back, front = bpy.data.collections.new('back'), bpy.data.collections.new('front')
for c in (back, front):
    scene.collection.children.link(c)
images = {}


def material(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, image=None, glow=0, glass=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, links = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = glass
    if image:
        t = n.new('ShaderNodeTexImage')
        t.image = images.setdefault(image, None) or bpy.data.images.load(f'{TEX}/{image}.png')
        images[image] = t.image
        links.new(t.outputs['Color'], b.inputs['Base Color'])
    if glow:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = glow
    return m


def mesh(name, verts, faces, mats, uvs=None, index=None, where=back, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for m in mats:
        me.materials.append(m)
    if uvs:
        layer = me.uv_layers.new()
        for p in me.polygons:
            for k, li in enumerate(p.loop_indices):
                layer.data[li].uv = uvs[p.index][k]
    for p in me.polygons:
        p.material_index = index[p.index] if index else 0
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    where.objects.link(o)
    return o


SQ = [(0, 0), (1, 0), (1, 1), (0, 1)]


def box(x, y, z, w, d, h, mats, turn=0, where=back, bevel=0.0):
    """A box standing on z, with its front (material 0) facing the camera."""
    a, b = w / 2, d / 2
    v = [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a, -b, h), (a, -b, h), (a, b, h), (-a, b, h)]
    f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)]
    last = len(mats) - 1
    o = mesh('box', v, f, mats, [SQ] * 6, [0, min(1, last), min(1, last), min(1, last), min(2, last), min(2, last)], where)
    o.location, o.rotation_euler = (x, y, z), (0, 0, turn)
    if bevel:
        m = o.modifiers.new('b', 'BEVEL')
        m.width, m.segments = bevel, 3
    return o


pack_meshes = {}


def pack(x, y, z, w, i, lean=0.1, turn=0.0, where=back):
    """A plump foil booster pack, crimped flat at the top and bottom."""
    if i not in pack_meshes:
        nx, ny, verts, faces, uvs = 10, 16, [], [], []
        for r in range(ny + 1):
            for c in range(nx + 1):
                u, v = c / nx, r / ny
                puff = (math.sin(math.pi * u) ** 0.6 if 0 < u < 1 else 0) * (math.sin(math.pi * min(1, max(0, (v - 0.06) / 0.88))) ** 0.45 if 0.06 < v < 0.94 else 0)
                verts.append((u - 0.5, -0.1 * puff - 0.012 * math.sin(9 * u + 5 * v + i), v * 1.5))
        for r in range(ny):
            for c in range(nx):
                a = r * (nx + 1) + c
                faces.append((a, a + 1, a + nx + 2, a + nx + 1))
                uvs.append([(c / nx, r / ny), ((c + 1) / nx, r / ny), ((c + 1) / nx, (r + 1) / ny), (c / nx, (r + 1) / ny)])
        pack_meshes[i] = mesh('pack', verts, faces, [FOIL[i]], uvs, smooth=True).data
        bpy.data.objects.remove(bpy.data.objects['pack'])
    o = bpy.data.objects.new('p', pack_meshes[i])
    where.objects.link(o)
    o.location, o.scale, o.rotation_euler = (x, y, z), (w, w, w), (-lean, 0, turn)


FOIL = [material(f'foil{i}', rough=0.26, metal=0.55, image=f'pack{i}') for i in range(8)]
FRONT = [material(f'front{i}', rough=0.32, image=f'box{i}') for i in range(8)]
SIDE = [material(f'side{i}', rough=0.35, image=f'side{i}') for i in range(8)]
TAG = [material(f'tag{i}', rough=0.5, image=f'tag{i}') for i in range(6)]
steel = material('steel', (0.55, 0.57, 0.6), 0.4, 0.1)
dark = material('dark', (0.03, 0.035, 0.045), 0.45, 0.3)
board = material('board', (0.2, 0.23, 0.29), 0.8)
hole = material('hole', (0.01, 0.01, 0.015), 0.9)
led = material('led', (0.72, 0.87, 1.0), glow=7)

# ---------- the shelf wall ----------
WALL = 0.72
box(0, WALL + 0.02, 0, 4, 0.04, 3.2, [board])
v, f = [], []
for i in range(56):  # pegboard holes
    for j in range(60):
        x, z = -1.12 + i * 0.04, 0.6 + j * 0.04
        k = len(v)
        v += [(x + 0.004 * math.cos(t * math.pi / 3), WALL - 0.001, z + 0.004 * math.sin(t * math.pi / 3)) for t in range(6)]
        f.append(tuple(range(k, k + 6)))
mesh('holes', v, f, [hole])

LEVELS = [0.86, 1.17, 1.48, 1.79, 2.1, 2.41]
DEPTH = 0.27
for z in LEVELS:
    box(0, WALL - DEPTH / 2, z - 0.018, 2.6, DEPTH, 0.018, [steel])
    box(0, WALL - DEPTH - 0.004, z - 0.03, 2.6, 0.008, 0.034, [steel])
    box(0, WALL - DEPTH + 0.03, z - 0.026, 2.6, 0.012, 0.006, [led])
for x in (-1.02, -0.36, 0.36, 1.02):
    box(x, WALL - 0.015, 0, 0.022, 0.03, 3, [dark])
    for z in LEVELS:
        mesh('arm', [(x, WALL, z - 0.02), (x, WALL - DEPTH, z - 0.02), (x, WALL, z - 0.1)], [(0, 1, 2)], [dark])

FACE = WALL - DEPTH + 0.02


def boxes(x0, x1, z, i, w=0.145, h=0.1, rows=2, stack=1):
    n = int((x1 - x0) / (w + 0.012))
    gap = (x1 - x0) / n
    for r in reversed(range(rows)):
        for k in range(n):
            for s in range(stack):
                if r == 0 and s == stack - 1 and stack > 1 and random.random() < 0.35:
                    continue
                box(x0 + gap * (k + 0.5) + random.uniform(-0.003, 0.003), FACE + 0.05 + r * 0.1, z + s * h, w, 0.09, h, [FRONT[i], SIDE[i], SIDE[i]], random.uniform(-0.05, 0.05), bevel=0.0015)


def packs(x0, x1, z, i, w=0.088, rows=4):
    n = int((x1 - x0) / (w + 0.006))
    gap = (x1 - x0) / n
    for r in reversed(range(rows)):
        for k in range(n):
            if r == 0 and random.random() < 0.12:
                continue
            pack(x0 + gap * (k + 0.5) + random.uniform(-0.003, 0.003), FACE + 0.02 + r * 0.045, z, w, i, random.uniform(0.06, 0.13), random.uniform(-0.06, 0.06))


def tag(x, z):
    o = box(x, WALL - DEPTH - 0.012, z - 0.046, 0.1, 0.003, 0.044, [random.choice(TAG), steel])
    o.rotation_euler = (-0.12, 0, 0)


def plush(x, z, color):
    fur, eye = material('fur', color, 0.95), material('eye', (0.01, 0.01, 0.01), 0.15)
    for dx, dy, dz, r, sz, m in [(0, 0, 0.06, 0.062, 1.05, fur), (0, -0.004, 0.155, 0.056, 0.92, fur), (-0.043, 0, 0.2, 0.02, 1, fur), (0.043, 0, 0.2, 0.02, 1, fur), (-0.021, -0.052, 0.16, 0.0125, 1, eye), (0.021, -0.052, 0.16, 0.0125, 1, eye), (-0.055, -0.025, 0.09, 0.02, 1.5, fur), (0.055, -0.025, 0.09, 0.02, 1.5, fur), (-0.036, -0.05, 0.02, 0.025, 0.8, fur), (0.036, -0.05, 0.02, 0.025, 0.8, fur)]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16, radius=r, location=(x + dx, FACE + 0.07 + dy, z + dz))
        o = bpy.context.object
        o.scale.z = sz
        o.data.materials.append(m)
        bpy.ops.object.shade_smooth()
        for c in list(o.users_collection):
            c.objects.unlink(o)
        back.objects.link(o)


# left bay, middle bay and right bay of each shelf
packs(-1.0, -0.38, LEVELS[0], 2); boxes(-0.34, 0.34, LEVELS[0], 7); packs(0.38, 1.0, LEVELS[0], 4)
boxes(-1.0, -0.38, LEVELS[1], 0, stack=2); boxes(-0.34, 0.34, LEVELS[1], 3, stack=2); packs(0.38, 1.0, LEVELS[1], 6)
packs(-1.0, -0.38, LEVELS[2], 4); packs(-0.34, 0.34, LEVELS[2], 1); boxes(0.38, 1.0, LEVELS[2], 5, stack=2)
boxes(-1.0, -0.38, LEVELS[3], 1, stack=2); packs(-0.34, 0.34, LEVELS[3], 3); packs(0.38, 1.0, LEVELS[3], 2)
for k, c in enumerate([(0.85, 0.83, 0.78), (0.35, 0.22, 0.5), (0.85, 0.83, 0.78)]):
    plush(-0.86 + 0.17 * k, LEVELS[4], c)
boxes(-0.34, 0.34, LEVELS[4], 4, stack=2); boxes(0.38, 1.0, LEVELS[4], 6, stack=2)
packs(-1.0, -0.38, LEVELS[5], 5); boxes(-0.34, 0.34, LEVELS[5], 2); packs(0.38, 1.0, LEVELS[5], 0)
for z in LEVELS:
    for x in (-0.86, -0.52, -0.17, 0.17, 0.52, 0.86):
        tag(x, z)

# ---------- the counter ----------
TOP = 1.185
laminate = material('laminate', (0.05, 0.055, 0.07), 0.22)
trim = material('trim', (0.75, 0.55, 0.3), 0.25, 0.9)
mat = material('mat', rough=0.75, image='mat')
glass = material('glass', (0.9, 0.97, 1), 0.02, glass=1.0)
BACK, NEAR = -1.0, -1.28
box(0, (BACK + NEAR) / 2, TOP - 0.03, 3, BACK - NEAR, 0.03, [laminate], where=front, bevel=0.004)
box(0, NEAR - 0.002, TOP - 0.02, 3, 0.004, 0.008, [trim], where=front)
o = mesh('mat', [(-0.24, NEAR + 0.03, TOP + 0.002), (0.24, NEAR + 0.03, TOP + 0.002), (0.24, BACK - 0.05, TOP + 0.002), (-0.24, BACK - 0.05, TOP + 0.002)], [(0, 1, 2, 3)], [mat], [SQ], where=front)
box(0, NEAR + 0.006, TOP - 0.55, 3, 0.004, 0.52, [glass], where=front)
box(0, BACK, TOP - 0.7, 3, 0.02, 0.67, [dark], where=front)
box(0, (BACK + NEAR) / 2, TOP - 0.29, 3, BACK - NEAR - 0.02, 0.01, [dark], where=front)
strip = box(0, NEAR + 0.02, TOP - 0.038, 3, 0.012, 0.006, [led], where=front)
strip.visible_camera = strip.visible_transmission = strip.visible_glossy = False  # it would shine through the pack names
for k in range(12):  # packs shown inside the glass case
    pack(-0.46 + k * 0.084, -1.13, TOP - 0.28, 0.074, [0, 1, 4, 3, 5, 2][k % 6], 0.25, where=front)
# a counter display box at each side, open at the front
for side, i in ((-1, 0), (1, 1)):
    x = side * 0.262
    for r in range(3):
        for k in range(2):
            pack(x + (k - 0.5) * 0.05, -1.09 + r * 0.02, TOP + 0.006, 0.046, i, 0.12, side * -0.12, front)
    box(x, -1.112, TOP, 0.112, 0.004, 0.024, [SIDE[i]], side * -0.12, front)

# ---------- light, camera, render ----------


def lamp(x, y, z, size, power, color, aim=(0, 0, 0)):
    d = bpy.data.lights.new('l', 'AREA')
    d.size, d.energy, d.color = size, power, color
    o = bpy.data.objects.new('l', d)
    o.location, o.rotation_euler = (x, y, z), aim
    scene.collection.objects.link(o)


lamp(-0.7, -0.6, 2.9, 0.9, 30, (1, 0.8, 0.6), (math.radians(28), 0, 0))
lamp(0.7, -0.6, 2.9, 0.9, 24, (0.72, 0.85, 1), (math.radians(28), 0, 0))
lamp(0, -1.7, 2.6, 0.7, 7, (1, 0.9, 0.78), (math.radians(-8), 0, 0))
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.1, 0.13, 0.2, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.8

cam = bpy.data.cameras.new('c')
camera = bpy.data.objects.new('c', cam)
scene.collection.objects.link(camera)
scene.camera = camera
camera.location, camera.rotation_euler = (0, -2.0, 1.4), (math.pi / 2, 0, 0)
cam.sensor_fit = 'VERTICAL'
cam.angle = math.radians(50)
cam.shift_y = -0.08  # puts the horizon at 42% from the top
cam.dof.use_dof = True

r = scene.render
r.engine = 'CYCLES'
r.resolution_x, r.resolution_y = 860, 1520
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
r.image_settings.color_mode = 'RGBA'
for name, show, focus, stop in (('shop', back, 1.2, 2.4), ('shop-counter', front, 0.9, 11)):
    if ONLY and name != ONLY:
        continue
    back.hide_render, front.hide_render = show is not back, show is not front
    r.film_transparent = show is front
    cam.dof.focus_distance, cam.dof.aperture_fstop = focus, stop
    r.filepath = f'{OUT}/{name}.png'
    bpy.ops.render.render(write_still=True)
