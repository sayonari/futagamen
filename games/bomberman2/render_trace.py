"""Canvas命令をPNG化する検査用レンダラー．ブラウザのスクリーンショットではない．"""
import json,re,subprocess,tempfile
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageColor
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
FONT='/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc'
def shot(gid,out,query='',data='{}'):
 info=json.loads((ROOT/'games'/gid/'game.json').read_text());theme=ROOT/'dist/themes'/(info['profileId']+'_'+info['themeId']);src=ROOT/'.cache'/gid/'ext_render_values.json';src.write_text(data)
 trace=json.loads(subprocess.check_output(['node',str(HERE/'render_trace.js'),str(theme),str(src),'?'+query],text=True));assert not trace['errors'],trace['errors']
 def color(s):
  if s.startswith('rgba'):
   a=[float(x) for x in re.findall(r'[\d.]+',s)];return tuple(map(int,a[:3]))+(int(a[3]*255),)
  return ImageColor.getcolor(s,'RGBA')
 rendered={}
 def render(idx):
  if idx in rendered:return rendered[idx]
  surf=trace['surfaces'][idx];S=3;im=Image.new('RGBA',(surf['width']*S,surf['height']*S));arc=None
  for op in surf['ops']:
   k=op['op'];a=op['args'];lay=Image.new('RGBA',im.size);d=ImageDraw.Draw(lay);fill=color(op['fill']);stroke=color(op['stroke'])
   if k in ['fillRect','strokeRect','clearRect']:
    x,y,w,h=[round(x*S) for x in a];box=(x,y,x+w-1,y+h-1)
    if w<=0 or h<=0:continue
    if k=='clearRect':ImageDraw.Draw(im).rectangle(box,fill=(0,0,0,0));continue
    if k=='fillRect':d.rectangle(box,fill=fill)
    else:d.rectangle(box,outline=stroke,width=max(1,round(op['lineWidth']*S)))
    if op['composite']=='source-in':
     mask=im.getchannel('A');solid=Image.new('RGBA',im.size,fill);solid.putalpha(mask);im=solid;continue
   elif k=='fillText':
    text,x,y=a[:3];sz=float(re.search(r'([\d.]+)px',op['font'])[1]);font=ImageFont.truetype(FONT,max(1,round(sz*S)));x*=S;y*=S
    width=d.textlength(str(text),font=font)
    if op['align']=='center':x-=width/2
    elif op['align']=='right':x-=width
    d.text((x,y),str(text),font=font,fill=fill,anchor='lt',stroke_width=0)
   elif k=='drawImage':
    source=render(a[0]['canvas']) if 'canvas' in a[0] else Image.open(a[0]['src']).convert('RGBA').resize((128*S,24*S),Image.Resampling.NEAREST)
    q=a[1:]
    if len(q)==8:
     sx,sy,sw,sh,x,y,w,h=q
     if sw<=0 or sh<=0 or w<=0 or h<=0:continue
     source=source.crop(tuple(round(z*S) for z in (sx,sy,sx+sw,sy+sh))).resize((round(w*S),round(h*S)),Image.Resampling.NEAREST)
    elif len(q)==2:x,y=q
    else:continue
    lay.paste(source,(round(x*S),round(y*S)))
   elif k=='arc':arc=a;continue
   elif k=='fill' and arc:
    x,y,r,_,_=arc;d.ellipse(((x-r)*S,(y-r)*S,(x+r)*S,(y+r)*S),fill=fill)
   else:continue
   im=Image.alpha_composite(im,lay)
  rendered[idx]=im;return im
 render(0).convert('RGB').save(out);return trace
if __name__=='__main__':
 import sys
 shot(sys.argv[1],sys.argv[2],sys.argv[3],Path(sys.argv[4]).read_text())
