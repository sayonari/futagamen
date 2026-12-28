"""python3 games/imagefight/capture_ext.py [id ...]．実測値で詳細・従来タブ・英語を撮る．"""
import json,subprocess,sys
from pathlib import Path
from ext_testlib import ROOT
import gamelib,shot
from PIL import Image,ImageDraw
trace_mode='--trace' in sys.argv
ids=[x for x in sys.argv[1:] if x!='--trace'] or ['imagefight','insectorx','seicross','skydestroyer','nankyoku','devilworld','ikki','pinball']
for gid in ids:
 g=gamelib.game(gid);cache=Path(g['cache']);v=json.loads((cache/'ext_play.json').read_text());out=cache/'shots'
 steps=json.loads((cache/'ext_play_steps.json').read_text()) if gid=='nankyoku' else [{'v':v}]
 renders=[('ext_detail',''),('ext_english','lang=en'),('ext_status','ext=0&tab=0'),('ext_record','ext=0&tab=1'),('ext_legacy','ext=0&tab=0')]
 if gid in ['ikki','nankyoku']:renders.append(('ext_stages','ext=0&tab=2'))
 for name,q in renders:
  data=steps
  if name=='ext_legacy':data=[{'v':dict(v,_ext=0)}]
  if trace_mode:
   from render_canvas import render
   inp=cache/'ext_trace_input.json';inp.write_text(json.dumps(data))
   trace=out/(name+'.trace.json')
   subprocess.run(['node',str(ROOT/'games/imagefight/trace_canvas.js'),g['theme_dist'],str(inp),str(trace),'?'+q],check=True)
   missing=render(trace,out/(name+'.png'));assert not missing,(gid,name,missing);r={'errors':[],'writes':[]}
  else:
   r=shot.shot(gid,str(out/(name+'.png')),q,json.dumps(data))
  assert r is not None and not r['errors'],(gid,name,r)
  print(gid,name,'OK',flush=True)
 # 英語辞書の不足とエラーを実際に描画した状態で調べる．
 p=subprocess.Popen(['node',str(ROOT/'tools/harness.js'),g['theme_dist'],'?lang=en'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
 assert p.stdout.readline().strip()=='ready'
 p.stdin.write(json.dumps({'v':v})+'\n');p.stdin.flush();r=json.loads(p.stdout.readline());p.stdin.close();p.wait();assert not r['err'] and not r.get('missing'),r
 print(gid,'missing',r.get('missing'),flush=True)
 images=[Image.open(out/(name+'.png')).convert('RGB').resize((480,360)) for name,q in renders]
 sheet=Image.new('RGB',(960,390*((len(images)+1)//2)),(35,35,35));d=ImageDraw.Draw(sheet)
 for i,im in enumerate(images):sheet.paste(im,(i%2*480,i//2*390+30));d.text((i%2*480+10,i//2*390+8),renders[i][0])
 sheet.save(out/'ext_contact.png')
