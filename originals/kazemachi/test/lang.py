"""初めての起動はアプリの言葉で始まり，そのあとは本体の設定が勝つこと．下画面のボタンで難しさと言葉が変わること"""
from bot import *
b = Bot(1, 1, lang="en"); n = b.n
def go(k):
    for _ in range(k): time.sleep(.02); b.send({"v": desk.values(n)}); n.run(4)
go(80); r = n.ram; assert r[0x626] == 1 and r[0x628] == 1 and b.dbg["lang"] == 1, "英語で始まらない"
n.press("select", 4, 150); go(80); assert n.ram[0x626] == 0 and b.dbg["lang"] == 0, "本体で選んだ日本語が，アプリの言葉で上書きされた"
b.send({"tap": [40, 225]}); go(4); assert n.ram[0x627] == 0; b.send({"tap": [180, 225]}); go(4); assert n.ram[0x627] == 2
b.send({"tap": [270, 225]}); go(60); assert n.ram[0x626] == 1 and b.dbg["lang"] == 1
n.lib.retro_reset(); go(40); assert n.ram[0x626] == 1 and n.ram[0x627] == 2, "電源を入れなおすと設定が消えた"
b.send({"tap": [41, 67]}); go(60); assert n.ram[0x604] == 1; print("言葉と難しさの試験：合格")
