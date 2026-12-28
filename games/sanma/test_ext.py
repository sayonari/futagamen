"""事務所の会話をPPUから控える．所持品の変化は人工値の単体検査と区別する．"""
from ext_testlib import Rig
r=Rig('sanma')
try:
 r.load('s1');r.run(48);s=r.state();assert s['notes'],s
 assert 'なんにももっていません' in s['notes'][0]['text'],s
 r.press('a',6,120);r.press('down',30,12);r.press('left',200,12);r.press('right',60,12);r.press('left',200,12);r.press('up',100,12);r.press('a',6,240)
 assert r.values['place']==33
 r.run(480);r.evidence();assert len(r.state()['notes'])>=2,r.state()
 r.evidence()
 # 取得イベントの集計だけを人工入力で検査．自然取得の証拠にはしない．
 v=dict(r.values,inv1=4);r.call({'v':v,'store':True});assert r.state()['events'][0]['item']==2
 print('OK 実際の会話を控えた件数',len(r.state()['notes']),'所持品差分は人工入力のみ')
 r.ui_checks()
finally:r.close()
