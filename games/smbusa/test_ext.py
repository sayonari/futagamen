"""実 ROM＋harness で全16組を通常・跳躍・持ち上げ中・小さい姿で確認．
出力は .cache/smbusa/ のみ．python3 tools/build.py smbusa の後に実行．"""
import json, pickle, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, 'tools'); sys.path.insert(0, 'games/smbusa')
import gamelib
from usa import boot, choose
C=Path('.cache/smbusa'); G=gamelib.game('smbusa'); P=gamelib.points(G,ext=True)
PROFILE=json.load(open('games/smbusa/profile.json'))
LEVEL=int(next(p for p in PROFILE['dataPoints'] if p['id']=='level')['addresses']['default'],0)
n=boot(); selection=n.save_state(); states={}; abilities={}; frames=[]; count=0
h=subprocess.Popen(['node','games/smbusa/harness.js',G['theme_dist']],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
assert h.stdout.readline().strip()=='ready'
VERT=lambda: not n.ram[0xEC] and n.ram[0x6F3]==1      # 縦の区画では 4 人が 2×2 に並ぶ
TX=lambda c: (120+([0,3,2,1].index(c)&1)*100+48) if VERT() else 2+[0,3,2,1].index(c)*79.4+38
TY=lambda c: (53+([0,3,2,1].index(c)>>1)*48+22) if VERT() else 161
def send(m):
 h.stdin.write(json.dumps(m)+'\n'); h.stdin.flush(); r=json.loads(h.stdout.readline()); assert not r['err'],r; return r
try:
 for order in range(4):
  n.load_state(selection); choose(n,order); n.run(200); c=int(n.ram[0x8f]); states[c]=n.save_state(); abilities[c]=n.ram[0x546:0x55d].copy()
  pickle.dump(states[c],open(C/f'ext_char{c}.st','wb'))
 for scene in ['stand','jump','carry','small']:
  for src in range(4):
   n.load_state(states[src]); n.run(1)
   if scene=='jump': n.press('a',8,0)
   elif scene=='carry':
    n.run(200)
    # 実際に扉から出て草を抜く．到達できない条件は明示的に失敗させる．
    
    for i in range(400):
     n.hold('right','up') if i%8<4 else n.hold('right');n.run(1)
    n.pad=0;n.run(120)
    for i in range(400):
     n.hold('right','b') if i%50<8 else n.hold('right');n.run(1)
     if n.ram[0x9c]: break
    n.pad=0
    for _ in range(120):
     n.run(1)
     if n.ram[0x50]==0:break
    assert n.ram[0x9c]==1,('carry setup',src)
   elif scene=='small':
    # 被弾の結果と同じサイズ値．変身アニメーション中は拒否する別試験．
    n.poke(0x6f6,1);n.poke(0x4c2,15);n.poke(0x6f9,[4,6,7,5][src]);n.run(2)
   base=n.save_state()
   for dst in range(4):
    n.load_state(base);n.run(1);v=gamelib.read_all(n,P);send({'v':v})
    r=send({'tap':[TX(dst),TY(dst)]})
    if dst==src: assert not r['w'];continue
    assert r['w'],(scene,src,dst,v)
    before=n.ram.copy();gamelib.write_all(n,r['w']);n.run(1)
    assert n.ram[0x8f]==dst
    assert n.ram[0x6f9]==([0,2,3,1] if scene!='small' else [4,6,7,5])[dst]
    stats=abilities[dst]
    assert np.array_equal(n.ram[0x546:0x55d],stats),(scene,src,dst,'stats')
    assert n.ram[0x4c2]==before[0x4c2],(scene,'life')
    expected=[[15,1,22,39],[15,6,37,54],[15,1,48,39],[15,1,42,54]][dst]
    assert n.vpeek(0x3f10,4).tolist()==expected,(scene,src,dst,'palette')
    count+=1
    if src==0:
     n.run(1);frames.append((f'{scene} 0 -> {dst}',n.frame.copy()))
    n.run(24);assert n.ram[0x8f]==dst
 # タイトル・選択・被弾・死亡・遷移・旧環境では書かない．
 n.load_state(states[0]);n.run(1);v=gamelib.read_all(n,P)
 for change in [{'_ext':0},{'render':65},{'state':7},{'state':8},{'hurt':10},{'exit':2},{'door':1},{'subspace':1},{'star':1},{'started':0}]:
  send({'v':dict(v,**change)});assert not send({'tap':[TX(3),TY(3)]})['w'],change
 # 地上からのジャンプは通常選択したキャラの軌道と一致する．
 for dst in range(4):
  tracks=[]
  for swapped in [False,True]:
   n.load_state(states[0 if swapped else dst]);n.run(1)
   if swapped:
    send({'v':gamelib.read_all(n,P)});r=send({'tap':[TX(dst),TY(dst)]});gamelib.write_all(n,r['w'])
   y=[];n.hold('a')
   for i in range(40):n.run(1);y.append(int(n.ram[0x28]))
   n.pad=0;tracks.append(y)
  assert tracks[0]==tracks[1],('jump trajectory',dst)
 # クリア理由3を入口に入れ，ゲーム自身のクリア処理でカウンタを進める．
 for level in [0,19]:
  n.load_state(states[0]);n.run(1);n.poke(LEVEL,level)
  # profileのlevel番地を使う（ROM版ごとの取り違えを避ける）．
  before=gamelib.read_all(n,P);send({'v':before});n.poke(0x4ec,3);n.run(1)
  after=gamelib.read_all(n,P);assert after['clears'][0]==before['clears'][0]+1
  r=send({'v':after,'store':True});record=json.loads(r['store']['smbusa_ds']);assert record['clear'][str(before['level'])][0]>=1
 n.load_state(states[0]);n.run(1);pickle.dump(n.save_state(),open(C/'ext_play.st','wb'))
 sheet=Image.new('RGB',(768,260*((len(frames)+2)//3)))
 d=ImageDraw.Draw(sheet)
 for i,(label,f) in enumerate(frames):x=i%3*256;y=i//3*260;sheet.paste(Image.fromarray(f),(x,y+20));d.text((x+5,y+3),label,fill='white')
 sheet.save(C/'shots/ext_switches.png')
 print('PASS',count,'switches + 16 same-character no-ops + 10 refusal cases + 4 jump trajectories + 2 native clear-handler cases')
finally:
 h.terminate();h.wait()
