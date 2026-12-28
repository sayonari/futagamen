#!/usr/bin/env python3
"""game.json・profile.json・dist/theme をそろえ，CRC を書き込む"""
import json,zlib,shutil
from pathlib import Path
P=Path(__file__).resolve().parents[1];ROOT=P.parents[1];D=P/'dist'
crc='%08X'%zlib.crc32((D/'horidashi.nes').read_bytes()[16:])
g=dict(id='dowsing',title='ホリダシ — 地底の灯',kana='ほりだし',rom='dist/horidashi.nes',crc=crc,profileId='HORIDASHI',themeId='HoridashiDS',original=True,
 highlight='下の道具かばんで地面の音を聴き，宝をみがく地底探検',
 features=['音波計で地中の宝と空洞をさぐる','歩いた所が鉛筆画になる革の地図帳','掘り出し物の泥を指でこすって鑑定','下で水門を回すと上の水位が変わる','描いた線のとおり相棒のモグラが進む','36の宝がならぶ図鑑のたな'],
 titleEn='Horidashi: The Light Below',highlightEn='Listen to the ground on your lower screen, dig up treasure and polish it clean',
 featuresEn=['Sound out treasure with a brass sonar','A leather map that sketches itself','Rub the mud off your finds','Turn gates below, move water above','Draw a path and Mog the mole digs it','A shelf for all 36 treasures'])
assert len(g['highlight'])<=40 and all(len(f)<=25 for f in g['features']) and len(g['highlightEn'])<=80 and all(len(f)<=38 for f in g['featuresEn'])
p=dict(id='HORIDASHI',name='Horidashi - The Light Below',platform='NES',gameIds=[crc],dataPoints=[dict(id='state',type='bytes',size=256,addresses=dict(default='0x0700'))],credits=[dict(name='西村良太／さよなりω (Ryota Nishimura / Sayonari)',reason='自作ゲーム．番地表は README.md')])
for d in(P,D):
    (d/'game.json').write_text(json.dumps(g,ensure_ascii=False,indent=2)+'\n');(d/'profile.json').write_text(json.dumps(p,ensure_ascii=False,indent=1)+'\n')
shutil.rmtree(D/'theme',ignore_errors=True);shutil.copytree(P/'theme',D/'theme');shutil.copy(ROOT/'lib/ds.js',D/'theme/ds.js')
for f in('LICENSE','README.md'):
    if (P/f).exists():shutil.copy(P/f,D/f)
print('dist/horidashi.nes CRC32',crc)
