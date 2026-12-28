"""確認用：実際に動かした RAM の値を 2画面目に流して撮る（ルイージで 1-1：扉 → 草をぬく → 敵に当たる → さくらんぼ → 穴に落ちてやられる）．
  python3 games/smbusa/verify.py   → .cache/smbusa/shots/real_status.png，real_rec.png，real_game.png
先に python3 tools/build.py smbusa を実行しておく．"""
import json, sys
from usa import *
import gamelib, shot as shotmod

G = gamelib.game("smbusa"); PTS = gamelib.points(G)

if __name__ == "__main__":
    nes = boot(); choose(nes, 1); steps = []; last = {}; frames = []

    def run(n, *pad_fn):
        for i in range(n):
            nes.hold(*pad_fn[0](i)) if pad_fn else nes.hold()
            nes.run(1)
            if nes.frames % 6 == 0:
                ram = nes.ram; v = gamelib.decode(PTS, lambda a, k: ram[a:a + k])
                steps.append({"v": {k: x for k, x in v.items() if last.get(k) != x}, "wait": 1}); last.update(v)
    run(200)
    run(400, lambda i: ("right", "up") if i % 8 < 4 else ("right",)); run(120)          # 扉に入る
    run(110, lambda i: ("right", "b") if i % 50 < 8 else ("right",)); frames.append(nes.frame.copy())
    r = nes.ram; print("草をぬいた直後：持っている $9C =", r[0x9C], " キャラ $8F =", r[0x8F])
    mid = len(steps)
    run(2000, lambda i: ("right", "a") if i % 60 > 25 else ("right",)); frames.append(nes.frame.copy())
    r = nes.ram; print("最後：残り人数", r[0x4ED], "さくらんぼ", r[0x62A], "ライフ %02X" % r[0x4C2], "コース", r[0x531])
    a = shotmod.shot("smbusa", os.path.join(SH, "real_hold.png"), "tab=0", json.dumps(steps[:mid]))
    b = shotmod.shot("smbusa", os.path.join(SH, "real_status.png"), "tab=0", json.dumps(steps))
    c = shotmod.shot("smbusa", os.path.join(SH, "real_rec.png"), "tab=1", json.dumps(steps))
    assert a and b and c and not (a["errors"] or b["errors"] or c["errors"]) and not b["writes"]
    sheet(frames, os.path.join(SH, "real_game.png"), 2)
