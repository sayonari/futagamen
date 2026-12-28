"""実機と同じ値の入口で下画面を検査する．ROMや素材を配布せず，証拠は .cache 内に保存する．"""
import json, pickle, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
import gamelib
from nesrun import Nes
class Rig:
 def __init__(self,gid):
  self.gid=gid;self.g=gamelib.game(gid);self.cache=ROOT/'.cache'/gid;self.n=Nes(game=gid);self.n.run(5)
  self.points=gamelib.points(self.g,ext=True)
  self.proc=subprocess.Popen(['node','tools/harness.js',self.g['theme_dist']],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
  assert self.proc.stdout.readline().strip()=='ready'
  self.last=None;self.samples=[]
 def call(self,m):
  self.proc.stdin.write(json.dumps(m)+'\n');self.proc.stdin.flush();r=json.loads(self.proc.stdout.readline());assert not r['err'],r['err'];assert not r['w'],r['w'];self.last=r;return r
 def feed(self):
  v=gamelib.read_all(self.n,self.points);self.call({'v':v,'store':True});self.values=v;return v
 def load(self,name):
  self.call({'v':{'_ext':0}})
  self.n.pad=0;self.n.load_state(pickle.load(open(self.cache/(name+'.st'),'rb')));self.n.run(1);self.feed()
 def run(self,frames):
  for _ in range((frames+5)//6):self.n.run(6);self.feed()
 def press(self,name,frames=6,after=60):
  self.n.hold(*name.split());self.run(frames);self.n.pad=0;self.run(after)
 def poke(self,pairs):
  gamelib.write_all(self.n,pairs)
 def state(self):
  return json.loads(self.last['store'].get(self.gid+'_ext_v1','{}'))
 def evidence(self,name='ext_play'):
  pickle.dump(self.n.save_state(),open(self.cache/(name+'.st'),'wb'))
  self.n.screenshot(str(self.cache/(name+'.png')),2)
  (self.cache/'ext_values.json').write_text(json.dumps(self.values))
  (self.cache/'ext_store.json').write_text(json.dumps({k:json.loads(v) for k,v in self.last['store'].items()}))
 def ui_checks(self):
  for x in (55,155,270):self.call({'tap':[x,225]})
  before=self.last['store'] if self.last.get('store') else self.call({'v':self.values,'store':True})['store']
  extension=before.get(self.gid+'_ext_v1')
  old={p[0]:self.values.get(p[0],0) for p in gamelib.points(self.g)}
  old['_ext']=0
  for i in range(3):self.call({'v':old,'store':True})
  assert self.last['store'].get(self.gid+'_ext_v1')==extension,'DS.ext=false modified extension storage'
 def close(self):
  self.proc.stdin.close();self.proc.wait(timeout=10)
