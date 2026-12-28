"""福引きの通常操作を下画面へ流して，1回分の成績保存を確認．入口状態とコイン3枚だけ試験設定．"""
import json,pickle,subprocess,sys
from pathlib import Path
sys.path.insert(0,'tools');import gamelib
from nesrun import Nes
n=Nes(game='dracula');n.load_state(pickle.load(open('.cache/dracula/ext_mini5.st','rb')));n.run(1);n.poke(0x5d,3)
g=gamelib.game('dracula');p=gamelib.points(g,ext=True)
h=subprocess.Popen(['node','tools/harness.js',g['theme_dist']],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert h.stdout.readline().strip()=='ready'
def sample():
 v=gamelib.read_all(n,p);h.stdin.write(json.dumps({'v':v,'store':True})+'\n');h.stdin.flush();r=json.loads(h.stdout.readline());assert not r['w'] and not r['err'],r;return v,r
def run(count):
 for i in range(count):
  n.run(1)
  if i%6==0:sample()
def press(key,count,after):n.hold(key);run(count);n.pad=0;run(after)
try:
 sample()
 for _ in range(7):press('a',5,180)
 for i in range(1600):
  n.hold(['up','right','down','left'][(i//4)%4]);n.run(1)
  if i%6==0:sample()
 n.pad=0
 for _ in range(10):press('a',5,180)
 v,r=sample();records=json.loads(r['store']['dracula_ds'])['mini'];assert len(records)==1 and records[0]['kind']==4 and records[0]['spent']==3 and records[0]['gain']==0,records
 for _ in range(3):v,r=sample()
 assert len(json.loads(r['store']['dracula_ds'])['mini'])==1
 Path('.cache/dracula/ext_mini_values.json').write_text(json.dumps({'values':v,'storage':r['store']}))
 pickle.dump(n.save_state(),open('.cache/dracula/ext_mini_record.st','wb'));n.screenshot('.cache/dracula/ext_mini_record_native.png')
 print('PASS native lottery completion: 3 coins spent, 0 lives won; one record; no writes')
finally:h.terminate();h.wait()
