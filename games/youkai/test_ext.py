"""PIOUSの符号付き反映待ちを実ROMで検査する．行動の報酬額を検査する試験ではない．"""
import json,pickle,subprocess,sys
from pathlib import Path
sys.path.insert(0,'tools');import gamelib
from nesrun import Nes
n=Nes(game='youkai');base=pickle.load(open('.cache/youkai/s1.st','rb'));g=gamelib.game('youkai')
def value():return sum((int(n.ram[0x3ce+i])-48 if n.ram[0x3ce+i] else 0)*10**i for i in range(5))*100
for start,a,b,want in [(10000,251,0,9500),(10000,0,3,10300),(0,251,0,0),(19900,3,0,20000),(10000,3,251,9800)]:
 n.load_state(base);n.run(1)
 for i in range(5):n.poke(0x3ce+i,48+(start//100//10**i)%10 if start//100>=10**i else 0)
 n.poke(0x3cd,a);n.poke(0x3d3,b)
 for _ in range(180):n.poke(0x3c3,16);n.run(1)
 assert value()==want,(start,a,b,value(),want)
 n.screenshot(f'.cache/youkai/ext_queue_{a}_{b}_{start}.png')
n.load_state(base);n.run(1);v=gamelib.read_all(n,gamelib.points(g,ext=True))
h=subprocess.Popen(['node','tools/harness.js',g['theme_dist']],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert h.stdout.readline().strip()=='ready'
try:
 for ext in [1,0]:
  for tab in range(3):
   for msg in [{'v':dict(v,_ext=ext)},{'tap':[53+tab*106,228]}]:
    h.stdin.write(json.dumps(msg)+'\n');h.stdin.flush();r=json.loads(h.stdout.readline());assert not r['err'] and not r['w'],r
 print('PASS 5 native signed-queue/clamp cases; 3 tabs in ext and legacy; no writes')
finally:h.terminate();h.wait()
