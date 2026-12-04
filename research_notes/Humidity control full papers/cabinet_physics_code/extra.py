import math
from model import *
print("net gain fan1 (assumed curve) on top of fan2 and Q table")
print("PWM rpm Q_f2only Q_f1+f2 netgain% Q_f2(Cd.7) f1only_chamber")
for pc in [20,30,40,50,60,70,80,90,100]:
    a=solve(p120=pc);c=solve(p120=pc,p40=100);d=solve(p120=pc,Cd=.7)
    print(pc,rpm[pc],"%.0f %.0f %.1f%% %.0f"%(a['Q'],c['Q'],100*(c['Q']/a['Q']-1),d['Q']))
# fan1 slower settings
for p40 in (30,50,100):
    print("fan1 only pct",p40,"chamber %.1f total fan1 %.1f"%(solve(p40=p40,p120=None)['Q'],solve(p40=p40,p120=None)['Q1']))
# fan1 only with idle fan2 sealed (no backflow)
Cd=.62
for p40 in (100,):
    f=lambda Q: fan40_P(Q,p40)-dp_or(Q,Cd*A40)-0.5*rho*(Q/3600)**2*(1/(Cd*2*Ah+Cd*1e-3)**2+1/(Cd*2*Ah)**2)
    print("fan1 alone, 120s sealed:",brentq(f,0,9))
# air speed & Re and h at meat
nu=1.6e-5;al=2.25e-5;D=2.5e-5;Le=al/D
Afl=0.76*0.34
print("\nQ  u_sup(cm/s)  Re(d=.03)  Nu_forced(Hilpert)  h_f  h_nat(dT3,L.2) h_mixed  hm(mm/s)  Esurf(g/h, 2kg, 15C/70%, T_m 14C,aw.95)")
for Q in (36,45,60,90,120,170,250):
    u=Q/3600/Afl; Re=u*0.03/nu
    Nuf=0.683*Re**0.466*0.71**(1/3) if Re>40 else 0.911*Re**0.385*0.71**(1/3)
    hf=Nuf*0.0263/0.03
    Ra=9.81/300*3*0.2**3/(nu*al); Nun=(0.825+0.387*Ra**(1/6)/(1+(0.492/.71)**(9/16))**(8/27))**2; hn=Nun*0.0263/0.2
    hmix=(hf**3+hn**3)**(1/3)
    hm=hmix/(rho*cp*Le**(2/3))
    E=hm*0.24*(AHs(14)*.95-AH(15,70))*3600/1000
    print(Q,"%.1f %.0f %.1f %.2f %.2f %.2f %.2f %.1f"%(u*100,Re,Nuf,hf,hn,hmix,hm*1000,E))
# internal diffusion
for D in (4.6e-10,9e-10,13.7e-10):
    L=0.0125; print("Deff %.1e  tau=L^2/(pi^2 D)=%.1f h ; Bi_m(hm 2.5e-3)=%.0f"%(D,L*L/(math.pi**2*D)/3600,2.5e-3*L/D))
print("Arrhenius factor 10K @Ea 41/59 kJ/mol:",[round(math.exp(Ea/8.314*(1/298.15-1/308.15)),2) for Ea in (41e3,59e3)])
# SHT41 dRH/dT
for T in (15,20,25,30): print("T",T,"dlnAHs/dT %%/K = %.2f ; %%RH per K at 60%%: %.2f"%((AHs(T+.5)-AHs(T-.5))/AHs(T)*100,(AHs(T+.5)-AHs(T-.5))/AHs(T)*60))
# time constants
print("wall slab tau (4L^2/pi^2 alpha) s",4*.018**2/(math.pi**2*1.5e-7))
# stratification Ar
for Q,P in ((36,40),(45,40),(90,60),(170,60),(250,100)):
    u=Q/3600/Afl; dTv=P/(rho*cp*Q/3600); Ar=9.81/300*dTv*0.68/u**2
    print("Q",Q,"P",P,"dT_vent %.2f u %.3f Ar %.2f"%(dTv,u,Ar))
print("plume w* at 120W/0.258 m2, H=.34: %.3f ; at 40W %.3f"%((9.81/300*(120/.258)/(rho*cp)*.34)**(1/3),(9.81/300*(40/.258)/(rho*cp)*.34)**(1/3)))
