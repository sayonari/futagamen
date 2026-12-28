"""導入部を解析用に抜け，移動・被弾・死亡・パスワードを本物のゲームで検査．"""
from ext_testlib import Rig
r=Rig('battlekid1')
try:
 r.load('play');r.poke([(0x39,2),(0x3a,0),(0x19,0x22),(0x1a,0)]);r.run(180)
 assert (r.values['exX'],r.values['exY'],r.values['exMode'])==(0,2,36)
 r.press('right',180,12);r.press('up',12,12)
 for i in range(7):r.press('right a',50,10)
 assert len(r.state()['rooms'])>=4,r.state()
 assert len(r.state()['links'])>=3,r.state()
 # 敵のいる部屋で入力を離し，被弾でゲームオーバーへ．
 r.load("ext/c6");r.run(2100)
 assert r.values['exMode']==38,r.values['exMode']
 r.run(240)
 assert r.state()['pw'],r.state()
 assert sum(v['d'] for v in r.state()['rooms'].values())>=1,r.state()
 print('OK 部屋',len(r.state()['rooms']),'失敗',sum(v['d'] for v in r.state()['rooms'].values()),'PW',r.state()['pw'][0]['word'])
 r.evidence('ext_over')
 # 見本はとりで外の移動できる状態．手帳の記録を保存してから移動する．
 r.load('ext/c6');r.run(6);r.evidence()
 r.ui_checks()
finally:r.close()
