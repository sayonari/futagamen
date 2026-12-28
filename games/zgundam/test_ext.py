"""エネルギーの実HUD変化と，下画面の得点・旧環境・両タブを確認する．"""
import json,pickle,subprocess,sys
from pathlib import Path
sys.path.insert(0,'tools');import gamelib
from nesrun import Nes
n=Nes(game='zgundam');base=pickle.load(open('.cache/zgundam/ext_play.st','rb'));g=gamelib.game('zgundam');p=gamelib.points(g,ext=True)
h=subprocess.Popen(['node','tools/harness.js',g['theme_dist']],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert h.stdout.readline().strip()=='ready'
def send(m):
 h.stdin.write(json.dumps(m)+'\n');h.stdin.flush();r=json.loads(h.stdout.readline());assert not r['err'] and not r['w'],r;return r
try:
 patterns=[]
 for e in [79,39,7,255]:
  n.load_state(base);n.run(1);n.poke(0x7e,e);n.run(10);v=gamelib.read_all(n,p);send({'v':v});patterns.append(n.vpeek(0x2b00,128).tobytes());n.screenshot(f'.cache/zgundam/ext_energy_{e}.png')
 assert len(set(patterns))==4
 n.load_state(base);n.run(1)
 for i in range(8):n.poke(8+i,i+1)
 n.poke(0x7c,1);n.run(2);v=gamelib.read_all(n,p);r=send({'v':v,'store':True});assert json.loads(r['store']['zgundam_ds'])['best']==123456780
 for ext in [1,0]:
  for tab in range(2):send({'v':dict(v,_ext=ext)});send({'tap':[80+160*tab,228]})
 n.screenshot('.cache/zgundam/ext_score.png')
 print('PASS 4 native HUD energy states; score 123456780; ext/legacy tabs; no writes')
finally:h.terminate();h.wait()
