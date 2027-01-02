"""上下の画面を並べた音つきの動画 out/movie.mp4 と，場面の絵 out/scene_*.png を作る：movie.py [ja|en] [絵だけなら still]
1P のボタンで弾かせ（途中でわざとくずれ，星にもさわる），下画面は本物の Chrome に，時計を1コマずつ手で進めて描かせる"""
import http.server, io, queue, random, subprocess, tempfile, threading
from desk import *
W, H = 960, 720


KEEP = []


def play(n, diff, speed, miss, touch, upto, auto=False, song=0):
    """弾きながら，1コマごとに (曲の位置, 上の絵, 下へ渡す値, さわった点) を返す．miss=[(始め, 終わり)] の音は弾かない，touch={コマ: 星}"""
    n.play(song=song, diff=diff, speed=speed, mode=int(auto)); ev = [] if auto else [e for e in events(song, diff)]; sk = lambda f: any(a <= f < b for a, b in miss); i = 0; on = set(); tog = n.rd("tk_tog"); done = jam = 0
    while done < 200 and n.r16("song_f") < upto:
        sc = n.rd("io_scene"); f = n.r16("song_f") if sc == 2 else 99999; done += sc != 2; tp = None
        while i < len(ev) and ev[i][0] <= f:
            t, d, l = ev[i]; i += 1
            if d and not sk(t): on.add(l)
            elif not d: on.discard(l)
        if sc == 2 and (jam or n.rd("jam_on")):
            if f % 11 == 0 and n.rd("jam_on"): jam = f // 11 % 4 + 1; on.add(jam)
            elif jam and (f % 11 >= 6 or not n.rd("jam_on")): on.discard(jam); jam = 0
        if f in touch: s = touch[f]; tog ^= 1 << s; n.w("tk_tog", tog); tp = s
        n.n.hold(*[BTN[l] for l in on]); n.n.run(1); yield f, n.n.frame, values(n.n), tp


def chrome(steps, lang="ja", size=(W, H), pre="", post=""):
    """steps=[{"v":値か無し, "p":[[x,y]…], "q":値を渡すだけ, "n":描くが絵は受け取らない}…] を順に流し，絵（JPEG）を返す"""
    d = theme_dir(); q = queue.Queue(); import re
    js = "".join('<script src="%s"></script>' % s for s in re.findall(r'<script src="([^"]+)"', open(R + "/theme/index.html", encoding="utf-8").read()))
    page = """<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#000}canvas{display:block}</style><body><canvas id=c></canvas><script>
var NOW=1e6;performance.now=function(){return NOW};window.requestAnimationFrame=function(){return 0};window.setInterval=function(){return 0};window.emulink={writes:function(){},lang:function(){return "%s"}};%s</script>%s<script>
async function go(){var S=await (await fetch('/_s')).json(),c=document.getElementById('c');for(var i=0;i<S.length;i++){NOW+=1000/60.0988;if(S[i].v){S[i].v._ext=1;window.updateData(btoa(JSON.stringify({values:S[i].v,isConnected:true})),false)}
if(S[i].bake){DS.redraw();DS.bench().bake()}(S[i].p||[]).forEach(function(p){var r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+p[0]/320*r.width,clientY:r.top+p[1]/240*r.height,bubbles:true,cancelable:true,pointerId:1,pointerType:'touch'}))});
if(S[i].q)continue;DS.redraw();if(DS.err||Object.keys(DS.missing).length)await fetch('/_e',{method:'POST',body:DS.err||'訳が無い '+JSON.stringify(DS.missing)});if(S[i].n)continue;var b=await new Promise(function(r){c.toBlob(r,'image/jpeg',.93)});await fetch('/_f',{method:'POST',body:b})}%s;await fetch('/_z',{method:'POST',body:window.KEEP||'z'})}
setTimeout(function(){go().catch(function(e){fetch('/_e',{method:'POST',body:String(e.stack||e)})})},900)</script>""" % (lang, pre, js, post)
    class Hd(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
        def do_GET(s):
            if s.path.startswith("/_"): b = (json.dumps(steps) if s.path == "/_s" else page).encode(); s.send_response(200); s.send_header("Content-Type", "application/json" if s.path == "/_s" else "text/html"); s.end_headers(); s.wfile.write(b)
            else: super().do_GET()
        def do_POST(s): b = s.rfile.read(int(s.headers["Content-Length"])); q.put((s.path, b)); s.send_response(200); s.end_headers()
        def log_message(s, *a): pass
    sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Hd); threading.Thread(target=sv.serve_forever, daemon=True).start(); prof = tempfile.mkdtemp()
    ch = subprocess.Popen([S.CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--user-data-dir=" + prof, "--window-size=%d,%d" % (size[0], size[1] + 87), "http://127.0.0.1:%d/_t" % sv.server_address[1]], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        while True:
            k, b = q.get(timeout=240)
            if k == "/_z": KEEP.append(b.decode()); break
            if k == "/_e": raise RuntimeError(b.decode())
            yield Image.open(io.BytesIO(b)).convert("RGB")
    finally: ch.terminate(); ch.wait(); sv.shutdown(); shutil.rmtree(prof, True)


def both(up, lo):
    f = Image.new("RGB", (W, H * 2 + 8), (24, 24, 28)); f.paste(Image.fromarray(up).resize((1024, 720), 0).resize((W, H), Image.BOX), (0, 0)); f.paste(lo if lo.size == (W, H) else lo.resize((W, H)), (0, H + 8)); return f


STAR = [[34, 126], [76, 82], [120, 62], [162, 92], [172, 146], [252, 150], [272, 86]]      # theme/app.js の P と同じ
if __name__ == "__main__":
    # movie.py [曲 難しさ] [ja|en] [still] [名前]：1回目（ところどころ外す）を自己ベストとして保存させ，2回目を撮る
    num = [int(x) for x in sys.argv[1:] if x.isdigit()] + [0, 2][len([x for x in sys.argv[1:] if x.isdigit()]):]; song, diff = num[:2]; lang = "en" if "en" in sys.argv else "ja"; n = NB(sound=True)
    m = META[song]; C = [x["f"] for x in m["charts"][diff] if x["typ"] in PLAYABLE]; at = lambda q: C[min(len(C) - 1, int(len(C) * q))]; E = m["end"]; steps, ups, pos = [], [], []
    for k, (f, up, v, tp) in enumerate(play(n, diff, 1, [(at(.02), at(.1)), (at(.3), at(.35)), (at(.7), at(.76))], {}, 99999, song=song)):
        if k % 4 == 0: steps.append({"v": v, "q": 1})
    steps[0].update(bake=1); print("1回目", n.counts())
    # 見せ場：弾きはじめ／7つそろってからの山場（星にもさわる）／くずれる所／結果
    a = at(.38); cuts = [(C[0] - 40, C[0] + 300), (a, a + 900), (at(.62) - 60, at(.62) + 300), (E - 190, E)]; miss = [(at(.62), at(.62) + 130)]; t = at(.45) + 120; touch = {t: 0, t + 60: 0, t + 120: 2, t + 180: 2, t + 240: 5, t + 300: 5}
    shots = {C[0] + 20: "star0", at(.2): "growing", at(.43): "star7", t + 30: "star7_touch", at(.62) + 90: "miss"}; tail = 0; snd = b""; n.buf.clear()
    for k, (f, up, v, tp) in enumerate(play(n, diff, 1, miss, touch, 99999, song=song)):
        tail += f == 99999; use = any(a <= f < b for a, b in cuts) or 0 < tail < 190; st = {"v": v, "p": [STAR[tp]] if tp is not None else []}
        if k % 2 and use: st["v"] = None
        if use or k % 2 == 0 or tp is not None or f in shots:
            if not use and f not in shots: st["n"] = 1
            else: ups.append(up); pos.append((f, use, tail))
            steps.append(st)
        if use: snd += b"".join(n.buf)
        n.buf.clear()
    print("2回目", n.counts(), "星", bin(n.rd("io_star")).count("1"), "処理落ち", n.rd("io_lag"), len(steps), "コマ"); n.buf = [snd]; tag = m["file"] + "_" + m["title"].split()[0].lower() + ("_en" if lang == "en" else ""); out = OUT + "/movie_" + tag; ff = None; i = 0
    if "still" not in sys.argv:
        n.wav(out + ".wav"); ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H * 2 + 8), "-r", "60.0988", "-i", "-", "-i", out + ".wav", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out + ".mp4"], stdin=subprocess.PIPE)
    for lo in chrome(steps, lang):
        f, use, tail = pos[i]; im = both(ups[i], lo); i += 1; nm = shots.pop(f, None) or ("result" if tail == 185 else None)
        if use and ff: ff.stdin.write(im.tobytes())
        if nm: im.save(OUT + "/scene_%s_%s.png" % (tag, nm))
    if ff: ff.stdin.close(); ff.wait(); os.remove(out + ".wav"); print(out + ".mp4")
    print("撮れなかった絵", shots)
