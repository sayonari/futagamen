"""宴（日誌・ビンゴ・お題・伏せる切り替え）の自動試験の部品．ドラゴンクエスト 1〜4 の verify_stream.py が使う．
本物の ROM を動かし，6 コマごとに値を下画面（dist のプログラム．games/dq1/stream_harness.js）へ渡す．下画面の時計もコマ数で進む．"""
import json, os, pickle, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib, shot
from nesrun import Nes


class Show:
    def __init__(self, gid, query="", store=None, seed=1, nes=None):
        self.g = gamelib.game(gid); self.gid = gid; self.pts = gamelib.points(self.g, ext=True); self.nes = nes or Nes(game=gid); self.first = True; self.wrote = []; self.t = 1.8e12; self.ng = 0; self.n = 0; self.ext = True; self.keep = None
        self.open(query, store, seed)
    def open(self, query="", store=None, seed=1):
        f = "-"
        if store: f = os.path.join(self.g["cache"], "stream_store.json"); json.dump(store, open(f, "w"))
        self.p = subprocess.Popen(["node", os.path.join(HERE, "stream_harness.js"), self.g["theme_dist"], query, str(seed), f], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert self.p.stdout.readline().strip() == "ready"; self.first = True
    def ask(self, **m):
        self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline()); assert not r["err"], r["err"]; self.wrote += r["w"]; return r
    def close(self): self.p.kill(); self.p.wait()
    def values(self):
        v = gamelib.read_all(self.nes, self.pts)
        if not self.ext: v = {q[0]: v[q[0]] for q in gamelib.points(self.g)}
        return v
    def feed(self, quick=True): self.t += 100; self.ask(v=self.values(), first=self.first, now=self.t, quick=quick); self.first = False
    def run(self, frames, *hold):
        self.nes.hold(*hold)
        for _ in range(frames):
            if self.keep: self.keep()
            self.nes.run(1); self.n += 1
            if self.n % 6 == 0: self.feed()
        self.nes.pad = 0
    def keys(self, s):
        for k in s.split():
            if k[0] == "w": self.run(int(k[1:]))
            else: self.run(4, k); self.run(20)
    def load(self, state): self.nes.load_state(pickle.load(open(os.path.join(self.g["cache"], state + ".st"), "rb")) if isinstance(state, str) else state); self.nes.run(1); self.first = True
    def js(self, e): return self.ask(js=e)["r"]
    def lucky(self, state, prep, act, seen, tries=60, step=7, wait=12):
        """運まかせの出来事（会心の一撃など）：まず下画面なしで，待つコマ数を変えながら探し，見つかった待ち方で下画面つきにやり直す"""
        for t in range(tries):
            self.load(state); prep(); f = self.feed; self.feed = lambda quick=True: None; hit = False
            try:
                self.run(6 + t * step); act(); hit = seen()
                for _ in range(wait * 4):
                    if hit: break
                    self.run(8); hit = seen()
            finally: self.feed = f
            if hit: self.load(state); prep(); self.run(6 + t * step); act(); self.run(60 + 30 * wait); return t
        return -1
    def st(self): return self.js("JSON.parse(JSON.stringify(UT.dbg().st))")
    def c(self, k): return self.js("UT.dbg().st.c[%s]||0" % json.dumps(k))
    def log(self): return [(e["s"], bool(e.get("x"))) for e in self.st()["log"]]
    def has(self, s): return any(s in a and not x for a, x in self.log())
    def tap(self, name): return self.ask(tap=name)["ok"]
    def check(self, ok, msg): print(("  OK " if ok else "  NG ") + msg, flush=True); self.ng += not ok; return ok
    def texts(self): return self.ask(draw=1, texts=1)["texts"]
    def redraw(self): self.js("(function(){var t=DK.tex;DK.tex=function(k,w,h,f){DK.drop(k);return t(k,w,h,f)}})()")      # 作り置きの絵も毎回描かせる（中の文字を調べるため）
    def bingo(self, *ids):
        """試験用：確かめたいマスだけをまん中のまわりに置いたカードにする（判定そのものは本物の値で行う）"""
        self.js("(function(ids){UT.deal(0);var b=UT.dbg().st.bingo;ids.forEach(function(q,i){var k=i<12?i:i+1,j=b.c.indexOf(q);if(j>=0)b.c[j]=b.c[k];b.c[k]=q;});b.m={12:1};})(%s)" % json.dumps(ids))
    def marked(self): return self.js("(function(){var b=UT.dbg().st.bingo;return b.c.filter(function(q,i){return b.m[i]&&i!==12;});})()")
    def picture(self, name, query="", store=None, taps=(), n=6, lang=""):
        """いまの値と，渡した保存の中身で，本物の下画面（Chrome）を 1 枚撮る → .cache/<id>/shots/st_<名前>.png"""
        import urllib.parse
        steps = [{"v": self.values(), "wait": 1}] * 4 + [{"tap": list(t), "wait": 30} for t in taps] + [{"v": {}, "wait": 1}] * n; d = os.path.join(self.g["cache"], "shots"); os.makedirs(d, exist_ok=True); p = os.path.join(d, "st_%s.png" % name)
        r = shot.shot(self.gid, p, query + (("&lang=" + lang) if lang else "") + "&store=" + urllib.parse.quote(json.dumps(store or {}, ensure_ascii=False, separators=(",", ":"))), json.dumps(steps)); self.check(bool(r) and not r["errors"] and not r["writes"], "画面写真 %s" % os.path.relpath(p, ROOT)); return p
    def done(self):
        self.check(not self.wrote, "宴のページは，ゲームへ何も書きこまない（%d 回）" % len(self.wrote)); self.close(); print("NG %d" % self.ng); sys.exit(1 if self.ng else 0)


def demo(log, c, hard, cells, marks, odai=None, vis=(), **sets):
    """画面写真のための仮の記録（日誌の文・数・ビンゴの札は，試験で実際に出たのと同じ形）"""
    n = len(log); st = {"spoil": False, "pw": False, "note": True, "mode": 0}; st.update(sets)
    return {"v": 1, "clock": 5025000, "c": c, "rew": 2, "seq": n, "seg": 1, "log": [{"i": i + 1, "t": t, "s": a, "p": p, "u": 0, "b": b, "x": x} for i, (t, a, p, b, x) in enumerate(log)], "cps": [], "once": {}, "vis": {v: 1 for v in vis}, "hard": hard, "today": {"t": 0, "d": 1798620000000, "c": {}, "r": 0, "q": 0},
            "bingo": {"c": cells[:12] + ["free"] + cells[12:], "m": {str(m): 1 for m in marks + [12]}, "base": {}, "l": 1, "mode": 0, "n": 1}, "odai": odai, "set": st, "arr": "", "ld": 1.8e12}


def sheet(paths, out, cols=3):
    from PIL import Image
    ims = [Image.open(p).convert("RGB") for p in paths]; w, h = ims[0].size; S = Image.new("RGB", (w * cols, h * ((len(ims) + cols - 1) // cols)))
    for i, m in enumerate(ims): S.paste(m.resize((w, h)), (i % cols * w, i // cols * h))
    S.save(out); print(out)


def common(s, code):
    """作品によらない確かめ：カードの札，段階，1 列そろったときの祝い，ルーレット，数え直し"""
    tot = s.js("[0,1,2].map(function(l){return %s.filter(function(c){return c.l===l}).length})" % code); s.check(sum(tot) >= 40, "マスの数 はじめ・なかば・後半 %s＝%d" % (tot, sum(tot))); ids = s.js("%s.map(function(c){return c.i})" % code); s.check(len(ids) == len(set(ids)), "マスの番号に重なり無し")
    for m in range(3): s.js("UT.deal(%d)" % m); c = s.js("UT.dbg().st.bingo.c"); s.check(len(set(c)) == 25 and None not in c, "段階 %d のカードが 25 マス，重なり無し" % m)
    s.js("(function(){var b=UT.dbg().st.bingo;b.c[4]='sel';b.m={12:1,0:1,1:1,2:1,3:1};b.l=0;UT.play('sell',{g:1})})()"); s.check(s.js("UT.dbg().st.bingo.l") == 1 and s.has("ビンゴが 1列 そろった！") and s.js("!!UT.dbg().cheer"), "1 列そろって祝う")
    s.js("UT.dbg().st.odai=null"); s.ask(draw=90); n = s.js("DS.dbgTab||0"); s.check(s.tap("ut:sub3") and s.tap("ut:spin"), "ルーレットを回す"); s.ask(draw=30); mid = s.js("!!UT.dbg().spin.done"); s.ask(draw=40); s.check(not mid and s.js("UT.dbg().spin.done") and s.st()["odai"]["s"] == "run", "回って止まり，お題が決まる：%s" % s.st()["odai"]["i"])
    s.tap("ut:sub1"); s.tap("ut:today"); k = s.st()["today"]["c"].get("kill", 0); s.tap("ut:today"); s.check(s.st()["today"]["c"].get("kill", 0) == s.c("kill") and s.st()["hard"] is None, "きょうの冒険を，2 度押しで数え直す（%d → %d）" % (k, s.c("kill")))


def odai(s, i): s.js("(function(){var S=UT.dbg().st;S.odai={i:'%s',n:(S.odai?S.odai.n:0)+1,t:S.clock,p:0,s:'run',c:JSON.parse(JSON.stringify(S.c)),wait:0}})()" % i)


def rows(gid):
    """app.js の字の並び → 字：番号（文の検索に使う）"""
    import re
    s = open(os.path.join(ROOT, "games", gid, "theme", "app.js"), encoding="utf-8").read(); L = json.loads("[" + re.search(r"ROWS = \[(.*?)\]", s, re.S).group(1) + "]"); d = {}
    for r, l in enumerate(L):
        for i, c in enumerate(l): d.setdefault(c, r * 16 + i)
    return d


def shoot(s, key, tab, log, c, hard, cells, vis, lang="", book=None, extra=()):
    """宴の 5 ページ，ルーレット，祝い，名前を伏せた地図と図鑑を撮り，1 枚にまとめる．extra：[(名前, 状態, 問い合わせ, 設定, ほかの保存)]"""
    D = demo(log, c, hard, cells, [0, 1, 2, 3, 4, 9, 11, 14, 18, 20], {"i": "ns3", "n": 1, "t": 0, "p": 1, "s": "run", "c": {}, "wait": 0}, vis)
    def st(**k): q = json.loads(json.dumps(D)); q["set"].update(k); return {key: q}
    P = [s.picture("%s%d" % (lang, i), "tab=%d&sub=%d%s" % (tab, i, "&cell=7" if i == 2 else ""), st(), lang=lang) for i in range(5)]
    q = st(); q[key]["odai"] = None; P.append(s.picture(lang + "spin", "tab=%d&sub=3" % tab, q, [(248, 192)], 20, lang=lang)); q = st(); b = q[key]["bingo"]; b["m"] = {"12": 1, "0": 1, "1": 1, "3": 1, "4": 1}; b["l"] = 0; b["c"][2] = "gno"
    w = s.poor(); P.append(s.picture(lang + "cheer", "tab=%d&sub=2" % tab, q, n=14, lang=lang)); w and w()
    P.append(s.picture(lang + "hide_map", "tab=0", st(spoil=True), lang=lang)); P.append(s.picture(lang + "hide_book", "tab=%d" % book, st(spoil=True), lang=lang))
    for name, state, query, sets, other in extra: s.load(state); s.run(30); P.append(s.picture(lang + name, query, dict(st(**sets), **(other or {})), lang=lang))
    sheet(P, os.path.join(s.g["cache"], "shots", "st_sheet%s.png" % lang)); return P
