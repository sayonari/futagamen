"""位置と通過条件を解析用に変更して城内へ．金貨は接触で取得させる．"""
from ext_testlib import Rig
r=Rig('dragonslair')
try:
 r.load('start');r.poke([(0x6da,1),(0x348,220),(0x34a,130)]);r.press('right',120,12)
 assert r.values['exStage']==1,r.values['exStage']
 r.poke([(0x348,210),(0x349,0),(0x34a,184)]);r.run(12)
 assert r.values['exHud'][184:187]==[10,10,11],r.values['exHud'][184:187]
 assert r.state()['stages']['1']['maxGold']==1,r.state()
 r.evidence('ext_coin')
 r.press("right",1200,12)
 assert r.state()['stages']['1']['deaths']>=1,r.state()
 print('OK 場面0→1，金貨000→001，場面1の失敗',r.state()['stages']['1']['deaths'])
 # 武器候補値を書いてA攻撃．実弾のスロットと種別まで一致することを確かめる．
 for weapon,slot in [(0,0x6cb),(1,0x6c1),(2,0x6b7)]:
  r.load('start');r.run(30);r.poke([(0x5ab,weapon)]);r.press('a',24,0)
  ram=r.n.ram
  assert ram[slot]>0 and ram[slot+8]==weapon,(weapon,list(ram[slot:slot+10]))
  assert r.values['exWeapon']==weapon
  r.n.screenshot(str(r.cache/('ext_weapon'+str(weapon)+'.png')),2)
 print('OK 武器番号0/1/2と発射された弾の種類が一致（解析用の値変更）')
 r.load('ext_coin');r.run(6);r.evidence()
 r.ui_checks()
finally:r.close()
