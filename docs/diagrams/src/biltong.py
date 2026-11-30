import sys; sys.path.insert(0,sys.argv[1])
from lib import SVG,C,render
W,H=1900,1990
s=SVG(W,H)
s.text(30,40,'BILTONG BOX — wiring diagram (no soldering: plugs, screw terminals, WAGO lever connectors)',24,weight='bold')
s.text(30,66,'Grey thick lines = plug-in cables. Thin coloured lines = single wires. Orange boxes W# = WAGO 221 lever connectors from your Amazon pack (strip 11 mm; thin wires: strip 22 mm and fold back).',14,color='#444')

# ---------------- PANEL 1
s.panel(20,100,1860,640,'1 · POWER + FANS')
s.box(40,140,150,50,'230 V mains','',fill='#fde7d9')
s.wire([(115,190),(115,220)],C['mains_l'],width=4)
s.box(40,220,200,110,'FAN PSU 12 V','(own, 1.42 A)\n⚠ use ≥ 2.5 A — note 1',fill='#ffe9e9')
s.wago(300,210,'W1  12V+','221-415'); s.wago(300,300,'W2  0 V','221-415')
s.wire([(240,250),(300,227)],C['v12'],label='+12V',lpos=(250,236))
s.wire([(240,305),(300,317)],C['gnd'],label='0V',lpos=(255,326))
s.box(470,130,210,74,'DFR0884','12 V → 5 V USB converter',fill='#eef7ee')
s.wire([(386,222),(440,222),(440,160),(470,160)],C['v12'])
s.wire([(386,312),(452,312),(452,180),(470,180)],C['gnd'])
s.cable([(680,167),(720,167),(720,425),(760,425)],'USB-A → USB-C cable',(560,250))
s.box(760,400,260,80,'AtomS3-Lite #2','USB-C power ◄ (left)',fill='#e8f0ff')
s.box(760,480,260,150,'A130 Port ABC base','(Atom plugs in on top)',fill='#dfe8ff')
for i,(nm,col,y) in enumerate([('Port A','#c62828',530),('Port B','#333',570),('Port C','#1565c0',610)]):
    s.add(f'<rect x="1010" y="{y-12}" width="24" height="24" rx="3" fill="{col}"/>'); s.text(1000,y+5,nm,13,'end','bold')
# grove pigtails out of ports
for y in (530,570,610): s.cable([(1034,y),(1066,y)])
s.text(780,656,'Port wire allocation: see table at the bottom.',12,color='#333',italic=True)
# fan pigtails + fans
s.box(1500,240,170,116,'Fan pigtail 1','',fill='#f2f2f2',size=14)
s.box(1700,250,180,96,'RS120 #1 ⇒ #2','daisy-chained',fill='#e6f4ea')
s.cable([(1670,298),(1700,298)])
s.box(1500,440,170,116,'Fan pigtail 2','',fill='#f2f2f2',size=14)
s.box(1700,450,180,96,'RS120 #3 ⇒ 40 mm','40 mm plugs into #3',fill='#e6f4ea')
s.cable([(1670,498),(1700,498)])
pin=lambda y0:{'12':y0+40,'gnd':y0+58,'tach':y0+76,'pwm':y0+94}
p1,p2=pin(240),pin(440)
for p in (p1,p2):
    for k,lab in (('12','pin 2 +12V'),('gnd','pin 1 GND'),('tach','pin 3 TACH'),('pwm','pin 4 PWM')):
        s.text(1508,p[k]+4,lab,11,color='#333')
# power to pigtails
s.wire([(386,218),(1418,218),(1418,p1['12']),(1430,p1['12'])],C['v12'])
s.wire([(1430,p1['12']),(1500,p1['12'])],C['v12'])
s.wire([(386,226),(1410,226),(1410,p2['12']),(1500,p2['12'])],C['v12'],label='12V+ to both pigtails',lpos=(1100,214))
s.wire([(386,308),(1402,308),(1402,p1['gnd']),(1500,p1['gnd'])],C['gnd'])
s.wire([(386,316),(1394,316),(1394,p2['gnd']),(1500,p2['gnd'])],C['gnd'],label='0 V to both pigtails',lpos=(1100,334))
# Port B black -> W2
s.wire([(1066,574),(1090,574),(1090,700),(280,700),(280,325),(300,325)],C['gnd'],label='Port B black → W2 (ONLY link Atom 0 V ↔ fan 0 V — required)',lpos=(300,694))
# PWM ch1: G7
s.wago(1140,370,'W6','221-412'); s.diode(1236,387); s.wago(1300,370,'W7','221-412')
s.wire([(1066,566),(1112,566),(1112,387),(1140,387)],C['sig'],label='G7 PWM',lpos=(1040,470))
s.wire([(1226,387),(1236,387)],C['sig']); s.wire([(1282,387),(1300,387)],C['sig'])
s.wire([(1386,387),(1450,387),(1450,p1['pwm']),(1500,p1['pwm'])],C['sig'])
# TACH ch1: G8
s.wago(1300,420,'W8','221-412')
s.wire([(1066,578),(1124,578),(1124,437),(1300,437)],C['tach'],label='G8 TACH',lpos=(1170,432))
s.wire([(1386,437),(1462,437),(1462,p1['tach']),(1500,p1['tach'])],C['tach'])
# PWM ch2: G5
s.wago(1140,590,'W9','221-412'); s.diode(1236,607); s.wago(1300,590,'W10','221-412')
s.wire([(1066,606),(1140,607)],C['sig'],label='G5 PWM',lpos=(1030,650))
s.wire([(1226,607),(1236,607)],C['sig']); s.wire([(1282,607),(1300,607)],C['sig'])
s.wire([(1386,607),(1474,607),(1474,p2['pwm']),(1500,p2['pwm'])],C['sig'])
# TACH ch2: G39
s.wago(1300,640,'W11','221-412')
s.wire([(1066,526),(1100,526),(1100,657),(1300,657)],C['tach'],label='G39 TACH',lpos=(1160,672))
s.wire([(1386,657),(1486,657),(1486,p2['tach']),(1500,p2['tach'])],C['tach'])
s.text(1240,362,'diode stripe toward ESP32',11,'middle',color='#444',italic=True)
s.text(1585,575,'pigtail = 4-pin fan extension cable, cut;\nkeep the end the fan plugs into',11,'middle',color='#444',italic=True)
s.wago(470,555,'W5  5V park','221-415',w=130)
s.text(330,606,'Port A, B, C red + 4528 short red stub (all the same 5 V).\nConnect NOTHING else. Port A black, Port C black,\nPort C white (G6): one 221-412 each as an end cap.',12,color='#a35a00')

# ---------------- PANEL 2
y0=790
s.panel(20,y0,1860,420,'2 · SENSORS + RELAYS (I2C — plug-in except one cut wire)')
s.box(50,y0+40,240,66,'AtomS3-Lite #2','own Grove: G2 SDA, G1 SCL',fill='#e8f0ff')
s.box(50,y0+106,240,64,'A130 base','Port A yellow = G38',fill='#dfe8ff')
s.box(400,y0+40,170,80,'Grove HUB','U006 (passive)',fill='#f3e8ff')
s.cable([(290,y0+70),(400,y0+70)],'Grove cable (HUB\'s)',(296,y0+60))
s.box(700,y0+36,300,90,'4Relay Unit U097','I2C 0x26 · relays → Panel 3',fill='#fff0f0')
s.cable([(570,y0+70),(700,y0+70)],"Grove (relay's)",(584,y0+60))
s.box(1060,y0+170,240,110,'PCA9548 mux','I2C 0x70\nVlogic switch = 3V',fill='#f3e8ff')
s.cable([(480,y0+120),(480,y0+225),(1060,y0+225)],'Adafruit 4528 Grove → QT (its RED wire is cut)',(560,y0+215))
s.wago(700,y0+300,'W3  3.3 V','221-412',w=110)
s.wire([(290,y0+140),(340,y0+140),(340,y0+317),(700,y0+317)],C['v33'],label='Port A yellow G38 (driven HIGH = 3.3 V)',lpos=(360,y0+336))
s.wire([(810,y0+317),(860,y0+317),(860,y0+232)],C['v33'],label='4528 red, mux side',lpos=(868,y0+290))
s.text(510,y0+266,'4528 red, Grove side (short stub) → W5',12,color=C['v5'],weight='bold')
sens=[('SHT41 #1','PRT-17257 500 mm',y0+40),('SHT41 #2','PRT-17257 500 mm',y0+120),('SHT41 #3','Adafruit 5385 400 mm',y0+200)]
for i,(nm,cab,y) in enumerate(sens):
    s.box(1560,y,150,60,nm,'0x44',fill='#e6f4ea')
    s.cable([(1300,y0+190+i*22),(1380,y0+190+i*22),(1380,y+30),(1560,y+30)],f'port {i} · {cab}',(1392,y+24))
s.box(1450,y0+300,130,60,'Qwiic Adapter','DEV-14495',fill='#f2f2f2',size=13)
s.box(1710,y0+300,150,60,'SHT41 #4','0x44 · far',fill='#e6f4ea')
s.cable([(1300,y0+258),(1340,y0+258),(1340,y0+330),(1450,y0+330)],'port 3 · PRT-17257 500 mm',(1310,y0+352))
s.cable([(1580,y0+330),(1710,y0+330)],'PRT-17257 500 mm',(1588,y0+320))
s.text(1180,y0+392,'Far run = 2 × 500 mm = 1.0 m. Use only ONE connector on each SHT41 (never chain two).',12,color='#333')

# ---------------- PANEL 3
y0=1250
s.panel(20,y0,1860,300,'3 · HEATER (230 V side — wiring checked by a competent person)')
s.box(40,y0+50,150,60,'230 V mains','L · N · PE',fill='#fde7d9')
s.box(330,y0+40,210,90,'4Relay — relay 1','COM ↔ NO\n(find pairs by continuity)',fill='#fff0f0',size=14)
s.add(f'<rect x="610" y="{y0+50}" width="150" height="66" rx="8" fill="#fffbe6" stroke="#b58900" stroke-width="2" stroke-dasharray="6 4"/>')
s.text(685,y0+72,'NTC 5 Ω',14,'middle','bold'); s.text(685,y0+90,'only if PSU inrush',11,'middle'); s.text(685,y0+104,'> 16 A (note 3)',11,'middle')
s.box(830,y0+40,210,100,'HEATER PSU 12 V','10 A (own)',fill='#ffe9e9')
s.wire([(190,y0+70),(330,y0+70)],C['mains_l'],width=4,label='L',lpos=(250,y0+62))
s.wire([(540,y0+70),(610,y0+70)],C['mains_l'],width=4)
s.wire([(760,y0+70),(830,y0+70)],C['mains_l'],width=4,label='L',lpos=(786,y0+62))
s.wire([(190,y0+92),(300,y0+92),(300,y0+170),(800,y0+170),(800,y0+100),(830,y0+100)],C['mains_n'],width=4,label='N (direct)',lpos=(420,y0+164))
s.wire([(190,y0+104),(290,y0+104),(290,y0+190),(812,y0+190),(812,y0+124),(830,y0+124)],C['pe'],width=4,label='PE earth (direct)',lpos=(420,y0+206))
s.box(1110,y0+40,120,60,'15 A fuse','blade, inline',fill='#fff',size=14)
s.box(1300,y0+40,220,70,'Thermal cut-off','≥ 15 A, ~70 °C, N/C\nmounted AT the pads',fill='#fff',size=14)
s.box(1600,y0+40,240,90,'HEATER PADS 12 V','≈ 10 A total',fill='#ffd6d6')
s.wire([(1040,y0+70),(1110,y0+70)],C['v12'],width=5,label='+12V',lpos=(1050,y0+62))
s.wire([(1230,y0+70),(1300,y0+70)],C['v12'],width=5)
s.wire([(1520,y0+70),(1600,y0+70)],C['v12'],width=5)
s.wire([(1040,y0+124),(1080,y0+124),(1080,y0+230),(1720,y0+230),(1720,y0+130)],C['gnd'],width=5,label='0 V → pads −   (heater wiring ≥ 1.5 mm², 2.5 mm² better)',lpos=(1120,y0+224))
s.text(40,y0+270,'Mains wires go straight into the relay and PSU screw terminals; if a mains join is needed use a 3-way WAGO 221 (450 V / 32 A). Heater PSU 0 V is NOT connected to the Atom or fan 0 V.',12,color='#333')

# ---------------- LEGEND + NOTES
y0=1590
s.panel(20,y0,1860,380,'LEGEND, WAGO LIST, PORT TABLE AND NOTES')
lg=[('12 V +',C['v12']),('0 V / GND',C['gnd']),('5 V',C['v5']),('3.3 V (from G38)',C['v33']),('PWM signal',C['sig']),('Tach signal',C['tach']),('Mains L',C['mains_l']),('Mains N',C['mains_n']),('Earth PE',C['pe'])]
for i,(n,c) in enumerate(lg):
    x=40+(i%3)*190; y=y0+40+(i//3)*28
    s.add(f'<line x1="{x}" y1="{y}" x2="{x+40}" y2="{y}" stroke="{c}" stroke-width="5"/>'); s.text(x+48,y+5,n,13)
s.cable([(40,y0+130),(80,y0+130)]); s.text(88,y0+135,'plug-in cable (Grove / Qwiic / USB)',13)
s.text(40,y0+170,'WAGO list (Amazon pack: 20× 2-way, 15× 3-way, 5× 5-way)',14,weight='bold')
s.text(40,y0+192,'5-way: W1 (fan PSU +12V, DFR0884 red, pigtail 1+2 +12V) · W2 (fan PSU 0V, DFR0884 black,\n    pigtail 1+2 GND, Port B black) · W5 (4 parked 5 V reds)\n2-way: W3 (G38 + 4528 mux red), W6/W7 + W9/W10 (diode legs), W8, W11 (tach), 3 end caps\n3-way: spare, for any mains join. All slots of one WAGO are joined: one WAGO per joint.',12)
s.text(650,y0+40,'NOTES',14,weight='bold')
s.text(650,y0+250,'PORT TABLE (each port = one A034-C Grove cable cut in half)',14,weight='bold')
s.text(650,y0+272,'Port A (red socket):   yellow G38 → W3 (3.3 V feed)  ·  white G39 → W11 (tach ch 2)  ·  red 5 V → W5  ·  black → cap\nPort B (black socket): yellow G7 → W6 (PWM ch 1)     ·  white G8 → W8 (tach ch 1)    ·  red 5 V → W5  ·  black → W2 (common 0 V)\nPort C (blue socket):  yellow G5 → W9 (PWM ch 2)     ·  white G6 → cap (spare)    ·  red 5 V → W5  ·  black → cap\nAtom own Grove (bottom end): plug-in cable to the HUB (I2C: G2 SDA, G1 SCL)',13)
s.text(650,y0+62,'1. FAN SUPPLY TOO SMALL with the DFR0884 on it: 3 × RS120 (0.4 A max) + 40 mm (~0.1 A) + DFR0884 (~0.4 A)\n    ≈ 1.7 A > 1.42 A. Use a 12 V ≥ 2.5 A supply for fans + Atom, or power the Atom from a USB adapter instead.\n    (The heater PSU can\'t power the Atom: its mains side is switched off by the relay.)\n2. Nothing above 3.3 V reaches an ESP32 pin: I2C pull-ups at 3.3 V (G38), fan PWM through diodes, tach open-collector.\n3. Heater PSU inrush: check its datasheet. If > 16 A (relay peak rating), fit the NTC. Switch the heater no more often than every few minutes.\n4. Bring-up: measure fan PWM (3.3–5.25 V) and TACH (must NOT sit at 5/12 V) before connecting to the Atom. Relay pairs by continuity first.\n5. Firmware: G38 HIGH before I2C · I2C 100 kHz · PWM 25 kHz on G7/G5 · tach counters on G8/G39 · relays 0x26 · mux 0x70 · SHT41 0x44.',12)
open(sys.argv[2]+'.svg','w').write(s.svg())
render(s.svg(),sys.argv[2]+'.png',W,H)
