"""Blender scene for News Pulse hero videos (run inside Blender, headless).

    blender -b --factory-startup --python _tools/pulse_scene.py -- --preset network --seed 7 --out <frames_dir>

Presets (all abstract, no text, no logos, no people):
  network  glowing nodes, links and travelling pulses     (AI, apps, internet, security)
  orbit    planet, ring and orbiting satellites            (space, satellites, telecom)
  helix    rotating double helix of light                  (science, biotech, health tech)
Renders PNG frames f_0001.png ... Post-processing (glow, encode) is done by pulse_video.py.
"""
import argparse
import math
import random
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--preset", default="network", choices=["network", "orbit", "helix"])
ap.add_argument("--seed", type=int, default=1)
ap.add_argument("--out", required=True)
ap.add_argument("--frames", type=int, default=144)
ap.add_argument("--samples", type=int, default=24)
ap.add_argument("--width", type=int, default=1280)
ap.add_argument("--height", type=int, default=720)
A = ap.parse_args(argv)
random.seed(A.seed)

AMBER = (1.0, 0.62, 0.22)
BLUE = (0.25, 0.55, 1.0)
WHITE = (0.9, 0.93, 1.0)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
sc = bpy.context.scene
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        sc.render.engine = eng
        break
    except TypeError:
        pass
sc.render.resolution_x, sc.render.resolution_y = A.width, A.height
sc.render.fps = 24
sc.frame_start, sc.frame_end = 1, A.frames
sc.render.image_settings.file_format = "PNG"
sc.render.filepath = A.out.rstrip("/\\") + "/f_"
try:
    sc.eevee.taa_render_samples = A.samples
except AttributeError:
    pass
try:
    sc.view_settings.view_transform = "Standard"
except TypeError:
    pass

world = bpy.data.worlds.new("W")
sc.world = world
try:
    world.use_nodes = True
except AttributeError:
    pass
bg = world.node_tree.nodes.get("Background") or world.node_tree.nodes.new("ShaderNodeBackground")
bg.inputs[0].default_value = (0.004, 0.006, 0.014, 1)


def emission(name, color, strength):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except AttributeError:
        pass
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def rim_material():
    """Dark planet whose edge glows blue (fresnel)."""
    m = bpy.data.materials.new("planet")
    try:
        m.use_nodes = True
    except AttributeError:
        pass
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.18
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.01, 0.02, 0.05, 1)
    ramp.color_ramp.elements[1].color = (0.3, 0.6, 1.0, 1)
    ramp.color_ramp.elements[1].position = 0.9
    nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    em.inputs["Strength"].default_value = 1.4
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def sphere(loc, r, mat, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    ob = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob


def line(p1, p2, mat, width=0.006):
    cd = bpy.data.curves.new("l", "CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = width
    cd.bevel_resolution = 2
    sp = cd.splines.new("POLY")
    sp.points.add(1)
    sp.points[0].co = (*p1, 1)
    sp.points[1].co = (*p2, 1)
    ob = bpy.data.objects.new("l", cd)
    sc.collection.objects.link(ob)
    cd.materials.append(mat)
    return ob


def empty(loc=(0, 0, 0)):
    ob = bpy.data.objects.new("e", None)
    ob.location = loc
    sc.collection.objects.link(ob)
    return ob


def spin(ob, axis, turns):
    """Rotate ob around axis by `turns` full turns over the clip (linear, loops if turns is whole)."""
    idx = "xyz".index(axis)
    ob.rotation_euler[idx] = 0
    ob.keyframe_insert("rotation_euler", index=idx, frame=1)
    ob.rotation_euler[idx] = 2 * math.pi * turns
    ob.keyframe_insert("rotation_euler", index=idx, frame=A.frames + 1)


def stars(n=160, radius=28):
    mat = emission("star", WHITE, 1.2)
    for _ in range(n):
        v = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized() * random.uniform(radius, radius * 1.4)
        sphere(v, random.uniform(0.02, 0.06), mat, seg=8)


def camera(dist=9.0, height=1.4, lens=40, orbit=0.12):
    rig = empty()
    cam_data = bpy.data.cameras.new("C")
    cam_data.lens = lens
    cam = bpy.data.objects.new("C", cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -dist, height)
    cam.parent = rig
    target = empty()
    c = cam.constraints.new("TRACK_TO")
    c.target = target
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"
    sc.camera = cam
    spin(rig, "z", orbit)
    return cam


def preset_network():
    m_node_a = emission("na", AMBER, 1.6)
    m_node_b = emission("nb", BLUE, 1.6)
    m_link = emission("lk", (0.25, 0.4, 0.85), 0.7)
    m_pulse = emission("pu", (1.0, 0.8, 0.45), 4)
    pts = []
    while len(pts) < 34:
        v = Vector((random.uniform(-3.6, 3.6), random.uniform(-2.2, 2.2), random.uniform(-1.9, 1.9)))
        if all((v - q).length > 0.9 for q in pts):
            pts.append(v)
    nodes = []
    for i, p in enumerate(pts):
        ob = sphere(p, random.uniform(0.05, 0.12), m_node_a if i % 3 == 0 else m_node_b)
        nodes.append(ob)
        if i % 4 == 0:  # breathing nodes
            s0 = ob.scale.copy()
            off = random.randint(0, 40)
            for f, k in ((1 + off, 1.0), (24 + off, 1.6), (48 + off, 1.0)):
                ob.scale = s0 * k
                ob.keyframe_insert("scale", frame=f)
    edges = set()
    for i, p in enumerate(pts):
        near = sorted(range(len(pts)), key=lambda j: (pts[j] - p).length)[1:4]
        for j in near:
            edges.add(tuple(sorted((i, j))))
    edges = list(edges)
    for i, j in edges:
        line(pts[i], pts[j], m_link)
    for i, j in random.sample(edges, min(18, len(edges))):  # pulses travelling along links
        pu = sphere(pts[i], 0.045, m_pulse, seg=12)
        dur = random.randint(18, 36)
        f = random.randint(1, dur)
        a, b = pts[i], pts[j]
        while f < A.frames:
            pu.location = a
            pu.keyframe_insert("location", frame=f)
            pu.location = b
            pu.keyframe_insert("location", frame=f + dur)
            a, b = b, a
            f += dur + 1
    stars()
    camera(dist=9.5, height=1.2, orbit=0.15)


def preset_orbit():
    m_planet = rim_material()
    m_rim = emission("rim", BLUE, 1.2)
    m_ring = emission("rg", AMBER, 1.5)
    m_sat = emission("st", (1.0, 0.8, 0.5), 4)
    planet = sphere((0, 0, 0), 1.6, m_planet, seg=64)
    bpy.ops.mesh.primitive_torus_add(major_radius=2.6, minor_radius=0.012, location=(0, 0, 0), rotation=(math.radians(74), 0, math.radians(18)))
    ring = bpy.context.active_object
    ring.data.materials.append(m_ring)
    for k, (rad, tilt, turns, size) in enumerate(((2.6, 74, 1, 0.07), (3.3, 62, -1, 0.05), (2.1, 95, 2, 0.04))):
        pivot = empty()
        pivot.rotation_euler = (math.radians(tilt), 0, math.radians(18 + 25 * k))
        holder = empty()
        holder.parent = pivot
        spin(holder, "z", turns)
        sat = sphere((rad, 0, 0), size, m_sat, seg=12)
        sat.parent = holder
        if k:
            bpy.ops.mesh.primitive_torus_add(major_radius=rad, minor_radius=0.004)
            orb = bpy.context.active_object
            orb.data.materials.append(m_rim)
            orb.parent = pivot
    spin(planet, "z", 0.25)
    stars(260)
    camera(dist=8.5, height=1.8, orbit=0.08)


def preset_helix():
    m_a = emission("ha", AMBER, 1.6)
    m_b = emission("hb", BLUE, 1.6)
    m_rung = emission("hr", (0.3, 0.42, 0.85), 0.6)
    root = empty()
    root.rotation_euler = (0, math.radians(90), math.radians(-12))
    spinner = empty()
    spinner.parent = root
    n, length, r = 34, 7.0, 0.8
    for i in range(n):
        t = i / (n - 1)
        ang = t * 4 * math.pi
        x = (t - 0.5) * length
        p1 = Vector((math.cos(ang) * r, math.sin(ang) * r, x))
        p2 = Vector((math.cos(ang + math.pi) * r, math.sin(ang + math.pi) * r, x))
        for ob in (sphere(p1, 0.09, m_a), sphere(p2, 0.09, m_b), line(p1, p2, m_rung, 0.012)):
            ob.parent = spinner
    spin(spinner, "z", 0.5)
    stars(200)
    camera(dist=8.0, height=0.6, orbit=0.06)


{"network": preset_network, "orbit": preset_orbit, "helix": preset_helix}[A.preset]()
bpy.ops.render.render(animation=True)
