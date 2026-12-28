"""検証・撮影に使う場面を .cache/waiwai/*.st に作る（1分ほど）．ほかのスクリプトより先に1回実行する．
  lab   基地の廊下（最初の会話のあと）       sel   転送装置（ステージ選択）
  st1〜st6  各ステージの開始地点（選択画面の左上から右へ 1・2・3，下の段が 4・5・6）
操作の覚え書き：基地の扉は「下」で入る（1＝シナモン博士，2＝転送装置，3＝最初は開かない），部屋から出るのは B，キャラ交代は 上＋A，スタートで状態画面"""
from ww import *

nes = nes_at()
nes.run(300); nes.press("start", 5, 120); nes.press("start", 5, 120)
for i in range(30): nes.press("a", 5, 60)
save(nes, "lab")
goto(nes, 128); nes.press("down", 12, 200); save(nes, "sel"); S = nes.save_state()
for k in range(6):
    nes.load_state(S); nes.run(1)
    for i in range(k % 3): nes.press("right", 5, 30)
    if k >= 3: nes.press("down", 5, 30)
    nes.press("a", 5, 120); nes.press("a", 5, 300); nes.run(200)
    assert nes.ram[0x30] == 0x0A, "ステージに入れなかった"
    print("ステージ %d：$36=%d" % (k + 1, nes.ram[0x36])); save(nes, "st%d" % (k + 1))
