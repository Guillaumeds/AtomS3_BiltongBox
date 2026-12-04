import numpy as np, math
def brentq(f,a,b,tol=1e-10):
    fa=f(a); fb=f(b)
    assert fa*fb<=0,(fa,fb)
    for _ in range(200):
        m=(a+b)/2; fm=f(m)
        if fa*fm<=0: b=m; fb=fm
        else: a=m; fa=fm
    return (a+b)/2
rho=1.18; cp=1007.; hfg=2.43e6
def pws(Tc):  # Vaisala eq 3, hPa
    T=Tc+273.15; th=1-T/647.096
    C=[-7.85951783,1.84408259,-11.7866497,22.6807411,-15.9618719,1.80122502]
    s=C[0]*th+C[1]*th**1.5+C[2]*th**3+C[3]*th**3.5+C[4]*th**4+C[5]*th**7.5
    return 220640*math.exp(647.096/T*s)
def AHs(Tc): return 2.16679*pws(Tc)*100/(Tc+273.15)   # g/m3, Vaisala eq 17
def AH(Tc,RH): return AHs(Tc)*RH/100
# ---------- fans: Cybenetics RS120 MAX measured PQ (CFM, mmAq)
CFM=1.699011; MM=9.80665
pq={20:[(0,.20),(2.27,.17),(4.41,.13),(6.77,.09),(8.93,.08),(11.08,.07),(13.23,.05),(15.41,-.01)],
100:[(0,3.84),(10.34,3.16),(19.82,2.50),(31.10,1.59),(42.41,1.72),(51.01,1.41),(62.39,.81),(74.01,-.01)],
50:[(0,.99),(5.08,.82),(10.29,.63),(15.27,.45),(20.56,.45),(25.74,.35),(30.98,.23),(36.09,0)],
70:[(0,1.90),(6.95,1.55),(13.57,1.27),(20.89,.86),(28.44,.85),(35.96,.72),(42.66,.48),(50.42,.01)]}
rpm={20:426,30:615,40:822,50:1007,60:1217,70:1410,80:1610,90:1810,100:2004}
# reference curve: 100% curve, monotone-envelope, in SI
Q100=np.array([q for q,p in pq[100]])*CFM; P100=np.array([max(p,0) for q,p in pq[100]])*MM
P100=np.minimum.accumulate(P100)   # remove the stall-dip bump
def fan120_P(Q,pct):
    r=rpm[pct]/2004.
    return np.interp(Q/r,Q100,P100)*r**2     # affinity: Q~N, P~N^2 (valid for the curve)
def fan120_Qmax(pct): return Q100[-1]*rpm[pct]/2004.
# fan1 (40 mm) : ASSUMED  Qmax 9 m3/h, Pmax 35 Pa at 100%
def fan40_P(Q,pct,Qm=9.,Pm=35.):
    r=pct/100.; x=Q/(Qm*r); return Pm*r**2*max(0,1-x*x)
Ah=math.pi/4*0.12**2; A40=math.pi/4*0.04**2
def dp_or(Q,CdA): return 0.5*rho*(Q/3600/CdA)**2
def solve(p120=None,p40=None,Cd=0.62,leak=1e-3,Kx=0,idle_open=0.5,Pm40=35,Qm40=9):
    CdAf=Cd*2*Ah+Cd*leak; CdAb=Cd*2*Ah
    def Qin(p): return 3600*math.sqrt(p/(0.5*rho*(1/CdAf**2+1/CdAb**2+Kx/(Cd*2*Ah)**2)))
    def Q2(p,i=3):
        if p120 is None: return -3600*idle_open*Cd*3*Ah*math.sqrt(2*p/rho)/3600*3600/3600*3600/3600 if False else -3600*idle_open*Cd*3*Ah*math.sqrt(2*p/rho)
        # per fan: Pfan(Q)=p+dp_or(Q,Cd Ah); solve Q
        f=lambda q: fan120_P(q,p120)-p-dp_or(q,Cd*Ah)
        if f(0)<=0: return 0.  # (no backflow modelled except noted)
        return 3*brentq(f,0,fan120_Qmax(p120)*1.05)
    def Q1(p):
        if p40 is None: return 0.
        f=lambda q: fan40_P(q,p40,Qm40,Pm40)-p-dp_or(q,Cd*A40)
        if f(0)<=0: return 0.
        return brentq(f,0,Qm40*2)
    g=lambda p: Qin(p)-Q2(p)-Q1(p)
    p=brentq(g,1e-6,200)
    return dict(p=p,Q=Qin(p),Q2=Q2(p),Q1=Q1(p))
if __name__=="__main__":
    print("Hole Ah=%.5f m2, A40=%.6f"%(Ah,A40))
    print("check affinity vs measured: 50%% Qmax %.1f vs 36.09 CFM; Pmax %.2f vs 0.99mmAq"%(fan120_Qmax(50)/CFM,fan120_P(0,50)/MM))
    print("pct rpm | fan2 only Q m3/h (p Pa) | fan1100 only | both | fan2+fan1 gain")
    for pc in [20,30,40,50,60,70,80,90,100]:
        a=solve(p120=pc); b=solve(p40=100,p120=None); c=solve(p120=pc,p40=100)
        print(pc,rpm[pc],"%.1f (%.2f Pa) chamber flow; free-air 3 fans=%.0f"%(a['Q'],a['p'],3*fan120_Qmax(pc)),"| fan1 only chamber %.1f, backflow via idle fans %.1f"%(b['Q'],-b['Q2']),"| both %.1f (fan1 %.1f) p=%.2f"%(c['Q'],c['Q1'],c['p']),"| gain %.1f%%"%(100*c['Q1']/a['Q']))
    print("sens Cd / leak at 50%")
    for Cd in [.6,.7,.8]:
        for lk in [0,1e-3,3e-3]:
            print(Cd,lk,"%.1f"%solve(p120=50,Cd=Cd,leak=lk)['Q'])
