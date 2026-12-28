"""紹介用の動画（上下の画面を縦に並べ，音つき）を out/movie.mp4 に作る．movie.py [曲 難しさ 始めのフレーム 秒]
下画面は本物の Chrome で，時計を1コマずつ手で進めて描かせる"""
import http.server, subprocess, tempfile, threading, queue
from desk import *


def render(ups, steps, out, wav, page_scripts, fps=30):
    """ups=上の画面の列，steps=[{"v":値, "p":[[種類,指,x,y]…]}…]"""
    d = theme_dir(); frames = queue.Queue(); PAGE = """<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#000}</style><body><canvas id=c></canvas><script>
var NOW=1e6;performance.now=function(){return NOW};Date.now=function(){return NOW};window.requestAnimationFrame=function(){return 0};window.setInterval=function(){return 0};window.emulink={writes:function(){},lang:function(){return "ja"}};</script>%s<script>
function P(t,i,x,y){var c=document.getElementById('c'),r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent(t,{clientX:r.left+x/320*r.width,clientY:r.top+y/240*r.height,bubbles:true,cancelable:true,pointerId:i,pointerType:'touch'}))}
async function go(){var S=await (await fetch('/_s')).json(),c=document.getElementById('c');for(var i=0;i<S.length;i++){NOW+=1000/%d;S[i].v._ext=1;window.updateData(btoa(JSON.stringify({values:S[i].v,isConnected:true})),false);(S[i].p||[]).forEach(function(p){P(p[0],p[1],p[2],p[3])});DS.redraw();if(DS.err)await fetch('/_e',{method:'POST',body:DS.err});var b=await new Promise(function(r){c.toBlob(r,'image/jpeg',.93)});await fetch('/_f',{method:'POST',body:b})}await fetch('/_z',{method:'POST',body:'z'})}
setTimeout(go,900)</script>""" % ("".join('<script src="%s"></script>' % s for s in page_scripts), fps)
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
        def do_GET(s):
            if s.path.startswith("/_"): b = (json.dumps(steps) if s.path == "/_s" else PAGE).encode(); s.send_response(200); s.send_header("Content-Type", "application/json" if s.path == "/_s" else "text/html"); s.end_headers(); s.wfile.write(b)
            else: super().do_GET()
        def do_POST(s): b = s.rfile.read(int(s.headers["Content-Length"])); frames.put((s.path, b)); s.send_response(200); s.end_headers()
        def log_message(s, *a): pass
    sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=sv.serve_forever, daemon=True).start(); prof = tempfile.mkdtemp()
    ch = subprocess.Popen([S.CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--user-data-dir=" + prof, "--window-size=960,807", "http://127.0.0.1:%d/_t" % sv.server_address[1]], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "960x1448", "-r", str(fps), "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE); import io; n = 0
    try:
        while True:
            k, b = frames.get(timeout=240)
            if k == "/_z": break
            if k == "/_e": raise RuntimeError(b.decode())
            up = Image.fromarray(ups[n]).resize((1024, 720), 0).resize((960, 720), Image.BOX); lo = Image.open(io.BytesIO(b)).convert("RGB"); f = Image.new("RGB", (960, 1448), (24, 24, 28)); f.paste(up, (0, 0)); f.paste(lo.resize((960, 720)) if lo.size != (960, 720) else lo, (0, 728)); ff.stdin.write(f.tobytes()); n += 1
            if n == len(ups) // 2: f.save(OUT + "/movie_mid.png")
    finally: ch.terminate(); ch.wait(); ff.stdin.close(); ff.wait(); sv.shutdown(); shutil.rmtree(prof, True)
    print(out, n, "コマ")


def scripts(): import re; return re.findall(r'<script src="([^"]+)"', open(R + "/theme/index.html", encoding="utf-8").read())


if __name__ == "__main__":
    a = [int(x) for x in sys.argv[1:]] + [0, 2, 1560, 21][len(sys.argv) - 1:]; song, diff, f0, sec = a; n = NB(sound=True); n.play(song=song, diff=diff, mode=0); ev = events(song, diff, "touch"); i = 0; ups, steps = [], []; X = lambda l: (l - .5) * 320 / 7
    while n.r16("song_f") < f0 + sec * 60:
        f = n.r16("song_f"); rec = f >= f0; ops = []
        while i < len(ev) and ev[i][0] <= f:
            _, on, l, d = ev[i]; i += 1; (n.down(l, d) if on else n.up(l)); ops.append(["pointerdown" if on else "pointerup", 10 + l, X(l) if l else 160, 200 if l else 45])
            if on and not l: ops.append(["pointermove", 10, 160 + (20 if d == 8 else -20), 45])
        if rec and not ups and not steps: n.buf.clear(); pend = []
        n.n.run(1)
        if rec:
            pend += ops
            if len(steps) * 2 <= f - f0: steps.append({"v": values(n.n), "p": pend}); ups.append(n.n.frame); pend = []
    n.wav(OUT + "/movie.wav"); render(ups, steps, OUT + "/movie.mp4", OUT + "/movie.wav", scripts())
