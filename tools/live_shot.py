"""本物のゲームと本物の下画面をつないで動かし，上下を並べた画面を撮る（tools/play.py をブラウザで自動で操作する．実時間で動く）
  python3 tools/live_shot.py <id> 出力の頭 "right:8 w:60 a:5 w:300 shot tap:160,100 w:30 shot js:DS.dbg()" [--state 名前]
    ボタン:コマ数（a+right のように同時押しも）／w:コマ数＝待つ／tap:x,y＝下画面をさわる（320×240 の座標）／shot＝撮る（出力の頭_番号.png）／js:式＝下画面で計算して表示／store:{…}＝下画面の保存を入れて読み直す
  前もって tools/build.py <id> を実行しておく．Python の playwright と Chrome を使う"""
import sys; HERE = sys.path.pop(0)      # tools/dis.py が標準の dis を隠すので，外してから読む
import json, os, socket, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); a = sys.argv[1:]; st = None
if "--state" in a: i = a.index("--state"); st = a[i + 1]; del a[i:i + 2]
s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close(); U = "http://127.0.0.1:%d" % port
BUTTONS = {"b": 0, "y": 1, "select": 2, "start": 3, "up": 4, "down": 5, "left": 6, "right": 7, "a": 8, "x": 9, "l": 10, "r": 11}
p = subprocess.Popen([sys.executable, os.path.join(R, "tools", "play.py"), a[0], "--port", str(port)] + (["--state", st] if st else []), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
get = lambda x: urllib.request.urlopen(U + x).read()
try:
    for _ in range(100):
        try: get("/_input?pad=0"); break
        except OSError: time.sleep(0.1)
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome"); g = b.new_page(viewport={"width": 640, "height": 1000}); errs = []; g.on("pageerror", lambda e: errs.append(str(e)))
        g.goto(U + "/_play"); time.sleep(1); f = g.frame(url=U + "/"); n = 0; sec = lambda k: time.sleep(int(k) / 60.0)
        for op in a[2].split():
            k, _, v = op.partition(":")
            if k == "w": sec(v)
            elif k == "shot": q = "%s_%d.png" % (a[1], n); g.screenshot(path=q); print(q); n += 1
            elif k == "tap": x, y = map(float, v.split(",")); r = f.locator("#c").bounding_box(); g.mouse.click(r["x"] + x / 320 * r["width"], r["y"] + y / 240 * r["height"])
            elif k == "js": print(json.dumps(f.evaluate(v), ensure_ascii=False))
            elif k == "store": f.evaluate("(o)=>{for(const k in o)localStorage.setItem(k,JSON.stringify(o[k]));location.reload()}", json.loads(v)); time.sleep(1); f = g.frame(url=U + "/")
            else: get("/_input?pad=%d" % sum(1 << BUTTONS[x] for x in k.split("+"))); sec(v); get("/_input?pad=0")
        e = f.evaluate("DS.err||null"); print("エラー", errs, e) if errs or e else None; b.close()
finally: p.kill()
