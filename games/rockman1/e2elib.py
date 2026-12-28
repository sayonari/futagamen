"""下画面のプログラム（dist の app.js）をエミュレータにつないで動かす台（games/rockman4/e2elib.py を写したもの．
違い：slots は「0 でなければ使用中」と数える番地の並び（1作目は弾の印 $60 を渡す），書き込みの届く間隔 EVERY を足した）．"""
import base64, http.server, io, json, os, pickle, re, subprocess, sys, threading
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
from nesrun import BUTTONS, Nes
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PAGE = """<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{image-rendering:pixelated;display:block}</style><body><canvas id="c"></canvas><pre id="o"></pre>
<script>window.onerror=function(m,s,l,c){document.getElementById('o').textContent+='ERR '+m+' @'+l+':'+c+'\\n'}</script>
SCRIPTS
<script>(function(){var taps=__TAPS__,shots=__SHOTS__,end=__END__,n=0,f=window.fetch,o=document.getElementById('o'),cv=document.getElementById('c');
function tap(x,y){var r=cv.getBoundingClientRect();cv.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+x/320*r.width,clientY:r.top+y/240*r.height,bubbles:true}))}
window.fetch=function(u,a){var p=f(u,a);if(String(u).indexOf('/ram.json')===0)p.then(function(){setTimeout(function(){n++;
 taps.forEach(function(t){if(t[0]===n)tap(t[1],t[2])});
 if(shots.indexOf(n)>=0){DS.redraw();o.textContent+='SHOT'+n+'='+cv.toDataURL()+'@@\\n'}
 if(n===end){if(DS.err)o.textContent+='ERR '+DS.err+'\\n';o.textContent+='LOG'+JSON.stringify(DS.log)+'\\nEND\\n';window.fetch=function(){return new Promise(function(){})}}},5)});return p}})();</script>"""
WPF = 1     # 1回に届く書き込みの数（実機では不明）
EVERY = 1   # 何コマごとに届くか（1＝毎コマ1個．e2e.py の --every で 2・3 にして，もっと遅い場合も試せる）
_NES = None


def nes_at(gid, name=None):
    global _NES
    if _NES is None: _NES = Nes(game=gid)
    nes = _NES; nes.pad = 0
    if name:
        nes.load_state(pickle.load(open(os.path.join(ROOT, ".cache", gid, name + ".st"), "rb"))); nes.run(1)
    return nes


def run(gid, state, setup=None, taps=(), pads=(), shots=(), end=100, per_poll=6, watch=None, each=None, weapon_addr=None, slots=(), nes_factory=None, query=""):
    """taps=[(回,x,y)]，pads=[(開始回,終了回,ボタン名…)]，shots=[回…]，each(nes, 回)＝読み取りごとに呼ぶ細工．
    戻り値：{回: (ゲーム画面, 下画面)}，書き込みの記録 [(回,番地,値)]，watch の記録，nes（nes.applied＝武器番号が入った瞬間に使用中だった枠）"""
    g = gamelib.game(gid); pts = gamelib.points(g); theme = g["theme_dist"]
    nes = (nes_factory or (lambda s: nes_at(gid, s)))(state)
    if setup: setup(nes)
    st = {"n": 0, "writes": [], "frames": {}, "log": [], "all": [], "applied": []}
    lock = threading.Lock()
    html = open(os.path.join(theme, "index.html"), encoding="utf-8").read()
    scripts = "".join('<script src="%s"></script>' % s for s in re.findall(r'<script src="([^"]+)"', html))
    page = (PAGE.replace("SCRIPTS", scripts).replace("__TAPS__", json.dumps([list(t) for t in taps])).replace("__SHOTS__", json.dumps(list(shots))).replace("__END__", str(end))).encode()

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k): super().__init__(*a, directory=theme, **k)
        def _ok(self, body=b"ok", ctype="text/plain"):
            self.send_response(200); self.send_header("Content-Type", ctype); self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(body)
        def do_GET(self):
            p = self.path
            if p.startswith("/ram.json"):
                with lock:
                    st["n"] += 1; n = st["n"]
                    pad = 0
                    for a, b, *names in pads:
                        if a <= n < b:
                            for nm in names: pad |= 1 << BUTTONS[nm]
                    if each: each(nes, n)
                    for i in range(per_poll):
                        st["fc"] = st.get("fc", 0) + 1
                        ws = st["writes"][:WPF] if st["fc"] % EVERY == 0 else []   # 書き込みはコマの切れ目に少しずつ届く（EVERY コマに WPF 個）
                        del st["writes"][:len(ws)]
                        for a, v in ws:
                            if a == weapon_addr: st["applied"].append((n, v, [s for s in slots if nes.ram[s] != 0]))
                            nes.poke(a, v)
                        nes.pad = pad; nes.run(1)
                        if watch: st["log"].append(watch(nes, n))
                    if n in shots: st["frames"][n] = nes.frame.copy()
                    ram = nes.ram
                    body = json.dumps(gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes())).encode()
                self._ok(body, "application/json")
            elif p.startswith("/_write?w="):
                with lock:
                    for item in p.split("=", 1)[1].split(","):
                        a, v = item.split(":"); st["writes"].append((int(a, 16), int(v, 16))); st["all"].append((st["n"], int(a, 16), int(v, 16)))
                self._ok()
            elif p.startswith("/_e2e"): self._ok(page, "text/html; charset=utf-8")
            else: super().do_GET()
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:%d/_e2e?fresh=1%s" % (srv.server_address[1], query)
    dom = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--dump-dom", "--window-size=640,480", "--virtual-time-budget=%d" % (end * 250 + 5000), url],
                         capture_output=True, text=True).stdout
    srv.shutdown()
    pre = re.search(r'<pre id="o">(.*?)</pre>', dom, re.S); pre = pre.group(1) if pre else ""
    for e in re.findall(r"ERR [^\n]*", pre): print(e)
    if "END" not in pre: print("!! 最後まで進まなかった（読み取り %d 回）" % st["n"])
    out = {}
    for n, b64 in re.findall(r"SHOT(\d+)=data:image/png;base64,([^@]+)@@", pre):
        out[int(n)] = (st["frames"].get(int(n)), np.array(Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB").resize((320, 240), Image.NEAREST)))
    nes.applied = st["applied"]
    return out, st["all"], st["log"], nes


def sheet(gid, res, path, order=None):
    keys = order or sorted(res)
    a = np.zeros((244 * len(keys), 256 + 4 + 320, 3), np.uint8); a[:] = 50
    for i, k in enumerate(keys):
        top, bot = res[k]
        if top is not None: a[i * 244:i * 244 + 240, 0:256] = top
        a[i * 244:i * 244 + 240, 260:580] = bot
    Image.fromarray(a).save(os.path.join(ROOT, ".cache", gid, "shots", path))
