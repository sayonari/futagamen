"""実際の主人公ステータスとカートリッジRAMを確認．仲間は捏造しない．"""
import json,pickle,subprocess,sys
from pathlib import Path
sys.path.insert(0,'tools');import gamelib
from nesrun import Nes
n=Nes(game='dq3');g=gamelib.game('dq3');p=gamelib.points(g,ext=True)
h=subprocess.Popen(['node','tools/harness.js',g['theme_dist'],'?tab=5'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert h.stdout.readline().strip()=='ready'
try:
 for state,level,threshold in [('ext_stats_real',1,29),('ext_level2',2,87)]:
  n.load_state(pickle.load(open('.cache/dq3/'+state+'.st','rb')));n.run(1);v=gamelib.read_all(n,p)
  assert v['lv0']==level and int.from_bytes(bytes(v['nextExp'][:3]),'little')==threshold
  if level==1:assert v['str0']==8 and v['agi0']==5
  for ext in [1,0]:
   for tab in range(6):
    for m in [{'v':dict(v,_ext=ext)},{'tap':[26+53*tab,228]}]:
     h.stdin.write(json.dumps(m)+'\n');h.stdin.flush();r=json.loads(h.stdout.readline());assert not r['err'] and not r['w'],r
 n.load_state(pickle.load(open('.cache/dq3/ext_play.st','rb')));n.run(1);v=gamelib.read_all(n,p)
 assert [v['pt'+str(k)] for k in range(4)]==[0,1,2,3]
 assert [v['cls'+str(k)] for k in range(4)]==[0,4,1,2]
 assert [int.from_bytes(bytes(v['nextExp'][k*3:k*3+3]),'little') for k in range(4)]==[29,12,15,14]
 h.stdin.write(json.dumps({'v':v})+'\n');h.stdin.flush();r=json.loads(h.stdout.readline());assert not r['err'] and not r['w'],r
 # 実テーマが表示する20/10/29をCanvas命令から検査．上画面のつよさも20/10（PNG）．
 n.load_state(pickle.load(open('.cache/dq3/ext_stats_real.st','rb')));n.run(1)
 Path('.cache/dq3/ext_test_values.json').write_text(json.dumps(gamelib.read_all(n,p)))
 result=subprocess.check_output(['node','games/zgundam/check_canvas.js',g['theme_dist'],'.cache/dq3/ext_test_values.json','?tab=5'],text=True)
 commands=json.loads(result)['buffers'][0]['ops'];shown=[str(o['a'][0]) for o in commands if o['op']=='fillText']
 assert all(str(x) in shown for x in [20,10,29]),shown
 for state,label in [('ext_status32','どく'),('ext_status64','まひ')]:
  n.load_state(pickle.load(open('.cache/dq3/'+state+'.st','rb')));n.run(1)
  Path('.cache/dq3/ext_test_values.json').write_text(json.dumps(gamelib.read_all(n,p)))
  commands=json.loads(subprocess.check_output(['node','games/zgundam/check_canvas.js',g['theme_dist'],'.cache/dq3/ext_test_values.json','?tab=5'],text=True))['buffers'][0]['ops']
  assert label in [str(o['a'][0]) for o in commands if o['op']=='fillText']
 print('PASS native hero 20/10; LV1 threshold29 and LV2 threshold87; real 4-member party; poison/paralysis; 6 tabs ext/legacy; no writes')
finally:h.terminate();h.wait()
