#!/usr/bin/env python3
"""言葉：初めての起動は端末の設定に合わせ，本人が選んだら次からもそれを使う．前の版の記録も読めるか
  lang.py [画の出力先]"""
import os
from hdlib import *
import text
out=Path(sys.argv[1]) if len(sys.argv)>1 else P/'test/results';out.mkdir(exist_ok=True,parents=True)
g=Game(ds=False);n=g.n;pics=[]
def shot(k):n.screenshot(str(out/('lang_%s.png'%k)),2)
def desk(lang):
    """下画面を開き直す（端末の設定 lang）"""
    if g.h:g.h.terminate();g.h.wait(timeout=5)
    g.h=subprocess.Popen(['node',str(ROOT/'tools/harness.js'),str(P/'dist/theme'),'?lang='+lang if lang else '','1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert g.h.stdout.readline().strip()=='ready'
def boot(lang,wipe=False):
    if wipe:
        for a in range(0x7DF0,0x7DF4):n.wpoke(a,0xA7)
        for a in range(0x7E00,0x8000):n.wpoke(a,0xA7)
    n.lib.retro_reset();
    if g.h:g.h.terminate();g.h.wait(timeout=5);g.h=None
    g.run(20);desk(lang) if lang is not None else None;g.run(90)
def L_():return g.b(0x72C),g.b(0x72E)
def menu():       # 題名の画面の文字段を本物の画面の並びから読む
    v=[int(x) for x in n.vpeek(0x2B84,28)];import font;r={i:c for c,i in font.IDX.items()};return ''.join(r.get(c,'?') for c in v)
def en():return 'RESUME' in menu()
boot('en',True);assert L_()==(1,2) and en(),(L_(),menu());shot('first_en');print('初めて・英語の端末：英語で始まる',menu())
boot('ja',True);assert L_()==(0,2) and not en();shot('first_ja');print('初めて・日本語の端末：日本語で始まる',menu())
boot(None,True);assert L_()==(0,0) and not en();print('下画面なし：今までどおり日本語')
# 本人が題名で選ぶ（保存がまだ無くても残る）
boot('ja',True);g.run(3,'up');g.run(6);g.run(3,'a');g.run(20);assert L_()==(1,3) and en(),(L_(),menu())
boot('ja');assert L_()==(1,1) and en();print('題名で英語を選ぶ → 日本語の端末で起動し直しても英語')
boot(None);assert L_()==(1,1) and en()
# 下画面のボタンで選ぶ
boot('en',True);assert L_()==(1,2) and en(),(L_(),menu());g.run(3,'start');g.run(20)
while g.b('scene')!=2:g.run(3,'a');g.run(12)
g.run(150);shot('play_en');g.tap(288,222,8);assert g.dbg['page']==4;g.tap(264,182,30);assert L_()==(0,3);shot('play_ja');print('遊んでいる間に下のボタンで日本語へ：層の名前も変わる')
g.run(3,'start');g.run(200);boot('en');assert L_()==(0,1) and not en()
g.run(3,'start');g.run(200);assert g.b('scene')==2 and L_()[0]==0;print('つづきから：選んだ日本語のまま')
# 前の版の記録（控えなし）：中の言葉を尊重
boot(None)
for a in range(0x7DF0,0x7DF4):n.wpoke(a,0xA7)
s=[int(x) for x in n.peek(0x7E00,512)];boot('en');assert L_()==(0,1) and g.b('hassave')==1 and not en();print('前の版の記録：言葉も中身もそのまま')
g.close();print('言葉 OK')
