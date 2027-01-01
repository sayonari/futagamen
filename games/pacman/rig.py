"""本物のゲームと本物の下画面を，コマ数をそろえてつないで動かす台（ほかの本の試験からも使う．端末と同じ入口 updateData / emulink を通る）．
  r = Rig("pacman", "lang=ja"); r.run(120); r.press("start"); r.hold("left"); r.run(60); r.tap(160, 100); r.shot("play1")
  r.shot は，上＝ゲーム，下＝下画面の写真を .cache/<id>/shots/ に残す．root に .cache/us/root を渡すと米国版で動く．p2 は 2P のボタン"""
import base64, dis, inspect, io, json, os, pickle, sys      # dis は tools/dis.py に隠される前に読んでおく
try: from playwright.sync_api import sync_playwright
except ImportError: sync_playwright = None
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HOOK = """window.setInterval=()=>0;window.__w=[];window.__r=[];window.__p=[];
window.emulink={lang:()=>LANG,writes:s=>{JSON.parse(s).forEach(w=>__w.push(w))},press:(m,f)=>__p.push([m,f]),buzz:()=>{},log:s=>{window.__e=s},read:(a,n,cb)=>{__r.push([a,n,cb])}};"""


class Rig:
    def __init__(self, gid, query="", root=R, store=None, web=True):
        sys.path.insert(0, os.path.join(root, "tools"))
        import gamelib, nesrun; self.gl = gamelib
        class N(nesrun.Nes):
            pad2 = 0
            def _on_input(self, port, device, index, id_):
                p = self.pad if port == 0 else self.pad2 if port == 1 else 0
                return 0 if device != 1 else p if id_ == 256 else p >> id_ & 1
        self.B = nesrun.BUTTONS; self.g = gamelib.game(gid); self.n = N(game=gid); self.pts = gamelib.points(self.g, ext=True)
        self.out = os.path.join(self.g["cache"], "shots"); os.makedirs(self.out, exist_ok=True); self.log = []; self.auto = [0, 0]; self.acc = 0; self.names = []; self.page = None; self.last = None
        if web:
            self.pw = sync_playwright().start(); self.br = self.pw.chromium.launch(channel="chrome")
            self.open(query, store)

    def open(self, query="", store=None):
        """下画面を（別の言葉や設定で）開き直す"""
        if self.page: self.page.close()
        lang = "en" if "lang=en" in query else "ja"
        self.ctx = self.br.new_context(viewport={"width": 640, "height": 480}); self.page = p = self.ctx.new_page(); self.errs = []; p.on("pageerror", lambda e: self.errs.append(str(e)))
        t = self.g["theme_dist"]
        def serve(rt):
            f = os.path.join(t, rt.request.url.split("/", 3)[3].split("?")[0] or "index.html")
            if os.path.exists(f): rt.fulfill(path=f)
            else: rt.fulfill(status=404, body="")
        p.route("**/*", serve); p.add_init_script(HOOK.replace("LANG", json.dumps(lang)) + "".join("if(!localStorage.getItem(%s))localStorage.setItem(%s,%s);" % (json.dumps(k), json.dumps(k), json.dumps(json.dumps(v))) for k, v in (store or {}).items()))
        p.goto("http://ds.local/?" + query); p.wait_for_function("window.DS&&DS.g"); p.wait_for_timeout(150); self.again = True

    def values(self): return self.gl.read_all(self.n, self.pts)

    def feed(self, draw=None):
        if not self.page: return
        self.acc += 1.5 if draw is None else draw; k = int(self.acc); self.acc -= k
        b = base64.b64encode(json.dumps({"values": self.values(), "isConnected": True}).encode()).decode()
        r = self.page.evaluate("([b,i,k])=>{updateData(b,i);for(;k>0;k--)DS.redraw();let o={w:__w,p:__p,r:__r.map(q=>[q[0],q[1]]),e:DS.err||window.__e||null};__w=[];__p=[];return o}", [b, self.again, k]); self.again = False
        if r["e"]: raise RuntimeError(r["e"])
        if r["w"]: self.gl.write_all(self.n, r["w"]); self.log += [(self.n.frames, a, v) for a, v in r["w"]]
        for m, f in r["p"]: self.auto = [m, f]
        if r["r"]:
            d = [base64.b64encode((self.n.vpeek(a & 0x3FFF, k) if a & 0x10000 else self.n.peek(a, k)).tobytes()).decode() for a, k in r["r"]]
            self.page.evaluate("d=>{let q=__r.splice(0,d.length);d.forEach((t,i)=>{let s=atob(t),a=new Uint8Array(s.length);for(let j=0;j<a.length;j++)a[j]=s.charCodeAt(j);q[i][2](a)})}", d)

    def run(self, frames, each=None):
        while frames > 0:
            k = min(6, frames); frames -= k
            for _ in range(k):
                pad = self.n.pad
                if self.auto[1] > 0: self.n.pad |= self.auto[0]; self.auto[1] -= 1
                self.n.run(1); self.n.pad = pad
                if each: each(self)
            self.feed()

    def hold(self, *b): self.n.pad = sum(1 << self.B[x] for x in b)
    def hold2(self, *b): self.n.pad2 = sum(1 << self.B[x] for x in b)
    def press(self, b, frames=6, after=12):
        self.hold(*b.split()); self.run(frames); self.n.pad = 0; self.run(after)
    def tap(self, x, y): self.page.mouse.click(x * 2, y * 2); self.feed(1)
    def tap_id(self, i):
        """部品の名前でさわる（場所を書かなくてよい）"""
        p = self.page.evaluate("i=>{let h=window.K&&K.hits.filter(h=>h[0]===i)[0];return h?[Math.min(318,Math.max(1,h[1]+h[3]/2)),Math.min(236,h[2]+h[4]/2)]:null}", i); assert p, "部品がありません " + i; self.tap(*p)
    def js(self, e): return self.page.evaluate(e)
    def dbg(self): return self.js("DS.dbg&&DS.dbg()")
    def bottom(self):
        from PIL import Image
        return Image.open(io.BytesIO(base64.b64decode(self.js("document.getElementById('c').toDataURL()").split(",")[1]))).convert("RGB")
    def shot(self, name, note=""):
        from PIL import Image
        im = Image.new("RGB", (640, 960), (30, 30, 34)); im.paste(Image.fromarray(self.n.frame).resize((512, 480), 0), (64, 0)); im.paste(self.bottom(), (0, 480)); f = os.path.join(self.out, name + ".png"); im.save(f); self.names.append(f); return f
    def sheet(self, name, files=None, cols=4, scale=0.75):
        from PIL import Image
        fs = files or self.names; ims = [Image.open(f if os.sep in f else os.path.join(self.out, f + ".png")) for f in fs]; w, h = int(640 * scale), int(960 * scale); s = Image.new("RGB", (min(cols, len(ims)) * (w + 6), -(-len(ims) // cols) * (h + 6)), (90, 90, 90))
        for i, m in enumerate(ims): s.paste(m.resize((w, h), 1), (i % cols * (w + 6), i // cols * (h + 6)))
        f = os.path.join(self.out, name + ".png"); s.save(f); self.names = []; return f
    def save(self, name): pickle.dump(self.n.save_state(), open(os.path.join(self.g["cache"], name + ".st"), "wb"))
    def load(self, name):
        p = name if os.sep in name else os.path.join(self.g["cache"], name + ".st")
        if not self.n.frames: self.n.run(3)
        self.n.load_state(pickle.load(open(p, "rb"))); self.n.run(1); self.again = True; self.feed()
    def missing(self): return self.js("Object.keys(DS.missing)")
    def close(self): self.br.close(); self.pw.stop()
