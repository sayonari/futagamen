"""残機の自然減少と面の記録を実ゲーム＋下画面で検証する．"""
import json,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from nesrun import Nes
import gamelib
from gl import boot
n=boot();g=gamelib.game('parodius');s=n.save_state()
p=subprocess.Popen(['node',str(ROOT/'games/parodius/harness.js'),g['theme_dist']],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert p.stdout.readline().strip()=='ready'
pts=gamelib.points(g,ext=True)
def ask(v=None):
 v=v or gamelib.read_all(n,pts);p.stdin.write(json.dumps({'v':v})+'\n');p.stdin.flush();o=json.loads(p.stdout.readline());assert not o['err'],o['err'];assert not o['w'];return o['dbg']
try:
 lives=[]
 for f in range(3600):
  n.run(1)
  if f%6:continue
  d=ask();life=int(n.ram[0x80]);
  if not lives or life!=lives[-1]:lives.append(life);n.screenshot(str(ROOT/'.cache/parodius'/('ext_lives_%d.png'%life)),2)
  if f==600:
   (ROOT/'.cache/parodius/ext_real.json').write_text(json.dumps(gamelib.read_all(n,pts)));n.screenshot(str(ROOT/'.cache/parodius/ext_test_top.png'),2)
 assert lives[:3]==[3,2,1],lives
 assert '0' in d['far'] and d['total']>=2,d
 # 実機で面をクリアした試験ではなく，面レジスタを変更した場面の記録試験．
 n.load_state(s);n.poke(0x81,1);n.run(6);d=ask();assert '1' in d['far'];assert str(0) in d['deaths']
 print('PASS lives natural',lives,'stage records',d['far'],'misses',d['total'])
 v=gamelib.read_all(n,pts);v['_ext']=0;ask(v);print('PASS ext=false; no unsolicited writes')
finally:p.terminate();p.wait()
