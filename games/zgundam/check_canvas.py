"""記録したCanvas命令をPNGにする簡易確認用．ブラウザ描画との差はNOTESに記載．"""
import json,re,sys
from PIL import Image,ImageDraw,ImageFont,ImageColor
D=json.load(open(sys.argv[1]));cache={};scale=3
font='/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc'
def color(s):
 if s.startswith('rgba'):return tuple(map(int,re.findall(r'[\d.]+',s)[:3]))+(int(float(re.findall(r'[\d.]+',s)[3])*255),)
 try:return ImageColor.getcolor(s,'RGBA')
 except ValueError:return (255,255,255,255)
def render(k):
 if k in cache:return cache[k]
 paths=[];points=[]
 b=D['buffers'][k];im=Image.new('RGBA',(b['width']*scale,b['height']*scale));cache[k]=im;dr=ImageDraw.Draw(im)
 for q in b['ops']:
  dr=ImageDraw.Draw(im)
  op=q['op'];a=q['a'];s=q['s'];c=color(s.get('fillStyle','#fff'))
  if op=='beginPath':paths=[];points=[]
  elif op=='arc':
   x,y,r,*_=a;paths.append((x-r,y-r,x+r,y+r))
  elif op in ['moveTo','lineTo']:points.append(tuple(round(v*scale) for v in a[:2]))
  elif op=='fill':
   for shape in paths:dr.ellipse(tuple(round(v*scale) for v in shape),fill=c)
   if len(points)>2:dr.polygon(points,fill=c)
  elif op=='fillRect':
   x,y,w,h=a
   if s.get('globalCompositeOperation')=='source-in':
    tint=Image.new('RGBA',im.size,c);tint.putalpha(im.getchannel('A'));im.paste(tint);dr=ImageDraw.Draw(im)
   elif w>0 and h>0:dr.rectangle((round(x*scale),round(y*scale),round((x+w)*scale)-1,round((y+h)*scale)-1),fill=c)
  elif op=='fillText':
   text,x,y,*lim=a;f=ImageFont.truetype(font,max(1,round(float(s['font'].split('px')[0])*scale)));box=f.getbbox(str(text));w=max(1,round(f.getlength(str(text))));h=max(1,box[3]-box[1]);t=Image.new('RGBA',(w,h+2));ImageDraw.Draw(t).text((0,-box[1]),str(text),font=f,fill=c)
   if lim and w>lim[0]*scale:t=t.resize((max(1,round(lim[0]*scale)),h+2));w=t.width
   if s.get('textAlign')=='center':x-=w/scale/2
   if s.get('textAlign')=='right':x-=w/scale
   im.alpha_composite(t,(round(x*scale),round(y*scale)))
  elif op=='image':
   src=q['src'];it=render(src['buffer']).copy() if 'buffer'in src else Image.open(src['file']).convert('RGBA').resize(tuple(v*scale for v in Image.open(src['file']).size),Image.Resampling.NEAREST)
   if len(a)==2:x,y=a;w,h=it.width/scale,it.height/scale
   elif len(a)==4:x,y,w,h=a
   else:
    sx,sy,sw,sh,x,y,w,h=a;it=it.crop(tuple(round(v*scale) for v in [sx,sy,sx+sw,sy+sh]))
   if w<=0 or h<=0:continue
   it=it.resize((max(1,round(w*scale)),max(1,round(h*scale))),Image.Resampling.NEAREST);im.alpha_composite(it,(round(x*scale),round(y*scale)))
 return im
render(0).convert('RGB').save(sys.argv[2])
