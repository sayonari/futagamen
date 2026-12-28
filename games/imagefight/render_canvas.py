"""Canvas描画命令をPillowでPNGに再生する．字体の計測と曲線は近似（ブラウザ未確認）．"""
import json,math,re
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageColor

def render(trace,out):
 data=json.loads(Path(trace).read_text());assert not data['error'],data['error']
 states={};images={};fontcache={}
 def color(s):
  if not s:return (255,255,255,255)
  if s.startswith('rgba'):
   a=re.findall(r'[\d.]+',s);return tuple(int(float(x))for x in a[:3])+(int(float(a[3])*255),)
  try:return ImageColor.getcolor(s,'RGBA')
  except:return (255,255,255,255)
 def state(i):
  if i not in states:states[i]={'im':Image.new('RGBA',(320,240)),'fillStyle':'#fff','strokeStyle':'#fff','font':'10px sans-serif','textAlign':'left','m':(1,0,0,1,0,0),'stack':[],'points':[],'globalCompositeOperation':'source-over','lineWidth':1}
  return states[i]
 def pos(s,x,y):
  a,b,c,d,e,f=s['m'];return (x*a+y*c+e,x*b+y*d+f)
 def font(s):
  z=float(re.search(r'([\d.]+)px',s['font'])[1]);key=(s['font'],z)
  if key not in fontcache:
   face='/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc'
   if 'Menlo' in s['font'] or 'monospace' in s['font']:face='/System/Library/Fonts/Menlo.ttc'
   fontcache[key]=ImageFont.truetype(face,round(z))
  return fontcache[key]
 for i,op,*args in data['records']:
  s=state(i);im=s['im'];d=ImageDraw.Draw(im)
  if op=='set':s[args[0]]=args[1]
  elif op=='setTransform':s['m']=args
  elif op=='save':s['stack'].append({k:v for k,v in s.items()if k not in ['im','stack','points']})
  elif op=='restore':
   if s['stack']:s.update(s['stack'].pop())
  elif op=='translate':
   a,b,c,e,x,y=s['m'];dx,dy=args;s['m']=(a,b,c,e,x+a*dx+c*dy,y+b*dx+e*dy)
  elif op=='scale':
   a,b,c,d0,e,f=s['m'];sx,sy=args;s['m']=(a*sx,b*sx,c*sy,d0*sy,e,f)
  elif op=='rotate':
   a,b,c,d0,e,f=s['m'];co=math.cos(args[0]);si=math.sin(args[0]);s['m']=(a*co+c*si,b*co+d0*si,-a*si+c*co,-b*si+d0*co,e,f)
  elif op in ['fillRect','clearRect','strokeRect']:
   x,y,w,h=args
   if w<=0 or h<=0:continue
   p1=pos(s,x,y);p2=pos(s,x+w-1,y+h-1)
   if op=='fillRect' and s['globalCompositeOperation']=='source-in':
    tint=Image.new('RGBA',im.size,color(s['fillStyle']));tint.putalpha(im.getchannel('A'));s['im']=tint
   elif op=='strokeRect':d.rectangle([p1,p2],outline=color(s['strokeStyle']),width=max(1,round(s['lineWidth'])))
   else:d.rectangle([p1,p2],fill=color(s['fillStyle'])if op=='fillRect' else (0,0,0,0))
  elif op=='beginPath':s['points']=[]
  elif op in ['moveTo','lineTo']:s['points'].append(pos(s,*args))
  elif op in ['arc','ellipse']:
   if op=='arc':x,y,rx,begin,end,*_=args;ry=rx;rot=0
   else:x,y,rx,ry,rot,begin,end,*_=args
   for j in range(65):
    t=begin+(end-begin)*j/64;dx=rx*math.cos(t);dy=ry*math.sin(t);s['points'].append(pos(s,x+dx*math.cos(rot)-dy*math.sin(rot),y+dx*math.sin(rot)+dy*math.cos(rot)))
  elif op in ['fill','stroke']:
   if len(s['points'])>1:
    if op=='fill':d.polygon(s['points'],fill=color(s['fillStyle']))
    else:d.line(s['points'],fill=color(s['strokeStyle']),width=max(1,round(s['lineWidth'])))
  elif op=='fillText':
   text,x,y,*limit=args;text=str(text);f=font(s);width=max(1,math.ceil(f.getlength(text)));height=max(24,round(f.size*2));tmp=Image.new('RGBA',(width+4,height));ImageDraw.Draw(tmp).text((0,0),text,font=f,fill=color(s['fillStyle']),anchor='lt')
   if limit and width>limit[0]:tmp=tmp.resize((max(1,round(limit[0])),height));width=limit[0]
   if s['textAlign']=='center':x-=width/2
   if s['textAlign']=='right':x-=width
   x,y=pos(s,x,y);im.alpha_composite(tmp,(round(x),round(y)))
  elif op=='drawImage':
   src=args[0]
   if 'canvas' in src:pic=state(src['canvas'])['im']
   else:
    name=src['image']
    if name not in images:images[name]=Image.open(name).convert('RGBA')
    pic=images[name]
   a=args[1:]
   if len(a)==8:sx,sy,sw,sh,x,y,w,h=a;pic=pic.crop((sx,sy,sx+sw,sy+sh))
   elif len(a)==4:x,y,w,h=a
   else:x,y=a;w,h=pic.size
   if w<=0 or h<=0:continue
   x,y=pos(s,x,y);w*=math.hypot(s['m'][0],s['m'][1]);h*=math.hypot(s['m'][2],s['m'][3]);pic=pic.resize((max(1,round(w)),max(1,round(h))),Image.Resampling.NEAREST);im.alpha_composite(pic,(round(x),round(y)))
 state(0)['im'].convert('RGB').resize((960,720),Image.Resampling.NEAREST).save(out)
 return data['missing']
