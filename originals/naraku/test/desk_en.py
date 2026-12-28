"""下画面の全部の場面と合図を本物の Chrome で描いて 1 枚に並べる：python3 test/desk_en.py 出力.png 0|1（1=英語）"""
import base64, subprocess, http.server, re, threading, html
from desk import *
en = int(sys.argv[2]); B = dict(sig0=78, sig1=82, sig2=75, sig3=49, opt=1, lang=en, mode=2, act=0, hp=5, hpm=5, heat=70, lv=2, ki=5, kim=12, hx=120, hy=176, tools=63, h0=0, h1=20, h2=0, cq=0, cp=1, cr=70, cn=90, cs=3, lx=128, score=262, rank=3, best=10, cues=12, hits=6, laf=4, clr=1, side=0, rs=0, shs=0, call=0, hst=0, pause=0, bon=0, h=0)
def c(**k): return dict(B, **k)
F = [c(mode=0), c(mode=0, act=3, diff=1), "R", c(mode=0, act=5)]
F += [c(mode=1, act=a) for a in range(6)]
F += [c(cq=1, cp=1), c(cq=1, cp=0x80, h0=40, act=5), c(cq=2, act=3), c(cq=3, cp=190, act=2), c(cq=4), c(cq=5, act=5), c(cq=6), c(cq=7, cp=80, act=4, tools=120, hy=100), c(cq=4, act=4, tools=120, hy=100)]
F += [c(hst=2), c(hst=3), c(ki=12), c(call=1, calll=2), c(rs=1, res=1), c(rs=2, res=2), c(rs=3, res=3), c(rs=3, hits=9), c(shs=1, shid=1, hits=9), c(shs=2, shid=2, hits=9), c(shs=3, shid=3, hits=9), c(shs=4, shid=4, hits=9), c(shs=5, shid=5, hits=9), c(pause=1, hits=9), c(lv=3, heat=90, hits=9)]
F += [dict(T=[160, 200, "回り舞台"], v=c(tools=1, hits=9)), dict(T=[40, 200], v=c(tools=1, hits=9)), dict(T=[280, 200], v=c(tools=1, hits=9)), dict(T=[300, 86], v=c(tools=1, hits=9)), dict(T=[160, 100], v=c(tools=64 + 8, act=4, hits=9))]
F += [c(mode=3, act=a, rank=a % 4) for a in range(6)] + [c(mode=4), c(mode=5), c(sig0=0)]
JS = """<!doctype html><meta charset=utf-8><style>html,body{margin:0}canvas{display:block}</style><body><canvas id=c></canvas><pre id=o></pre><script>localStorage.clear();window.emulink={write:function(){},log:function(){},lang:function(){return '%s'}}</script><script src=ds.js></script><script src=en.js></script><script src=app.js></script><script>
setTimeout(async function(){var c=document.getElementById('c'),F=%s,sh=document.createElement('canvas'),W=480,H=360,N=0;sh.width=W*5;sh.height=H*Math.ceil(F.length/5);var x=sh.getContext('2d');
function feed(o,f){updateData(btoa(JSON.stringify({values:o,isConnected:true})),!!f);DS.redraw()}
function wt(ms){return new Promise(function(r){setTimeout(r,ms)})}
for(var i=0;i<F.length;i++){var v=F[i];if(v==='R'){for(var a=0;a<6;a++){feed(Object.assign({},%s,{mode:3,act:a,clr:a+2,rank:a%%4}))}v=Object.assign({},%s,{mode:0,act:1})}
if(v.T){feed(v.v);var r=c.getBoundingClientRect(),e=function(t){c.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:r.left+v.T[0]/320*r.width,clientY:r.top+v.T[1]/240*r.height,bubbles:true,cancelable:true}))};e('pointerdown');e('pointerup');await wt(100);DS.redraw()}else{for(var k=0;k<12;k++)feed(v);await wt(60);DS.redraw()}
x.drawImage(c,(N%%5)*W,(N/5|0)*H,W,H);N++;if(!v.T)await wt(2300)}
document.getElementById('o').textContent='MISS'+JSON.stringify(DS.missing)+(DS.err||'')+'DATA'+sh.toDataURL()+'@@'},1200)</script>""" % ("en" if en else "ja", json.dumps(F), json.dumps(B), json.dumps(B)); d = theme_dir()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
    def do_GET(s):
        if s.path.startswith("/_t"): s.send_response(200); s.send_header("Content-Type", "text/html"); s.end_headers(); s.wfile.write(JS.encode())
        else: super().do_GET()
    def log_message(s, *a): pass
sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=sv.serve_forever, daemon=True).start()
o = subprocess.run([S.CHROME, "--headless=new", "--disable-gpu", "--dump-dom", "--window-size=960,807", "--virtual-time-budget=300000", "http://127.0.0.1:%d/_t" % sv.server_address[1]], capture_output=True, text=True).stdout
m = re.search(r"MISS(.*?)DATAdata:image/png;base64,([^@]+)@@", o, re.S); print("辞書に無い文", html.unescape(m.group(1)) if m else o[-800:]); m and open(sys.argv[1], "wb").write(base64.b64decode(m.group(2)))
