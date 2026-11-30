import html
C=dict(v12='#d62728',gnd='#222222',v5='#ff8c00',v33='#1f77b4',sig='#2ca02c',tach='#9467bd',can='#e377c2',
       mains_l='#8c564b',mains_n='#1f5fbf',pe='#4caf50',cable='#7f7f7f')
class SVG:
    def __init__(s,w,h): s.w,s.h=w,h; s.el=[]
    def add(s,x): s.el.append(x)
    def text(s,x,y,t,size=14,anchor='start',weight='normal',color='#111',italic=False):
        for i,line in enumerate(t.split('\n')):
            s.add(f'<text x="{x}" y="{y+i*(size+3)}" font-size="{size}" text-anchor="{anchor}" font-weight="{weight}" fill="{color}" font-family="Helvetica,Arial,sans-serif" {"font-style=\"italic\"" if italic else ""}>{html.escape(line)}</text>')
    def box(s,x,y,w,h,title,sub='',fill='#f4f6fb',stroke='#334',size=15,r=8):
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
        s.text(x+w/2,y+20,title,size,'middle','bold')
        if sub: s.text(x+w/2,y+20+size+4,sub,size-3,'middle')
    def wago(s,x,y,name,kind,w=86,h=34):
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="#fff3d6" stroke="#e08a00" stroke-width="2"/>')
        s.add(f'<rect x="{x+4}" y="{y+4}" width="10" height="{h-8}" fill="#ff9f1a"/>')
        s.text(x+w/2+6,y+15,name,13,'middle','bold'); s.text(x+w/2+6,y+29,kind,10,'middle')
    def twist(s,x,y,name,w=86,h=34):
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="#f5f5f5" stroke="#777" stroke-width="2" stroke-dasharray="5 3"/>')
        s.text(x+w/2,y+15,name,13,'middle','bold'); s.text(x+w/2,y+29,'twist + tape',10,'middle')
    def wire(s,pts,color,width=3,dash=None,label=None,lpos=None,lsize=12,lcolor=None):
        d=' '.join(f'{x},{y}' for x,y in pts)
        s.add(f'<polyline points="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round" {"stroke-dasharray=\""+dash+"\"" if dash else ""}/>')
        for x,y in (pts[0],pts[-1]): s.add(f'<circle cx="{x}" cy="{y}" r="3.5" fill="{color}"/>')
        if label:
            lx,ly=lpos if lpos else pts[len(pts)//2]
            s.add(f'<rect x="{lx-2}" y="{ly-12}" width="{len(label)*lsize*0.56+6}" height="{lsize+5}" fill="white" opacity="0.85"/>')
            s.text(lx,ly,label,lsize,color=lcolor or color,weight='bold')
    def cable(s,pts,label=None,lpos=None):
        s.wire(pts,C['cable'],width=9)
        d=' '.join(f'{x},{y}' for x,y in pts)
        s.add(f'<polyline points="{d}" fill="none" stroke="#bdbdbd" stroke-width="4" stroke-linejoin="round"/>')
        if label:
            lx,ly=lpos if lpos else pts[len(pts)//2]
            s.add(f'<rect x="{lx-3}" y="{ly-13}" width="{len(label)*7.0+8}" height="18" rx="4" fill="#eeeeee" stroke="#999"/>')
            s.text(lx+1,ly,label,12,color='#333')
    def diode(s,x,y,color='#111'):
        # horizontal, cathode (bar) on LEFT (toward ESP32), anode on right
        s.add(f'<polygon points="{x+34},{y-9} {x+34},{y+9} {x+14},{y}" fill="#444"/>')
        s.add(f'<line x1="{x+12}" y1="{y-10}" x2="{x+12}" y2="{y+10}" stroke="#444" stroke-width="4"/>')
        s.add(f'<line x1="{x}" y1="{y}" x2="{x+12}" y2="{y}" stroke="{C["sig"]}" stroke-width="3"/>')
        s.add(f'<line x1="{x+34}" y1="{y}" x2="{x+46}" y2="{y}" stroke="{C["sig"]}" stroke-width="3"/>')
        s.text(x+23,y+24,'BAT85',10,'middle'); s.text(x+23,y-14,'stripe ◄',10,'middle')
    def panel(s,x,y,w,h,title):
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="none" stroke="#9aa5b1" stroke-width="2" stroke-dasharray="8 6"/>')
        s.add(f'<rect x="{x+14}" y="{y-14}" width="{len(title)*11+24}" height="28" rx="6" fill="#2f3b52"/>')
        s.text(x+24,y+6,title,16,weight='bold',color='white')
    def svg(s):
        return f'<svg xmlns="http://www.w3.org/2000/svg" width="{s.w}" height="{s.h}" viewBox="0 0 {s.w} {s.h}"><rect width="100%" height="100%" fill="white"/>'+'\n'.join(s.el)+'</svg>'
def render(svgtxt,out,w,h):
    import subprocess,os
    open(out+'.html','w').write('<html><body style="margin:0">'+svgtxt+'</body></html>')
    js=f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:{w},height:{h}}},deviceScaleFactor:1.5}});await p.goto('file://{out}.html');await p.screenshot({{path:'{out}',fullPage:true}});await b.close();}})();"""
    open(out+'.js','w').write(js)
    subprocess.run(['node',out+'.js'],check=True)
