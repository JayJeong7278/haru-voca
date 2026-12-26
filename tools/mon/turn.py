# 3D 작업용 여섯 방향 그림과 3D 파일. python turn.py steel0 [보기 이름,...] → out/turn/
# 공룡은 -Y를 본다. 왼쪽·오른쪽은 공룡 기준이다. 모든 그림은 원근이 없고 축척이 같다.
import sys,bpy,bmesh
from dino import *
import mon,dino
FORM=sys.argv[1]; ONLY=sys.argv[2].split(',') if len(sys.argv)>2 else None; D=os.path.abspath('out/turn')+'/'; os.makedirs(D,exist_ok=True)
VIEW={'front':(0,-1,0),'back':(0,1,0),'left':(1,0,0),'right':(-1,0,0),'top':(0,0,1),'bottom':(0,0,-1),'quarter':(-.55,-1,.32),'rear':(.6,1,.35)}
scene((900,900),20); dino.ROOT=mon.ROOT; g=build(FORM[:-1],int(FORM[-1])); face(g,'calm'); mon.ROOT.rotation_euler=(0,0,0); bpy.context.view_layer.update()
for o in OBJ: # 한 점에 겹친 꼭짓점을 합쳐서 3D 프로그램에서 고치기 쉽게 한다
    b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-4); bmesh.ops.dissolve_degenerate(b,edges=b.edges,dist=1e-4); b.to_mesh(o.data); b.free(); o.data.update()
sc=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get(); P=[]; faces=0
for o in OBJ:
    e=o.evaluated_get(dg); me=e.data; a=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',a); m=np.array(o.matrix_world); P.append(a.reshape(-1,3)@m[:3,:3].T+m[:3,3]); faces+=len(me.polygons)
P=np.concatenate(P); lo,hi=P.min(0),P.max(0); mid=Vector((lo+hi)/2); size=float((hi-lo).max())*1.12
print('SIZE 너비 %.3f 앞뒤 %.3f 높이 %.3f'%tuple(hi-lo),'view',round(size,3),'faces',faces,'objects',len(OBJ),flush=True)
if ONLY is None or 'file' in ONLY:
    names={'skin':'몸','shell':'알껍데기','helm':'투구'}
    for o in OBJ: o.name=names.get(o.name.split('.')[0],o.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in OBJ+[mon.ROOT]: o.select_set(True)
    mon.ROOT.name=FORM; bpy.ops.export_scene.gltf(filepath=D+FORM+'.glb',export_format='GLB',use_selection=True,export_apply=True,export_vertex_color='MATERIAL')
    bpy.ops.wm.save_as_mainfile(filepath=D+FORM+'.blend',compress=True)
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(1,.98,.95,1); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.95
cam=sc.camera; cam.data.type='ORTHO'; cam.data.ortho_scale=size; cam.data.clip_end=200
for o in [o for o in sc.objects if o.type=='LIGHT']: bpy.data.objects.remove(o,do_unlink=True)
for loc,s,e in (((-5,5,2),5,420),((6,-1,2),6,160)): # 빛은 카메라를 따라다녀서 어느 쪽도 어둡지 않다
    l=bpy.data.lights.new('a','AREA'); l.size=s; l.energy=e; o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.parent=cam; o.location=loc; o.rotation_euler=(Vector((0,0,-12))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
for n,d in VIEW.items():
    if ONLY and n not in ONLY: continue
    d=Vector(d).normalized(); cam.location=mid+d*12
    cam.rotation_euler={'top':(0,0,0),'bottom':(math.pi,0,0)}.get(n) or (-d).to_track_quat('-Z','Y').to_euler()
    shoot(D+FORM+'-'+n+'.png'); print('V',n,flush=True)
