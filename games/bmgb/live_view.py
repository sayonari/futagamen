"""live_rec.py の記録を，本物の下画面（Chrome）に流して，スコア画面の絵・動画・数値を出す．時計は1コマずつ手で進めるので，何度やっても同じ結果になる
  python3 games/bmgb/live_view.py <id> <弾き方> still 出力.png 1500,3400,4700,5400 [lang=en] [store=前の記録.json]   … そのコマの上下を横に並べる
  python3 games/bmgb/live_view.py <id> <弾き方> movie 出力.mp4 始めのコマ 秒                       … 音つきの動画
  python3 games/bmgb/live_view.py <id> <弾き方> log 出力.json                                       … 0.5 秒ごとの数字"""
import base64, io, json, os, pickle, subprocess, sys, wave
import http.server, threading
R = os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib, numpy as np
sys.path = [p for p in sys.path if not p.endswith("tools")]
from PIL import Image
from playwright.sync_api import sync_playwright
CLOCK = "window.SK=0;window.REAL=performance.now.bind(performance);window.NOW=1e12;var N0=NOW;Date.now=function(){return Math.round(NOW)};performance.now=function(){return NOW-N0};window.requestAnimationFrame=function(f){window.RAF=1;return 0};var _si=window.setInterval;window.setInterval=function(){return 0};window.emulink={writes:function(){},read:function(a,n,cb){cb(null)},lang:function(){return 'LANG'}};"
STEP = "(a)=>{for(const s of a.s){NOW+=1000/30;window.updateData(btoa(JSON.stringify({values:s,isConnected:true})),!!a.first);a.first=0;(a.tap||[]).forEach(t=>{const c=document.getElementById('c'),r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+t[0]/320*r.width,clientY:r.top+t[1]/240*r.height,bubbles:true,pointerId:5}))});a.tap=0;if(!a.skip||++window.SK%a.skip==0)DS.redraw()}return DS.err||''}"


class View:
    def __init__(s, gid, lang="ja", size=(960, 720), query="q=2"):
        d = gamelib.game(gid)["theme_dist"]; s.key = gid + "_ds"
        class H(http.server.SimpleHTTPRequestHandler):
            def __init__(q, *a, **k): super().__init__(*a, directory=d, **k)
            def log_message(q, *a): pass
        s.sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=s.sv.serve_forever, daemon=True).start()
        s.pw = sync_playwright().start(); s.b = s.pw.chromium.launch(channel="chrome"); s.g = s.b.new_page(viewport={"width": size[0], "height": size[1]}); s.errs = []; s.g.on("pageerror", lambda e: s.errs.append(str(e)))
        s.g.add_init_script(CLOCK.replace("LANG", lang)); s.g.goto("http://127.0.0.1:%d/index.html?%s" % (s.sv.server_address[1], query)); s.g.wait_for_timeout(500); s.first = 1

    def go(s, vals, tap=None, skip=0):      # skip＝描くのを間引く（数字だけを速く確かめるとき）
        v = [dict({k: int(x) if not isinstance(x, (list, bytes)) else list(x) for k, x in q.items()}, _ext=1) for q in vals]; e = s.g.evaluate(STEP, {"s": v, "tap": tap, "skip": skip, "first": s.first}); s.first = 0
        if e or s.errs: raise RuntimeError(e or s.errs)

    def load(s, save):      # 前の記録を入れて読み直す
        s.g.evaluate("([k,o])=>localStorage.setItem(k,JSON.stringify(o))", [s.key, save]); s.g.reload(); s.g.wait_for_timeout(400); s.first = 1

    def saved(s): return s.g.evaluate("(k)=>JSON.parse(localStorage.getItem(k))", s.key)

    def pic(s, kind="png"):
        b = s.g.evaluate("(k)=>document.getElementById('c').toDataURL(k,.93)", "image/" + kind); return Image.open(io.BytesIO(base64.b64decode(b.split(",")[1]))).convert("RGB")

    def dbg(s): return s.g.evaluate("DS.dbg()")
    def close(s): s.b.close(); s.pw.stop(); s.sv.shutdown()


def both(up, lo):
    f = Image.new("RGB", (960, 1448), (20, 20, 24)); u = Image.fromarray(up).resize((1120, 1008), 0).resize((800, 720), Image.BOX); f.paste(u, (80, 0)); f.paste(lo.resize((960, 720)) if lo.size != (960, 720) else lo, (0, 728)); return f


if __name__ == "__main__":
    gid, how, what, out = sys.argv[1:5]; rest = sys.argv[5:]; lang = "en" if "lang=en" in rest else "ja"; store = [x[6:] for x in rest if x.startswith("store=")]; rest = [x for x in rest if "=" not in x]
    d = pickle.load(open(os.path.join(gamelib.ROOT, ".cache", gid, "rec_%s.pkl" % how), "rb")); S = d["steps"]; ev = d["every"]; V = View(gid, lang); i = 0
    if store: V.load(json.loads(open(store[0]).read()))
    if what == "still":
        L = []
        for f in map(int, rest[0].split(",")): V.go([v for v, _ in S[i:max(i, f // ev - 60)]], skip=15); V.go([v for v, _ in S[max(i, f // ev - 60):f // ev]]); i = f // ev; L.append(both(S[i][1], V.pic())); q = V.dbg(); w = q["view"] or {}; print(f, q["scene"], json.dumps({k: w.get(k) for k in ("j", "pts", "diff", "gdiff", "combo", "max", "proj", "keys", "dir", "loose")}))
        o = Image.new("RGB", (976 * len(L) - 16, 1448)); [o.paste(x, (976 * k, 0)) for k, x in enumerate(L)]; o.save(out)
    elif what == "log":
        r = []
        while i < len(S): V.go([v for v, _ in S[i:i + 15]], skip=15); i += 15; q = V.dbg(); r.append(dict(q["view"] or {}, f=i * ev, scene=q["scene"]))
        json.dump(r, open(out, "w"))
    else:
        f0, sec = int(rest[0]), float(rest[1]); a = f0 // ev; n = int(sec * 30); taps = dict((int(x.split(":")[0]), [list(map(float, x.split(":")[1].split(",")))]) for x in rest[2:]); V.go([v for v, _ in S[:max(0, a - 60)]], skip=15); V.go([v for v, _ in S[max(0, a - 60):a]])
        w = wave.open(out + ".wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(48000); snd = np.concatenate(d["sound"]); k = len(snd) / 2 / (len(S) * ev); w.writeframes(snd[int(a * ev * k) * 2:int((a + n) * ev * k) * 2].tobytes()); w.close()
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "960x1448", "-r", "30", "-i", "-", "-i", out + ".wav", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
        for q in range(n): V.go([S[a + q][0]], taps.get(q)); ff.stdin.write(both(S[a + q][1], V.pic("jpeg")).tobytes())
        ff.stdin.close(); ff.wait(); os.remove(out + ".wav"); print(out, n, "コマ")
    V.close()
