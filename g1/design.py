"""Prepare the pinned G1 for Highwire. Run from the repository root."""
import json, gzip, hashlib, os
os.environ['OPENBLAS_NUM_THREADS']='1'
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
import mujoco as mj
from scipy.optimize import least_squares
from scipy.linalg import solve_discrete_are
from fetch_model import ROOT, XML
from stride import shift

out=Path('output/g1')
out.mkdir(parents=True,exist_ok=True)
for name,digest in json.loads((ROOT.parent/'sources.json').read_text()).items():
    assert hashlib.sha256((ROOT/name).read_bytes()).hexdigest()==digest
tree=ET.parse(ROOT/XML)
ref=ET.parse('balance.xml')
slist=lambda v:' '.join(map(str,v))
tree.find('compiler').set('meshdir','.')
tree.getroot().append(ref.find('option'))
world=tree.find('worldbody')
meshmap={m.get('name'):m.get('file') for m in tree.findall('asset/mesh')}
visual=[]
data=bytearray()
for i,body in enumerate(world.iter('body'),1):
    for g in body.findall('geom'):
        if g.get('contype')=='0':
            name=meshmap[g.get('mesh')]
            buf=(ROOT/'meshes'/name).read_bytes()
            visual.append(dict(file=name,body=i,pos=list(map(float,g.get('pos','0 0 0').split())),
                         quat=list(map(float,g.get('quat','1 0 0 0').split())),
                         dark=float(g.get('rgba','.7').split()[0])<.4,offset=len(data),length=len(buf)))
            data.extend(buf)
            body.remove(g)
asset=tree.find('asset')
used={g.get('mesh') for g in world.iter('geom')}
for e in asset.findall('mesh'):
    if e.get('name') not in used:asset.remove(e)
assets={e.get('file'):(ROOT/'meshes'/e.get('file')).read_bytes() for e in asset.findall('mesh')}
for e in tree.findall('asset')[1:]:tree.getroot().remove(e)
for e in tree.findall('worldbody')[1:]:tree.getroot().remove(e)
for e in ref.findall('worldbody/geom'):world.append(e)
wire=world.find("geom[@name='wire']")
wire.attrib.update(friction='1.14 .005 .0001',solref='.006 1',solimp='.96 .995 .001')
base=world.find('body')
base.attrib.update(pos='0 .747 -1.5',quat='.5 -.5 -.5 -.5')
armature=[.045,.04,.035,.045,.024,.022]*2+[.04,.04,.04]+[.018,.018,.016,.014,.008,.005,.005]*2
for j,a in zip(base.findall('.//joint')[1:],armature):
    j.attrib.update(armature=str(a),damping='.3')
for g in base.iter('geom'):
    g.attrib.update(contype='2',conaffinity='3',friction='1.14 .005 .0001',solref='.006 1')
def link(name):return base.find(f".//body[@name='{name}_link']")
for side,tag in [('left','L'),('right','R')]:
    hand=link(side+'_wrist_yaw')
    ET.SubElement(hand,'geom',type='capsule',fromto='.038 0 0 .127 0 0',size='.027',contype='2',conaffinity='3')
    ET.SubElement(hand,'site',name='palm.'+tag,pos='.085 0 0',size='.005')
    foot=link(side+'_ankle_roll')
    ET.SubElement(foot,'geom',name='shoe.'+tag,type='box',pos='.035 0 -.009',size='.087 .031 .021',contype='2',conaffinity='3',
        friction='1.14 .005 .0001',solref='.006 1',solimp='.96 .995 .001')
    ET.SubElement(foot,'site',name='sole.'+tag,type='box',pos='.035 0 -.021',size='.093 .038 .017')
pole=ref.find("worldbody/body[@name='Pole']")
world.append(pole)
pole.set('pos','0 .844 -1.2')
pole.find('inertial').attrib.update(mass='3',diaginertia='.00096 3.803 3.803')
pole.find('geom').attrib.update(contype='2',conaffinity='1',friction='1 .005 .0001')
for h in pole.findall('site'):
    del h.attrib['xyaxes']
    h.set('pos',('.245' if h.get('name').endswith('L') else '-.245')+' 0 0')
# A grip is a palm-site weld. Prevent the palm proxy from fighting its handle.
# Separate contact bits keep the shoe box from colliding with its own shin.
wire.set('conaffinity','98')
world.find("geom[@name='ground']").set('conaffinity','102')
pole.find('geom').attrib.update(contype='32',conaffinity='5')
for body in base.iter('body'):
    for g in body.findall('geom'):
        if g.get('name','').startswith('shoe.'):g.attrib.update(contype='64',conaffinity='5')
        elif 'wrist' not in body.get('name',''):g.set('conaffinity','35')
for e in tree.findall('sensor'):tree.getroot().remove(e)
tree.getroot().append(ref.find('sensor'))
def compile_scene():
    return mj.MjModel.from_xml_string(ET.tostring(tree.getroot(),encoding='unicode'),assets=assets)
m=compile_scene()
d=mj.MjData(m)
assert m.nu==29 and m.nv==41
d.qpos[7:36]=[-.35,.0,0,.68,-.33,0]*2+[0,0,0]+[.05,.2,0,0,0,0,0]+[.05,-.2,0,0,0,0,0]
initial=d.qpos.copy()
def error(q):
    d.qpos[7:36]=q
    mj.mj_forward(m,d)
    result=[]
    for side,z in [('L',-1.37),('R',-1.63)]:
        site=d.site('sole.'+side)
        result.extend(site.xpos-[0,.0089,z])
        result.extend(.2*(site.xmat.reshape(3,3)-d.xmat[1].reshape(3,3)).flatten())
        result.extend(d.site('palm.'+side).xpos-d.site('handle.'+side).xpos)
    return np.r_[result,.0001*(q-initial[7:36]),q[12:15]]
ik=least_squares(error,initial[7:36],bounds=m.jnt_range[1:30].T,gtol=1e-12)
assert max(abs(error(ik.x)[:30]))<1e-5
for tag in ['L','R']:
    rot=np.zeros(4)
    mj.mju_mat2Quat(rot,d.site('palm.'+tag).xmat)
    pole.find(f"site[@name='handle.{tag}']").set('quat',slist(rot))
tree.getroot().append(ref.find('equality'))
m=compile_scene()
d=mj.MjData(m)
d.qpos[7:36]=ik.x
mj.mj_forward(m,d)
print(d.subtree_com[0],d.ncon,[(c.geom.tolist(),round(c.dist,5)) for c in d.contact])

# Find a nearby loaded static equilibrium with a free pelvis and free pole.
refq=d.qpos.copy()
limits=m.jnt_actfrcrange[1:30,1]
def residual(x):
    d.qpos[:]=refq
    mj.mj_integratePos(m,d.qpos,x[:41],1.)
    d.qacc[:]=0
    mj.mj_inverse(m,d)
    force=d.qfrc_inverse.copy()
    return np.r_[force[:6],force[35:],x[:41]*.02,force[6:35]*.000001]
opt=least_squares(residual,np.zeros(41),max_nfev=80,gtol=1e-10)
err=residual(opt.x)
d.ctrl[:]=d.qfrc_inverse[6:35]
mj.mj_forward(m,d)
print('residual',max(abs(err[:12])),max(abs(d.qacc)),d.sensordata,d.ncon,d.qpos[:7],d.ctrl.round(2),max(abs(opt.x[:41])))
A=np.zeros((82,82));B=np.zeros((82,29))
mj.mjd_transitionFD(m,d,1e-6,1,A,B,None,None)
Q=np.diag(np.r_[[1e4,1e3,500,3500,3500,3000],[800]*12,[500]*3,[130]*14,[100]*6,[.16]*41])
R=4*np.diag((6/limits)**2)
P=solve_discrete_are(A,B,Q,R)
K=np.linalg.solve(R+B.T@P@B,B.T@P@A)
print('feedback',abs(K).max(),max(abs(np.linalg.eigvals(A-B@K))))
q0=d.qpos.copy()
u0=d.ctrl.copy()
def trial(force):
    mj.mj_resetData(m,d)
    d.qpos[:]=q0
    x=np.zeros(82)
    for i in range(3000):
        mj.mj_differentiatePos(m,x[:41],1,q0,d.qpos)
        x[41:]=d.qvel
        d.ctrl[:]=np.clip(u0-K@x,-limits,limits)
        d.xfrc_applied[16,0]=force if 500<=i<570 else 0
        mj.mj_step(m,d)
        if d.qpos[1]<.50:break
    print('push',force,i,d.qpos[:3].round(3),d.sensordata.round(1),abs(x).max().round(4))
for force in [0,-20,20,55,165]:trial(force)

stride=.04
span=1.8
paths={}
for sign in [1,-1]:
    frames=shift(m,q0,u0,sign*stride,span)
    paths[sign]=[np.r_[q,v,u].round(9).tolist() for q,v,u in frames]
# Add the throwables after linearization. Their independent free joints are
# deliberately absent from the state feedback.
for b in ref.findall('worldbody/body')[2:]:world.append(b)
m=compile_scene()
assert max(abs(u0)/limits)<1 and max(abs(err[:12]))<1e-5
assert np.array_equal(m.actuator_trnid[:,0],np.arange(1,30))
slots=json.loads(Path('feedback.json').read_text())['slots']
for item in slots:
    j=m.joint(item['name']).id
    item.update(id=m.body(item['name']).id,q=int(m.jnt_qposadr[j]),v=int(m.jnt_dofadr[j]))
names=['Hips']
for side in ['L','R']:names.extend(k+'.'+side for k in ['Hip','HipRoll','Thigh','Shin','Ankle','Boot'])
names+=['WaistYaw','WaistRoll','Spine']
for side in ['L','R']:names.extend(k+'.'+side for k in ['Shoulder','ShoulderRoll','Arm','Forearm','WristRoll','WristPitch','Wrist'])
names.append('Pole')
assert m.body(16).name=='torso_link' and m.body(31).name=='Pole'
joints={m.joint(i+1).name.removesuffix('_joint'):dict(q=i+7,v=i+6,u=i) for i in range(29)}
grips=[m.geom('wire').id]+[i for i,b in enumerate(m.geom_bodyid) if b in (7,13)]
config=dict(g1=True,stride=stride,span=span,paths=paths,mass=float(m.body_mass[:32].sum()),step=.002,groundY=-20,
    chest=16,rod=31,bodies={n:i+1 for i,n in enumerate(names)},joints=joints,
    slots=slots,grips=grips,floor=m.geom('ground').id,
    pole=dict(mass=3,sites=[[m.site('palm.'+t).id,m.site('handle.'+t).id] for t in 'RL']),
    q=q0.tolist(),bias=u0.tolist(),limits=limits.tolist(),gain=K.tolist(),
    speed=[22,18,22,18,18,18]*2+[20,18,18]+[25,25,25,25,20,18,18]*2,
    mesh=visual,files=list(assets),xml=ET.tostring(tree.getroot(),encoding='unicode'))
(out/'config.json').write_text(json.dumps(config,separators=(',',':')))
(out/'meshes.gz').write_bytes(gzip.compress(data,compresslevel=5,mtime=0))
