"""下画面を本物の速さで動かし，スコア画面の毎秒のコマ数と，1コマに使う時間（演奏中）を測る．  python3 games/bmgb/live_speed.py <id> [--state play] [--head]（画面を出して本物の GPU で）"""
import json, os, socket, subprocess, sys, time
R = os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..")
from playwright.sync_api import sync_playwright
a = sys.argv[1:]; st = a[a.index("--state") + 1] if "--state" in a else "play"; s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
run = lambda: subprocess.Popen([sys.executable, os.path.join(R, "tools", "play.py"), a[0], "--port", str(port), "--state", st], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
JS = """async()=>{const N=[],M=[];let l=performance.now(),d0=0;await new Promise(done=>{let n=0;(function f(){const t=performance.now();N.push(t-l);l=t;if(!n)d0=DS.dbg().drew;if(++n<180)requestAnimationFrame(f);else done()})()});N.sort((x,y)=>x-y);const d=DS.dbg();return {'コマ/秒':+(1000/(N.reduce((a,b)=>a+b)/N.length)).toFixed(1),'間隔95%':+N[171].toFixed(1),'最大':+N[179].toFixed(1),場面:d.scene,'実際に描いた回数':(d.drew-d0)+'/180',半分:d.half,layer:d.layer,'描く命令ms':d.drawMs,'描き切るまでms（1枚に描くとき）':d.layer?null:(()=>{const c=document.getElementById('c').getContext('2d'),T=[];for(let i=0;i<40;i++){const a=performance.now();DS.redraw();c.getImageData(0,0,1,1);T.push(performance.now()-a)}T.sort((a,b)=>a-b);return [+T[20].toFixed(2),+T[38].toFixed(2)]})(),err:DS.err||null}}"""
try:
    p = None
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome", headless="--head" not in a, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"])
        for q in ("", "layer=1", "layer=1&gpu=0"):
            for rate in (1, 8, 12):
                p = run(); time.sleep(2.5); g = b.new_page(viewport={"width": 960, "height": 720}); g.goto("http://127.0.0.1:%d/?%s" % (port, q)); c = g.context.new_cdp_session(g); c.send("Emulation.setCPUThrottlingRate", {"rate": rate}); g.wait_for_timeout(4000); print((q or "1枚に描く").ljust(14), "遅く×%d" % rate, json.dumps(g.evaluate(JS), ensure_ascii=False), flush=True); g.close(); p.kill(); p.wait()
        b.close()
finally:
    if p: p.kill()
