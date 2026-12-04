import math, numpy as np
from model import *
from comb import UA   # prints again; ignore
V=0.1757+0.0103*0   # chamber air volume
Ta,RHa=15.,70.
Cair=rho*cp*V
Cw=14.4e3*1.496; Gwi=1.496/(0.13+0.075); Gwo=1.496/(0.075+0.04)
Cg=8.4e3*0.45;  Ggi=0.45/0.13; Ggo=0.45/0.04
Gf=0.07/0.32+0.0   # frame small, lump to wall out
Ct=1300.; Gt=8.0
Cm=7000.; Gm=1.8; Am=0.24; hm=2.7e-3; aw=0.95
def rhos(T): return AHs(T)/1000.   # kg/m3
def sim(P_of_t,Q_of_t,tend,T0=None,mode='surf',dt=1.0,y0=None):
    # state: Tair,Tt,Tw,Tg,Tm, w(kg/m3)
    if y0 is None:
        y=np.array([Ta,Ta,Ta,Ta,Ta,AH(Ta,RHa)/1000.])
    else: y=np.array(y0,float)
    out=[]; t=0
    while t<=tend:
        T,Tt,Tw,Tg,Tm,w=y; P=P_of_t(t); Q=Q_of_t(t)/3600.
        if mode=='surf': E=hm*Am*max(0,rhos(Tm)*aw-w)
        else: E=E0*math.exp(5.0e4/8.314*(1/(Ta+273.15+5)-1/(Tm+273.15)))  # diffusion-limited, indep of RH
        dT=(Gt*(Tt-T)+(Gwi+0)*(Tw-T)+Ggi*(Tg-T)+Gm*(Tm-T)+rho*cp*Q*(Ta-T))/Cair
        dTt=(P-Gt*(Tt-T))/Ct
        dTw=(Gwi*(T-Tw)+Gwo*(Ta-Tw))/Cw
        dTg=(Ggi*(T-Tg)+Ggo*(Ta-Tg))/Cg
        dTm=(Gm*(T-Tm)-E*hfg)/Cm
        dw=(Q*(AH(Ta,RHa)/1000-w)+E)/V
        y=y+dt*np.array([dT,dTt,dTw,dTg,dTm,dw]); t+=dt
        if int(t)%30==0: out.append((t,T,Tt,Tm,w/rhos(T)*100,E*3.6e6,Tg))
    return np.array(out),y
E0=15.0e-3/3600
# steady start: heater 40 W, Q=45, run 40 h
base,y=sim(lambda t:40,lambda t:45,40*3600,dt=2.0)
print("steady @40W,Q=45: T=%.2f Ttray=%.1f Tmeat=%.2f RH=%.1f E=%.1f g/h  Tglass=%.2f"%(base[-1][1],base[-1][2],base[-1][3],base[-1][4],base[-1][5],base[-1][6]))
def rep(o,t0,label):
    print(label)
    for dt_ in (30,120,300,600,1200,3600,4*3600,12*3600):
        i=min(range(len(o)),key=lambda k:abs(o[k][0]-(t0+dt_)))
        print("  t+%5ds: T=%.2f Tmeat=%.2f RH=%.1f E=%.1f"%(dt_,o[i][1],o[i][3],o[i][4],o[i][5]))
t0=0
for lab,PF,QF in [("HEATER STEP 40->80 W (Q=45)",lambda t:80,lambda t:45),("FAN STEP Q 45->90 (40 W)",lambda t:40,lambda t:90),("FAN STEP Q 45->90 with heater 40W, T-compensation n/a")][:2]:
    o,_=sim(PF,QF,12*3600+1,y0=y,dt=2.0)
    print("start RH=%.1f"%base[-1][4]); rep(o,0,lab)
# 63% time of T and of RH early response
o,_=sim(lambda t:80,lambda t:45,5*3600,y0=y,dt=1.0)
T0=base[-1][1]; Tf=o[-1][1]
tau=[r[0] for r in o if r[1]-T0>=0.632*(max(o[:,1])-T0)][0]; print("heater step air T tau63 ~%.0f s, dT(final 5h)=%.2f"%(tau,Tf-T0))
# diffusion-limited meat variant
E0=base[-1][5]/3.6e6
b2,y2=sim(lambda t:40,lambda t:45,40*3600,dt=2.0,mode='diff')
print("diff-limited steady: T=%.2f RH=%.1f E=%.1f"%(b2[-1][1],b2[-1][4],b2[-1][5]))
o,_=sim(lambda t:80,lambda t:45,12*3600+1,y0=y2,dt=2.0,mode='diff'); print("start RH=%.1f"%b2[-1][4]); rep(o,0,"HEATER STEP diff-limited")
o,_=sim(lambda t:40,lambda t:90,12*3600+1,y0=y2,dt=2.0,mode='diff'); rep(o,0,"FAN STEP diff-limited")
# time constants
print("tau_air V/Q: ",{Q:round(V/Q*3600/60,1) for Q in (36,45,90,170)} ,"min")
