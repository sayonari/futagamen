"""Mac で2画面を試す：上にゲーム画面，下に2画面目を並べてブラウザで遊ぶ（音は出ない）．
  python3 tools/play.py <ゲームid> [--state 名前] [--port 8765]
    → http://localhost:8765/_play を開く．操作：矢印＝十字，X＝A，Z＝B，Enter＝START，Shift＝SELECT，
       F2＝その場を保存，F4＝保存した所へ戻る，下画面はマウスでタッチ．スーパーファミコンは S＝X，A＝Y，Q＝L，W＝R も使う
  python3 tools/play.py <ゲームid> --retroarch
    → RetroArch（ネットワークコマンド有効・ポート 55355）で遊んでいるゲームにつなぐ．http://localhost:8765/ が2画面目
2画面目からの書き込み（/_write）は，コマの切れ目でまとめてゲームのメモリへ入れる．"""
import base64, http.server, io, json, os, pickle, socket, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
from PIL import Image

args = sys.argv[1:]
G = gamelib.game(args[0])
PORT = int(args[args.index("--port") + 1]) if "--port" in args else 8765
PTS = gamelib.points(G)
PTSX = gamelib.points(G, ext=True)
state, lock = {"_error": "起動中"}, threading.Lock()
pad, jpeg, writes, cmd, auto = [0], [b""], [], [None], [0, 0]; asks = []      # asks＝[番地, 長さ, 済んだ合図, 答え]（DS.read）

PLAY = """<!doctype html><meta charset="utf-8"><title>%s 2画面</title>
<style>body{margin:0;background:#222;color:#ddd;font:13px sans-serif;display:flex;flex-direction:column;align-items:center;height:100vh}
img{image-rendering:pixelated;height:48vh;aspect-ratio:ASPECT;background:#000}iframe{border:0;height:46vh;aspect-ratio:4/3;background:#000;margin-top:4px}p{margin:2px}</style>
<img id="v" src="/_stream"><iframe id="f" src="/"></iframe>
<p><a href="http://localhost:8760/" style="color:#8cf">← ゲーム一覧</a>　矢印＝十字　KEYHELP　Enter＝START　Shift＝SELECT　F2＝保存　F4＝戻る（ゲーム画面側をクリックしてから操作）</p>
<script>var K={KEYSArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7,x:8,X:8,z:0,Z:0,Enter:3,Shift:2},p=0;
function s(){fetch('/_input?pad='+p)}
addEventListener('keydown',function(e){if(e.key=='F2'){fetch('/_cmd?c=save');e.preventDefault();return}if(e.key=='F4'){fetch('/_cmd?c=load');e.preventDefault();return}
if(e.key in K){var n=p|1<<K[e.key];if(n!=p){p=n;s()}e.preventDefault()}});
addEventListener('keyup',function(e){if(e.key in K){p&=~(1<<K[e.key]);s();e.preventDefault()}});
addEventListener('blur',function(){p=0;s()});</script>""" % G["title"]
SYS = G.get("system", "fc")
PLAY = PLAY.replace("ASPECT", {"sfc": "256/224", "gb": "160/144"}.get(SYS, "256/240")).replace("KEYHELP", "X＝A　Z＝B　S＝X　A＝Y　Q＝L　W＝R" if SYS == "sfc" else "X＝A　Z＝B").replace("KEYS", "s:9,S:9,a:1,A:1,q:10,Q:10,w:11,W:11," if SYS == "sfc" else "")


def core_loop():
    from nesrun import Nes
    nes = Nes(rom=G["rom_path"])
    st = os.path.join(G["cache"], (args[args.index("--state") + 1] if "--state" in args else "play") + ".st")
    if "--state" in args and os.path.exists(st):
        nes.load_state(pickle.load(open(st, "rb")))
    nxt = time.time(); n = 0
    while True:
        with lock:
            ws = writes[:]; del writes[:]; rd = asks[:]; del asks[:]
            c, cmd[0] = cmd[0], None
        for a, v in ws:
            if nes.ext: gamelib.write_all(nes, [(a, v)])
            elif a < 0x800: nes.poke(a, v)
        for q in rd: q[3] = b"" if not nes.ext else nes.vpeek(q[0] & 0x3FFF, q[1]).tobytes() if SYS == "fc" and q[0] & 0x10000 else nes.peek(q[0], q[1]).tobytes(); q[2].set()
        if c == "save": pickle.dump(nes.save_state(), open(st, "wb"))
        if c == "load" and os.path.exists(st): nes.load_state(pickle.load(open(st, "rb")))
        nes.pad = pad[0] | (auto[0] if auto[1] > 0 else 0); auto[1] -= 1; nes.run(1); n += 1
        if n % 2 == 0 and nes.frame is not None:
            b = io.BytesIO(); Image.fromarray(nes.frame).save(b, "JPEG", quality=90); jpeg[0] = b.getvalue()
        if n % 3 == 0:
            ram = nes.ram
            v = gamelib.read_all(nes, PTSX) if nes.ext else gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())
            with lock: state.clear(); state.update(v)
        nxt += 1 / 60.0
        d = nxt - time.time()
        if d > 0: time.sleep(d)
        elif d < -0.5: nxt = time.time()


def retroarch_loop():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.settimeout(0.3)
    def read(addr, size):
        s.sendto(b"READ_CORE_MEMORY %x %d" % (addr, size), ("127.0.0.1", 55355))
        parts = s.recv(65536).decode().split()
        if parts[0] != "READ_CORE_MEMORY" or parts[2] == "-1": raise OSError("読めません")
        return bytes(int(x, 16) for x in parts[2:2 + size])
    while True:
        try:
            with lock: ws = writes[:]; del writes[:]
            for a, v in ws: s.sendto(b"WRITE_CORE_MEMORY %x %02x" % (a, v), ("127.0.0.1", 55355))
            v = gamelib.decode(PTS, read)
        except (socket.timeout, OSError):
            v = {"_error": "RetroArch に接続できません"}
        with lock: state.clear(); state.update(v)
        time.sleep(0.1)


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=G["theme_dist"], **k)
    def _ok(self, body=b"ok", ctype="text/plain"):
        self.send_response(200); self.send_header("Content-Type", ctype); self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        p = self.path
        if p.startswith("/ram.json"):
            with lock: body = json.dumps(state).encode()
            self._ok(body, "application/json")
        elif p.startswith("/_write?w="):
            with lock:
                for item in p.split("=", 1)[1].split(","):
                    a, v = item.split(":"); writes.append((int(a, 16), int(v, 16)))
            self._ok()
        elif p.startswith("/_peek?a="):
            a, n = p[len("/_peek?a="):].split("&n="); q = [int(a, 16), min(int(n), 1 << 20), threading.Event(), b""]
            with lock: asks.append(q)
            q[2].wait(2); self._ok(base64.b64encode(q[3]))
        elif p.startswith("/_press?m="):
            m, f = p[len("/_press?m="):].split("&f="); auto[:] = [int(m), int(f)]; self._ok()
        elif p.startswith("/_input?pad="): pad[0] = int(p.split("=")[1]); self._ok()
        elif p.startswith("/_cmd?c="): cmd[0] = p.split("=")[1]; self._ok()
        elif p.startswith("/_play"): self._ok(PLAY.encode(), "text/html; charset=utf-8")
        elif p.startswith("/_stream"):
            self.send_response(200); self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=f"); self.end_headers()
            try:
                while True:
                    j = jpeg[0]
                    self.wfile.write(b"--f\r\nContent-Type: image/jpeg\r\nContent-Length: %d\r\n\r\n" % len(j) + j + b"\r\n"); time.sleep(1 / 30.0)
            except OSError: pass
        else: super().do_GET()
    def end_headers(self):
        if not self.path.startswith("/_"): self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def log_message(self, *a): pass


if __name__ == "__main__":
    threading.Thread(target=retroarch_loop if "--retroarch" in args else core_loop, daemon=True).start()
    print("http://localhost:%d/%s" % (PORT, "" if "--retroarch" in args else "_play"))
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
