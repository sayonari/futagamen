"""下画面を曲ごとに撮る：曲えらび・演奏中・結果を12曲分，out/gallery_{select,play,result}.png に並べる：gallery.py [en]
前の7鍵の版の記録と，形の壊れた記録を入れた状態から始め，誤りが出ないことと，前の記録が消えないことも見る"""
import movie as M
from movie import *
lang = "en" if "en" in sys.argv else "ja"; n = NB(); steps = []; ups = []; what = []; N = len(META)
def add(v, kind=None):
    steps.append({"v": v} if kind else {"v": v, "q": 1})
    if kind: ups.append(n.n.frame); what.append(kind)
n.n.run(120); add(values(n.n)); steps[0]["bake"] = 1; del steps[0]["q"]; steps[0]["n"] = 1; n.w("tk_act", 1); n.n.run(60); res = []
for s in range(N):
    n.order(song=s, diff=s % 3, speed=1, act=1); n.n.run(20); steps.append({"v": values(n.n), "n": 1}); steps += [{"n": 1}] * 24; add(values(n.n), "select")
    E = META[s]["end"]; C = [x["f"] for x in META[s]["charts"][s % 3] if x["typ"] in PLAYABLE]; shot_at = C[int(len(C) * .62)] + 3; miss = [(E * .3, E * .36), (E * .7, E * .76)]; seen = 0; last = 0
    for k, (f, up, v, tp) in enumerate(play(n, s % 3, 1, miss, {}, 99999, song=s)):
        if f != 99999 and f >= shot_at and not seen: seen = 1; add(v, "play")
        elif f == 99999:
            last += 1
            if last in (2, 198): [steps.append({"v": v, "n": 1}) for _ in range(150 if last == 198 else 1)]
            if last == 199: add(v, "result"); break
        elif shot_at - 120 < f < shot_at: steps.append({"v": v, "n": 1} if k % 2 == 0 else {"n": 1})      # 撮る前の2秒は，時計を進めて描かせておく
        elif k % 4 == 0: add(v)
    res.append((META[s]["title"], n.counts(), bin(n.rd("io_star")).count("1"), n.rd("io_lag"))); n.n.pad = 0; n.w("tk_act", 1); n.n.run(60)
for r in res: print(*r)
pre = 'localStorage.setItem("nb_best",JSON.stringify({"0:2":[17500,0],"5:1":[9000,2]}));localStorage.setItem("nb_ofs","3");localStorage.setItem("nb_auto","false");localStorage.setItem("nb_best6",JSON.stringify({"s1:0":[1,2],"zz:1":null,"s9:1":{s:5},"s7:2":{s:4000,r:3,st:2,tr:[1,2],sec:[]}}));'
post = 'window.KEEP=JSON.stringify([localStorage.getItem("nb_best"),Object.keys(JSON.parse(localStorage.getItem("nb_best6")))]);'
ims = list(chrome(steps, lang, pre=pre, post=post)); print("保存：", M.KEEP[0]); k = {"select": 0, "play": 0, "result": 0}; sheet = {a: Image.new("RGB", (480 * 4, 360 * 3)) for a in k}; pair_ = Image.new("RGB", (480 * 4, 720 * 3))
for im, up, w in zip(ims, ups, what):
    i = k[w]; k[w] += 1; sheet[w].paste(im.resize((480, 360)), (i % 4 * 480, i // 4 * 360))
    if w == "play": pair_.paste(Image.fromarray(up).resize((480, 360), 0), (i % 4 * 480, i // 4 * 720)); pair_.paste(im.resize((480, 360)), (i % 4 * 480, i // 4 * 720 + 360))
for a in sheet: sheet[a].save(OUT + "/gallery_%s%s.png" % (a, "_en" if lang == "en" else ""))
pair_.save(OUT + "/gallery_both%s.png" % ("_en" if lang == "en" else "")); print(k)
