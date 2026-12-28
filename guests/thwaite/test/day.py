"""指の操作だけで，日曜の夜（1時〜5時）を守りきって月曜へ進む：python3 test/day.py [遅れのコマ数] [日数]
町のお話も指で送る．2時の途中で下画面を閉じて開き直す"""
from desk import *
LAG, DAYS = [int(x) for x in (sys.argv[1:] + ["1", "1"][len(sys.argv) - 1:])]; K = 1.1
t = Two(lag=LAG); n = t.nes; ram = lambda a, k=1: [int(x) for x in n.peek(a, k)] if k > 1 else int(n.peek(a, 1)[0])
def until(s, k=1500):
    for i in range(k):
        if t.st and t.st["s"] == s: return
        t.step()
    raise SystemExit("待っても %s にならない：%s" % (s, t.st))
def main():
    until("notice"); t.step(40); t.tap(160, 187, 20); until("title"); t.step(20); t.tap(80, 139, 30); shots = hits = 0; last = {}; hour = (-1, -1); log = []; ammo = [0, 0]; reopen = False
    for f in range(60 * 60 * 12 * DAYS):
        if not t.st: t.step(); continue
        s = t.st["s"]; h = (ram(0x3DB), ram(0x3DC))
        if h[0] >= DAYS: break
        if s == "talk": t.tap(120, 168, 12); continue
        if s == "play" and ram(0x3C) == 2 and h != hour: hour = h; last = {}; print("%s曜 %d時" % ("日月火水木金土"[h[0]], h[1] + 1), "家", sum(1 for i, x in enumerate(ram(0x3CC, 12)) if x and i not in (2, 9)), "発射台", [ram(0x3CE) > 0, ram(0x3D5) > 0], flush=True)
        if s == "play" and h == (0, 1) and ram(0x305) == 6 and not reopen: reopen = True; b = n.ram.copy(); t.open(); t.step(1); print("下画面を開き直した")
        if ram(0x3C) == 7: raise SystemExit("町が無くなった")
        if t.st["act"] and max(t.st["free"]) > 0 and not t.st["q"]:
            c = [a for a in t.st["aims"] if a["aim"] and a["eta"] > 0 and t.f - last.get(a["i"], (-999, 0))[0] > 75]; c = [a for a in c if a["aim"][1] > 30 or a["t"]]; c = [a for a in c if ram(0x3CC + a["h"]) > 0 or a["t"]]
            if c: a = min(c, key=lambda a: (a["t"] == 0, a["eta"])); last[a["i"]] = (t.f, 0); a0 = ram(0x3E4, 2); t.tap(a["aim"][0] * K, a["aim"][1] * K, 9); assert sum(ram(0x3E4, 2)) == sum(a0) - 1 or ram(0x3C) != 2, (a0, ram(0x3E4, 2)); shots += 1; x, y = ram(0x4DE), ram(0x4E2); assert abs(x - a["aim"][0]) < 14 and abs(y - a["aim"][1]) < 14, (x, y, a); continue
        t.step(1)
    assert ram(0x3DB) >= DAYS, "日が進まない"; print("%s曜になった．打った花火" % "日月火水木金土"[ram(0x3DB)], shots, "のこった家", sum(1 for i, x in enumerate(ram(0x3CC, 12)) if x and i not in (2, 9)), "／10")
    ok = {0x4DE, 0x4E2, 0x4DC, 0x4E0, 0x4E4, 0x4E6, 0x4E8, 0x4EA, 0x34, 0x3D}; assert set(t.wrote) <= ok, t.wrote; print("書いた番地", sorted("%04X" % a for a in t.wrote)); t.close()
main()
