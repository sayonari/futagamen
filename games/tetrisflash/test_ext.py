"""全メモリ表示・ホールドの実ゲーム接続試験．日米版は各フォルダから実行．"""
import json,subprocess,sys,random
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from nesrun import Nes
import gamelib
GID=Path(__file__).resolve().parent.name;g=gamelib.game(GID)
from ext_boot import boot
n=boot(10)
if '--hi' in sys.argv:n.poke(0x343,2)
p=subprocess.Popen(['node',str(ROOT/'tools/harness.js'),g['theme_dist'],'?tab=2'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
assert p.stdout.readline().strip()=='ready'
def ask(m):
 p.stdin.write(json.dumps(m)+'\n');p.stdin.flush();o=json.loads(p.stdout.readline());assert not o['err'],o['err'];return o
pts=gamelib.points(g,ext=True);holds=refused=0;pending=[];rng=random.Random(next((int(x) for x in sys.argv[1:] if x.isdigit()),28));last=-1; checks=0; cases=0; safeV=None
try:
 for f in range(5000):
  for at,w in list(pending):
   if at<=f:
    before=n.peek(0x6000,368).copy(); oldPieces=int(n.ram[0x350]); oldNext=n.peek(0x444,21).copy()
    assert n.ram[0x240]==4, "入れ違い：落下中ではない"
    gamelib.write_all(n,w);n.hold(*(['right','down'] if '--steer' in sys.argv else []));n.run(6)
    if not (n.peek(0x6000,368)==before).all():
     print('FAIL',f,'holds',holds,'writes',w,'ram',list(map(int,n.peek(0x240,44))),'diff',[(i,int(x),int(n.peek(0x6000+i)[0])) for i,x in enumerate(before) if x!=n.peek(0x6000+i)[0]],flush=True)
     n.screenshot(str(ROOT/'.cache'/GID/'ext_hold_failure.png'),2)
     raise AssertionError('ホールドが盤面を変えた')
    assert n.ram[0x240] in [2,3,4], "不正な状態"
    if len(w)==1:
     assert n.ram[0x350]==((oldPieces+1)&255), "NEXTの消費回数"
     assert (n.peek(0x243,21)==oldNext).all(), "NEXTと入れ替わっていない"
    else:
     for addr,val in w:
      if 0x241<=addr<=0x257 or 0x268<=addr<=0x26b or 0x27d<=addr<=0x291:assert int(n.peek(addr)[0])==val, (hex(addr),val,int(n.peek(addr)[0]))
     assert n.ram[0x350]==oldPieces, "交換で出現数が増えた"
    checks+=1;pending.remove((at,w));holds+=1
  n.hold(*([rng.choice(['left','right','a','b'])] if f%47<2 else ['down'] if f%200>35 else []));n.run(1)
  if f%6:continue
  v=gamelib.read_all(n,pts);res=ask({'v':v});d=res['dbg']
  if v['mode']!=7:break
  assert d['field'] is not None
  assert sum(d['field']['colors'])==sum(1 for r in range(2,22) for c in range(1,11) if v['board'][r*16+c] not in [0,255])
  if d['safe'] and v['pieces']!=last:
   last=v['pieces'];safeV=safeV or dict(v);before=list(v['board']);res=ask({'tap':[210,185]})
   if res['w']:pending.append((f+rng.randrange(5),res['w']))
   else:refused+=1
  if f%600==0:
   n.screenshot(str(ROOT/'.cache'/GID/('ext_hold_%d.png'%f)),2)
   (ROOT/'.cache'/GID/('ext_live_%d.json'%f)).write_text(json.dumps(v))
 print('frames',f,'hold writes',holds,'refused',refused,'mode',v['mode'],'pieces',v['pieces'],'pending',d['pending'])
 n.screenshot(str(ROOT/'.cache'/GID/'ext_test_top.png'),2)
 (ROOT/'.cache'/GID/'ext_real.json').write_text(json.dumps(v))
 assert holds>=2, '交換成立が不足'
 assert safeV is not None
 # 最初に安全だった実測スナップショットを基準に，拒否条件を個別に確かめる．
 dangerBoard=list(safeV['board']);dangerBoard[3*16+2]=1
 floor=list(safeV['active'])
 for i in range(4):floor[29+2*i]=192
 casesets=[{'_ext':0},{'mode':3},{'paused':128},{'players':1},{'detail':5},{'active':[5]+safeV['active'][1:]},{'board':dangerBoard},{'active':floor}]
 for changes in casesets:
  ask({'v':dict(safeV,mode=3)})
  assert ask({'v':safeV})['dbg']['safe'], '基準場面が安全でない'
  out=ask({'v':dict(safeV,**changes)})
  assert not out['dbg']['safe'];assert not ask({'tap':[210,185]})['w'];cases+=1
 print('board/payload invariants',checks,'refusal cases PASS',cases)

finally:p.terminate();p.wait()
