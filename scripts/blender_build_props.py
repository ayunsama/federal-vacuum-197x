# -*- coding: utf-8 -*-
"""
《联邦真空 197X》Blender 工业级高精度 3D 实物建模、PBR 材质与离线渲染脚本
生成 3 件高精 .glb 模型（自带 PBR 材质与 UV 贴图）及 3 张电影级静帧渲染图：
  1. red_box.glb     / render_red_box.png     — 最高主席团红匣子（防弹钢盒 + 三方铜锁 + 立体棱脊五角星）
  2. red_phone.glb   / render_red_phone.png   — 1974 VCh 红色加密直线电话机（细分曲面胶木 + 10孔铜拨号盘 + 螺旋线）
  3. wax_dossier.glb / render_wax_dossier.png — 中央绝密火漆卷宗（微翘牛皮纸夹 + 多层纸页 + 雕塑蜡封 + UV 印章）
"""

import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
MODEL_DIR = os.path.join(ROOT, 'public', 'models')
IMG_DIR = os.path.join(ROOT, 'public', 'img', 'ui')
os.makedirs(MODEL_DIR, exist_ok=True)
os.makedirs(IMG_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_input(bsdf, names, value):
    """兼容 Blender 3.6 / 4.x / 5.x 的 Principled BSDF 输入端口赋值"""
    if isinstance(names, str):
        names = [names]
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return bsdf.inputs[n]
    return None


def make_pbr_mat(name, base_color, metallic=0.0, roughness=0.4, coat=0.0, coat_rough=0.1, emission=None, emission_strength=0.0, image_path=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    set_input(bsdf, 'Base Color', (*base_color, 1.0))
    set_input(bsdf, 'Metallic', metallic)
    set_input(bsdf, 'Roughness', roughness)
    set_input(bsdf, ['Coat Weight', 'Clearcoat'], coat)
    set_input(bsdf, ['Coat Roughness', 'Clearcoat Roughness'], coat_rough)
    if emission is not None:
        set_input(bsdf, ['Emission Color', 'Emission'], (*emission, 1.0))
        set_input(bsdf, 'Emission Strength', emission_strength)

    if image_path and os.path.exists(image_path):
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(image_path, check_existing=True)
        tex.image.pack()
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])

    return mat


def add_bevel(obj, width=0.02, segments=4):
    mod = obj.modifiers.new(name='Bevel', type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(30)
    return mod


def add_subsurf(obj, levels=2):
    mod = obj.modifiers.new(name='Subsurf', type='SUBSURF')
    mod.levels = levels
    mod.render_levels = levels
    return mod


def shade_smooth(obj):
    if obj.type != 'MESH':
        return
    for p in obj.data.polygons:
        p.use_smooth = True


def create_faceted_star(name, outer_r=0.38, inner_r=0.15, height=0.085, mat=None):
    """创建苏联/冷战徽章风格的立体棱脊五角星（中心隆起成 10 个棱面，极具金属反光感）"""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    top_v = bm.verts.new((0.0, 0.0, height))
    bot_v = bm.verts.new((0.0, 0.0, 0.0))
    ring = []
    for i in range(10):
        ang = math.radians(90 + i * 36)
        r = outer_r if i % 2 == 0 else inner_r
        z = 0.012 if i % 2 == 0 else 0.024
        ring.append(bm.verts.new((math.cos(ang) * r, math.sin(ang) * r, z)))
    for i in range(10):
        v1 = ring[i]
        v2 = ring[(i + 1) % 10]
        bm.faces.new((top_v, v1, v2))
        bm.faces.new((bot_v, v2, v1))
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.02, segs=4):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        add_bevel(obj, bevel, segs)
    shade_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_cyl(name, r, depth, loc=(0, 0, 0), rot=(0, 0, 0), verts=36, mat=None, bevel=0.008):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if bevel > 0:
        add_bevel(obj, bevel, 3)
    shade_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_torus(name, major_r, minor_r, loc=(0, 0, 0), rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=48, minor_segments=18,
        major_radius=major_r, minor_radius=minor_r,
        location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    shade_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_tube(name, points, radius=0.04, mat=None, bevel_res=10):
    curve_data = bpy.data.curves.new(name=name + '_Curve', type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.resolution_u = 16
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = True
    spline = curve_data.splines.new('NURBS')
    spline.points.add(len(points) - 1)
    for i, pt in enumerate(points):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
    spline.use_endpoint_u = True
    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def setup_studio_and_render(render_path, cam_loc, target_loc=(0, 0, 0.25), lens=50):
    """三点电影级暗棚灯光渲染（导出 GLB 前临时使用，导出时只选模型集合不混入灯光底台）"""
    scene = bpy.context.scene
    # 优先使用 EEVEE Next / EEVEE 离线高速高精度渲染（带环境光遮蔽与柔和阴影）
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    if 'BLENDER_EEVEE_NEXT' in engines:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    elif 'BLENDER_EEVEE' in engines:
        scene.render.engine = 'BLENDER_EEVEE'
    else:
        scene.render.engine = 'CYCLES'
        scene.cycles.samples = 48

    scene.render.resolution_x = 960
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    scene.view_settings.exposure = 0.2

    # 暗调冷战棚拍世界背景
    world = bpy.data.worlds.new('StudioWorld')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = (0.025, 0.022, 0.020, 1.0)
        bg.inputs[1].default_value = 0.7

    studio_objs = []
    # 暗绿真皮拍摄底座
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=4.8, depth=0.1, location=(0, 0, -0.05))
    floor = bpy.context.active_object
    floor.data.materials.append(make_pbr_mat('StudioLeather', (0.04, 0.075, 0.058), metallic=0.05, roughness=0.62))
    studio_objs.append(floor)

    def add_light(name, ltype, loc, rot, energy, color, size=2.0):
        ld = bpy.data.lights.new(name=name, type=ltype)
        ld.energy = energy
        ld.color = color
        if ltype == 'AREA':
            ld.size = size
        lo = bpy.data.objects.new(name=name, object_data=ld)
        lo.location = loc
        lo.rotation_euler = rot
        bpy.context.collection.objects.link(lo)
        studio_objs.append(lo)

    # 暖金台灯主光
    add_light('KeyWarm', 'AREA', (3.2, -3.2, 4.2), (math.radians(48), 0, math.radians(42)), 260, (1.0, 0.85, 0.64), 2.4)
    # 左侧冷战深红轮廓光
    add_light('RimRed', 'AREA', (-3.4, 2.2, 2.6), (math.radians(62), 0, math.radians(-125)), 140, (0.95, 0.30, 0.22), 2.0)
    # 顶部柔和补光
    add_light('FillTop', 'AREA', (-1.5, -2.5, 4.5), (math.radians(35), 0, math.radians(-25)), 65, (0.76, 0.84, 0.96), 3.0)

    # 摄像机精准对准目标
    cam_data = bpy.data.cameras.new('MainCam')
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new('MainCam', cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(cam_loc)
    direction = Vector(target_loc) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_obj
    studio_objs.append(cam_obj)

    scene.render.filepath = render_path
    bpy.ops.render.render(write_still=True)

    # 移除棚拍辅助对象，确保导出的 .glb 只包含纯净 3D 实物模型
    for o in studio_objs:
        bpy.data.objects.remove(o, do_unlink=True)


def export_glb(filepath):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_materials='EXPORT',
        export_yup=True
    )
    print(f'[Blender] 已导出高精度 GLB: {filepath} ({os.path.getsize(filepath)} bytes)')


# ==============================================================================
# 1. 最高主席团红匣子（The Red Box）
# ==============================================================================
def build_red_box():
    clear_scene()
    m_crimson_steel = make_pbr_mat('CrimsonSteel', (0.36, 0.045, 0.038), metallic=0.62, roughness=0.28, coat=0.75, coat_rough=0.12)
    m_dark_iron = make_pbr_mat('DarkIron', (0.07, 0.07, 0.078), metallic=0.82, roughness=0.38)
    m_brass = make_pbr_mat('AgedBrass', (0.76, 0.56, 0.24), metallic=0.92, roughness=0.24, coat=0.2)
    m_velvet = make_pbr_mat('RedVelvet', (0.22, 0.02, 0.025), metallic=0.0, roughness=0.92)
    m_glow = make_pbr_mat('VerifyLED', (0.95, 0.14, 0.10), metallic=0.1, roughness=0.15, emission=(1.0, 0.18, 0.12), emission_strength=3.5)

    # 主钢箱底壳（微倒角厚重结构）
    add_box('BoxBase', (2.36, 1.72, 0.62), (0, 0, 0.34), mat=m_crimson_steel, bevel=0.045, segs=5)
    # 底座橡皮减震脚垫
    for sx in (-1.0, 1.0):
        for sy in (-0.68, 0.68):
            add_cyl(f'Foot_{sx}_{sy}', 0.08, 0.04, (sx, sy, 0.02), mat=m_dark_iron, bevel=0.008)

    # 腰部黄铜密闭合缝压条
    add_box('MidTrim', (2.41, 1.77, 0.055), (0, 0, 0.64), mat=m_brass, bevel=0.012, segs=3)

    # 顶盖钢壳
    add_box('BoxLid', (2.38, 1.74, 0.24), (0, 0, 0.78), mat=m_crimson_steel, bevel=0.045, segs=5)
    # 顶盖边缘内凹装饰线槽
    add_box('LidTopPlate', (2.06, 1.42, 0.03), (0, 0, 0.905), mat=m_crimson_steel, bevel=0.012, segs=3)

    # 8 颗重型包角黄铜护角 + 铆钉
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(f'CornerB_{sx}_{sy}', (0.22, 0.22, 0.16), (sx * 1.12, sy * 0.80, 0.12), mat=m_brass, bevel=0.018, segs=3)
            add_box(f'CornerT_{sx}_{sy}', (0.22, 0.22, 0.14), (sx * 1.13, sy * 0.81, 0.84), mat=m_brass, bevel=0.018, segs=3)
            add_cyl(f'RivetT_{sx}_{sy}', 0.024, 0.03, (sx * 1.07, sy * 0.75, 0.915), mat=m_dark_iron, bevel=0.005)

    # 顶盖中央铸造立体棱脊五角星 + 双黄铜徽章圆环
    add_torus('EmblemOuterRing', 0.48, 0.036, (0, 0.02, 0.92), mat=m_brass)
    add_torus('EmblemInnerRing', 0.39, 0.018, (0, 0.02, 0.925), mat=m_dark_iron)
    star = create_faceted_star('EmblemStar', outer_r=0.38, inner_r=0.155, height=0.095, mat=m_brass)
    star.location = (0, 0.02, 0.915)

    # 顶盖前部拉丝黄铜铭牌条 + 两侧小铆钉
    add_box('Nameplate', (1.02, 0.19, 0.026), (0, -0.58, 0.918), mat=m_brass, bevel=0.008, segs=3)
    for sx in (-0.44, 0.44):
        add_cyl(f'PlateRivet_{sx}', 0.018, 0.02, (sx, -0.58, 0.932), mat=m_dark_iron, bevel=0.004)

    # 正面（-Y方向）三把精密黄铜三方核验锁（主席团 / 总参 / 保卫部）
    for idx, x in enumerate((-0.66, 0.0, 0.66)):
        add_box(f'LockPlate_{idx}', (0.30, 0.05, 0.34), (x, -0.88, 0.62), mat=m_brass, bevel=0.012, segs=3)
        add_box(f'LockLatch_{idx}', (0.16, 0.075, 0.20), (x, -0.90, 0.66), mat=m_dark_iron, bevel=0.01, segs=3)
        # 圆形精密钥匙锁芯
        add_cyl(f'KeyCyl_{idx}', 0.052, 0.04, (x, -0.91, 0.54), rot=(math.radians(90), 0, 0), mat=m_brass, bevel=0.006)
        add_box(f'KeySlot_{idx}', (0.016, 0.05, 0.058), (x, -0.92, 0.54), mat=m_dark_iron, bevel=0.002, segs=2)
        # 每把锁上方一颗红色核验状态指示灯
        add_cyl(f'LEDMount_{idx}', 0.032, 0.025, (x, -0.895, 0.80), rot=(math.radians(90), 0, 0), mat=m_dark_iron, bevel=0.004)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.022, location=(x, -0.912, 0.80))
        led = bpy.context.active_object
        led.data.materials.append(m_glow)
        shade_smooth(led)

    # 前面底部重型锻铁弧形提手
    for sx in (-0.32, 0.32):
        add_box(f'HandleMount_{sx}', (0.11, 0.07, 0.14), (sx, -0.89, 0.25), mat=m_brass, bevel=0.01, segs=3)
    handle_pts = [
        (-0.32, -0.92, 0.25),
        (-0.30, -1.07, 0.21),
        (0.0, -1.10, 0.19),
        (0.30, -1.07, 0.21),
        (0.32, -0.92, 0.25),
    ]
    add_tube('FrontHandle', handle_pts, radius=0.036, mat=m_dark_iron)

    # 后部双黄铜合页轴
    for sx in (-0.68, 0.68):
        add_cyl(f'Hinge_{sx}', 0.048, 0.34, (sx, 0.88, 0.66), rot=(0, math.radians(90), 0), mat=m_brass, bevel=0.008)

    setup_studio_and_render(
        os.path.join(IMG_DIR, 'render_red_box.png'),
        cam_loc=(2.35, -3.15, 2.25),
        target_loc=(0.0, -0.06, 0.46),
        lens=52
    )
    export_glb(os.path.join(MODEL_DIR, 'red_box.glb'))


# ==============================================================================
# 2. 1974 VCh 红色加密直线电话机（Red Hotline Phone）
# ==============================================================================
def build_red_phone():
    clear_scene()
    m_bakelite = make_pbr_mat('BakeliteRed', (0.34, 0.032, 0.025), metallic=0.06, roughness=0.22, coat=0.85, coat_rough=0.08)
    m_dark = make_pbr_mat('DarkBakelite', (0.045, 0.042, 0.045), metallic=0.15, roughness=0.32, coat=0.35)
    m_brass = make_pbr_mat('DialBrass', (0.78, 0.59, 0.26), metallic=0.92, roughness=0.22)
    m_ivory = make_pbr_mat('IvoryDial', (0.82, 0.76, 0.64), metallic=0.0, roughness=0.45)
    m_ruby = make_pbr_mat('RubyLamp', (0.95, 0.09, 0.07), metallic=0.05, roughness=0.1, coat=1.0, emission=(1.0, 0.12, 0.08), emission_strength=4.2)

    # 流线复古梯形主机（多面编辑挤出平滑过渡 + 倒角 + 细分曲面，彻底零棱角穿模）
    mesh = bpy.data.meshes.new('PhoneBodyMesh')
    bm = bmesh.new()
    # 底部轮廓（较宽）
    b0 = bm.verts.new((-0.92, -0.82, 0.04))
    b1 = bm.verts.new(( 0.92, -0.82, 0.04))
    b2 = bm.verts.new(( 0.88,  0.76, 0.04))
    b3 = bm.verts.new((-0.88,  0.76, 0.04))
    # 中肩轮廓
    m0 = bm.verts.new((-0.82, -0.74, 0.30))
    m1 = bm.verts.new(( 0.82, -0.74, 0.30))
    m2 = bm.verts.new(( 0.78,  0.66, 0.36))
    m3 = bm.verts.new((-0.78,  0.66, 0.36))
    # 顶部高台（向后抬升形成优雅拨号斜坡）
    t0 = bm.verts.new((-0.66, -0.10, 0.78))
    t1 = bm.verts.new(( 0.66, -0.10, 0.78))
    t2 = bm.verts.new(( 0.66,  0.54, 0.78))
    t3 = bm.verts.new((-0.66,  0.54, 0.78))

    bm.faces.new((b3, b2, b1, b0))
    bm.faces.new((b0, b1, m1, m0))
    bm.faces.new((b1, b2, m2, m1))
    bm.faces.new((b2, b3, m3, m2))
    bm.faces.new((b3, b0, m0, m3))

    bm.faces.new((m0, m1, t1, t0))  # 正面斜坡
    bm.faces.new((m1, m2, t2, t1))
    bm.faces.new((m2, m3, t3, t2))
    bm.faces.new((m3, m0, t0, t3))
    bm.faces.new((t0, t1, t2, t3))  # 顶台

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    body = bpy.data.objects.new('PhoneBody', mesh)
    bpy.context.collection.objects.link(body)
    body.data.materials.append(m_bakelite)
    add_bevel(body, 0.07, 4)
    add_subsurf(body, 1)
    shade_smooth(body)

    # 底部黑色防滑橡胶底座
    add_box('RubberBase', (1.76, 1.50, 0.05), (0, -0.02, 0.025), mat=m_dark, bevel=0.02, segs=3)

    # 精确计算正面斜坡法线角度：从 (y=-0.74, z=0.30) 到 (y=-0.10, z=0.78)
    slope_dy = 0.64
    slope_dz = 0.48
    slope_angle = math.atan2(slope_dz, slope_dy)  # ~36.87 deg
    dial_center = Vector((0.0, -0.44, 0.56))
    dial_normal = Vector((0.0, -slope_dz, slope_dy)).normalized()
    dial_pos = dial_center + dial_normal * 0.055
    dial_rot = (slope_angle, 0.0, 0.0)

    # 精密黄铜拨号盘组件（严丝合缝立于斜坡外表面，100%无遮挡）
    dial_parent = bpy.data.objects.new('DialAssembly', None)
    bpy.context.collection.objects.link(dial_parent)
    dial_parent.location = dial_pos
    dial_parent.rotation_euler = dial_rot

    def attach(obj):
        obj.parent = dial_parent
        return obj

    attach(add_cyl('DialBezel', 0.42, 0.05, (0, 0, 0), mat=m_brass, bevel=0.012))
    attach(add_cyl('DialIvory', 0.36, 0.058, (0, 0, 0.008), mat=m_ivory, bevel=0.006))
    attach(add_cyl('DialRingClear', 0.38, 0.025, (0, 0, 0.036), mat=m_brass, bevel=0.005))
    attach(add_cyl('DialCenterHub', 0.16, 0.068, (0, 0, 0.024), mat=m_brass, bevel=0.01))
    # 中央装饰红星小徽
    dstar = create_faceted_star('DialStar', 0.09, 0.038, 0.022, mat=m_bakelite)
    dstar.location = (0, 0, 0.055)
    attach(dstar)

    # 10 个机械拨号指孔（沿经典弧线分布）
    for i in range(10):
        ang = math.radians(-28 + i * 25.5)
        hx = math.cos(ang) * 0.27
        hy = math.sin(ang) * 0.27
        attach(add_cyl(f'DialHole_{i}', 0.044, 0.035, (hx, hy, 0.042), verts=20, mat=m_dark, bevel=0.004))

    # 黄铜弯弧拨号止挡钩
    stop_pts = [(0.34, -0.18, 0.055), (0.39, -0.16, 0.075), (0.28, -0.11, 0.078)]
    attach(add_tube('FingerStop', stop_pts, radius=0.018, mat=m_brass))

    # 顶部对称双叉簧支架 + 镀金弹性压栓
    for sx in (-0.42, 0.42):
        add_box(f'Cradle_{sx}', (0.14, 0.24, 0.24), (sx, 0.22, 0.86), mat=m_bakelite, bevel=0.03, segs=3)
        add_cyl(f'SwitchPin_{sx}', 0.042, 0.12, (sx, 0.22, 0.84), mat=m_brass, bevel=0.006)

    # 顶部中央红宝石玻璃加密来电警报灯
    add_cyl('LampCollar', 0.13, 0.08, (0, 0.20, 0.82), mat=m_brass, bevel=0.015)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.105, location=(0, 0.20, 0.89))
    lamp = bpy.context.active_object
    lamp.name = 'AlertRubyLamp'
    lamp.data.materials.append(m_ruby)
    shade_smooth(lamp)

    # 经典流线弧形胶木听筒（高细分平滑过渡）
    handset_pts = [
        (-0.98, 0.22, 0.90),
        (-0.62, 0.22, 1.08),
        (-0.22, 0.22, 1.15),
        ( 0.22, 0.22, 1.15),
        ( 0.62, 0.22, 1.08),
        ( 0.98, 0.22, 0.90),
    ]
    add_tube('HandsetGrip', handset_pts, radius=0.095, mat=m_bakelite, bevel_res=14)

    for sx in (-1, 1):
        # 听筒/话筒流线喇叭罩
        cap = add_cyl(f'HandsetCap_{sx}', 0.22, 0.20, (sx * 1.02, 0.22, 0.84), rot=(0, sx * math.radians(22), 0), verts=36, mat=m_bakelite, bevel=0.045)
        add_subsurf(cap, 1)
        # 黑色听筒传声面板 + 黄铜饰圈
        add_torus(f'CapRing_{sx}', 0.19, 0.015, (sx * 1.06, 0.22, 0.745), rot=(0, sx * math.radians(22), 0), mat=m_brass)
        add_cyl(f'CapFace_{sx}', 0.18, 0.03, (sx * 1.06, 0.22, 0.74), rot=(0, sx * math.radians(22), 0), verts=28, mat=m_dark, bevel=0.005)

    # 真实高精细螺旋弹簧电话线（从左侧听筒连入机身侧面）
    coil_pts = []
    steps = 76
    for i in range(steps + 1):
        u = i / steps
        ang = u * math.pi * 18.0
        base_x = -1.02 - math.sin(u * math.pi) * 0.30 + u * 0.22
        base_y = 0.22 - u * 0.42
        base_z = 0.84 * (1.0 - u) + 0.16 * u - math.sin(u * math.pi) * 0.16
        r_coil = 0.058 * math.sin(u * math.pi) ** 0.45
        coil_pts.append((
            base_x + math.cos(ang) * r_coil,
            base_y + math.sin(ang) * r_coil * 0.7,
            base_z + math.sin(ang) * r_coil * 0.7
        ))
    add_tube('SpiralCord', coil_pts, radius=0.020, mat=m_dark, bevel_res=8)

    setup_studio_and_render(
        os.path.join(IMG_DIR, 'render_red_phone.png'),
        cam_loc=(1.95, -3.15, 2.15),
        target_loc=(-0.05, 0.02, 0.58),
        lens=54
    )
    export_glb(os.path.join(MODEL_DIR, 'red_phone.glb'))


# ==============================================================================
# 3. 中央绝密火漆卷宗（Top Secret Wax-Sealed Dossier）
# ==============================================================================
def generate_dossier_uv_texture(out_path):
    """使用 PIL 绘制高清 1024x1360 绝密档案封面 UV 贴图，随后打包内嵌到 GLB 中"""
    from PIL import Image, ImageDraw, ImageFont
    W, H = 1024, 1360
    img = Image.new('RGB', (W, H), (208, 186, 146))
    draw = ImageDraw.Draw(img, 'RGBA')

    # 若已有做旧纸纹则叠加底图
    base_paper = os.path.join(IMG_DIR, 'paper_dossier.jpg')
    if os.path.exists(base_paper):
        bp = Image.open(base_paper).convert('RGB').resize((W, H))
        img.paste(bp)
        draw = ImageDraw.Draw(img, 'RGBA')

    # 左侧装订线与双框边框
    draw.line([(96, 0), (96, H)], fill=(154, 34, 28, 170), width=5)
    draw.rectangle([132, 84, W - 82, H - 84], outline=(48, 34, 22, 175), width=4)
    draw.rectangle([144, 96, W - 94, H - 96], outline=(48, 34, 22, 100), width=2)

    # 加载 Windows 常见中文字体
    font_candidates = [
        r'C:\Windows\Fonts\simsun.ttc',
        r'C:\Windows\Fonts\msyhbd.ttc',
        r'C:\Windows\Fonts\msyh.ttc',
    ]
    font_path = next((p for p in font_candidates if os.path.exists(p)), None)

    def fnt(sz):
        if font_path:
            return ImageFont.truetype(font_path, sz)
        return ImageFont.load_default()

    cx = (132 + W - 82) // 2
    draw.text((cx, 178), '新大陆社会主义联邦 · 中央书记处', fill=(40, 26, 18, 240), font=fnt(38), anchor='mm')
    draw.rectangle([200, 214, W - 150, 220], fill=(148, 30, 24, 220))
    draw.rectangle([200, 226, W - 150, 229], fill=(148, 30, 24, 160))

    draw.text((cx, 355), '绝密卷宗', fill=(30, 20, 14, 248), font=fnt(92), anchor='mm')
    draw.text((cx, 442), 'ARCHIVE NO. 07-1974-PRESIDIUM', fill=(74, 54, 38, 220), font=fnt(28), anchor='mm')

    rows = [
        '密级：特级绝密 · 主席团七席亲启',
        '案卷：《03:17 原始抢救记录与红匣子核验》',
        '立卷：华盛顿 · 联邦大厦机要档案室',
        '日期：1974 年 11 月 · 国丧第一夜',
    ]
    for i, rtxt in enumerate(rows):
        y = 570 + i * 95
        draw.text((196, y), rtxt, fill=(46, 33, 22, 235), font=fnt(30))
        draw.line([(196, y + 48), (W - 148, y + 48)], fill=(65, 48, 32, 110), width=2)

    # 旋转红墨印章层
    stamp = Image.new('RGBA', (520, 190), (0, 0, 0, 0))
    sd = ImageDraw.Draw(stamp)
    sd.rectangle([10, 10, 510, 180], outline=(176, 28, 22, 225), width=9)
    sd.rectangle([22, 22, 498, 168], outline=(176, 28, 22, 180), width=3)
    sd.text((260, 74), '绝密 · 严禁携出', fill=(176, 28, 22, 225), font=fnt(52), anchor='mm')
    sd.text((260, 134), 'TOP SECRET // DO NOT COPY', fill=(176, 28, 22, 210), font=fnt(24), anchor='mm')
    stamp_rot = stamp.rotate(13, expand=True, resample=Image.BICUBIC)
    img.paste(stamp_rot, (235, 920), stamp_rot)

    img.save(out_path, quality=94)


def build_wax_dossier():
    clear_scene()
    cover_tex_path = os.path.join(IMG_DIR, 'dossier_cover_uv.jpg')
    if not os.path.exists(cover_tex_path):
        try:
            generate_dossier_uv_texture(cover_tex_path)
        except Exception as e:
            print('[Blender] 跳过内置 PIL 贴图生成，回退基础材质:', e)

    m_manila = make_pbr_mat('ManilaCard', (0.58, 0.45, 0.28), metallic=0.0, roughness=0.86)
    m_cover = make_pbr_mat('DossierCoverUV', (1.0, 1.0, 1.0), metallic=0.0, roughness=0.82, image_path=cover_tex_path)
    m_page = make_pbr_mat('TypedPaper', (0.86, 0.80, 0.68), metallic=0.0, roughness=0.90)
    m_ribbon = make_pbr_mat('SilkRibbon', (0.44, 0.045, 0.040), metallic=0.0, roughness=0.68)
    m_wax = make_pbr_mat('RedWaxSeal', (0.52, 0.042, 0.032), metallic=0.04, roughness=0.22, coat=0.9, coat_rough=0.14)
    m_brass = make_pbr_mat('BinderBrass', (0.76, 0.56, 0.24), metallic=0.90, roughness=0.26)

    # 底板与突出的分类档案标签耳
    add_box('DossierBack', (1.86, 2.46, 0.04), (0, 0, 0.02), mat=m_manila, bevel=0.008, segs=3)
    add_box('IndexTab', (0.18, 0.62, 0.034), (0.98, 0.56, 0.02), mat=m_manila, bevel=0.008, segs=3)

    # 内部 6 层微错落的打字机公文纸页
    for i in range(6):
        ang = (i - 2.5) * math.radians(0.85)
        ox = (i % 3 - 1) * 0.015
        oy = (i % 2 - 0.5) * 0.018
        add_box(f'Page_{i}', (1.72, 2.30, 0.018), (ox, oy, 0.052 + i * 0.021), rot=(0, 0, ang), mat=m_page, bevel=0.003, segs=2)

    # 上封面（带精准顶面 UV 展开 + 微微拱起自然张力）
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 0, 0.205))
    cover = bpy.context.active_object
    cover.name = 'DossierCover'
    cover.scale = (1.86, 2.46, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # 细分并给上封面微微自然翘角弧度
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.subdivide(number_cuts=8)
    bpy.ops.object.mode_set(mode='OBJECT')
    for v in cover.data.vertices:
        nx = max(0.0, min(1.0, (v.co.x + 0.93) / 1.86))
        ny = max(0.0, min(1.0, (v.co.y + 1.23) / 2.46))
        v.co.z += 0.022 * math.sin(nx * math.pi) + 0.032 * (nx ** 2.2) * (1.0 - ny)
    # 固化厚度
    sol = cover.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.032
    sol.offset = -1.0
    cover.data.materials.append(m_cover)
    shade_smooth(cover)

    # 左侧三颗黄铜文件装订铆钉
    for y in (-0.75, 0.0, 0.75):
        add_cyl(f'SpinePin_{y}', 0.036, 0.025, (-0.82, y, 0.215), mat=m_brass, bevel=0.006)

    # 红色棉质档案丝带扎带
    add_box('RibbonTop', (1.90, 0.11, 0.014), (0, -0.58, 0.228), mat=m_ribbon, bevel=0.004, segs=2)

    # 右下角雕塑感立体红蜡火漆印章（主蜡饼 + 9 颗融化有机蜡滴边 + 立体棱脊五星压印）
    wx, wy, wz = 0.52, -0.60, 0.246
    wax_core = add_cyl('WaxCore', 0.22, 0.048, (wx, wy, wz), verts=36, mat=m_wax, bevel=0.016)
    add_subsurf(wax_core, 1)
    for i in range(9):
        a = (i / 9.0) * math.pi * 2.0 + 0.15
        dist = 0.185 + (i % 3) * 0.022
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.072 + (i % 2) * 0.018, location=(wx + math.cos(a) * dist, wy + math.sin(a) * dist, wz - 0.004))
        blob = bpy.context.active_object
        blob.scale = (1.08, 1.08, 0.36)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        blob.data.materials.append(m_wax)
        shade_smooth(blob)
    add_torus('WaxRim', 0.165, 0.018, (wx, wy, wz + 0.022), mat=m_wax)
    wstar = create_faceted_star('WaxStar', 0.135, 0.056, 0.036, mat=m_wax)
    wstar.location = (wx, wy, wz + 0.014)

    setup_studio_and_render(
        os.path.join(IMG_DIR, 'render_wax_dossier.png'),
        cam_loc=(1.45, -2.55, 2.85),
        target_loc=(0.05, -0.05, 0.12),
        lens=52
    )
    export_glb(os.path.join(MODEL_DIR, 'wax_dossier.glb'))


if __name__ == '__main__':
    print('[Blender] 开始构建《联邦真空 197X》3 大工业级 PBR 3D 实物资产...')
    build_red_box()
    build_red_phone()
    build_wax_dossier()
    print('[Blender] 全部 3 件 GLB 模型与高清棚拍静帧渲染完成！')
