"""町への通常移動と発行処理を検証．発行者への自然な経路は未確認．"""
from ext_testlib import Rig
r=Rig('redarremer2')
try:
 r.load('start');r.press('down',240,30);assert r.values['room']==1
 r.load('ext/t6')
 # 解析用に会話の続きだけを既存の発行スクリプトへ向ける．数字は一切書かない．
 r.poke([(0x79,0xbf),(0x7a,0xb3),(0x72,0)])
 r.press('a',6,180);r.press('a',6,180)
 assert r.values['exPassword'][15]==255
 assert r.state()['pw'] and r.state()['pw'][0]=='22222242-2242222',r.state()
 r.evidence('ext_password')
 r.load('act');r.press('a',6,12);r.press('a',6,30);r.run(180)
 print('OK 町へ通常移動，ゲームの発行値と控え一致，着地記録',len(r.state()['landings']))
 r.evidence()
 r.ui_checks()
finally:r.close()
