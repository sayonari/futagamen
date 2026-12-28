"""5 本のゲームの主なタブを実測値で撮る．ROM・抽出素材は出力しない．"""
import json,sys
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'));import render_trace as shot
ids=sys.argv[1:] or ['tetrisflash','tetris2usa','parodius','gaplus','bomberman2']
for gid in ids:
 cache=ROOT/'.cache'/gid;out=cache/'shots';out.mkdir(exist_ok=True)
 source=cache/('ext_visual.json' if gid.startswith('tetris') else 'ext_real.json')
 v=json.loads(source.read_text());names=[]
 for tab in range({'tetrisflash':3,'tetris2usa':3,'parodius':3,'gaplus':2,'bomberman2':4}[gid]):
  name='ext_tab%d.png'%tab;r=shot.shot(gid,str(out/name),'tab=%d'%tab,json.dumps(v));assert r is not None and not r['errors'],r;names.append(name);print(gid,name,'PASS',flush=True)
 old=dict(v,_ext=0);r=shot.shot(gid,str(out/'ext_fallback.png'),'tab=0',json.dumps(old));assert r is not None and not r['errors'];names.append('ext_fallback.png')
 ims=[Image.open(out/name).convert('RGB').resize((640,480)) for name in names]
 canvas=Image.new('RGB',(1280,480*((len(ims)+1)//2)), '#141b28')
 for i,im in enumerate(ims):canvas.paste(im,((i%2)*640,(i//2)*480))
 canvas.save(out/'ext_sheet.png')
