"""本物の Chrome で，何本もの指（pointer）が正しくゲームへ届くか：和音・押したまま別の指・鍵の上をすべらせる・円盤の往復・短い連打．最後に演奏中の絵を1枚"""
import base64, http.server, re, subprocess, threading
from desk import *
n = NB(); n.play(song=5, diff=2, mode=0)
while n.r16("song_f") < 640: n.n.run(1)
vs = []
for i in range(30): n.n.run(2); vs.append(values(n.n))
JS = """<!doctype html><meta charset=utf-8><link rel=stylesheet href=style.css><style>body{display:block}</style><body><canvas id=c></canvas><pre id=o></pre><script>window.emulink={writes:function(s){LOG.push(JSON.parse(s))},lang:function(){return "ja"}};var LOG=[],VS=%s;</script><script src=ds.js></script><script src=data.js></script><script src=app.js></script><script>
function V(v){v._ext=1;window.updateData(btoa(JSON.stringify({values:v,isConnected:true})),false)}
function P(t,i,x,y){var c=document.getElementById('c'),r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent(t,{clientX:r.left+x/320*r.width,clientY:r.top+y/240*r.height,bubbles:true,cancelable:true,pointerId:i,pointerType:'touch'}))}
setTimeout(function(){var R={};VS.forEach(V);var d=DS.dbg;LOG=[];
P('pointerdown',1,20,200);P('pointerdown',2,110,200);P('pointerdown',3,300,200);R.chord=d().held;P('pointerup',2,110,200);R.two=d().held;P('pointerdown',4,20,190);P('pointerup',4,20,190);R.same=[d().held,d().cnt[1]];P('pointerup',1,20,200);P('pointerup',3,300,200);R.none=d().held;
var c0=d().cnt.slice();P('pointerdown',5,20,200);for(var x=20;x<=300;x+=8)P('pointermove',5,x,200);P('pointerup',5,300,200);R.gliss=d().cnt.map(function(v,i){return v-c0[i]});R.g0=d().held;
c0=d().cnt[0];P('pointerdown',6,160,40);[170,182,170,150,140,160,180].forEach(function(x){P('pointermove',6,x,40)});R.dir=d().dir;P('pointerup',6,180,40);R.disc=[d().cnt[0]-c0,d().dir];
c0=d().cnt[4];for(var k=0;k<5;k++){P('pointerdown',7,160,200);P('pointerup',7,160,200)}R.rep=d().cnt[4]-c0;R.last=LOG[LOG.length-1];R.first=LOG[0];
P('pointerdown',8,110,200);P('pointerdown',9,250,200);V(VS[VS.length-1]);setTimeout(function(){V(VS[VS.length-1]);DS.redraw();R.err=DS.err||0;document.getElementById('o').textContent='LOG'+JSON.stringify(R)+'DATA'+document.getElementById('c').toDataURL()+'@@'},400)},700)</script>""" % json.dumps(vs)
d = theme_dir()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
    def do_GET(s):
        if s.path.startswith("/_t"): s.send_response(200); s.send_header("Content-Type", "text/html"); s.end_headers(); s.wfile.write(JS.encode())
        else: super().do_GET()
    def log_message(s, *a): pass
sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=sv.serve_forever, daemon=True).start()
o = subprocess.run([S.CHROME, "--headless=new", "--disable-gpu", "--dump-dom", "--window-size=960,807", "--virtual-time-budget=4000", "http://127.0.0.1:%d/_t" % sv.server_address[1]], capture_output=True, text=True).stdout
m = re.search(r"LOG(\{.*?\})DATAdata:image/png;base64,([^@]+)@@", o, re.S); r = json.loads(m.group(1)); print(r); open(OUT + "/_f.png", "wb").write(base64.b64decode(m.group(2))); pair(n.n.frame, OUT + "/_f.png", OUT + "/desk_fingers.png")
assert r["chord"] == 0b10001010 and r["two"] == 0b10000010 and r["same"][0] == 0b10000010 and r["none"] == 0 and r["gliss"][1:] == [1] * 7 and r["g0"] == 0 and r["disc"] == [3, 0] and r["rep"] == 5 and not r["err"], r
print("指の操作 OK")
