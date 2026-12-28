"""鍵数の表示と，ゲームの入口接触処理による往復を検証．入口は解析用に配置する．"""
from ext_testlib import Rig
r=Rig('kingkong2')
try:
 r.load('play');r.run(24)
 # 既存アイテム枠3を入口に変更．世界番号や部屋番号は書かない．
 r.poke([(0x787,6),(0x793,1),(0x503,88),(0x505,52)]);r.run(180)
 assert (r.values['world'],r.values['exRoom'])==(9,0)
 assert r.state()['links'],r.state()
 r.press('down',60,40)
 assert (r.values['world'],r.values['exRoom'])==(0,112)
 assert len(r.state()['links'])>=2,r.state()
 r.evidence()
 # 既存の物を鍵へ変え，ゲーム自身の取得処理で数が増えることを確認．
 r.load('play');r.run(24);r.poke([(0x787,3),(0x793,1),(0x503,88),(0x505,52)]);r.run(30)
 assert r.values['exKeys']==1
 assert r.state()['keys'][-1]['count']==1
 print('OK 入口接触で0:112→9:0→0:112，鍵取得処理で0→1（解析用配置）')
 r.ui_checks()
finally:r.close()
