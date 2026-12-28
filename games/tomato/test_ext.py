"""よつかど→オニオン湖→水の取得．持ち物を書き換えない．"""
from ext_testlib import Rig
r=Rig('tomato')
try:
 r.load('yotsu');r.run(36)
 assert r.state()['notes'],r.state()
 r.press('a',6,60);r.press('right',6,12);r.press('right',6,12);r.press('a',6,240)
 assert r.values['loc']==8
 r.press('b',6,12)
 for _ in range(4):r.press('down',6,12)
 r.press('a',6,120);r.press('a',6,180)
 assert r.values['icnt']==2 and r.values['it1']==37,r.values
 assert any(e['item']==37 and e['got'] for e in r.state()['events']),r.state()
 assert len(r.state()['notes'])>=2
 print('OK 通常操作で水を取得，持ち物1→2，会話の控え',len(r.state()['notes']))
 r.evidence()
 r.ui_checks()
finally:r.close()
