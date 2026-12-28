"""合言葉の実PPU入力，重複排除，未表示・旧環境の拒否を検査．fixtureの生成条件はNOTES．"""
import base64,json,pickle,subprocess,sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0,'tools');import gamelib
from nesrun import Nes
n=Nes(game='faxanadu');n.load_state(pickle.load(open('.cache/faxanadu/ext_play.st','rb')));n.run(1)
g=gamelib.game('faxanadu');v=gamelib.read_all(n,gamelib.points(g,ext=True))
h=subprocess.Popen(['node','tools/harness.js',g['theme_dist'],'?tab=3'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert h.stdout.readline().strip()=='ready'
def send(v):
 h.stdin.write(json.dumps({'v':v,'store':True})+'\n');h.stdin.flush();r=json.loads(h.stdout.readline());assert not r['err'] and not r['w'],r;return r
try:
 for changes in [{'_ext':0},{'pwStep':2},{'pwScript':0},{'dialog':0},{'pwRemain':5,'pwPageCount':7}]:
  for _ in range(4):r=send(dict(v,**changes))
  assert 'faxanadu_passwords' not in r['store']
 for _ in range(5):r=send(v)
 entries=json.loads(r['store']['faxanadu_passwords']);assert len(entries)==1
 raw=base64.b64decode(entries[0]['bits']);assert len(raw)==768
 pixels=np.unpackbits(np.frombuffer(raw,dtype=np.uint8)).reshape(48,128)
 actual=n.frame[136:184,96:224].max(axis=2)>150
 assert np.array_equal(pixels,actual),'保存画像と実画面の文字が異なる'
 # ページ途中へ戻って再表示しても重複しない．
 send(dict(v,pwStep=2))
 for _ in range(4):r=send(v)
 assert len(json.loads(r['store']['faxanadu_passwords']))==1
 print('PASS real PPU pixels; 5 guards; duplicate suppression; no writes')
finally:h.terminate();h.wait()
