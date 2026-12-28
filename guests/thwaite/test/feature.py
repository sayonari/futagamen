"""触った所ちょうどに打てるか，連打，ボタンを押したまま，弾切れ，休む，練習，ほかの番地を壊さないか：python3 test/feature.py"""
from desk import *
t = Two(lag=2, lang="en"); n = t.nes; ram = lambda a, k=1: [int(x) for x in n.peek(a, k)] if k > 1 else int(n.peek(a, 1)[0]); K = 1.1
def until(s, k=1500):
    for i in range(k):
        if t.st and t.st["s"] == s: return
        t.step()
    raise SystemExit("待っても %s にならない：%s" % (s, t.st))
until("notice"); t.step(40); t.tap(160, 187, 20); until("title"); t.step(20); t.tap(233, 139, 40); until("practice"); t.step(20)
t.tap(70 + 3 * 33 + 14, 57, 12); t.tap(70 + 47 * 2 + 20, 89, 12); assert (ram(0x3DB), ram(0x3DC)) == (3, 2), "練習の曜日と時刻"; assert ram(0x304) == 64; t.tap(70 + 26, 121, 12); assert ram(0x54) == 0 and ram(0x3D5) == 0; t.tap(70 + 58 * 2 + 26, 121, 12); assert ram(0x54) == 2 and ram(0x3D5) == 1; print("練習：曜日，時刻，発射台を選べる OK")
t.tap(214, 181, 30); until("play"); t.step(20); assert ram(0x3C) == 2; t.tap(301, 152, 6); assert not t.st["guide"]
for gx, gy in ((100, 60), (9, 17), (247, 175), (180, 100)):
    while min(t.st["free"]) < 1: t.step()
    a = ram(0x3E4, 2); t.tap(gx * K, gy * K, 9); assert (ram(0x4DE), ram(0x4E2)) == (gx, gy), (ram(0x4DE), ram(0x4E2), gx, gy); assert sum(ram(0x3E4, 2)) == sum(a) - 1
print("触った所ちょうどに 照準が動いて 1発だけ上がる OK（四隅も）"); t.step(90)
a = ram(0x3E4, 2)
for x in (60, 90, 170, 200): t.tap(x * K, 70 * K, 1)
t.step(24); assert sum(ram(0x3E4, 2)) == sum(a) - 4, (a, ram(0x3E4, 2)); print("すばやい4連打 → 4発 OK", a, "→", ram(0x3E4, 2)); t.step(90)
t.pad = 1 << 8; t.step(20); a = ram(0x3E4, 2); t.tap(200 * K, 50 * K, 12); assert sum(ram(0x3E4, 2)) == sum(a) - 1; t.pad = 0; t.step(90); a = ram(0x3E4, 2); t.pad = 1; t.step(3); t.pad = 0; t.step(6); assert ram(0x3E4, 2)[0] == a[0] - 1; print("ボタンを押したままでも打てる．上のボタンも そのまま効く OK")
t.tap(301, 200, 20); assert t.st["paused"]; a = n.ram.copy(); t.tap(80, 60, 30); b = n.ram; assert (a[0x3CC:0x3E1] == b[0x3CC:0x3E1]).all() and (a[0x3E4:0x506] == b[0x3E4:0x506]).all(); t.tap(141, 99, 20); assert not t.st["paused"]; print("休む・つづける OK（休み中に空へさわっても打たない）")
n.wpoke(0x3E4, 0); n.wpoke(0x3E5, 0); t.step(6); t.tap(100, 90, 8); assert "弾が" in t.st["note"]; print("弾切れの知らせ OK"); t.tap(301, 200, 20); t.tap(141, 139, 60); until("practice"); t.step(9); t.tap(86, 181, 60); until("notice"); print("練習 → 題名 OK"); print("英語の抜け", sorted(t.miss)); print("書いた番地", sorted("%04X" % a for a in t.wrote)); t.close()
