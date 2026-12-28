#!/usr/bin/env python3
"""下画面の全部の頁を本物の Chrome で描いて 1 枚に並べる（言葉 0 日本語 1 英語）：desk_en.py 出力先 [0|1]"""
import sys,json,base64,re,subprocess,http.server,threading
from hdlib import *
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);lang=int(sys.argv[2]) if len(sys.argv)>2 else 1
g=Game(ds=False);g.begin();g.run(60)
def win(k=40):
    w=[]
    for _ in range(k):
        g.run(6);a=[int(x) for x in g.n.ram[0x700:0x800]];a[0x2C]=lang;a[0x2E]=1;w.append(a)
    return w
W=[win()]
for l in range(5):g.n.poke(L['layer'],l);g.n.poke(L['scene'],5);g.n.poke(L['stimer'],0);g.run(300);W.append(win())
JS="""
var N=0,CW=320,CH=240,sh,sx,out=[];
function V(a){window.updateData(btoa(JSON.stringify({values:{state:a,_ext:1},isConnected:true})),false);DS.redraw();}
function T(x,y){var c=document.getElementById('c'),r=c.getBoundingClientRect(),e=function(t){c.dispatchEvent(new PointerEvent(t,{clientX:r.left+x/320*r.width,clientY:r.top+y/240*r.height,bubbles:true,pointerId:1}))};e('pointerdown');e('pointerup');DS.redraw();}
function R(n){while(n--)DS.redraw()}
function open_(cols,rows){sh=document.createElement('canvas');sh.width=CW*cols;sh.height=CH*rows;sx=sh.getContext('2d');sx.cols=cols;N=0}
function G(){sx.drawImage(document.getElementById('c'),N%sx.cols*CW,(N/sx.cols|0)*CH,CW,CH);N++}
function close_(k){out.push([k,sh.toDataURL()])}
function tab(i){T(32+i*64,222);R(8)}
function cp(a,o){a=a.slice();for(var k in o)a[k]=o[k];return a}
function go(){try{
 var W=A.W,i,j,k,s;open_(4,6);
 V(cp(W[0][0],{4:0}));tab(0);G();tab(4);G();
 for(k=0;k<6;k++){W[k].forEach(V);s=W[k][W[k].length-1];tab(0);T(274,127);R(20);G();if(k==0){V(cp(s,{12:3}));T(274,127);G();V(s)}tab(1);if(k<4)G();tab(4);G();if(k==4){V(cp(s,{0x21:80}));G();V(cp(s,{0xE:80,0xF:24}));G();}}
 close_('pages');
 s=W[5][W[5].length-1];
 open_(6,6);for(i=0;i<36;i++){V(cp(s,(function(o){o[0x30+i]=1;return o})({})));tab(3);for(j=0;j<6;j++)if(j==(i/6|0))T(76+j*34,190);T(58+(i%6%3)*100,60+(i%6/3|0)*76);R(20);if(i==0){}V(cp(s,(function(o){o[0x30+i]=4;return o})({})));R(24);G();T(160,100);R(3)}close_('cards');
 var all={};for(i=0;i<36;i++)all[0x30+i]=2+i%3;all[0x12]=63;V(cp(s,all));tab(3);
 open_(6,7);for(j=0;j<6;j++){T(76+j*34,190);G()}
 for(i=0;i<36;i++){T(76+(i/6|0)*34,190);T(58+(i%6%3)*100,60+(i%6/3|0)*76);G();T(160,100)}close_('shelf');
 open_(4,2);V(s);tab(2);G();var o={};o[0x30]=1;V(cp(s,o));R(20);G();T(277,160);G();for(k=0;k<14;k++)T(143,90);G();R(60);G();tab(0);V(cp(s,{0x20:1}));G();
 close_('table');
 }catch(e){out.push(['ERR '+e.stack,''])}document.getElementById('o').textContent=(DS.err||'')+out.map(function(q){return '<<'+q[0]+'|'+q[1]+'>>'}).join('');}
addEventListener('load',function(){setTimeout(go,600)});"""
page='<!doctype html><meta charset=utf-8><link rel=stylesheet href=style.css><canvas id=c></canvas><pre id=o></pre><script>window.emulink={write:function(){},log:function(){}};var A=%s;%s</script><script src=ds.js></script><script src=data.js></script><script src=app.js></script>'%(json.dumps(dict(W=W)),JS)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k):super().__init__(*a,directory=str(P/'dist/theme'),**k)
    def do_GET(s):
        if s.path.startswith('/_t'):s.send_response(200);s.send_header('Content-Type','text/html');s.end_headers();s.wfile.write(page.encode())
        else:super().do_GET()
    def log_message(s,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=sv.serve_forever,daemon=True).start()
d=subprocess.run(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless=new','--disable-gpu','--dump-dom','--window-size=960,807','--virtual-time-budget=20000','http://127.0.0.1:%d/_t'%sv.server_address[1]],capture_output=True,text=True).stdout
import html
t=html.unescape(re.search(r'<pre id="o">(.*?)</pre>',d,re.S).group(1))
for k,v in re.findall(r'<<(.*?)\|(.*?)>>',t,re.S):
    print(k);v and (out/('desk_%s_%s.png'%('ja en'.split()[lang],k))).write_bytes(base64.b64decode(v.split(',')[1]))
print(t.split('<<')[0])
