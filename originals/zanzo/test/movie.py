"""自動操縦の動画（上＝本体，下＝計器盤，音は本体の音だけ）：python3 test/movie.py 出力.mp4 ["面 始まりのコマ 長さ" …]（b を付けるとボス戦が始まってから）
1 場面ずつ別のプロセスで撮り，最後につなぐ．下画面は，本体とつないだ時の値と指をそのまま Chrome で流し直して 1 コマずつ撮る"""
import subprocess, shutil, sys, os
if sys.argv[1] != "seg":
    segs = sys.argv[2:] or ["1 1000 400", "5 1180 380", "4 b420 420"]; W = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), ".cache", "zanzo", "movie"); shutil.rmtree(W, True); os.makedirs(W)
    for i, s in enumerate(segs): subprocess.check_call([sys.executable, os.path.abspath(__file__), "seg", "%s/s%d" % (W, i)] + s.split())
    open(W + "/l.txt", "w").write("".join("file s%d.mp4\n" % i for i in range(len(segs)))); subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-i", W + "/l.txt", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", sys.argv[1]]); print(sys.argv[1]); sys.exit()
import base64, http.server, threading, wave, ctypes as C, desk, gamelib
import finger as D
from zd import *
import numpy as np
from PIL import Image
from nesrun import AUDIOB_CB
from shot import CHROME
out, st, at, ln = sys.argv[2], int(sys.argv[3]), sys.argv[4], int(sys.argv[5]); os.makedirs(out); th = desk.theme_dir(); g = Game(1, st); snd = []; rec = False
cb = AUDIOB_CB(lambda d, k: (snd.append(C.string_at(d, k * 4)) if rec else None, k)[1]); g.n.lib.retro_set_audio_sample_batch(cb)
class A(C.Structure): _fields_ = [("a", C.c_uint * 4), ("asp", C.c_float), ("fps", C.c_double), ("rate", C.c_double)]
av = A(); g.n.lib.retro_get_system_av_info(C.byref(av))
js = subprocess.Popen(["node", ROOT + "/tools/harness.js", th], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); js.stdout.readline()
def send(m): js.stdin.write(json.dumps(m) + "\n"); js.stdin.flush(); r = json.loads(js.stdout.readline()); assert not r["err"], r["err"]; gamelib.write_all(g.n, [w for w in r["w"] if not isinstance(w[0], str)])
t0 = None; wait = 0; auto = False; steps = []; n = 0; prev = None
while n < ln:
    s = g.rd("gstate"); g.step([k for k in g.bot(False) if k != "a"] if 2 <= s <= 5 else None); s = g.rd("gstate")
    if t0 is None and s == (4 if at[0] == "b" else 2): t0 = g.f
    rec = t0 is not None and g.f - t0 >= int(at.strip("b"))
    if rec:
        if n % 2: Image.fromarray(((prev.astype(int) + g.n.frame) // 2).astype(np.uint8)).resize((1024, 960), Image.NEAREST).resize((960, 720), Image.LANCZOS).save("%s/a%04d.png" % (out, n // 2))      # 1 コマおきに描く残像を，半透明に見えるよう 2 コマを混ぜる
        prev = g.n.frame.copy(); n += 1
    if g.f % 2: continue
    v = desk.live(g); send({"v": v}); wait -= 1; e = {"v": v}
    if s in (2, 4) and wait <= 0:
        if not auto: send({"tap": [20, 229]}); auto = True; wait = 4; e["tap"] = [20, 229]
        else:
            k = D.pick(g, wait + 2)
            if k: send({"tap": k[1]}); wait = 9; e["tap"] = k[1]; e["k"] = k[0]
    steps.append((e, rec))
steps = steps[-(ln // 2 + 40):]; steps = [dict(e, r=1 if i >= 40 else 0) for i, (e, r) in enumerate(steps)]
w = wave.open(out + "/a.wav", "wb"); w.setparams((2, 2, int(round(av.rate)), 0, "NONE", "")); w.writeframes(b"".join(snd)); w.close()
# 下画面を 1 コマずつ撮る．時計は 1 コマ 1/30 秒ずつ進める
PAGE = b"""<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style><body><canvas id="c"></canvas><script>var T0=1e12,CLK=0;Date.now=function(){return T0+CLK};window.setInterval=function(){return 0};window.emulink={writes:function(){},write:function(){},lang:function(){return "ja"}};localStorage.setItem("zanzo.used","true");localStorage.setItem("zanzo.auto","AUTO")</script><script src="ds.js"></script><script src="data.js"></script><script src="app.js"></script>
<script>(async function(){while(!DS.g||!DS.img.logo||!DS.img.logo.width)await new Promise(r=>setTimeout(r,50));var S=await(await fetch("/_steps")).json(),c=document.getElementById("c"),n=0,q=0,fx=null;function ev(t,p){var r=c.getBoundingClientRect(),e=new PointerEvent(t,{clientX:r.left+p[0]/320*r.width,clientY:r.top+p[1]/240*r.height,bubbles:true,pointerId:1});c.dispatchEvent(e)}
for(var i=0;i<S.length;i++){var s=S[i];CLK+=1000/30;updateData(btoa(JSON.stringify({values:s.v,isConnected:true})),i===0);if(s.tap){ev("pointerdown",s.tap);fx={p:s.tap,n:8,k:s.k}}DS.redraw();if(fx){if(--fx.n===0){if(fx.k!=="blast")ev("pointermove",[fx.p[0]+.01,fx.p[1]]);ev("pointerup",fx.p);fx=null}else{var g=DS.g,x=fx.p[0],y=fx.p[1];g.setTransform(c.width/320,0,0,c.width/320,0,0);g.globalAlpha=Math.min(1,fx.n/4)*.9;g.fillStyle="#fff6e0";g.strokeStyle="#1b2a33";g.lineWidth=1.2;g.beginPath();g.moveTo(x-3,y);g.quadraticCurveTo(x,y-5,x+3,y);g.lineTo(x+3.6,y+11);g.quadraticCurveTo(x+13,y+11,x+12,y+19);g.lineTo(x+10,y+28);g.lineTo(x-3.6,y+28);g.quadraticCurveTo(x-11,y+18,x-7,y+14);g.lineTo(x-3,y+17);g.closePath();g.fill();g.stroke();g.globalAlpha=1}}
if(s.r){await fetch("/_f?n="+(n++),{method:"POST",body:c.toDataURL("image/jpeg",.94)})}}await fetch("/_done")})()</script>"""
done = threading.Event()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=th, **k)
    def ok(self, b, t): self.send_response(200); self.send_header("Content-Type", t); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path == "/_page": self.ok(PAGE.replace(b"AUTO", b"true" if not any(e.get("tap") == [20, 229] for e in steps) else b"false"), "text/html")
        elif self.path == "/_steps": self.ok(json.dumps(steps).encode(), "application/json")
        elif self.path == "/_done": self.ok(b"", "text/plain"); done.set()
        else: super().do_GET()
    def do_POST(self): b = self.rfile.read(int(self.headers["Content-Length"])); open("%s/b%04d.jpg" % (out, int(self.path.split("=")[1])), "wb").write(base64.b64decode(b.split(b",")[1])); self.ok(b"", "text/plain")
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); pf = CACHE + "/chrome%d" % os.getpid()
c = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--user-data-dir=" + pf, "--window-size=960,807", "http://127.0.0.1:%d/_page" % srv.server_address[1]], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
fin = done.wait(900); c.terminate(); c.wait(); shutil.rmtree(pf, True); nb = len([f for f in os.listdir(out) if f[0] == "b"]); print(st, at, "上", ln // 2, "下", nb, flush=True); assert fin and nb == ln // 2
d = ln / 60; subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-r", "30", "-i", out + "/a%04d.png", "-r", "30", "-i", out + "/b%04d.jpg", "-i", out + "/a.wav", "-filter_complex", "[1:v]scale=960:720[b];[0:v]pad=960:1456:0:0:color=0x14181a[p];[p][b]overlay=0:736,fade=t=in:d=0.15,fade=t=out:st=%.2f:d=0.15,format=yuv420p[v];[2:a]afade=t=in:d=0.12,afade=t=out:st=%.2f:d=0.25,aresample=48000[s]" % (d - .15, d - .25), "-map", "[v]", "-map", "[s]", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "pcm_s16le", "-t", "%.3f" % d, out + ".mov"])
os.replace(out + ".mov", out + ".mp4")
