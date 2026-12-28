#!/usr/bin/env python3
"""通し試験：本物の ROM ＋本物の下画面．使うのはボタンと，下画面のタッチが出す注文箱だけ（番地の書き換えはしない）
  integration.py            … 題名から結末まで
  integration.py --from 2   … 途中の層から（開発用．このときだけ層の番号を書き換える）"""
import sys,json,time
from hdlib import *
out=P/'test/results';out.mkdir(exist_ok=True)
first=int(sys.argv[sys.argv.index('--from')+1]) if '--from' in sys.argv else 0
last=int(sys.argv[sys.argv.index('--to')+1]) if '--to' in sys.argv else 5
human=int(sys.argv[sys.argv.index('--human')+1]) if '--human' in sys.argv else 0      # 人なみの自動操作で難しさを測る（種）．宝は 1 層 3 つだけ
eng='--en' in sys.argv
g=(Human(seed=human) if human else Game());rep=dict(layers=[],checks={});T0=time.time()
def say(*a):print('%6d'%g.tick,*a,flush=True)
def page(i):g.tap(32+i*64,222,6)
def polish(i):
    """鑑定台で泥を落とす（まんべんなく 1 回ずつ）"""
    for _ in range(80):
        if g.dbg['page']==2 and g.dbg['item']==i and g.dbg['state']==1:break
        g.run(6)
    assert g.dbg['item']==i,(g.dbg['page'],g.dbg['item'],g.dbg['state'])
    g.run(60)
    for r in range(9):
        for y in range(54+r%2*5,146,12):
            for x in range(100+r%2*5,193,12):
                if g.dbg['state']==1:g.tap(x,y,1)
    g.run(24);assert g.dbg['state']==2 and g.b(0x730+i)==g.dbg['stars']+1,(g.dbg['state'],g.dbg['stars'],g.b(0x730+i))
    st=g.dbg['stars'];g.run(90);g.tap(160,120,6)
    for _ in range(100):
        if g.b('scene')==2:return st
        g.run(6)
    raise AssertionError(('鑑定の後 戻らない',g.b('scene'),g.b('st_fst')))
def treasures(only=None):
    lay=g.b('layer');got=[]
    order=sorted(range(6),key=lambda i:g.b('try',6)[i])
    for i in order+order:          # 取れなかったものは もう一度
        if human and sum(1 for k in range(6) if g.b(0x730+lay*6+k))>=3:break
        x,y=g.b('trx',6)[i],g.b('try',6)[i]
        if x==255 or g.b(0x730+lay*6+i) or (only and not only(x,y)):continue
        try:r=g.goto(x,y,limit=7000)
        except AssertionError as e:
            # 上が岩で立てない場所：真下に立って 上へ掘る
            try:
                r=g.goto(x,y+2,limit=5000)
                if r is True:g.run(4);g.run(50,'up','b')
            except AssertionError as e:say('  取れない宝',i,(x,y),e.args);continue
        if g.b('scene')==4:
            j=g.b('st_last')
            if j<36:st=polish(j);got.append((j,st))
            else:          # 通りがかりに ともしびを取った
                while g.b('scene')==4:g.run(6)
        elif g.b('scene')!=2:revive()
    return got
def revive():
    say('  たおれた',g.cell());rep.setdefault('deaths',0);rep['deaths']+=1
    for _ in range(200):
        g.run(6)
        if g.b('scene')==2:break
    g.run(60)
def go(x,y,near=0,tries=4,**k):
    for t in range(tries):
        r=g.goto(x,y,near,**k)
        if r is True or r=='hook':return r
        if g.b('scene')==4:polish(g.b('st_last')) if g.b('st_last')<36 else g.run(300)
        else:revive()
    raise AssertionError(('行けない',x,y))
def cells(n):ys,xs=(g.map()==K[n]).nonzero();return [(int(x),int(y)) for x,y in zip(xs,ys)]
def shot(n):g.n.screenshot(str(out/n),1)
def relic():
    if g.b('st_relic')>>g.b('layer')&1:return
    x,y=cells('RELIC')[0];go(x,y);g.run(4);g.run(3,'up');g.run(40);assert g.b('scene')==4 and g.b('st_relic')>>g.b('layer')&1,'ともしびが取れない'
    shot('relic%d.png'%g.b('layer'))
    for _ in range(120):
        g.run(6)
        if g.b('scene')==2:break
def leave():
    lay=g.b('layer');x,y=cells('EXIT1')[0]
    for t in range(6):
        go(x,y);g.run(4);g.run(3,'up');g.run(4)
        if g.b('scene')==5:break
    assert g.b('scene')==5,('出られない',g.cell(),g.b('scene'));g.run(200)
def valves(want):
    page(4)
    for i in range(3):
        if (g.b('st_valve')^want)>>i&1:g.tap(54+i*72,100,12)
    assert g.b('st_valve')==want,(g.b('st_valve'),want)
    for _ in range(400):
        if g.b('liq')==g.b('liqt'):break
        g.run(6)
    page(0)
def mole(pts):
    """地図帳の笛を選び，線を描く"""
    page(1);g.tap(296,176,4);assert g.dbg['tool']==5
    if g.b('mo_s')==0:g.tap(14+pts[0][0]*4+2,7+pts[0][1]*4+2,24)
    for x,y in pts:g.tap(14+x*4+2,7+y*4+2,3)
    g.h.stdin.flush();lift()
    for _ in range(300):
        g.run(6)
        if g.b('mo_s')==2 and g.b('mo_q')==0 and not g.dbg['wait'] and not g.dbg['box']:break
    page(0)
def lift():     # 指を離す（試験台には pointerup が無いので，4 マスたまらない端は次のタッチで送られる）
    pass
def ping():
    page(0);b=g.b('st_bat');g.tap(274,127,8);assert g.b('st_bat')<b and g.b('st_ping')>0,'音波が通らない';g.run(80);return g.dbg['glow']
# ================================================================
g.begin(eng)
if first:
    if human:g.n.poke(L['st_hpmax'],3+first*3//6)
    g.n.poke(L['layer'],first-1);g.n.poke(L['scene'],5);g.n.poke(L['stimer'],0);g.run(260)
try:
    for lay in range(first,last+1):
        t0=g.tick;d0=rep.get('deaths',0);assert g.b('layer')==lay and g.b('scene')==2,(g.b('layer'),g.b('scene'));g.run(150);shot('layer%d.png'%lay);say('== 層',lay+1,g.cell())
        gl=ping();assert gl>10,('音波計に映らない',gl)
        g.run(260);want=[layers.CLS[KN[k]] for k in g.map().reshape(-1).tolist()];ng=sum(x!=y for x,y in zip(want,g.dbg['cells']));assert ng==0,('下画面の地図が本物と違うマス',ng)
        got=[]
        if lay==1:
            got+=treasures(lambda x,y:x<18 and y<24)
            go(17,11,1);valves(1);say('水を上げた',g.b('liq'));g.ymax=22;go(48,14,1,limit=9000);g.ymax=47;say('谷を泳ぎきった')
            valves(6);say('水を抜いた',g.b('liq'));got+=treasures();relic()
        elif lay==2:
            got+=treasures()
            go(32,38,limit=9000);mole([(31,38),(26,38),(20,38)]);assert g.b('st_goal')&1,('とびら0',g.b('mo_x'),g.b('mo_y'),g.b('st_goal'));say('モグがスイッチを押した')
            relic();go(47,39,limit=9000);mole([(48,39),(53,39),(58,39)]);assert g.b('st_goal')&2,('とびら1',g.b('mo_x'),g.b('mo_y'));got+=treasures()
        elif lay==5:
            go(5,27,limit=9000);g.run(20,'left');g.run(20,'left','b');g.run(20,'left','b');assert g.b('st_goal')&1,('とびら0',g.cell(),g.b('st_goal'))
            got+=treasures(lambda x,y:y<30)
            go(59,20,limit=9000);mole([(59,21),(59,24),(55,24),(50,24)]);assert g.b('st_goal')&2,('とびら1',g.b('mo_x'),g.b('mo_y'));relic()
            got+=treasures();go(56,36,limit=9000);g.run(20,'right');g.run(40,'right','b');assert g.b('st_goal')&4,('とびら2',g.cell())
        elif lay==4:got+=treasures();relic()
        else:got+=treasures();relic()
        n=sum(1 for i in range(6) if g.b(0x730+lay*6+i)>1)
        rep['layers'].append(dict(layer=lay+1,frames=0,treasures=n,stars=[s for _,s in got],deaths=rep.get('deaths',0)-d0,lag=g.b('lagc',2)[0]|g.b('lagc',2)[1]<<8,vblank_over=g.b('ovrc')))
        say('宝',n,'出口へ hp',g.b('hp'));leave();rep['layers'][-1]['frames']=g.tick-t0
        say('抜けた',rep['layers'][-1])
    if last==5:
        for _ in range(60):
            g.run(20)
            if g.b('scene')==7:break
        assert g.b('scene')==7,g.b('scene');g.run(700);shot('ending0.png');g.run(900,'a');shot('ending1.png')
        rep['ending']='PASS';rep['total']=g.b('st_total');rep['sram']='test/results/battery.sav';(out/'battery.sav').write_bytes(g.n.sram.tobytes())
finally:
    if human:rep['hits']=g.hits
    if g.b('scene')!=7:shot('last.png')
    rep['frames']=g.tick;rep['seconds_at_60fps']=round(g.tick/60);rep['wall']=round(time.time()-T0)
    rep['lang']=g.b(0x72C);(out/('human_%d_%d.json'%(first+1,human) if human else 'integration%s.json'%(('_en' if eng else '') if not first and last==5 else '_part'))).write_text(json.dumps(rep,ensure_ascii=False,indent=1));print(json.dumps(rep,ensure_ascii=False));g.close()
