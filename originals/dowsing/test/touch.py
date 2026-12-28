#!/usr/bin/env python3
"""指をすべらせる操作（本物の Chrome で pointer を流す）：泥こすり・線を描く・モグの道・水門"""
import sys,json,base64,re,subprocess,http.server,threading
from hdlib import *
g=Game(ds=False);g.begin();g.run(100)
def snap(**k):
    a=[int(x) for x in g.n.ram[0x700:0x800]]
    for q,v in k.items():a[int(q[1:],16)]=v
    return a
win=[]
for _ in range(60):g.run(6);win.append(snap())
f=[snap(_04=4,_14=2,_15=1,_32=1)]*3
m=[dict(w=None)]
g.n.poke(L['layer'],1);g.n.poke(L['scene'],5);g.n.poke(L['stimer'],0);g.run(200);w3=[]
for _ in range(60):g.run(6);w3.append(snap())
JS="""
function V(a){window.updateData(btoa(unescape(encodeURIComponent(JSON.stringify({values:{state:a,_ext:1},isConnected:true})))),false);DS.redraw();}
function P(t,x,y){var c=document.getElementById('c'),r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent(t,{clientX:r.left+x/320*r.width,clientY:r.top+y/240*r.height,bubbles:true,pointerId:1}));}
function D(p){P('pointerdown',p[0][0],p[0][1]);for(var i=1;i<p.length;i++)P('pointermove',p[i][0],p[i][1]);P('pointerup',0,0);}
function go(){var o={},i;try{
 A.win.forEach(V);D([[96,222]]);D([[60,60],[90,80],[120,70]]);o.line=DS.dbg().lines;
 A.f.forEach(V);for(i=0;i<20;i++)DS.redraw();o.item=DS.dbg().item;o.c0=DS.dbg().clean;
 var z=[];for(i=0;i<16;i++)z.push([i%2?195:92,46+i*7]);D(z);o.c1=DS.dbg().clean;D(z);D(z);o.c2=DS.dbg().clean;o.state=DS.dbg().state;
 A.w3.forEach(V);D([[96,222]]);D([[296,176]]);o.tool=DS.dbg().tool;var s=A.w3[A.w3.length-1],x=(s[6]+s[7]*256+8)>>4,y=(s[8]+s[9]*256+20)>>4,n0=DS.log.length;
 D([[14+x*4+2,7+y*4+2],[14+(x+4)*4+2,7+y*4+2],[14+(x+7)*4+2,7+y*4+2]]);o.path=DS.dbg().path;o.box=DS.dbg().box;
 }catch(e){o.err=String(e.stack)}o.dserr=DS.err||null;document.getElementById('o').textContent='R'+JSON.stringify(o)+'@@';}
addEventListener('load',function(){setTimeout(go,600)});"""
page='<!doctype html><meta charset=utf-8><link rel=stylesheet href=style.css><canvas id=c></canvas><pre id=o></pre><script>window.emulink={write:function(){},log:function(){}};var A=%s;%s</script><script src=ds.js></script><script src=data.js></script><script src=app.js></script>'%(json.dumps(dict(win=win,f=f,w3=w3)),JS)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k):super().__init__(*a,directory=str(P/'dist/theme'),**k)
    def do_GET(s):
        if s.path.startswith('/_t'):s.send_response(200);s.send_header('Content-Type','text/html');s.end_headers();s.wfile.write(page.encode())
        else:super().do_GET()
    def log_message(s,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=sv.serve_forever,daemon=True).start()
d=subprocess.run(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless=new','--disable-gpu','--dump-dom','--window-size=960,807','--virtual-time-budget=9000','http://127.0.0.1:%d/_t'%sv.server_address[1]],capture_output=True,text=True).stdout
r=json.loads(re.search(r'R(\{.*?\})@@',d,re.S).group(1));print(r)
assert not r.get('err') and not r['dserr'] and r['line']>=1 and r['item']==2 and r['c1']>r['c0']+.1 and r["c2"]>=r["c1"] and r['tool']==5 and r['box']>=1,r
print('なぞる操作 OK')
