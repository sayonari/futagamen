"""本物の Chrome で，指の引っぱり（pointerdown → move → up）が注文になるかを確かめ，引っぱっている途中も撮る"""
from drive import *
import desk, json, base64, re, http.server, threading, subprocess, urllib.parse, shot as S
n = Nes(rom=R + "/dist/kazemachi.nes"); n.run(100); n.poke(0x6A8, 5); n.run(150); n.press("start", 4, 100); n.poke(0x6A7, 200); n.run(100); v = desk.values(n); v["en"] = 40; d = desk.theme_dir()
JS = """<!doctype html><meta charset=utf-8><style>html,body{margin:0}canvas{display:block}</style><body><canvas id=c></canvas><pre id=o></pre><script src=ds.js></script><script src=words.js></script><script src=app.js></script><script>
setTimeout(function(){var c=document.getElementById('c'),r=c.getBoundingClientRect();function ev(t,x,y,q){q.dispatchEvent(new PointerEvent(t,{clientX:r.left+x/320*r.width,clientY:r.top+y/240*r.height,bubbles:true,cancelable:true}))}
for(var i=0;i<60;i++)DS.redraw();var q=DS.dbg().plan.filter(function(p){return p[1]>=8}).sort(function(a,b){return a[1]-b[1]})[1];ev('pointerdown',25,215,c);for(var k=1;k<=8;k++){ev('pointermove',25+(q[6]-25)*k/8,215+(q[7]+14-215)*k/8,window);DS.redraw()}
var im=c.toDataURL();ev('pointerup',q[6],q[7]+14,window);document.getElementById('o').textContent='LOG'+JSON.stringify(DS.log)+'|'+JSON.stringify(q)+'|'+(DS.err||'')+'DATA'+im+'@@'},900)</script>"""
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
    def do_GET(s):
        if s.path.startswith("/_t"): s.send_response(200); s.send_header("Content-Type", "text/html"); s.end_headers(); s.wfile.write(JS.encode())
        else: super().do_GET()
    def log_message(s, *a): pass
sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=sv.serve_forever, daemon=True).start()
o = subprocess.run([S.CHROME, "--headless=new", "--disable-gpu", "--dump-dom", "--window-size=960,807", "--virtual-time-budget=5000", "http://127.0.0.1:%d/_t?store=%%7B%%7D&mock=%s" % (sv.server_address[1], urllib.parse.quote(json.dumps(v)))], capture_output=True, text=True).stdout
m = re.search(r"LOG(.*?)DATAdata:image/png;base64,([^@]+)@@", o, re.S); print(m.group(1)); open(sys.argv[1], "wb").write(base64.b64decode(m.group(2)))
