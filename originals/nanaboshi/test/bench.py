"""下画面を描く重さ：演奏中の1コマを，絵の中身が確定するまで含めて測る（Mac の CPU だけで描く Chrome．--slow N で CPU を N 分の1に絞る）"""
import json, re, subprocess, sys, tempfile, time, urllib.request
import websocket                # tools/ に標準の部品と同じ名前のファイルがあるので，先に読む
import movie as M
from movie import *
slow = int(sys.argv[sys.argv.index("--slow") + 1]) if "--slow" in sys.argv else 1
n = NB(); vs = [v for k, (f, up, v, tp) in enumerate(play(n, 2, 1, [], {}, 2400)) if k % 2 == 0]
pick = {"星0個": vs[100:160], "星4個": vs[420:480], "星7個": vs[960:1020], "触って変えた瞬間": [dict(v, part=127 ^ 4) for v in vs[1000:1003]] + [dict(v, part=127 ^ 36) for v in vs[1003:1006]]}
d = theme_dir(); page = """<!doctype html><meta charset=utf-8><style>html,body{margin:0}</style><canvas id=c></canvas><script>window.requestAnimationFrame=function(){return 0};window.setInterval=function(){return 0};window.emulink={writes:function(){},lang:function(){return "ja"}};var VS=%s;</script><script src=ds.js></script><script src=data.js></script><script src=app.js></script><script>
function run(){var c=document.getElementById('c'),x=c.getContext('2d'),R={},k;function V(v){v._ext=1;window.updateData(btoa(JSON.stringify({values:v,isConnected:true})),false)}
DS.redraw();var t=performance.now();DS.bench().bake();R.bake=performance.now()-t;
for(k in VS){V(VS[k][0]);DS.redraw();var a=[];for(var r=0;r<3;r++)VS[k].forEach(function(v){for(var h=0;h<2;h++){var t0=performance.now();if(!h)V(v);DS.redraw();x.getImageData(0,0,1,1);a.push(performance.now()-t0)}});a.sort(function(p,q){return p-q});R[k]=[a[a.length>>1],a[Math.floor(a.length*.95)],a[a.length-1]]}
R.size=[c.width,c.height];R.err=DS.err||0;return JSON.stringify(R)}</script>""" % json.dumps(pick)
open(d + "/_b.html", "w").write(page)
import functools
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=d)); threading.Thread(target=sv.serve_forever, daemon=True).start()
import socket; so = socket.socket(); so.bind(("127.0.0.1", 0)); port = so.getsockname()[1]; so.close(); prof = tempfile.mkdtemp()
ch = subprocess.Popen([S.CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=%d" % port, "--remote-allow-origins=*", "--user-data-dir=" + prof, "--window-size=960,807", "http://127.0.0.1:%d/_b.html" % sv.server_address[1]], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(3); t = [x for x in json.load(urllib.request.urlopen("http://127.0.0.1:%d/json" % port)) if x["type"] == "page"][0]; ws = websocket.create_connection(t["webSocketDebuggerUrl"], timeout=200); i = 0
    def call(m, **p):
        global i; i += 1; ws.send(json.dumps(dict(id=i, method=m, params=p)))
        while True:
            r = json.loads(ws.recv())
            if r.get("id") == i: return r
    if slow > 1: call("Emulation.setCPUThrottlingRate", rate=slow)
    r = json.loads(call("Runtime.evaluate", expression="run()", returnByValue=True)["result"]["result"]["value"]); print("CPU 1/%d　画素 %s　絵の作り置き %.0f ms　誤り %s" % (slow, r.pop("size"), r.pop("bake"), r.pop("err")))
    for k, v in r.items(): print("  %s　1コマ 中央値 %.2f ms　95%% %.2f ms　最大 %.2f ms" % ((k,) + tuple(v)))
finally: ch.terminate(); ch.wait(); shutil.rmtree(prof, True)
