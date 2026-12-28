"""確認用：エミュレータで実際に動かした RAM の値を 2画面目に流す／2画面目が書こうとした値をエミュレータへ入れて確かめる．
  python3 games/smb3/verify.py write  … コースの中で品物を1つずつ使う：タッチ → 書き込み内容 → nes.poke → 姿が変わるかを RAM と画面で確認
  python3 games/smb3/verify.py map    … マップ画面で使う：タッチ → 書き込み → コースに入って姿・P のはね・スターを確認
  python3 games/smb3/verify.py play   … 通し：キノコの家の宝箱 → 1-1 でこのは→フラワー（前の姿がポーチへ戻る）→ ゴール（カード・クリア）→ 1-2 に入って時間切れでやられる
画像は .cache/smb3/shots/ に出る．先に python3 tools/build.py smb3 を実行しておく．"""
import json, sys
from s3 import *
import gamelib, shot as shotmod

G = gamelib.game("smb3"); PTS = gamelib.points(G)
NAMES = {1: "キノコ", 2: "フラワー", 3: "このは", 4: "カエル", 5: "タヌキ", 6: "ハンマー", 8: "Pのはね", 9: "スター"}


def values(nes):
    ram = nes.ram
    return gamelib.decode(PTS, lambda a, n: ram[a:a + n])


class Rec:
    """約 0.1 秒（6 コマ）ごとの値を，変わった分だけ記録する"""
    def __init__(self, nes): self.nes = nes; self.steps = []; self.last = {}

    def run(self, n, *buttons, every=6):
        self.nes.hold(*buttons)
        for i in range(n):
            self.nes.run(1)
            if self.nes.frames % every == 0: self.sample()
        self.nes.pad = 0

    def sample(self):
        v = values(self.nes); d = {k: x for k, x in v.items() if self.last.get(k) != x}
        self.last = v; self.steps.append({"v": d, "wait": 1})      # 変化が無くても届く（実機も約 0.1 秒ごとに届く前提）

    def tap(self, x, y): self.steps.append({"tap": [x, y], "wait": 1})
    def tap_cell(self, i): self.tap(17 + 192 / 7 * (i % 7 + 0.5), 42 + 22 * (i // 7 + 0.5))      # 従来の環境ではいつも 7×4（app.js の layout）


def page(rec, name, pouch, tab=0, extra=None):
    st = {"smb3_ds": dict({"pouch": pouch}, **(extra or {}))}
    steps = rec.steps + ([{"tap": [53 + 107 * tab, 230]}] if tab else [])        # タッチの記録がずれないよう，最後にタブを切り替えて撮る
    r = shotmod.shot("smb3", os.path.join(SH, name), "store=%s" % json.dumps(st), json.dumps(steps))
    assert r and not r["errors"], r
    return [tuple(w) for w in r["writes"]]


def apply(nes, writes):
    for a, v in writes: nes.poke(a, v)


def fmt(ws): return " ".join("%04X=%02X" % w for w in ws)


def use_in_level(nes, rec, pouch, idx, shotname):
    """下画面でポーチの idx 番をタッチ2回 → 出た書き込みをゲームへ入れる．P のはねの2段目も同じ手順で拾う"""
    rec.tap_cell(idx); rec.tap_cell(idx)
    ws = page(rec, "_tmp.png", pouch); new = ws[use_in_level.seen:]; use_in_level.seen = len(ws)
    apply(nes, new); rec.run(60)
    ws2 = page(rec, shotname, pouch); more = ws2[use_in_level.seen:]; use_in_level.seen = len(ws2)
    if more: apply(nes, more); rec.run(30)
    return new, more
use_in_level.seen = 0


def write():
    nes = boot(); load(nes, "lv11"); nes.run(30); S0 = nes.save_state(); frames = []; ok = True
    for item in (1, 2, 3, 4, 5, 6, 9, 8):
        nes.load_state(S0); rec = Rec(nes); use_in_level.seen = 0
        rec.run(72)
        new, more = use_in_level(nes, rec, [item], 0, "write_%d_ds.png" % item)
        r = nes.ram
        if item == 9: good = r[0x553] > 0
        elif item == 8: good = r[0xED] == 3 and r[0x56E] == 0xFF
        else: good = r[0xED] == item
        if item == 8:                      # 本当に飛びつづけられるか：A を連打して画面の上へ
            for i in range(60): nes.press("a", 6, 4)
            r = nes.ram; good = good and r[0x87] != 1 and r[0x56E] == 0xFF
        if item == 9:                      # 本当に無敵か：クリボーへ歩いて当たる
            nes.hold("right"); nes.run(70); nes.pad = 0; r = nes.ram; good = good and r[0xF1] == 0 and r[0xED] == 0 and r[0x553] > 0
        frames.append(nes.frame.copy()); ok &= bool(good)
        print("%-8s 書き込み: %s%s → 姿=%d 星=%d 飛ぶ力=%02X  %s" % (NAMES[item], fmt(new), ("  ／つづき: " + fmt(more)) if more else "", r[0xED], r[0x553], r[0x56E], "OK" if good else "NG"))
    sheet(frames, os.path.join(SH, "write_game.png"), 4)
    assert ok
    # 使えない場面：やられている最中は書かない
    nes.load_state(S0); rec = Rec(nes); nes.poke(0xF1, 1); rec.run(30); rec.tap_cell(0); rec.tap_cell(0)
    ws = page(rec, "write_blocked.png", [3]); print("やられている最中のタッチ → 書き込み", ws); assert not ws
    print("write: すべて OK")


def map_():
    nes = boot(); load(nes, "map_at1"); S0 = nes.save_state(); frames = []
    for item in (3, 8, 9, 7):
        nes.load_state(S0); rec = Rec(nes); rec.run(90); rec.tap_cell(0); rec.tap_cell(0)
        ws = page(rec, "map_%d_ds.png" % item, [item]); apply(nes, ws); rec.run(40)
        frames.append(nes.frame.copy())
        if item == 7: print("ジュゲムの雲（マップ専用）→ 書き込み", ws); assert not ws; continue
        nes.press("a", 5, 330); r = nes.ram; frames.append(nes.frame.copy())
        good = {3: r[0xED] == 3 and r[0x56E] == 0, 8: r[0xED] == 3 and r[0x56E] == 0xFF and r[0x3DD] == 0x7F, 9: r[0x553] > 0}[item]
        print("%-8s マップでの書き込み: %s → コースに入ると 姿=%d 飛ぶ力=%02X 星=%d  %s" % (NAMES[item], fmt(ws), r[0xED], r[0x56E], r[0x553], "OK" if good else "NG"))
        assert good
    sheet(frames, os.path.join(SH, "map_game.png"), 4)
    # 本体のメニューから使う → ポーチからも減る（解析用に本体の持ち物へキノコを入れておく）
    nes.load_state(S0); wpoke(nes, 0x7D80, 1); rec = Rec(nes); rec.run(90)
    rec.run(5, "b"); rec.run(60); rec.run(5, "a"); rec.run(120)
    ws = page(rec, "map_menu_ds.png", [1, 3]); print("本体のメニューでキノコ → 下画面の書き込み", ws, "（画像でポーチが このは だけになっていること）")
    print("map: OK")


def play():
    nes = boot(); load(nes, "map_at1"); rec = Rec(nes); shots = []; pouch = [2]; use_in_level.seen = 0
    rec.run(60)
    # キノコの家（解析用の近道：マップ上の位置を書き換えて入る）→ まん中の宝箱
    nes.poke(0x79, 0xC0); nes.poke(0x75, 0x40); rec.run(30); rec.run(5, "a"); rec.run(300)
    for _ in range(3): rec.run(5, "a"); rec.run(60)
    rec.run(70, "right"); rec.run(10); rec.run(6, "b"); rec.run(200)
    got = int(wram(nes)[0x1D80]); print("宝箱：本体の持ち物の先頭 =", got); shots.append(nes.frame.copy())
    for _ in range(100):
        rec.run(6)
        if nes.ram[0x70A] == 0: break
    rec.run(120, every=12)
    # 1-1 へ
    nes.poke(0x79, 0x40); nes.poke(0x75, 0x20); rec.run(40); rec.run(5, "a"); rec.run(330)
    assert nes.ram[0x70A] == 1
    new, _ = use_in_level(nes, rec, pouch, 1, "_tmp.png"); print("宝箱の品物（ポーチの2番目）を使う:", fmt(new), "→ 姿", nes.ram[0xED]); shots.append(nes.frame.copy())
    assert nes.ram[0xED] == got
    new, _ = use_in_level(nes, rec, pouch, 0, "_tmp.png"); print("フラワーを使う:", fmt(new), "→ 姿", nes.ram[0xED], "（前の姿がポーチへ戻るはず）"); shots.append(nes.frame.copy())
    assert nes.ram[0xED] == 2
    page(rec, "play_1_swap.png", pouch)
    # ゴールへ（解析用の近道：しっぽ＋飛ぶ力を直接書く．この書き換えで前の姿＝フラワーもポーチへ入る）
    nes.poke(0x578, 4); rec.run(12); nes.poke(0x56E, 0xFF)
    t = 0
    while px(nes) < 0xAD0 and t < 4000:
        rec.run(1, *(("right", "b", "a") if t % 10 < 5 else ("right", "b")), every=60); t += 1       # 長い移動なので 1 秒ごとの記録に間引く
        if t % 500 == 0: print("  t", t, "x=%X y=%d/%02X fly=%02X suit=%d" % (px(nes), nes.ram[0x87], nes.ram[0xA2], nes.ram[0x56E], nes.ram[0xED]))
    rec.run(120, every=30)                               # 着地を待つ
    while px(nes) > 0xA9C: rec.run(1, "left", every=30)
    for _ in range(200):
        rec.run(6, "a")
        if nes.ram[0x5F3] & 0x80: break
    print("x=%X やられ=%d ゴール=%02X 記録 %d 段 %d 文字" % (px(nes), nes.ram[0xF1], nes.ram[0x5F3], len(rec.steps), len(json.dumps(rec.steps))))
    rec.run(60); shots.append(nes.frame.copy()); card = int(wram(nes)[0x1D9C]); print("ゴール：本体のカード1枚目 =", card, "（1 キノコ，2 フラワー，3 スター）")
    for _ in range(200):
        rec.run(6, every=12)
        if nes.ram[0x70A] == 0: break
    rec.run(200, every=12); shots.append(nes.frame.copy())
    page(rec, "play_2_goal_pouch.png", pouch); page(rec, "play_2_goal_map.png", pouch, 1)
    # 次のコース（1-2）へ歩いて入り，何もせず歩いてやられる
    rec.run(12, "right"); rec.run(80); rec.run(12, "right"); rec.run(80)
    print("マップ位置 x=%02X y=%02X" % (nes.ram[0x79], nes.ram[0x75]))
    rec.run(5, "a"); rec.run(330); lives = int(nes.ram[0x736])
    rec.run(60); nes.poke(0x5EE, 0); nes.poke(0x5EF, 0); nes.poke(0x5F0, 2)      # 解析用の近道：残り時間を 2 にして時間切れでやられる
    for _ in range(400):
        rec.run(6, every=12)
        if nes.ram[0x70A] == 0: break
    rec.run(200, every=12); shots.append(nes.frame.copy()); print("残り人数", lives, "→", nes.ram[0x736])
    ws = page(rec, "play_3_end_pouch.png", pouch); page(rec, "play_3_end_map.png", pouch, 1); page(rec, "play_3_end_rec.png", pouch, 2)
    sheet(shots, os.path.join(SH, "play_game.png"), 3)
    print("通しでの下画面の書き込み:", fmt(ws)); print("play: 画像で確認してください")


if __name__ == "__main__":
    {"write": write, "map": map_, "play": play}[sys.argv[1]]()
