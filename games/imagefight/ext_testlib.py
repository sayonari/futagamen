"""8 本のゲームで使う拡張試験の部品．ROMを変更せず，実メモリと下画面を接続する．"""
import json, pickle, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
import gamelib
from nesrun import Nes

class Trial:
    def __init__(self,gid,state):
        self.gid=gid;self.g=gamelib.game(gid);self.cache=Path(self.g['cache']);self.out=self.cache/'shots';self.out.mkdir(exist_ok=True)
        self.n=Nes(game=gid)
        if state:self.n.load_state(pickle.load(open(self.cache/(state+'.st'),'rb')))
        self.n.run(1)
        self.pts=gamelib.points(self.g,ext=True);self.steps=[]
        self.node=subprocess.Popen(['node',str(ROOT/'tools/harness.js'),self.g['theme_dist'],'?fresh=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
        assert self.node.stdout.readline().strip()=='ready'
        self.result=self.feed()
    def ask(self,m):
        self.node.stdin.write(json.dumps(m)+'\n');self.node.stdin.flush();r=json.loads(self.node.stdout.readline());assert not r['err'],r['err'];return r
    def feed(self):
        self.v=gamelib.read_all(self.n,self.pts);self.steps.append({'v':self.v});self.result=self.ask({'v':self.v});return self.result['dbg']['ext']
    def run(self,frames,pad=()):
        self.n.hold(*pad)
        for i in range(frames):
            self.n.run(1)
            if i%6==5:self.feed()
        self.n.pad=0
        return self.feed()
    def capture(self,name='ext_play',save=True):
        self.feed();self.n.screenshot(str(self.out/(name+'_up.png')),2)
        (self.cache/(name+'.json')).write_text(json.dumps(self.v))
        (self.cache/(name+'_steps.json')).write_text(json.dumps(self.steps))
        if save:pickle.dump(self.n.save_state(),open(self.cache/(name+'.st'),'wb'))
    def finish(self):
        # 従来接続を同じテーマに流しても例外や勝手な書き込みがない．
        legacy=gamelib.read_all(self.n,gamelib.points(self.g));legacy['_ext']=0
        r=self.ask({'v':legacy});assert not r['w'];self.node.stdin.close();self.node.wait(timeout=10)
        print(self.gid,'OK',json.dumps(self.result['dbg']['ext']['state'],ensure_ascii=False))
