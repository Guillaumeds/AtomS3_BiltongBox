import math, numpy as np
from model import *
# ---- air props at ~300 K
nu=1.6e-5; al=2.25e-5; kair=0.0263; Pr=0.71; beta=1/300.; g=9.81
def cc(L,dT):  # Churchill-Chu vertical plate h (W/m2K)
    Ra=g*beta*abs(dT)*L**3/(nu*al)
    Nu=(0.825+0.387*Ra**(1/6)/(1+(0.492/Pr)**(9/16))**(8/27))**2
    return Nu*kair/L,Ra,Nu
for L,dT in [(0.68,3),(0.68,8),(0.68,12),(0.34,3)]:
    print("CC L=%.2f dT=%g  h=%.2f Ra=%.2e Nu=%.1f"%((L,dT)+cc(L,dT)))
# areas
Aglass=0.45; Aframe=0.07; Awood=0.517-Aglass-Aframe+0  # front glass
Awood=0.517+2*0.68*0.34+0.76*0.34*2   # back+sides+top+bottom
tw=0.018; kw=0.12; Rw=tw/kw
Rsi,Rse=0.13,0.04
Uw=1/(Rsi+Rw+Rse); Ug=1/(Rsi+Rse)
UA=Awood*Uw+Aglass*Ug+Aframe*Uw
print("Awood=%.3f Rw=%.3f Uw=%.2f Ug=%.2f UA=%.2f W/K (glass share %.0f%%)"%(Awood,Rw,Uw,Ug,UA,100*Aglass*Ug/UA))
for lo,hi in [("kw 0.10",0.10),("kw 0.14",0.14)]:
    Rw2=tw/hi; print(lo,Awood/(Rsi+Rw2+Rse)+Aglass*Ug+Aframe/(Rsi+Rw2+Rse))
# temperature rise vs Q and duty (dry, no evaporation)
print("\nDT_rise (K) = P/(UA+rho cp Q/3600): rows Q, cols duty 0.25,0.5,1")
for Q in [20,40,60,100,170,250]:
    print(Q,["%.1f"%(120*d/(UA+rho*cp*Q/3600)) for d in (.25,.5,1)], "vent conductance %.1f W/K"%(rho*cp*Q/3600))
# combined
amb=[(10,80),(15,70),(20,60),(25,50),(25,80)]
Qs=[15,20,30,45,60,90,120,170,250]
def req(Ta,RHa,Q,E,RHt):
    ahin=AH(Ta,RHa)+E/Q            # g/m3 ; E g/h, Q m3/h
    ah_sat_needed=ahin/(RHt/100)
    # RH at ambient temp
    rh0=ahin/AHs(Ta)*100
    if rh0<RHt: return None,'dry',rh0
    T=brentq(lambda t:AHs(t)-ah_sat_needed,Ta,Ta+60)
    P=(UA+rho*cp*Q/3600)*(T-Ta)+E/3600*1e-3*hfg
    return T,P,rh0
for RHt in (60,65):
  print("\n===== target RH",RHt)
  for Ta,RHa in amb:
    for E in (5,15,30):
        row=[]
        for Q in Qs:
            T,P,_=req(Ta,RHa,Q,E,RHt)
            if T is None: row.append("dry(%.0f%%)"%_)
            else: row.append("%.1f/%.0fW%s"%(T,P,"!" if P>120 else ""))
        print("Ta%d/%d E%d: "%(Ta,RHa,E)," ".join(row))
print("Qs",Qs)
# optimum
print("\nQ minimising P (and T_inf) ")
for RHt in (60,65):
  for Ta,RHa in amb:
    for E in (5,15,30):
        best=None
        for Q in np.arange(5,400,1.0):
            T,P,_=req(Ta,RHa,Q,E,RHt)
            if T is None: continue
            if best is None or P<best[1]: best=(Q,P,T)
        Tinf=brentq(lambda t:AHs(t)-AH(Ta,RHa)/(RHt/100),Ta-30,Ta+60)
        # smallest Q where P<=120
        feas=[Q for Q in np.arange(5,400,1.0) if (lambda r:r[0] is not None and r[1]<=120)(req(Ta,RHa,Q,E,RHt))]
        print(RHt,Ta,RHa,E,"Qopt=%s Pmin=%s Tatopt=%s | Tinf=%.1f | feasible Q range %s"%(("%.0f"%best[0],"%.0f"%best[1],"%.1f"%best[2]) if best else ("-",)*3,"",'',Tinf,("%.0f-%.0f"%(feas[0],feas[-1]) if feas else "none")))
