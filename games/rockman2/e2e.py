"""下画面のプログラム（dist の app.js そのもの）をエミュレータにつないで動かす通し試験．先に tools/build.py rockman2．
  python3 games/rockman2/e2e.py
ヘッドレスの Chrome が 0.1 秒ごとに /ram.json を読みに来るたびにエミュレータを6コマ進め，/_write で届いた書き込みをコマの切れ目で
メモリへ入れる（tools/play.py と同じ受け渡し）．タッチとボタン操作は「何回目の読み取りか」で指定する．
結果は .cache/rockman2/shots/e2e_*.png（左＝ゲーム画面，右＝下画面）．"""
import base64, http.server, json, os, re, subprocess, sys, threading
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm2lib import CACHE, ROOT, nes_at, chr_ram, weapon_set
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
from nesrun import BUTTONS
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
G = gamelib.game("rockman2"); PTS = gamelib.points(G); THEME = G["theme_dist"]
PAGE = """<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{image-rendering:pixelated;display:block}</style><body><canvas id="c"></canvas><pre id="o"></pre>
<script>window.onerror=function(m,s,l,c){document.getElementById('o').textContent+='ERR '+m+' @'+l+':'+c+'\\n'}</script>
SCRIPTS
<script>(function(){var taps=__TAPS__,shots=__SHOTS__,end=__END__,n=0,f=window.fetch,o=document.getElementById('o'),cv=document.getElementById('c');
function tap(x,y){var r=cv.getBoundingClientRect();cv.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+x/320*r.width,clientY:r.top+y/240*r.height,bubbles:true}))}
window.fetch=function(u,a){var p=f(u,a);if(String(u).indexOf('/ram.json')===0)p.then(function(){setTimeout(function(){n++;
 taps.forEach(function(t){if(t[0]===n)tap(t[1],t[2])});
 if(shots.indexOf(n)>=0){DS.redraw();o.textContent+='SHOT'+n+'='+cv.toDataURL()+'@@\\n'}
 if(n===end){if(DS.err)o.textContent+='ERR '+DS.err+'\\n';o.textContent+='LOG'+JSON.stringify(DS.log)+'\\nEND\\n';window.fetch=function(){return new Promise(function(){})}}},5)});return p}})();</script>"""


def run(state, setup=None, taps=(), pads=(), shots=(), end=100, per_poll=6, watch=None):
    """taps=[(回,x,y)]，pads=[(開始回,終了回,ボタン名…)]，shots=[回…]．戻り値：{回: (ゲーム画面, 下画面)}，書き込みの記録，watch の記録"""
    nes = nes_at(state)
    if setup: setup(nes)
    st = {"n": 0, "writes": [], "frames": {}, "log": [], "all": [], "applied": []}
    lock = threading.Lock()
    html = open(os.path.join(THEME, "index.html"), encoding="utf-8").read()
    scripts = "".join('<script src="%s"></script>' % s for s in re.findall(r'<script src="([^"]+)"', html))
    page = (PAGE.replace("SCRIPTS", scripts).replace("__TAPS__", json.dumps([list(t) for t in taps])).replace("__SHOTS__", json.dumps(list(shots))).replace("__END__", str(end))).encode()

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k): super().__init__(*a, directory=THEME, **k)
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
                    for i in range(per_poll):
                        ws = st["writes"][:WPF]; del st["writes"][:WPF]          # 書き込みはコマの切れ目に少しずつ届く
                        for a, v in ws:
                            if a == 0xA9: st["applied"].append((n, v, [s for s in range(2, 16) if nes.ram[0x420 + s] & 0x80]))   # 武器番号が入る瞬間に残っている弾
                            nes.poke(a, v)
                        nes.pad = pad; nes.run(1)
                        if watch: st["log"].append(watch(nes, n))
                    if n in shots: st["frames"][n] = nes.frame.copy()
                    ram = nes.ram
                    body = json.dumps(gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())).encode()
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
    url = "http://127.0.0.1:%d/_e2e?fresh=1" % srv.server_address[1]
    dom = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--dump-dom", "--window-size=640,480", "--virtual-time-budget=%d" % (end * 250 + 5000), url],
                         capture_output=True, text=True).stdout
    srv.shutdown()
    pre = re.search(r'<pre id="o">(.*?)</pre>', dom, re.S); pre = pre.group(1) if pre else ""
    for e in re.findall(r"ERR [^\n]*", pre): print(e)
    if "END" not in pre: print("!! 最後まで進まなかった（読み取り %d 回）" % st["n"])
    out = {}
    for n, b64 in re.findall(r"SHOT(\d+)=data:image/png;base64,([^@]+)@@", pre):
        import io
        out[int(n)] = (st["frames"].get(int(n)), np.array(Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB").resize((320, 240), Image.NEAREST)))
    nes.applied = st["applied"]
    return out, st["all"], st["log"], nes


WPF = 1     # 1コマに届く書き込みの数（実機では不明．1＝いちばん遅い想定）


def sheet(res, path, order=None):
    keys = order or sorted(res)
    a = np.zeros((244 * len(keys), 256 + 4 + 320, 3), np.uint8); a[:] = 50
    for i, k in enumerate(keys):
        top, bot = res[k]
        if top is not None: a[i * 244:i * 244 + 240, 0:256] = top
        a[i * 244:i * 244 + 240, 260:580] = bot
    Image.fromarray(a).save(os.path.join(CACHE, "shots", path))


def cell(w): return (4 + (w % 4) * 78 + 30, 32 + (w // 4) * 42 + 20)


def all_weapons(nes):
    nes.poke(0x9A, 0xFF); nes.poke(0x9B, 7); nes.run(2)


def late(prg, pages):
    ok = True
    # 5) 転送の途中で別の武器に替える（M → 途中で A）．最後に A の絵がそろうか
    res, writes, log, nes = run("air", all_weapons, taps=[(5,) + cell(7), (25,) + cell(2)], pads=[(170, 171, "b")], shots=[24, 40, 172], end=176)
    good = nes.ram[0xA9] == 2 and chr_ram(nes, 0x900, 0xA00) == weapon_set(prg, 5, pages[2])
    print("途中で替える（M→A）: $A9=%d 絵が A の組と同じ=%s" % (nes.ram[0xA9], good)); ok &= good
    sheet(res, "e2e_change.png")
    # 6) 転送の途中でポーズ画面を開いて閉じる．閉じたあとの CHR 全体が「転送が終わってから同じ操作をしたとき」と同じか
    def menu_case(t_open):
        return run("air", all_weapons, taps=[(5,) + cell(2)], pads=[(t_open, t_open + 1, "start"), (t_open + 20, t_open + 21, "start")], shots=[t_open + 8, t_open + 45], end=t_open + 50)
    ref = menu_case(130); want = chr_ram(ref[3])
    bad = []
    for t in (9, 10, 11, 12, 13, 14, 17, 23, 31, 44):
        res, writes, log, nes = menu_case(t)
        same = chr_ram(nes) == want and nes.ram[0xA9] == 2 and nes.ram[0x29] == 0x0E
        if not same: bad.append(t)
        if t == 13: sheet(res, "e2e_menu.png")
    print("転送中にポーズ画面: 開く時機を10通り変えて，閉じたあとの絵が基準と違ったもの=%s（空なら正しい）" % bad); ok &= not bad
    # 7) 切り替えたあとにやられる → 再開後は P に戻る．もう一度 M をタッチすると絵を送り直すか
    def fall(nes):
        all_weapons(nes)
    watch = lambda nes, n: (n, int(nes.ram[0xA9]), int(nes.ram[0xA8]))
    res, writes, log, nes = run("air", fall, taps=[(5,) + cell(7), (140,) + cell(7)], pads=[(30, 60, "right")], shots=[28, 120, 139, 250], end=255, watch=watch)
    lives = sorted(set(l[2] for l in log)); again = len([1 for n, a, v in writes if n >= 140])
    good = nes.ram[0xA9] == 7 and chr_ram(nes, 0x900, 0xA00) == weapon_set(prg, 5, pages[7]) and len(lives) == 2 and again > 200
    print("やられたあと: 残機 %s，再開後の再タッチで書いたバイト数 %d，$A9=%d，絵が M の組と同じ=%s" % (lives, again, nes.ram[0xA9], chr_ram(nes, 0x900, 0xA00) == weapon_set(prg, 5, pages[7]))); ok &= good
    sheet(res, "e2e_death.png")
    # 8) ボス前の扉をくぐりながら切り替える（ゲーム自身がボスの絵を送る場面）．ボスの絵（$0A00〜）が壊れないか
    def corridor(nes):
        all_weapons(nes)
        for i in range(40): nes.poke(0x4A0, 0xF4); nes.run(1)
        for i in range(700): nes.poke(0xB0, 2); nes.run(1)
        all_weapons(nes)
    def door_case(taps):
        watch = lambda nes, n: (n, int(nes.ram[0xB1]))
        return run("air", corridor, taps=taps, pads=[(1, 75, "right")], shots=[20, 40, 110, 215], end=220, watch=watch)
    ref = door_case([]); want = chr_ram(ref[3], 0xA00, 0x2000); bad = []; done = []
    for t in (3, 8, 12, 14, 16, 18, 20, 22, 24, 28):
        res, writes, log, nes = door_case([(t,) + cell(2)])
        same = chr_ram(nes, 0xA00, 0x2000) == want and nes.ram[0xB1] >= 2
        sw = nes.ram[0xA9] == 2
        if sw: done.append(t)
        if not same or (sw and chr_ram(nes, 0x900, 0xA00) != weapon_set(prg, 5, pages[2])): bad.append(t)
        if t == 12: sheet(res, "e2e_door.png")
    print("扉をくぐりながら切り替え: タッチの時機を10通り変えて，ボスの絵か武器の絵が基準と違ったもの=%s（空なら正しい）．切り替わったのは %s（扉の動作中のタッチは受け付けない）" % (bad, done))
    ok &= not bad and len(done) >= 2
    return ok


def main():
    prg = gamelib.prg(gamelib.rom_bytes(G))
    pages = prg[0x35664:0x35664 + 12]
    ok = True
    only = sys.argv[1:]
    if only and only[0] == "late": return late(prg, pages)
    # 1) 全武器：タッチ → 絵の転送が終わるまで待つ → 撃つ．PPU の絵がゲーム本来のポーズ画面で切り替えたときと同じかを見る
    for w in range(1, 12):
        x, y = cell(w)
        res, writes, log, nes = run("air", all_weapons, taps=[(5, x, y)], pads=[(150, 151, "b"), (154, 155, "b")], shots=[4, 12, 156], end=160)
        want = weapon_set(prg, 5 if w < 9 else 0, pages[w]); got = chr_ram(nes, 0x900, 0xA00); r = nes.ram
        t_first = None
        good = r[0xA9] == w and got == want
        ok &= good
        print("武器 %2d: $A9=%d 色=%02X %02X  絵がポーズ画面経由と同じ=%s  書き込み %d バイト（最後は読み取り %d 回目）  エネルギー %s" %
              (w, r[0xA9], r[0x368], r[0x369], got == want, len(writes), writes[-1][0] if writes else 0, list(r[0x9C:0xA7])))
        if w in (1, 2, 7, 8): sheet(res, "e2e_weapon%02d.png" % w)
    # 2) 弾が残っているあいだは待つ：バスターを撃った直後に M をタッチ
    x, y = cell(7)
    watch = lambda nes, n: (n, int(nes.ram[0xA9]), [int(nes.ram[0x420 + s]) >> 7 for s in range(2, 6)])
    res, writes, log, nes = run("air", all_weapons, taps=[(11, x, y)], pads=[(9, 10, "b")], shots=[11, 12, 20, 40], end=60, watch=watch)
    sw = next((n for n, a, v in writes if a == 0xA9), None)
    fired = any(any(l[2]) for l in log if l[0] in (10, 11, 12))
    print("弾が残っているとき: タッチは読み取り 11 回目（そのとき弾あり=%s），武器番号が入ったのは %s 回目，その瞬間に残っていた枠=%s（空なら正しい）" %
          (fired, sw, nes.applied[0][2] if nes.applied else "書かれず"))
    ok &= fired and sw is not None and sw > 11 and nes.applied and not nes.applied[0][2] and nes.ram[0xA9] == 7
    sheet(res, "e2e_busy.png")
    # 3) 持っていない武器は選べない（武器なしの状態でタッチ）
    res, writes, log, nes = run("air", None, taps=[(5,) + cell(7), (15,) + cell(1)], shots=[8, 18], end=25)
    print("持っていない武器: 書き込み %d バイト（0 なら正しい） $A9=%d" % (len(writes), nes.ram[0xA9])); ok &= not writes
    sheet(res, "e2e_notowned.png")
    # 4) ボス戦：W に切り替えて投げる（エアーマンに当たって体力が減るか）
    def boss_setup(nes): all_weapons(nes)
    pads = []
    for k in range(8): pads += [(60 + k * 12, 61 + k * 12, "b"), (62 + k * 12, 64 + k * 12, "right")]
    watch = lambda nes, n: (n, int(nes.ram[0x6C1]))
    res, writes, log, nes = run("air_boss_plain", boss_setup, taps=[(5,) + cell(3)], pads=pads, shots=[4, 30, 80, 150], end=160, watch=watch)
    hps = sorted(set(l[1] for l in log), reverse=True)
    print("ボス戦で W: $A9=%d ボスの体力の推移 %s" % (nes.ram[0xA9], hps)); ok &= nes.ram[0xA9] == 3 and len(hps) > 1
    sheet(res, "e2e_boss.png")
    ok &= late(prg, pages)
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
