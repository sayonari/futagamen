"""英語の辞書 theme/en.js を作る： python3 games/dq5/dev/mken.py （先に tools/build.py dq5）
名前は games/dq1〜dq4・dq12gb・dq3gb の辞書から引き，無い物と画面の文は dev/en_dq5.json から足す"""
import json, os, re
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
def dic(p): return {m[1]: m[2] for m in re.finditer(r'"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"', open(p, encoding="utf-8").read())}
FC = {}
for g in ("dq4", "dq3gb", "dq12gb", "dq3", "dq1", "dq2"):
    for k, v in dic(R + "/games/%s/theme/en.js" % g).items(): FC.setdefault(k, v)
hira = lambda s: "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s); HF = {hira(k): v for k, v in FC.items()}
EX = json.load(open(R + "/games/dq5/dev/en_dq5.json", encoding="utf-8")); out = {}; miss = []
t = open(R + "/dist/themes/DQ5_Dq5DS/assets/data.js", encoding="utf-8").read(); D = json.loads(t[10:t.rindex("}") + 1])
import sys; sys.path.insert(0, R + "/tools"); import i18n
UI = i18n.strings("dq5")
for n in [m[0] for m in D["mons"] if m] + D["items"] + D["act"] + [a[0] for a in D["area"].values()] + UI:
    if not n or not re.search("[ぁ-んァ-ヶ一-龥]", n): continue
    e = EX.get(n) or EX.get(n.strip()) or FC.get(n) or HF.get(hira(n))
    if e: out[n.strip() if n.strip() in EX else n] = e
    else: miss.append(n)
# 仲間の まもの の はじめの名前と人の名前は，ゲームの字のまま読めるようにローマ字にする
KA = dict(zip("アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポヴ", "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa o n ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po vu".split()))
def roma(s):
    o = ""; t = False
    for c in "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ゖ" else c for c in s):
        if c == "ッ": t = True; continue
        if c == "ー": continue
        if c in "ャュョ" and o.endswith("i"): o = o[:-1] + ("" if o[-3:-1] in ("sh", "ch") or o[-2] == "j" else "y") + {"ャ": "a", "ュ": "u", "ョ": "o"}[c]; continue
        if c in "ァィゥェォ" and o: o = o[:-1] + {"ァ": "a", "ィ": "i", "ゥ": "u", "ェ": "e", "ォ": "o"}[c]; continue
        r = KA.get(c, c); o += (r[0] if t else "") + r; t = False
    return o[:1].upper() + o[1:]
for L in D["mate"][1:]:
    for n in L or []:
        if n and n not in EX: out[n] = roma(n)
MAN = {"3": "Bianca", "4": "Bianca", "5": "Sancho", "6": "Pipin", "7": "Nera", "8": "Pankraz", "9": "Harry", "10": "Honey"}; out.update({v: MAN[k] for k, v in D["man"].items() if v})
out.update(EX)
open(R + "/games/dq5/theme/en.js", "w", encoding="utf-8").write("/* 英語の辞書．dev/mken.py が作る（直す時は dev/en_dq5.json を直して作り直す） */\nwindow.DS_EN = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n")
print(len(out), "無い：", json.dumps(list(dict.fromkeys(miss)), ensure_ascii=False))
