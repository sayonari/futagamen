"""Mac で2画面を試す入口：ゲームの一覧を出し，選んだゲームを tools/play.py で起動する．
  python3 tools/menu.py   → http://localhost:8760/ を開く（ゲームは http://localhost:8765/_play で動く）"""
import http.server, os, subprocess, sys, time, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
child = [None]; PY = sys.executable; T = os.path.dirname(os.path.abspath(__file__))


def page(msg=""):
    rows = ""
    for gid in gamelib.games():
        try: g = gamelib.game(gid)
        except Exception: continue
        if not os.path.exists(os.path.join(g["dir"], "profile.json")): continue
        ok = os.path.exists(g["rom_path"])
        rows += '<a class="g%s" href="/start?id=%s"><b>%s</b><span>%s</span></a>' % ("" if ok else " ng", gid, g["title"], gid)
    return ("""<!doctype html><meta charset="utf-8"><title>ファミコン2画面 ためし遊び</title>
<style>body{font-family:"Hiragino Sans",sans-serif;background:#fbfaf6;color:#222;max-width:1000px;margin:24px auto;padding:0 16px}
h1{font-size:22px;border-bottom:4px solid #d8402f;padding-bottom:6px}.w{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
a.g{display:block;background:#fff;border:1px solid #ddd6c6;border-radius:8px;padding:10px 12px;text-decoration:none;color:#222}a.g:hover{border-color:#d8402f;background:#fff6f3}
a.g span{display:block;color:#888;font-size:12px}a.ng{opacity:.4}p{line-height:1.7}.m{color:#c0392b;font-weight:bold}</style>
<h1>ファミコン2画面 ためし遊び（Mac）</h1><p class="m">%s</p>
<p>ゲームを選ぶと，上にゲーム画面，下に2画面目が並んだページが開きます．音は出ません．<br>
操作：矢印＝十字　X＝A　Z＝B　Enter＝START　Shift＝SELECT　F2＝その場を保存　F4＝保存した所へ戻る．下画面はマウスでタッチ．<br>
<b>下画面をクリックしたあとは，上のゲーム画面を1回クリックしてからキー操作</b>してください．</p>
<div class="w">%s</div>""" % (msg, rows)).encode()


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/start"):
            gid = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)["id"][0]
            if gid not in gamelib.games(): return self.out(page("そのゲームはありません"))
            if child[0]: child[0].terminate(); child[0].wait()
            b = subprocess.run([PY, os.path.join(T, "build.py"), gid], capture_output=True, text=True)
            if "失敗" in b.stdout or b.returncode: return self.out(page("%s の組み立てに失敗しました：%s" % (gid, (b.stdout + b.stderr)[-300:])))
            child[0] = subprocess.Popen([PY, os.path.join(T, "play.py"), gid, "--port", "8765"])
            time.sleep(2.5)
            self.send_response(302); self.send_header("Location", "http://localhost:8765/_play"); self.end_headers()
        else: self.out(page())
    def out(self, body):
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass


if __name__ == "__main__":
    print("http://localhost:8760/")
    try: http.server.ThreadingHTTPServer(("127.0.0.1", 8760), H).serve_forever()
    finally:
        if child[0]: child[0].terminate()
