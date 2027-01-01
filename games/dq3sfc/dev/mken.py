"""英語の辞書 theme/en.js を作る： python3 games/dq3sfc/dev/mken.py （先に tools/build.py dq3sfc）
名前は games/dq3・dq3gb・dq5 などの辞書から引き，無い物と画面の文は dev/en_dq3sfc.json から足す．人の名前は付けた字のまま"""
import json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
def dic(p): return {m[1]: m[2] for m in re.finditer(r'"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"', open(p, encoding="utf-8").read())}
FC = {}
for g in ("dq3gb", "dq5", "dq3", "dq12gb", "dq4", "dq2", "dq1"):
    for k, v in dic(R + "/games/%s/theme/en.js" % g).items(): FC.setdefault(k, v)
hira = lambda s: "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s).replace(" ", ""); HF = {hira(k): v for k, v in FC.items()}
EX = json.load(open(R + "/games/dq3sfc/dev/en_dq3sfc.json", encoding="utf-8")); out = {}; miss = []
t = open(R + "/dist/themes/DQ3SFC_Dq3SfcDS/assets/data.js", encoding="utf-8").read(); D = json.loads(t[10:t.rindex("}") + 1])
sys.path.insert(0, R + "/tools"); import i18n
for n in [m[0] for m in D["mons"] if m] + D["items"] + D["sp"] + D["cls"] + D["nature"] + [a[0] for a in D["area"].values()] + i18n.strings("dq3sfc"):
    if not n or not re.search("[ぁ-んァ-ヶ一-龥]", n): continue
    e = EX.get(n) or EX.get(n.strip()) or FC.get(n) or HF.get(hira(n))
    if e: out[n.strip() if n.strip() in EX else n] = e
    else: miss.append(n)
out.update(EX)
open(R + "/games/dq3sfc/theme/en.js", "w", encoding="utf-8").write("/* 英語の辞書．dev/mken.py が作る（直す時は dev/en_dq3sfc.json を直して作り直す） */\nwindow.DS_EN = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n")
print(len(out), "無い：", len(set(miss))); print("\n".join(dict.fromkeys(miss)))
