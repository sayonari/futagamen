"""固定盤面を実画面の色と比較し，フラッシュの管理表を実測する．"""
import sys,json,subprocess
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'));from nesrun import Nes
import gamelib
from ext_boot import boot
GID=Path(__file__).resolve().parent.name;n=boot(100);g=gamelib.game(GID)
pts=gamelib.points(g,ext=True);p=subprocess.Popen(['node',str(ROOT/'tools/harness.js'),g['theme_dist'],'?tab=2'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert p.stdout.readline().strip()=='ready'
def feed():
 v=gamelib.read_all(n,pts);p.stdin.write(json.dumps({'v':v})+'\n');p.stdin.flush();d=json.loads(p.stdout.readline());assert not d['err'];return v,d['dbg']
try:
 v,d=feed();assert sum(d['field']['flashes'])==3;assert d['field']['colors']==[2,2,2]
 n.hold('down');lastFlash=3
 for f in range(1000):
  n.run(1)
  if f%6==0:
   v,d=feed();assert sum(d['field']['flashes'])==3
  if n.ram[0x350]>=2 and n.ram[0x240]==4 and 48<=n.ram[0x25d]<=64:break
 n.hold();n.run(1);v,d=feed();assert sum(d['field']['flashes'])==3
 assert sum(x>=128 and x!=255 for x in v['board'])==0,'マークが消えた後の表を確認する'
 (ROOT/'.cache'/GID/'ext_visual.json').write_text(json.dumps(v));n.screenshot(str(ROOT/'.cache'/GID/'ext_visual_top.png'),2)
 # 盤面の色はゲーム画面の画素と独立に照合する（白い点滅は除く）．
 ref=np.array([[216,192,32],[64,208,128],[192,48,32]])
 matched=skipped=0
 for r in range(20):
  for c in range(10):
   b=v['board'][(r+2)*16+c+1]
   if not b or b==255:continue
   patch=n.frame[48+r*8:56+r*8,80+c*8:88+c*8].astype(int).reshape(-1,3)
   # 原色を含む画素だけを使い，黒・白・暗い輪郭を除く．
   mask=(patch.max(1)-patch.min(1)>45)&(patch.max(1)>100)
   if mask.sum()<4:skipped+=1;continue
   votes=((patch[mask,None,:]-ref[None])**2).sum(2).argmin(1)
   actual=int(np.bincount(votes,minlength=3).argmax());expected=(b&3)-1
   assert actual==expected,(r,c,actual,expected)
   matched+=1
 print('PASS initial colors 2/2/2; flashes 3 after board high bits cleared; pixel colors',matched,'skipped flashing',skipped)
 # 実際のホールド操作から，保持ブロックが見える描画確認用の時系列を残す．
 assert d['safe']
 trace=[{'v':v},{'tap':[210,185]}]
 p.stdin.write(json.dumps(trace[-1])+'\n');p.stdin.flush();out=json.loads(p.stdout.readline())
 assert out['w'];gamelib.write_all(n,out['w'])
 for _ in range(10):
  n.run(6);v,d=feed();trace.append({'v':v})
  if d['hold'] is not None:break
 assert d['hold'] is not None
 (ROOT/'.cache'/GID/'ext_hold_trace.json').write_text(json.dumps(trace))
 print('PASS live hold preview trace')
finally:p.terminate();p.wait()
