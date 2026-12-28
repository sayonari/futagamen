"""実ゲームの得点・編隊・残機・面を下画面へ渡す．ショットは押し直す．"""
import json,sys,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from nesrun import Nes
import gamelib
(ROOT/'.cache/gaplus').mkdir(parents=True,exist_ok=True)
n=Nes(game='gaplus');g=gamelib.game('gaplus');n.run(600);print('title routine',hex(int(n.ram[0xc8])+256*int(n.ram[0xc9])));n.press('start',5,500)
p=subprocess.Popen(['node',str(ROOT/'tools/harness.js'),g['theme_dist']],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert p.stdout.readline().strip()=='ready'
def ask(v):
 p.stdin.write(json.dumps({'v':v})+'\n');p.stdin.flush();o=json.loads(p.stdout.readline());assert not o['err'];assert not o['w'];return o['dbg']
pts=gamelib.points(g,ext=True);samples=0;stages=set();scores=set();lives=set();last=0
try:
 for f in range(8400):
  if f%120==0:n.wpoke(0x6a62,9) # 検証用にゲームオーバーだけ防ぐ．製品には書き込みなし．
  n.hold(*((['a'] if f%6<3 else [])+(['left'] if f%600<280 else ['right'] if f%600<560 else [])));n.run(1)
  if f%6:continue
  v=gamelib.read_all(n,pts);d=ask(v);samples+=1;stages.add(v['stage']);scores.add(d['score']);lives.add(v['lives'])
  expected=sum(1 for r in range(5) for c in range(10) if n.peek(0x7d00+r*16+c)[0])
  assert d['remaining']==expected
  assert d['score']==int(''.join(str(x-16) if x else '0' for x in v['score']))
  if f%1200==0 or v['stage']!=last:
   n.screenshot(str(ROOT/'.cache/gaplus'/('ext_live_%d.png'%f)),2)
   (ROOT/'.cache/gaplus'/('ext_live_%d.json'%f)).write_text(json.dumps(v))
  last=v['stage']
 (ROOT/'.cache/gaplus/ext_real.json').write_text(json.dumps(v));n.screenshot(str(ROOT/'.cache/gaplus/ext_test_top.png'),2)
 assert max(scores)>0 and d['save']['best']==max(scores)
 assert '1' in d['save']['stages'] and '2' in d['save']['stages']
 print('PASS samples',samples,'stages',sorted(stages),'scores',len(scores),'lives',sorted(lives),'last',d)
 d=ask({'_ext':0});assert d['remaining'] is None
finally:p.terminate();p.wait()
