"""本物の Chrome で，指の動き（pointerdown → move → up）が注文になるかを確かめ，途中の画も撮る：python3 test/drag.py 出力.png"""
import base64, http.server, re, subprocess, threading, urllib.parse
from desk import *
B = dict(sig0=78, sig1=82, sig2=75, sig3=49, mode=2, act=0, hp=5, hpm=5, heat=70, lv=2, ki=12, kim=12, hx=160, hy=176, tools=63, h0=0, h1=0, h2=0, cq=1, cp=1, cr=70, cn=90, cs=3, et0=1, ex0=200, et1=2, ex1=60, lx=128); d = theme_dir()
JS = """<!doctype html><meta charset=utf-8><style>html,body{margin:0}canvas{display:block}</style><body><canvas id=c></canvas><pre id=o></pre><script src=ds.js></script><script src=en.js></script><script src=app.js></script><script>
setTimeout(function(){var c=document.getElementById('c'),r=c.getBoundingClientRect(),B=%s;function ev(t,x,y,i){c.dispatchEvent(new PointerEvent(t,{pointerId:i||1,clientX:r.left+x/320*r.width,clientY:r.top+y/240*r.height,bubbles:true,cancelable:true}))}
function feed(o){for(var k in o)B[k]=o[k];updateData(btoa(JSON.stringify({values:B,isConnected:true})),false);DS.redraw()}
var L=DS.log,out={};function cut(){var q=L.slice();L.length=0;return q.filter(function(w){return w[0]!=0x6A0})}
feed({});cut();ev('pointerdown',160,122,1);for(var k=1;k<=10;k++)ev('pointermove',160,122-k*4,1);out.lift=cut();ev('pointerdown',40,196,2);ev('pointerup',40,196,2);out.drum=cut();for(var j=0;j<14;j++)feed({h1:Math.min(36,j*4)});cut();
var im=c.toDataURL();ev('pointerup',160,82,1);cut();for(k=0;k<=30;k++){var a=k*.21;ev(k?'pointermove':'pointerdown',160+60*Math.cos(a),194+27*Math.sin(a),3)}out.bon=cut().slice(-2);ev('pointerup',160,194,3);out.bonoff=cut();
for(k=0;k<20;k++)ev(k?'pointermove':'pointerdown',300+(k%%2?8:-8),86,4);ev('pointerup',300,86,4);out.snow=cut().filter(function(w){return w[0]===0x6A7}).slice(-1);ev('pointerdown',100,18,5);ev('pointermove',200,18,5);out.lamp=cut();ev('pointerup',200,18,5);
document.getElementById('o').textContent='LOG'+JSON.stringify(out)+'|'+(DS.err||'')+'DATA'+im+'@@'},1500)</script>""" % json.dumps(B)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
    def do_GET(s):
        if s.path.startswith("/_t"): s.send_response(200); s.send_header("Content-Type", "text/html"); s.end_headers(); s.wfile.write(JS.encode())
        else: super().do_GET()
    def log_message(s, *a): pass
sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=sv.serve_forever, daemon=True).start()
o = subprocess.run([S.CHROME, "--headless=new", "--disable-gpu", "--dump-dom", "--window-size=960,807", "--virtual-time-budget=9000", "http://127.0.0.1:%d/_t?store=%%7B%%7D&mock=%s" % (sv.server_address[1], urllib.parse.quote(json.dumps(B)))], capture_output=True, text=True).stdout
m = re.search(r"LOG(.*?)DATAdata:image/png;base64,([^@]+)@@", o, re.S); print(m.group(1) if m else o[-600:]); m and open(sys.argv[1], "wb").write(base64.b64decode(m.group(2)))
