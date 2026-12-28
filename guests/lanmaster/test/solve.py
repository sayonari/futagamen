"""指の操作だけで，1面から続けて解く：python3 test/solve.py [面の数] [遅れのコマ数] [始める面]
はじめの面は題名の画面で「1」にさわって始める．途中で下画面を閉じて開き直す．最後に，控えた合言葉から始め直せるかも見る"""
from desk import *
from netsolve import *
N, LAG, S0 = [int(x) for x in (sys.argv[1:] + ["12", "1", "1"][len(sys.argv) - 1:])]
t = Two(lag=LAG); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0]); gm = lambda: [int(x) for x in n.peek(0x300, 256)]
def until(s, k=1500):
    for i in range(k):
        if t.st and t.st["s"] in (s if isinstance(s, tuple) else (s,)): return
        t.step()
    raise SystemExit("待っても %s にならない：%s" % (s, t.st))
def cell(k): b = t.st["B"]; return b["x"] + ((k & 15) - 1 - b["i0"] + .5) * b["c"], b["y"] + ((k >> 4) - 1 - b["j0"] + .5) * b["c"]
def start(l): t.tap(25 + (l - 1) % 10 * 29.8, 86 + (l - 1) // 10 * 25)
def play():
    until("play"); t.step(9); a = gm(); f = solve(a); assert f, "解が見つからない"; f0 = t.f; lv = ram(0xD7) + 1; T0 = ram(0xD4); taps = 0; ks = [k for k in range(256) if a[k]]
    for u, k in enumerate(ks):
        if u == len(ks) // 2 and lv % 3 == 0: t.step(20); b = gm(); t.open(); t.step(12); assert gm() == b or ram(0xCD) or ram(0xCE); assert t.st["s"] in ("play", "clear")
        c = gm()[k]
        while c != f[k] and ram(0xB7): t.tap(*cell(k), 1); c = CW[c]; taps += 1
        t.step(4)
    for z in range(40):      # 勝手に回った所を なおす（後半の面）
        t.step(12); b = gm()
        if t.st["s"] != "play": break
        for k in ks:
            if b[k] != f[k] and ram(0xB7): t.tap(*cell(k), 9)
    until("clear", 400); print("第%d面 部品%d 端末%d さわった回数%d のこり時間 %d/%d" % (lv, len(ks), t.st["terms"], taps, ram(0xD4), T0), flush=True); return lv
until("title"); t.step(60)
if S0 > 1:      # 面の数字から合言葉を ROM の表で引く（試験のためだけ）
    rom = n.romdata; i = rom.index(bytes([0x71, 0x04, 0x25, 0x67, 0x41, 0x32])) + (S0 - 2) * 2; lo, hi = rom[i], rom[i + 1]; t.store["lan.book"] = json.dumps({str(S0 - 1): [hi >> 4, hi & 15, lo >> 4, lo & 15]}); t.open(); t.step(9)
start(S0); done = [play()]
for _ in range(N - 1): t.step(60); t.tap(275, 168, 30); done.append(play())
print("解いた面", len(done), "帳面", {int(k) + 1: "".join(map(str, v)) for k, v in t.st["book"].items()}); L = done[-1]
if L < 50:
    t.step(60); t.tap(275, 168, 30); until("play"); t.step(9); L = ram(0xD7) + 1; t.tap(275, 201, 40); until("menu"); t.step(20); t.tap(160, 168, 60); until("title"); t.step(40); start(L); until("play"); t.step(6); assert ram(0xD7) + 1 == L; print("合言葉で 第%d面から 始め直せた" % L)
bad = set(t.wrote) - {0xE6, 0xE5, 0xE4, 0xE3, 0xE2, 0xE0, 0xDF, 0xB9, 0xD3, 0xEE, 0xD9, 0xDA, 0xDB, 0xDC}; assert not bad, bad; print("書いた番地", sorted("%02X" % a for a in t.wrote), "英語の抜け", len(t.miss)); t.close()
