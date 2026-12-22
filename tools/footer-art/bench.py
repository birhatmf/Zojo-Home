import bpy, math, sys
from mathutils import Vector, Matrix
W=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
ids=[0]
ids_r=[]
def mat(tone):
    m=bpy.data.materials.new("m"); m.use_nodes=True
    b=next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    nt=m.node_tree; b.inputs["Roughness"].default_value=.75
    uv=nt.nodes.new("ShaderNodeUVMap"); mp=nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(1.2,14,1)
    nz=nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value=2.2; nz.inputs["Detail"].default_value=3
    r=nt.nodes.new("ShaderNodeMapRange"); r.inputs[1].default_value=.35; r.inputs[2].default_value=.7
    r.inputs[3].default_value=tone*.72; r.inputs[4].default_value=min(1,tone*1.12)
    nt.links.new(uv.outputs[0],mp.inputs[0]); nt.links.new(mp.outputs[0],nz.inputs[0]); nt.links.new(nz.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs["Base Color"])
    return m
M={t:mat(t) for t in(.95,.8,.65,.5,.3)}
def obj(verts,faces,uvs,tone,smooth=False,bevel=0):
    me=bpy.data.meshes.new("o"); me.from_pydata(verts,[],faces); me.update()
    l=me.uv_layers.new(name="UVMap"); k=0
    for f,fu in zip(me.polygons,uvs):
        for li,u in zip(f.loop_indices,fu): l.data[li].uv=u
        f.use_smooth=smooth
    ob=bpy.data.objects.new("o",me); sc.collection.objects.link(ob); me.materials.append(M[tone])
    ids[0]+=1; ob.pass_index=ids[0]; c=(ids[0]*0.137)%1*.8+.1; ob.color=(c,c,c,1)
    if bevel:
        b=ob.modifiers.new("b","BEVEL"); b.width=bevel; b.segments=2
    return ob
def box(c,s,tone=.65,rot=(0,0,0),grain=None,bevel=.006,taper=1):
    x,y,z=[v/2 for v in s]; t=taper
    v=[(-x*t,-y*t,-z),(x*t,-y*t,-z),(x*t,y*t,-z),(-x*t,y*t,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    g=grain if grain is not None else max(range(3),key=lambda i:s[i])
    uv=[]
    for n,f in zip([2,2,1,0,1,0],F):
        ax=[a for a in range(3) if a!=n]
        a=g if g in ax else ax[0]; b=[q for q in ax if q!=a][0]
        uv.append([(v[i][a],v[i][b]) for i in f])
    o=obj(v,F,uv,tone,bevel=bevel); o.rotation_euler=rot; o.location=c; return o
def lathe(c,prof,tone=.65,rot=(0,0,0),n=40):
    # prof: (z, r)
    v=[];f=[];u=[]
    for z,r in prof:
        for i in range(n): a=2*math.pi*i/n; v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(n):
            k=(i+1)%n; f.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i)); a0,a1=i/n,(i+1)/n; z0,z1=prof[j][0],prof[j+1][0]
            u.append([(a0*.3,z0),(a1*.3,z0),(a1*.3,z1),(a0*.3,z1)])
    for j,rev in((0,1),(len(prof)-1,0)):
        ring=[j*n+i for i in range(n)]; ring=ring[::-1] if rev else ring; f.append(ring); u.append([(v[i][0],v[i][1]) for i in ring])
    o=obj(v,f,u,tone,True); o.rotation_euler=rot; o.location=c; return o
def ribbon(path,width,tone=.95,tilt=None):
    """path: list of Vector; width(t) along y; tilt(t) rad"""
    n=len(path); m=8; v=[];f=[];u=[]; L=0; Ls=[]
    for i in range(n):
        if i: L+=(path[i]-path[i-1]).length
        Ls.append(L)
    for i,p in enumerate(path):
        t=i/(n-1); tan=(path[min(i+1,n-1)]-path[max(i-1,0)]).normalized()
        side=Vector((0,1,0)); nr=tan.cross(side).normalized(); a=tilt(t) if tilt else 0
        side=side*math.cos(a)+nr*math.sin(a)
        for j in range(m+1):
            q=j/m-.5; v.append(p+side*q*width(t)+nr*(.12*width(t)*(q*q*4)))
    for i in range(n-1):
        for j in range(m):
            a=i*(m+1)+j; f.append((a,a+1,a+m+2,a+m+1)); u.append([(Ls[i],j/m*.25),(Ls[i],(j+1)/m*.25),(Ls[i+1],(j+1)/m*.25),(Ls[i+1],j/m*.25)])
    o=obj([tuple(p) for p in v],f,u,tone,True); s=o.modifiers.new("s","SOLIDIFY"); s.thickness=.004; ids_r.append(1); o.pass_index=500+len(ids_r); return o
# --- tezgâh
T=.92
for i,(y,w) in enumerate([(-.24,.23),(0,.235),(.24,.23)]): box((0,y,T-.055),(2.3,w,.11),.8,bevel=.01)
for x in(-.9,.9):
    for y in(-.25,.25): box((x,y,.405),(.13,.13,.81),.65,bevel=.01)
    box((x,0,.2),(.09,.4,.11),.5,grain=1); box((x,0,.74),(.1,.4,.12),.5,grain=1)
box((0,-.25,.2),(1.68,.07,.12),.65); box((0,.25,.2),(1.68,.07,.12),.5)
for i in range(4): box((0,-.17+i*.115,.275),(1.78,.105,.025),.65,bevel=.004)
box((.1,-.304,.74),(1.72,.03,.13),.5)
box((.1,-.325,.74),(.52,.03,.115),.8,bevel=.008); lathe((.1,-.34,.74),[(0,.012),(.02,.012),(.03,.026),(.05,.026),(.056,.016)],.3,rot=(math.pi/2,0,0))
# mengene
box((-.88,-.44,.77),(.42,.075,.2),.8,bevel=.012); lathe((-.88,-.36,.74),[(0,.026),(.2,.026),(.2,.045),(.255,.045),(.27,.03)],.5,rot=(math.pi/2,0,0)); lathe((-.88,-.585,.6),[(0,.018),(.02,.022),(.03,.012),(.25,.012),(.26,.022),(.28,.018)],.65)
# rafta tahtalar
for i,(l,y,z) in enumerate([(1.2,-.08,.31),(1.1,-.08,.35),(1.15,.06,.31),(.8,.03,.39)]): box((-.1+i*.06,y,z),(l,.13,.035),(.8,.65)[i%2],rot=(0,0,.03*(-1)**i),bevel=.004)
# --- iş parçası
box((-.12,-.03,T+.03),(1.5,.24,.06),.95,bevel=.005)
Z=T+.06
# --- el rendesi (okunsun diye büyütülmüş)
def P(x,z): return (-.38+x,-.03,Z+z)
box(P(0,.07),(.62,.16,.14),.65,bevel=.014)
box(P(-.02,.185),(.03,.115,.3),.3,rot=(0,math.radians(-42),0),grain=2,bevel=.003)
box(P(.045,.18),(.05,.1,.2),.8,rot=(0,math.radians(-38),0),grain=2,bevel=.01)
lathe(P(.235,.135),[(0,.03),(.02,.024),(.05,.022),(.075,.04),(.1,.048),(.125,.04),(.14,.018),(.143,.001)],.5)
hp=[(-.2,.14),(-.2,.2),(-.225,.26),(-.225,.31),(-.19,.335),(-.15,.31),(-.15,.24),(-.125,.18),(-.12,.14)]
v=[];f=[];u=[];n=len(hp)
for y in(-.026,.026):
    for x,z in hp: v.append((x,y,z))
f=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
u=[[(v[i][2],v[i][0]) for i in q] for q in f]
h=obj(v,f,u,.5,bevel=.012); h.location=P(0,0)
# --- tokmak, iskarpela, metre
box((.62,-.02,T+.085),(.17,.3,.17),.65,rot=(0,0,.35),grain=1,bevel=.014)
lathe((.62,-.02,T+.085),[(0,.022),(.3,.024),(.42,.03),(.44,.02)],.8,rot=(0,math.radians(97),.35-.05)) 
lathe((.28,-.27,T+.022),[(0,.016),(.02,.02),(.09,.024),(.16,.018),(.17,.021)],.5,rot=(0,math.radians(90),math.radians(12)))
box((.17,-.293,T+.012),(.26,.035,.008),.3,rot=(0,0,math.radians(12)),bevel=.001)
a=0;x,y=-1.02,-.2
for i in range(4):
    d=.2; ang=(.42,-.42)[i%2]; box((x+d/2*math.cos(ang),y+d/2*math.sin(ang),T+.008+i*.006),(d,.028,.007),.95,rot=(0,0,ang),bevel=.001); x+=d*math.cos(ang)*.93;y+=d*math.sin(ang)*.93
# --- talaş kurdeleleri
def spline(pts,n=420):
    out=[]; P=[Vector(p) for p in pts]; P=[P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]
    for i in range(1,len(P)-2):
        for k in range(n//(len(P)-3)):
            t=k/(n//(len(P)-3)); p0,p1,p2,p3=P[i-1:i+3]
            out.append(.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3))
    out.append(P[-2]); return out
def curl(center,r0,r1,a0,turns,y,n=150,cw=1):
    return [Vector((center[0]+(r0+(r1-r0)*i/n)*math.cos(a0+cw*2*math.pi*turns*i/n),y,center[1]+(r0+(r1-r0)*i/n)*math.sin(a0+cw*2*math.pi*turns*i/n))) for i in range(n+1)]
mouth=(-.33,-.03,Z+.16)
main=spline([mouth,(-.36,-.03,Z+.36),(-.28,-.03,Z+.58),(-.02,-.02,Z+.66),(.2,-.02,Z+.52),(.13,-.02,Z+.34),(-.05,-.02,Z+.4),(-.02,-.02,Z+.64),(.3,0,Z+.86),(.75,.0,Z+.84),(1.2,.02,Z+.62),(1.75,.02,Z+.6),(2.5,.02,Z+.75)],700)
ribbon(main,lambda t:.1+.3*t,tilt=lambda t:-.42*min(1,t*5)+.3*math.sin(t*8))
b=spline([(-.32,.0,Z+.17),(-.5,.0,Z+.42),(-.56,.0,Z+.74),(-.36,.0,Z+1.0),(-.02,.0,Z+1.05)],260)+curl((-.02,Z+.9),.15,.03,math.pi/2,2.1,.0,cw=-1)
ribbon(b,lambda t:.11+.03*t,tilt=lambda t:-.6*min(1,t*4))
c=spline([(.2,.03,Z+.8),(.55,.03,Z+1.06),(.95,.03,Z+1.12)],160)+curl((.95,Z+.96),.16,.035,math.pi/2,2.1,.03,cw=-1)
ribbon(c,lambda t:.15+.02*t,tilt=lambda t:-.6)
for (x,y,z,r,a,tn,w) in [(.32,.08,T+.05,.05,0,2.2,.09),(.95,.1,T+.045,.045,1,1.9,.08),(-.72,-.18,T+.04,.04,2,2.0,.07),(.95,-.24,T+.035,.035,.5,1.8,.06),(-.45,-.55,.05,.05,0,2.1,.1),(.35,-.6,.055,.055,1.2,2.2,.1),(.75,-.5,.04,.04,2,1.8,.08),(-1.15,-.4,.045,.045,.4,2,.09)]:
    ribbon(curl((x,z),r,.012,a,tn,y,60),lambda t,w=w:w)
# zemin gölge için
fl=obj([(-9,-6,0),(9,-6,0),(9,9,0),(-9,9,0)],[(0,1,2,3)],[[(0,0),(9,0),(9,9),(0,9)]],.95); fl.is_shadow_catcher=True
# --- ışık, kamera
def light(kind,loc,e,size=2,rot=None):
    l=bpy.data.lights.new("l",kind); l.energy=e
    if kind=="AREA": l.size=size
    else: l.angle=.12
    o=bpy.data.objects.new("l",l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,1))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light("SUN",(-4.2,-1.7,4.2),2.5); 
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=="BACKGROUND"); bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=.24
cam=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cam); sc.collection.objects.link(co); sc.camera=co
co.location=(.55,-6.1,2.75); co.rotation_euler=(Vector((.45,0,1.06))-co.location).to_track_quat('-Z','Y').to_euler(); cam.lens=59
r=sc.render; r.engine="CYCLES"; sc.cycles.samples=int(sys.argv[-2]); sc.cycles.use_denoising=True; r.resolution_x=1500; r.resolution_y=1000; r.film_transparent=True; r.threads_mode="AUTO"
r.image_settings.file_format="PNG"; r.image_settings.color_mode="RGBA"; sc.view_settings.view_transform="Standard"
r.filepath=W+"/beauty.png"; bpy.ops.render.render(write_still=True)
# yön ve nesne haritası
em=bpy.data.materials.new("e"); em.use_nodes=True; nt=em.node_tree; nt.nodes.clear()
uv=nt.nodes.new("ShaderNodeUVMap"); sp=nt.nodes.new("ShaderNodeSeparateXYZ"); oi=nt.nodes.new("ShaderNodeObjectInfo"); cb=nt.nodes.new("ShaderNodeCombineXYZ"); e=nt.nodes.new("ShaderNodeEmission"); ou=nt.nodes.new("ShaderNodeOutputMaterial")
mul=nt.nodes.new("ShaderNodeMath"); mul.operation="DIVIDE"; mul.inputs[1].default_value=100
nt.links.new(uv.outputs[0],sp.inputs[0]); nt.links.new(sp.outputs[0],cb.inputs[0]); nt.links.new(sp.outputs[1],cb.inputs[1]); nt.links.new(oi.outputs["Object Index"],mul.inputs[0]); nt.links.new(mul.outputs[0],cb.inputs[2]); nt.links.new(cb.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],ou.inputs[0])
fl.hide_render=True; bpy.context.view_layer.material_override=em
for o in bpy.data.objects:
    if o.type=="MESH":
        for v in o.data.uv_layers[0].data: v.uv=(v.uv[0]+5,v.uv[1]+5)
sc.cycles.samples=1; sc.cycles.use_denoising=False; sc.cycles.pixel_filter_type="BOX"; sc.cycles.filter_width=.01 if hasattr(sc.cycles,"filter_width") else 1
sc.view_settings.view_transform="Raw"; r.image_settings.file_format="OPEN_EXR"; r.image_settings.color_depth="32"; r.filepath=W+"/uv.exr"; bpy.ops.render.render(write_still=True)
import numpy as np
im=bpy.data.images.load(W+"/uv.exr"); im.colorspace_settings.name="Non-Color"; a=np.empty(len(im.pixels),dtype=np.float32); im.pixels.foreach_get(a); a.reshape(1000,1500,4)[::-1].tofile(W+"/uv.f32"); print("BITTI",a.max())
