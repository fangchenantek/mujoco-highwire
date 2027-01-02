"""Generate joint references for short two-foot shifts on the cable."""
import numpy as np
import mujoco as mj
from scipy.optimize import least_squares

def shift(m,q0,u0,delta,span=1.55,lift=.021,depth=.045):
    d=mj.MjData(m)
    d.qpos[:]=q0
    mj.mj_forward(m,d)
    feet=[d.site('sole.'+s) for s in ['L','R']]
    rest=np.stack([f.xpos.copy() for f in feet])
    R=np.stack([f.xmat.copy() for f in feet])
    T=round(2*span/.04)
    def ease(v):
        v=np.clip(v,0,1)
        return v*v*v*(10-15*v+6*v*v)
    def pose(t):
        goal=rest.copy()
        dz=0.
        h=0.
        airborne=None
        for i in [0,1]:
            j=i if delta>0 else 1-i
            u=t-i
            weight=ease(u/.38)-ease((u-.62)/.38)
            h-=depth*weight
            stride=ease((u-.37)/.26)
            goal[j,2]+=delta*stride
            goal[j,1]+=lift*np.sin(np.pi*stride)**2
            if goal[j,1]>rest[j,1]+.00005:airborne=j
            dz+=.5*delta*ease(u)
            dz+=(-.151 if j==0 else .084)*weight
        d.qpos[1]=q0[1]+h
        d.qpos[2]=q0[2]+dz
        d.qpos[37]=q0[37]+h
        d.qpos[38]=q0[38]+dz
        def residual(q):
            d.qpos[7:19]=q
            mj.mj_fwdPosition(m,d)
            return np.concatenate([np.r_[f.xpos-goal[i],.2*(f.xmat-R[i])] for i,f in enumerate(feet)])
        ik=least_squares(residual,d.qpos[7:19],gtol=1e-9,max_nfev=14)
        residual(ik.x)
        return d.qpos.copy(),airborne
    qs,air=zip(*(pose(t) for t in np.linspace(0,2,T+1)))
    dt=2*span/T
    vs=np.gradient(qs,dt,axis=0)[:,np.r_[0:3,3:6,7:36,36:42]]
    acc=np.gradient(vs,dt,axis=0)
    out=[]
    for q,v,a,j in zip(qs,vs,acc,air):
        d.qpos[:]=q
        d.qvel[:]=v
        mj.mj_forward(m,d)
        d.qacc[:]=a
        u=np.zeros(41)
        mj.mj_rne(m,d,1,u)
        # Ground resultant and pitch moment required by the floating system.
        # Project the desired centre of pressure to the supporting shoe(s).
        force=u[:3]+u[35:38]
        tau=d.xmat[1].reshape(3,3)@u[3:6]+np.cross(q[36:39]-q[:3],u[35:38])
        z=q[2]-(tau[0]+q[1]*force[2])/force[1]
        toe,heel=feet[0].xpos[2],feet[1].xpos[2]
        w=np.clip((z-heel)/(toe-heel),0,1)
        if j is not None:w=float(j)
        torque=u0.copy()
        torque[:12]=u[6:18]
        for i,share in enumerate([w,1-w]):
            jac=np.zeros((3,41))
            p=feet[i].xpos.copy()
            p[1]=0
            p[2]+=np.clip(z-(w*toe+(1-w)*heel),-.077,.077)
            mj.mj_jac(m,d,jac,None,p,[7,13][i])
            torque[:12]-=share*force@jac[:,6:18]
        out.append((q,v,torque))
    return out
