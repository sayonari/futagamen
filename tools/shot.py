"""2画面目のページを仮の値で描かせ，キャンバスの中身を PNG として保存する（確認用）．先に tools/build.py <id> を実行しておく．
使い方:
  shot.py <ゲームid> 出力.png 'tab=1' '{"hp":12}'            … 値を固定して1枚（mock）
  shot.py <ゲームid> 出力.png 'tab=0' '[{"v":{…}},{"tap":[160,100]},…]'  … 値とタッチを順に流す（script）
  shot.py <ゲームid> 出力.png 'tab=0' --state 名前          … .cache/<id>/名前.st（explore.py --save で作る）を読みこんだ，本物のゲームの値で1枚．DS.read もそのゲームから答える
                                                              （値の後ろにも付けられる：'tab=0' '{"lives":9}' --state 名前 … 本物の値に上書き）
共通ライブラリ（lib/ds.js）を使うテーマでは，流している間にゲームのメモリへ書こうとした内容（番地,値）も表示する．"""
import base64, http.server, json, os, re, subprocess, sys, threading, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
CHROME = os.environ.get("CHROME") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PAGE = b"""<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="style.css"><style>html,body{margin:0;background:#000;height:100%}canvas{image-rendering:pixelated;display:block}</style><body><canvas id="c"></canvas><pre id="o"></pre>
<script>window.onerror=function(m,s,l,c){document.getElementById('o').textContent+='ERR '+m+' @'+l+':'+c+'\\n'}</script>
SCRIPTS
<script>(function w(n){if(window.__done||n>3000||!window.DS){setTimeout(function(){var o=document.getElementById('o');
if(window.DS){if(DS.err)o.textContent+='ERR '+DS.err.replace(/\\n/g,' | ')+'\\n';o.textContent+='WRITES'+JSON.stringify(DS.log)+'\\n';}
o.textContent+='DATA'+document.getElementById('c').toDataURL()+'@@'},window.DS?150:1200)}else setTimeout(function(){w(n+1)},50)})(0)</script>"""


def shot(gid, out, query="", data="{}", size="960,807", state=None, frames=1):
    g = gamelib.game(gid); theme = g["theme_dist"]; nes = None; lock = threading.Lock()
    if state:
        import pickle; from nesrun import Nes
        nes = Nes(game=gid); nes.run(2); nes.load_state(pickle.load(open(os.path.join(g["cache"], state + ".st"), "rb"))); nes.run(frames); real = gamelib.read_all(nes, gamelib.points(g, ext=True))
        if data.lstrip().startswith("["): data = json.dumps([{"v": real}] + json.loads(data))
        else: real.update(json.loads(data)); data = json.dumps([{"v": real}, {"wait": 300}, {"v": real}])
    html = open(os.path.join(theme, "index.html"), encoding="utf-8").read()
    scripts = "".join('<script src="%s"></script>' % s for s in re.findall(r'<script src="([^"]+)"', html))
    page = PAGE.replace(b"SCRIPTS", scripts.encode())

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k): super().__init__(*a, directory=theme, **k)
        def do_GET(self):
            if self.path.startswith("/_data"):
                self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(data.encode())
            elif self.path.startswith("/_peek?a="):
                if not nes: self.send_error(404); return
                a, n = self.path[len("/_peek?a="):].split("&n=")
                with lock: b = base64.b64encode(nes.peek(int(a, 16), int(n)).tobytes())
                self.send_response(200); self.end_headers(); self.wfile.write(b)
            elif self.path.startswith("/_shot"):
                self.send_response(200); self.send_header("Content-Type", "text/html"); self.end_headers(); self.wfile.write(page)
            else: super().do_GET()
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    key = "script" if data.lstrip().startswith("[") else "mock"
    if len(data) > 3000:      # 長い値の列は URL に載せず，/_data から読ませる（lib/ds.js を使うテーマだけ）
        url = "http://127.0.0.1:%d/_shot?%s&data=/_data" % (srv.server_address[1], query)
    else:
        url = "http://127.0.0.1:%d/_shot?%s&%s=%s" % (srv.server_address[1], query, key, urllib.parse.quote(data))
    dom = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--dump-dom", "--window-size=" + size, "--virtual-time-budget=200000", url],
                         capture_output=True, text=True).stdout
    srv.shutdown()
    pre = re.search(r'<pre id="o">(.*?)</pre>', dom, re.S)
    pre = pre.group(1) if pre else ""
    errs = re.findall(r"ERR [^\n]*", pre)
    for e in errs: print(e)
    w = re.search(r"WRITES(\[.*?\])\n", pre)
    writes = json.loads(w.group(1)) if w else []
    m = re.search(r"DATAdata:image/png;base64,([^@]+)@@", pre)
    if not m: print("キャンバスを取得できません"); return None
    open(out, "wb").write(base64.b64decode(m.group(1)))
    return {"writes": writes, "errors": errs}


if __name__ == "__main__":
    a = sys.argv[1:]; st = None
    if "--state" in a: i = a.index("--state"); st = a[i + 1]; del a[i:i + 2]
    r = shot(a[0], a[1], a[2] if len(a) > 2 else "", a[3] if len(a) > 3 else "{}", a[4] if len(a) > 4 else "960,807", st)
    if r and r["writes"]: print("書き込み:", " ".join("%04X=%02X" % (x, y) for x, y in r["writes"]))
