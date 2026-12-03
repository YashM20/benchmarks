"""
Helpers for writing the furniture pieces as Blender (bpy + bmesh) scripts,
the counterpart of the Forma sources in ../forma/ (see bench/run.ts).

Same conventions as Forma: Z-up metres, front facing -Y, origin at the bottom
centre; boxes and cylinders take a bottom height `z0` and an `at` offset (or a
list of offsets for instances). `add` and `cut` are exact booleans (union and
difference), like Forma's.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector


def _link(bm, name):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _spots(at):
    return at if isinstance(at, list) else [at]


def box(w, d, h, z0=0.0, at=(0, 0, 0)):
    bm = bmesh.new()
    for x, y, z in _spots(at):
        m = Matrix.LocRotScale(Vector((x, y, z + z0 + h / 2)), None, Vector((w, d, h)))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    return _link(bm, "box")


def cyl(r, h, segs=32, z0=None, axis="z", at=(0, 0, 0)):
    bm = bmesh.new()
    rot = {"z": Matrix(), "y": Matrix.Rotation(math.pi / 2, 4, "X"), "x": Matrix.Rotation(math.pi / 2, 4, "Y")}[axis]
    for x, y, z in _spots(at):
        c = z + (z0 + h / 2 if z0 is not None else 0)
        m = Matrix.Translation((x, y, c)) @ rot
        bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=h, matrix=m)
    return _link(bm, "cyl")


def sphere(r, segs=24):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=r)
    return _link(bm, "sphere")


def revolve(profile, segs=32):
    """Spin an (r, z) profile around Z; the ends at r = 0 close as poles."""
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in profile]
    es = [bm.edges.new((a, b)) for a, b in zip(vs, vs[1:])]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=segs, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _link(bm, "revolve")


def tube(points, r, segs=12):
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = max(1, segs // 4 - 1)
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, (x, y, z) in zip(sp.points, points):
        p.co = (x, y, z, 1)
    ob = bpy.data.objects.new("tube", cu)
    bpy.context.scene.collection.objects.link(ob)
    return _bake(ob)


def _bake(ob):
    """Apply an object's modifiers (or curve) into a plain mesh object."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    out = bpy.data.objects.new(ob.name, me)
    bpy.context.scene.collection.objects.link(out)
    bpy.data.objects.remove(ob)
    return out


def _edit(ob, fn):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    fn(bm)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def bevel(ob, which, width, segs=1):
    """Round edges: 'vertical' (along Z), 'sharp' (over 30 degrees) or 'all'."""

    def pick(e):
        if which == "all":
            return True
        if which == "sharp":
            return e.calc_face_angle(0) > math.radians(30)
        d = e.verts[1].co - e.verts[0].co
        return abs(d.z) > 0.99 * d.length

    return _edit(ob, lambda bm: bmesh.ops.bevel(
        bm, geom=[e for e in bm.edges if pick(e)], offset=width, segments=segs,
        profile=0.5, affect="EDGES", clamp_overlap=True))


def scale(ob, sx, sy, sz):
    return _edit(ob, lambda bm: bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts))


def align_z0(ob, z0):
    def move(bm):
        low = min(v.co.z for v in bm.verts)
        bmesh.ops.translate(bm, vec=(0, 0, z0 - low), verts=bm.verts)
    return _edit(ob, move)


def subsurf(ob, levels=1):
    m = ob.modifiers.new("subsurf", "SUBSURF")
    m.levels = m.render_levels = levels
    return _bake(ob)


def shell(ob, t, open_top=False):
    """Hollow a solid to wall thickness t (inwards); open_top removes the top faces first."""
    if open_top:
        top = max(v.co.z for v in ob.data.vertices)

        def drop(bm):
            faces = [f for f in bm.faces if f.normal.z > 0.99 and abs(f.calc_center_median().z - top) < 1e-6]
            bmesh.ops.delete(bm, geom=faces, context="FACES_ONLY")
        _edit(ob, drop)
    m = ob.modifiers.new("shell", "SOLIDIFY")
    m.thickness = t
    m.offset = -1
    m.use_even_offset = True
    return _bake(ob)


def mat(ob, name, color=(0.8, 0.8, 0.8), metallic=0.0, roughness=0.5):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*color, 1)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    ob.data.materials.clear()
    ob.data.materials.append(m)
    return ob


def _boolean(a, b, op):
    m = a.modifiers.new(op, "BOOLEAN")
    m.operation = op
    m.solver = "EXACT"
    m.material_mode = "TRANSFER"
    m.object = b
    out = _bake(a)
    bpy.data.objects.remove(b)
    return out


def add(a, *bs):
    for b in bs:
        a = _boolean(a, b, "UNION")
    return a


def cut(a, *bs):
    for b in bs:
        a = _boolean(a, b, "DIFFERENCE")
    return a


def clear():
    """Empty the file between pieces."""
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.materials):
        for x in list(coll):
            coll.remove(x)


def check(ob):
    """(non-manifold edges, boundary edges, triangles) of a mesh object."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    nm = sum(1 for e in bm.edges if not e.is_manifold)
    bd = sum(1 for e in bm.edges if e.is_boundary)
    bm.free()
    ob.data.calc_loop_triangles()
    return nm, bd, len(ob.data.loop_triangles)


def export_glb(ob, path):
    for o in bpy.context.scene.objects:
        o.select_set(o == ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True)
