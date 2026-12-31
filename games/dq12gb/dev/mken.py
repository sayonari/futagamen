"""英語の辞書 theme/en.js を作る： python3 games/dq12gb/dev/mken.py <id>
敵・道具・呪文の名前は，ファミコン版の下画面の辞書（games/dq1〜dq4）から引き，無い物と画面の文は dev/en_<id>.json（無ければ下の表だけ）から足す"""
import json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))); gid = sys.argv[1]
hira = lambda s: "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)
def dic(p):
    t = open(p, encoding="utf-8").read(); return {m[1]: m[2] for m in re.finditer(r'"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"', t)}
FC = {}
for g in ("dq4", "dq3", "dq1", "dq2"): FC.update(dic(R + "/games/%s/theme/en.js" % g))
HF = {hira(k): v for k, v in FC.items()}
UI = {
 "ちず": "Map", "なかま": "Party", "でる": "Foes", "たから": "Loot", "ずかん": "Book", "せかいちず": "World map", "建物の中": "Inside", "地下#階": "B#F", "#階": "#F", "第#層": "Level #", "B#F": "B#F", "# ゴールド": "# gold", "もんしょう": "A crest", "わな！": "A trap!", "まものの箱！": "A monster in disguise!", "すごろくの盤": "Board", "かしこさ": "Wisdom", "うんのよさ": "Luck", "{}　{}": "{}  {}", "あさの せかい": "World: dawn", "ひるの せかい": "World: day", "ゆうがたの せかい": "World: dusk", "よるの せかい": "World: night", "下の せかい": "Lower world", "からっぽ": "Empty",
 "出る まもの": "Monsters", "出ません": "None", "そとへ": "Exit", "おとし穴": "Pitfall", "たからは ありません": "No treasure", "たからは ぜんぶ 取った": "All loot found", "のこりの たから": "Loot left", "ほかの階": "Floor", "しるし：出す": "Marks: on", "しるし：かくす": "Marks: off", "いちばん 近い所": "Nearest",
 "北#": "N #", "南#": "S #", "西#": "W #", "東#": "E #", "北#　西#": "N # W #", "北#　東#": "N # E #", "南#　西#": "S # W #", "南#　東#": "S # E #", "すぐ ここ": "Right here", "みのまもり": "Resil.", "まだ ありません": "None yet", "このあたりに 出る まもの": "Monsters around here", "ここには まものは 出ません": "No monsters here", "まものよけ：つづける": "Repel: keep on", "まものよけ：しない": "Repel: off",
 "ふつうの こうげき": "plain attacks", "まものよけは ここでは レベル# から 効きます": "Repel works here from level #", "攻": "At", "あと": "Hits", "回": "", "？回": "?", "さわると ずかんで くわしく見られます": "Tap one for details", "たからの 手帳": "Treasure log", "見つけた": "Found", "ぜんぶ": "All", "海の上": "At sea", "{}の近く": "Near {}", "おとす物": "Drops", "出会った #　たおした #": "Met #  Beaten #", "出る所": "Found", "きまった所だけ": "Set places only", "ほか": "and more",
 "冒険の書を ひらこう": "Open your Adventure Log", "ゲームと つながっていません": "Not connected to the game", "はじめると，地図・宝箱・出る まもの・仲間の様子を この画面に 出します．": "Maps, treasure, nearby monsters and your party will appear here once you start.", "宝箱：{}": "Chest: {}", "足もと：{}": "On the floor: {}", "この環境では 使えません": "Not available here", "弱い まものが よってきません": "Weak monsters stay away", "まものよけを やめました": "Repel is off",
 "ゆうしゃ": "Hero", "ゆうしゃのしそん": "Descendant", "まほうせんし": "Prince", "まほうつかい": "Wizard", "いまの 場所へ": "Where I am", "ぜんたいを 見る": "Whole map", "ちかくを 見る": "Zoom in", "レベル": "Level", "つぎのレベルまで": "To next level", "ゴールド": "Gold", "けいけん": "EXP", "もちもの": "Items", "じゅもん": "Spells", "こうげき力": "Attack", "しゅび力": "Defence", "E＝そうび": "E: worn", "なし": "None",
 "ほこら": "Shrine", "しに": "Dead", "どく": "Pois", "すばやさ": "Agility", "ちから": "Strength", "こうげき": "Attack", "しゅび": "Defence"}
P = os.path.join(R, "games", gid, "dev", "en_%s.json" % gid); EX = json.load(open(P)) if os.path.exists(P) else {}
import glob
t = open(glob.glob(R + "/dist/themes/%s_*/assets/data.js" % json.load(open(R + "/games/%s/game.json" % gid))["profileId"])[0], encoding="utf-8").read(); D = json.loads(t[10:t.rindex(";")]); out = dict(UI); miss = []
for n in [m[0] for m in D["mons"][1:] if m] + D["items"][1:] + sum(D.get("spells", []), []) + D.get("sp", []) + D.get("nature", []) + [a[0] for a in D["area"].values()] + [x for x in D.get("cls", [])]:
    if not n: continue
    e = EX.get(n) or out.get(n) or FC.get(n) or HF.get(hira(n))
    if not e and re.search("[ァ-ヶ].*へ|へ", n): e = HF.get(hira(n.replace("へ", "ヘ")))
    if e: out[n] = e
    else: miss.append(n)
B = open(R + "/games/dq2/theme/book.js", encoding="utf-8").read()
for s in re.findall(r'"([^"\n]*[ぁ-んァ-ヶ一-龥][^"\n]*)"', B):
    if s in FC and s not in out: out[s] = FC[s]
for s in ("#回", "1回", "# つ前"):
    if s in FC: out[s] = FC[s]
out.update({k: v for k, v in EX.items()})
open(R + "/games/%s/theme/en.js" % gid, "w", encoding="utf-8").write("/* 英語の辞書．dev/mken.py が作る（直す時は dev の表を直して作り直す） */\nwindow.DS_EN = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n")
print("無い：", list(dict.fromkeys(miss)))
