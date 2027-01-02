"""Generate a reduced, unpinned balance rig and synthesize local state feedback.
Coordinates follow the Three.js display: +Y up, +Z forward along the cable.
"""
import base64
import json
from pathlib import Path
from xml.etree import ElementTree as E
import numpy as np
import mujoco as mj

BASE=Path(__file__).resolve().parent
RIG=json.loads((BASE/'rig.json').read_text())
H=.912
DT=.002
Y0=-.023
GRIP=.455   # half-distance between the two handholds
DROP=.25    # wrist height below the resting shoulders
REACH=.341  # distance forward of the shoulders
PALM=.100   # distance from wrist to grip axis

def arm_angles(sign,tilt):
    # Two-link IK at the wrist, in the torso frame. Used only for the
    # reference pose and the tangent space of the linearized dynamics.
    a,b=.319,.287
    x=sign*(GRIP*np.cos(tilt)-.26)
    dy=DROP-sign*GRIP*np.sin(tilt)
    h=np.hypot(x,dy)
    spread=np.arctan2(x,dy)
    elbow=-np.arccos((h*h+REACH**2-a*a-b*b)/(2*a*b))
    pitch=-np.arctan2(REACH,h)-np.arctan2(b*np.sin(elbow),a+b*np.cos(elbow))
    return np.array([spread,pitch,elbow])

def nums(v):
    return " ".join("%.10g"%x for x in v)

def make():
    doc=E.Element("mujoco",model='EndoLab')
    E.SubElement(doc,'compiler',angle='radian',inertiafromgeom='false')
    E.SubElement(doc,'option',timestep=str(DT),gravity='0 -9.81 0',integrator='implicitfast',
                 cone='elliptic',iterations='30',tolerance='1e-10',impratio='35')
    defaults=E.SubElement(doc,'default')
    E.SubElement(defaults,'geom',contype='2',conaffinity='1',friction='1.14 0.005 0.0001',
                 condim='3',solref='.006 1',solimp='.96 .995 .001')
    world=E.SubElement(doc,'worldbody')
    E.SubElement(world,'geom',name='wire',type='capsule',contype='1',conaffinity='2',
                 fromto=nums([0,Y0,-7.6,0,Y0,7.6]),size='.023')
    E.SubElement(world,'geom',name='ground',type='plane',pos='0 -20 0',zaxis='0 1 0',
                 size='0 0 .1',contype='8',conaffinity='6',priority='2',
                 friction='.77 .012 .002',condim='4',solref='.009 1',solimp='.95 .995 .002')
    def body(parent,name,position,local=None):
        mass,mid,shape=RIG[name.split('.')[0]]
        b=E.SubElement(parent,'body',name=name,pos=nums(position))
        sq=np.square(shape)
        E.SubElement(b,'inertial',mass=str(mass),pos=nums(mid if local is None else local),
                     diaginertia=nums(mass*(sq.sum()-sq)/12))
        return b
    def hull(b,pos,half):
        E.SubElement(b,'geom',type='box',pos=nums(pos),size=nums(half))
    root=body(world,'Hips',[0,H,-1.50])
    E.SubElement(root,'freejoint',name='base')
    hull(root,[0,.026,0],[.166,.091,.108])
    motors=[]
    def hinge(parent,name,axis,rest,limits,limit,damping,inertia):
        E.SubElement(parent,'joint',name=name,axis=axis,ref=str(rest),range=nums(limits),
                     damping=str(damping),armature=str(inertia))
        motors.append((name,limit))
    def rotation(b,axis,angle):
        b.set('axisangle',nums([*axis,angle]))
    X,Z=(1,0,0),(0,0,1)
    torso=body(root,'Spine',[0,.095,0])
    hinge(torso,'waist','0 0 1',0,[-.62,.62],205,8,.45)
    hinge(torso,'bend','1 0 0',0,[-.43,.75],255,26,.38)
    hull(torso,[0,.367,-.012],[.19,.162,.124])
    hull(torso,[0,.122,0],[.086,.112,.092])
    head=body(torso,'Head',[0,.684,.01])
    E.SubElement(head,'geom',type='sphere',size='.122',pos='0 .02 0')
    # A free object. The only things holding it up are the two palm welds.
    pole=body(world,'Pole',[0,H+.095+.429-DROP-PALM,-1.5-.004+REACH])
    E.SubElement(pole,'freejoint',name='polePose')
    E.SubElement(pole,'geom',type='capsule',size='.022',fromto='-1.928 0 0 1.928 0 0')
    eq=E.SubElement(doc,'equality')
    for sign,suffix in [(-1,'.R'),(1,'.L')]:
        # Compute shoulder splay, pitch and elbow flexion at the resting grips.
        a,b=.319,.287
        spread,pitch,elbow=arm_angles(sign,0)
        arm=body(torso,'Arm'+suffix,[.26*sign,.429,-.004])
        # Rz(spread) Rx(pitch). First axis converted to the child's reference frame.
        arm.set('quat',nums([np.cos(spread/2)*np.cos(pitch/2),np.cos(spread/2)*np.sin(pitch/2),
                             np.sin(spread/2)*np.sin(pitch/2),np.sin(spread/2)*np.cos(pitch/2)]))
        hinge(arm,'shoulder'+suffix,nums([0,np.sin(pitch),np.cos(pitch)]),spread,[-2.8,2.8],115,7,.13)
        hinge(arm,'swing'+suffix,'1 0 0',pitch,[-1.8,1.78],100,6,.12)
        E.SubElement(arm,'geom',type='capsule',fromto='0 -.015 0 0 -.285 0',size='.066')
        fore=body(arm,'Forearm'+suffix,[0,-a,0])
        rotation(fore,X,elbow)
        hinge(fore,'elbow'+suffix,'1 0 0',elbow,[-2.38,.04],76,4,.09)
        E.SubElement(fore,'geom',type='capsule',fromto='0 -.02 0 0 -.26 0',size='.058')
        hand=body(fore,'Wrist'+suffix,[0,-b,0],[0,-.058,0])
        # The fingers curl around a point 60 mm inside and 80 mm down the glove.
        # Free wrist rotation lets the arm change pose without breaking the grasp.
        u=pitch+elbow
        R=np.array([[np.cos(spread),-np.sin(spread)*np.cos(u),np.sin(spread)*np.sin(u)],
                    [np.sin(spread), np.cos(spread)*np.cos(u),-np.cos(spread)*np.sin(u)],
                    [0, np.sin(u), np.cos(u)]])
        axes=np.array([[0,sign*.6,sign*.8],[0,.8,-.6]])
        hand.set('xyaxes',nums((axes@R).flatten()))
        E.SubElement(hand,'joint',name='wrist'+suffix,type='ball',damping='.32',stiffness='1.8',armature='.004')
        hull(hand,[0,-.058,0],[.073,.081,.07])
        E.SubElement(hand,'site',name='palm'+suffix,pos=nums([-.06*sign,-.08,0]),size='.006')
        E.SubElement(pole,'site',name='handle'+suffix,pos=nums([sign*GRIP,0,0]),
                     xyaxes=nums(axes.flatten()),size='.006')
        E.SubElement(eq,'weld',name='grasp'+suffix,site1='palm'+suffix,site2='handle'+suffix,
                     torquescale='.12',solref='.004 1',solimp='.99 .999 .001')
    # Leg origins and bone lengths match the original millimetre skeleton. Each
    # segment inclines 45 mm towards the cable in the lateral direction.
    for sign,suffix in [(-1,'.R'),(1,'.L')]:
        a,b=np.sqrt(np.square([.432,.445])-.045**2)
        y,z=H-.013-.116,-sign*.226
        knee=np.arccos((y*y+z*z-a*a-b*b)/(2*a*b))
        hip=-np.arctan2(z,y)-np.arctan2(b*np.sin(knee),a+b*np.cos(knee))
        ankle=-hip-knee
        thigh=body(root,'Thigh'+suffix,[.128*sign,-.013,0],[-.022*sign,-.195,.006])
        rotation(thigh,X,hip)
        # Rz(abduction) Rx(flexion) Ry(axial rotation). The first axis is
        # expressed in the thigh's rotated reference frame.
        hinge(thigh,'abduct'+suffix,nums([0,np.sin(hip),np.cos(hip)]),0,
              [-1.50,.45] if sign<0 else [-.45,1.50],255,36,.64)
        hinge(thigh,'hip'+suffix,'1 0 0',hip,[-2.4,.9],330,38,.65)
        hinge(thigh,'twist'+suffix,'0 1 0',0,[-.9,.9],165,22,.38)
        E.SubElement(thigh,'geom',type='capsule',fromto=nums([0,0,0,-.045*sign,-a,0]),size='.078')
        shin=body(thigh,'Shin'+suffix,[-.045*sign,-a,0],[-.022*sign,-.206,.015])
        rotation(shin,X,knee)
        hinge(shin,'knee'+suffix,'1 0 0',knee,[.01,2.8],365,32,.48)
        E.SubElement(shin,'geom',type='capsule',fromto=nums([0,0,0,-.045*sign,-b,0]),size='.067')
        boot=body(shin,'Boot'+suffix,[-.045*sign,-b,0])
        rotation(boot,X,ankle)
        hinge(boot,'ankle'+suffix,'1 0 0',ankle,[-1.36,.91],225,18,.25)
        hinge(boot,'bank'+suffix,'0 0 1',0,[-.59,.59],155,17,.28)
        hull(boot,[0,-.06,.043],[.083,.056,.163])
        boot.find('geom').set('name','shoe'+suffix)
        E.SubElement(boot,'site',type='box',name='sole'+suffix,pos='0 -.102 .043',size='.113 .028 .185')
    # Avoid non-adjacent arm, leg, torso and rod interpenetration.
    for part in world.iter('body'):
        name=part.get('name').split('.')[0]
        for g in part.findall('geom'):
            if name in ('Head','Spine','Hips','Thigh','Shin','Boot'):
                g.set('contype','18')
            # Smooth forearm and palm shells can slide on the floor during push-off.
            if name in ('Forearm','Wrist'):
                g.set('priority','3')
                g.set('friction','.17 .005 .0001')
            if name in ('Forearm','Wrist','Pole'):
                g.set('conaffinity','17')
    actuators=E.SubElement(doc,'actuator')
    motors.sort(key=lambda motor:motor[0].startswith(('abduct','twist','bank')))
    for name,lim in motors:
        E.SubElement(actuators,'motor',name=name,joint=name,ctrllimited='true',ctrlrange=nums([-lim,lim]))
    sensors=E.SubElement(doc,'sensor')
    for side in ['R','L']:
        E.SubElement(sensors,'touch',name='load'+side,site='sole.'+side)
    E.indent(doc)
    return E.tostring(doc,encoding='unicode')

def design(m):
    # Linearize three roll coordinates about the line of no-slip contact.
    # This reduction is only used for gain design, never to constrain mj_step.
    d=mj.MjData(m)
    mj.mj_forward(m,d)
    M=np.zeros((m.nv,m.nv))
    mj.mj_fullM(m,d,M)
    # Compute the three admissible velocity fields (body roll, waist roll,
    # pole roll between the hands) including both arms and the free pole.
    def pose(y):
        roll,waist,tilt=y
        q=m.qpos0.copy()
        def rz(a):
            return np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]])
        def quat(a):
            return [np.cos(a/2),0,0,np.sin(a/2)]
        q[:3]=rz(roll)@[0,H,-1.5]
        q[3:7]=quat(roll)
        q[7]=waist
        shoulder=q[:3]+rz(roll)@[0,.095,0]
        center=shoulder+rz(roll+waist)@[0,.429-DROP,REACH-.004]
        a=roll+waist+tilt
        i=m.joint('polePose').qposadr[0]
        q[i:i+3]=center+rz(a)@[0,-PALM,0]
        q[i+3:i+7]=quat(a)
        for s,suffix in [(-1,'.R'),(1,'.L')]:
            i=m.joint('shoulder'+suffix).qposadr[0]
            q[i:i+3]=arm_angles(s,tilt)
        d.qpos[:]=q
        mj.mj_kinematics(m,d)
        for suffix in ['.R','.L']:
            i=m.joint('wrist'+suffix).qposadr[0]
            ref=d.body('Wrist'+suffix).xquat
            mj.mju_mulQuat(q[i:i+4],ref*[1,-1,-1,-1],np.array(quat(a)))
            # Include the mirrored grip orientation in the desired frame.
            mj.mju_mulQuat(q[i:i+4],q[i:i+4].copy(),m.site('handle'+suffix).quat)
        return q
    def tangent(y):
        jac=np.zeros((3,m.nv))
        for i,delta in enumerate(np.eye(3)*1e-5):
            mj.mj_differentiatePos(m,jac[i],2e-5,pose(y-delta),pose(y+delta))
        return jac.T
    J=tangent(np.zeros(3))
    I=J.T@M@J
    def gravity(y):
        jac=tangent(y)
        d.qpos[:]=pose(y)
        mj.mj_forward(m,d)
        return jac.T@(d.qfrc_bias-d.qfrc_passive)
    stiffness=np.stack([(gravity(x)-gravity(-x))/2e-5 for x in np.eye(3)*1e-5],axis=1)
    A=np.zeros((6,6)); A[:3,3:]=np.eye(3)
    A[3:,:3]=-np.linalg.solve(I,stiffness)
    A[3:,3:]=-np.linalg.solve(I,np.diag([0.,8.,4.]))
    B=np.zeros((6,2));B[3:,:]=np.linalg.solve(I,np.eye(3)[:,1:])
    # Bilinear discretization and discrete algebraic Riccati iteration.
    Ad=np.linalg.solve(np.eye(6)-DT*A/2,np.eye(6)+DT*A/2)
    Bd=np.linalg.solve(np.eye(6)-DT*A/2,B*DT)
    Q=np.diag(np.square([1200,390,220,55,30,15]))
    R=np.diag([1.,1.8])
    P=Q.copy()
    for _ in range(8000):
        K=np.linalg.solve(R+Bd.T@P@Bd,Bd.T@P@Ad)
        P2=Q+Ad.T@P@(Ad-Bd@K)
        if np.max(np.abs(P2-P))<1e-5:break
        P=(P2+P2.T)*.5
    return K

def with_projectiles(xml):
    doc=E.fromstring(xml)
    world=doc.find('worldbody')
    slots=[]
    for kind,r,mass,damping in [('banana',.029,.19,.94),('baseball',.037,.145,.48),
                                ('basketball',.12,.62,.35),('bowling',.108,5,.68)]:
        for i in range(3):
            name=f'{kind}{i}'
            b=E.SubElement(world,'body',name=name,pos=nums([80+len(slots),0,0]),gravcomp='1')
            E.SubElement(b,'freejoint',name=name)
            inertia=mass*(np.array([.00086,.0061,.0064]) if kind=='banana' else np.full(3,r*r*(.6667 if kind=='basketball' else .4)))
            E.SubElement(b,'inertial',mass=str(mass),pos='0 0 0',diaginertia=nums(inertia))
            params=dict(size=str(r),contype='4',conaffinity='7',priority='1',solref=f'.006 {damping}',friction='.66 .002 .0001')
            if kind=='banana':
                for a,z in [(-.127,-.046),(-.046,.046),(.046,.127)]:
                    E.SubElement(b,'geom',type='capsule',fromto=nums([a,3.8*a*a-.022,0,z,3.8*z*z-.022,0]),**params)
            else:
                E.SubElement(b,'geom',type='sphere',**params)
            slots.append(dict(kind=kind,name=name,radius=r,mass=mass))
    E.indent(doc)
    xml=E.tostring(doc,encoding='unicode')
    model=mj.MjModel.from_xml_string(xml)
    for s in slots:
        name=s['name']
        s.update(id=model.body(name).id,q=int(model.joint(name).qposadr[0]),v=int(model.joint(name).dofadr[0]))
    return xml,slots

def one_line(K):
    # Preserve the binary64 coefficients, including their original order and signs.
    data=base64.b64encode(K.astype('<f8').tobytes()).decode('ascii')
    height=str(H).removeprefix('0')
    return f"import math,struct,base64;play=lambda p,v,t,w:[-(a*x+b*p[7]+c*t+(d*(.7*v[5]-.3*v[0]/{height})+e*v[6]+f*w))for r in[2*math.atan2(p[6],p[3])]for x in[r-max(-.1,min(.1,p[0]+{height}*math.sin(r)))]for a,b,c,d,e,f in struct.iter_unpack('<6d',base64.b64decode('{data}'))]"

if __name__=='__main__':
    xml=make()
    m=mj.MjModel.from_xml_string(xml)
    K=design(m)
    (BASE/'play.py').write_text(one_line(K),encoding='ascii')
    xml,slots=with_projectiles(xml)
    names={m.body(i).name:i for i in range(1,m.nbody)}
    grips=[m.geom(n).id for n in ['wire','shoe.R','shoe.L']]
    (BASE/'balance.xml').write_text(xml,encoding='utf8')
    joints={}
    for i in range(m.nu):
        j=m.joint(m.actuator(i).name)
        q=int(j.qposadr[0])
        joints[j.name]=dict(u=i,q=q,v=int(j.dofadr[0]),rest=float(m.qpos0[q]))
    pole=dict(q=int(m.joint('polePose').qposadr[0]),mass=RIG['Pole'][0],drop=DROP,reach=REACH,span=2*GRIP,
              sites=[[m.site(k+s).id for k in ['palm','handle']] for s in ['.R','.L']])
    (BASE/'feedback.json').write_text(json.dumps({'floor':m.geom('ground').id,'groundY':float(m.geom('ground').pos[1]),'joints':joints,'slots':slots,'bodies':names,'grips':grips,'gain':K.tolist(),'height':H,'step':DT,'chest':m.body('Spine').id,'rod':m.body('Pole').id,'pole':pole,'mass':m.body_mass.sum()},indent=2))
    print(m.body_mass.sum(),'kg',m.nv,'degrees of freedom',K)
