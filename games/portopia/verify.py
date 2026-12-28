"""番地の検算．フラグや変数を書き換えて，ゲームのメニューに出る語が予想どおり変わるかを見る．迷路は実際に歩かせて，ROM の壁の表と突き合わせる．
  python3 games/portopia/verify.py"""
from pt import *
from bot import back, state
import rom
ok = True
def check(name, cond, detail=""):
    global ok; ok = ok and bool(cond); print("%s %s %s" % ("OK " if cond else "NG ", name, detail))
def setf(n, on=True):
    a = 0x300 + (n >> 3); v = nes.ram[a]; m = 0x80 >> (n & 7); nes.poke(a, int(v | m if on else v & ~m))
def sub(cmd):
    back(); choose(cmd); wait_menu(); return [] if nes.ram[0x6E] == 0xFF else words()

# 1) 持ち物のフラグ（F208〜F20F，F210，F212，F22E）→「なにか みせろ」の一覧（そうさほんぶ以外では写真も出る）
ITEMS = [(0x208, "ライター"), (0x209, "ゆびわ"), (0x20A, "まっち"), (0x20B, "ナイフ"), (0x20C, "めも"), (0x20D, "つつみ"), (0x20E, "ちず"), (0x22E, "しゃしん")]
load("menu"); base = sub("なにか みせろ")
check("持ち物なしでは「なにか みせろ」に何も出ない", base == [], str(base))
load("menu"); do("ばしょいどう", "そうさほんぶ"); base = sub("なにか しらべろ")
check("持ち物なしでは そうさほんぶ の「なにか しらべろ」は むしめがね だけ", base == ["むしめがね"], str(base))
for f, name in ITEMS:
    load("menu"); setf(f)
    if f == 0x22E: setf(0x213)            # しゃしん は F213〜F217 のどれかが立っているとゲームが F22E を立て直す
    got = sub("なにか みせろ")
    check("F%03X を立てると「なにか みせろ」に %s だけが出る" % (f, name), got == [name], str(got))
    if f == 0x22E: continue
    load("menu"); do("ばしょいどう", "そうさほんぶ"); setf(f); got = sub("なにか しらべろ")
    check("　　そうさほんぶ の「なにか しらべろ」にも %s が出る" % name, got == ["むしめがね", name], str(got))
# しゃくようしょ F20F，にっき F210，かきおき F212 は そうさほんぶ の「なにか しらべろ」に出る
for f, name in [(0x20F, "しゃくようしょ"), (0x210, "にっき"), (0x212, "かきおき")]:
    load("menu"); do("ばしょいどう", "そうさほんぶ"); st = pickle.dumps(nes.save_state()); b0 = sub("なにか しらべろ")
    nes.load_state(pickle.loads(st)); nes.run(1); setf(f); got = sub("なにか しらべろ")
    check("F%03X を立てると %s が増える" % (f, name), got == ["むしめがね", name], str(got))

# 2) 行ける場所のフラグ（F202〜F205）→ はなくまちょう の「ばしょいどう」
load("menu"); b0 = sub("ばしょいどう")
for f, name in [(0x202, "しんかいち"), (0x203, "きょうと"), (0x204, "としゆきの へや"), (0x205, "すみれそう")]:
    load("menu"); setf(f); got = sub("ばしょいどう")
    check("F%03X を立てると %s へ行ける" % (f, name), set(got) - set(b0) == {name}, str(sorted(set(got) - set(b0))))

# 3) 人物の変数（$83〜$8B）→「ひと しらべろ」の一覧．0 にすると消え，1 にすると出る
PEOPLE = [(0x83, "こうぞう"), (0x84, "ふみえ"), (0x85, "こみや"), (0x86, "としゆき"), (0x87, "ゆきこ"), (0x88, "ひらた"), (0x89, "おこい"), (0x8A, "かわむら")]
for a, name in PEOPLE:
    load("menu"); nes.poke(a, 0); off = sub("ひと しらべろ"); load("menu"); nes.poke(a, 1); on = sub("ひと しらべろ")
    check("$%02X が 0 以外だと %s を知っている扱い" % (a, name), name in on and name not in off)

# 4) 場所番号 $80 と絵の番号 $46
load("menu"); seen = {}
for name in ["そうさほんぶ", "やまかわのやしき", "みなと"]:
    load("menu"); do("ばしょいどう", name); seen[name] = (int(nes.ram[0x80]), int(nes.ram[0x46]))
check("場所番号", seen == {"そうさほんぶ": (7, 6), "やまかわのやしき": (2, 14), "みなと": (8, 3)}, str(seen))

# 5) 迷路：しょさい で F200 を立てて「したに おりる」．歩いて位置 $56,$57・向き $58 と壁の表を突き合わせる
def wall(x, y): return rom.b(0xFC68 + 2 * y + (x >> 3)) & (0x80 >> (x & 7)) != 0
DX = [0, 1, 0, -1]; DY = [1, 0, -1, 0]
load("menu"); do("ばしょいどう", "やまかわのやしき"); do("ばしょいどう", "やしきの なか"); setf(0x200)
back(); choose("ばしょいどう"); wait_menu(); choose("したに おりる"); wait_menu()
nes.screenshot(os.path.join(C, "shots", "maze_game0.png"))
choose("ばしょいどう"); nes.run(120)          # 迷路ではコマンドの「ばしょいどう」で歩く状態になる（A でコマンドに戻る）
r = nes.ram; check("迷路の入口は x=6 y=1 向き3（西），場所番号 6", (r[0x56], r[0x57], r[0x58], r[0x80]) == (6, 1, 3, 6), str((r[0x56], r[0x57], r[0x58], r[0x80])))
import random; random.seed(1); steps = moved = blocked = bad = asked = 0; visited = set(); trail = []
ONEWAY = {(3, 7): lambda x, y: y >= 8, (10, 1): lambda x, y: x < 10, (3, 21): lambda x, y: x < 3, (8, 21): lambda x, y: y < 21}   # そのマスへ，この側からは入れない
def can(x, y, d):
    fx, fy = x + DX[d], y + DY[d]
    if wall(fx, fy): return False
    return not ((fx, fy) in ONEWAY and ONEWAY[(fx, fy)](x, y))
def pos(): r = nes.ram; return int(r[0x56]), int(r[0x57]), int(r[0x58])
def act(k):
    """1 手動かす．入口のマスでは毎回「あがりますか？」と聞かれるので いいえ で戻る"""
    global asked
    nes.press(k, 4, 110)
    if pos()[:2] in [(3, 8), (9, 1), (2, 21), (8, 20), (4, 20), (8, 22), (14, 18)]: nes.run(250)      # ヤスが何か言うマス（文が長い）
    if pos()[:2] == (6, 1):
        nes.run(200)
        if menu_active() and words() == ["はい", "いいえ"]: choose("いいえ"); nes.run(60); asked += 1
        if menu_active() and nes.ram[0x6E] == 0xFF: choose("ばしょいどう"); nes.run(120)
def face(d):
    global bad, steps
    while pos()[2] != d:
        x, y, c = pos(); k = "left" if (d - c) % 4 == 1 else "right"; act(k); steps += 1
        if pos() != (x, y, (c + (1 if k == "left" else 3)) % 4): bad += 1; print("  食い違い（向き）:", (x, y, c), k, pos())
def forward(expect):
    global bad, steps, moved, blocked
    x, y, d = pos(); act("up"); steps += 1; x2, y2, d2 = pos()
    want = (x + DX[d], y + DY[d], d) if expect else (x, y, d)
    if (x2, y2, d2) != want: bad += 1; print("  食い違い（前進）:", (x, y, d), "予想", want, "実際", (x2, y2, d2))
    if expect: moved += 1
    else: blocked += 1
    visited.add((x2, y2)); trail.append((x2, y2, d2))
def dfs(limit=140):
    """深さ優先で歩き回る．行き止まりや壁には 1/3 の割合でわざとぶつかってみる"""
    stack = [pos()[:2]]; seen = {stack[0]}; visited.add(stack[0])
    while stack and moved < limit:
        x, y = stack[-1]; nxt = None
        for d in random.sample(range(4), 4):
            if (x, y) == (9, 14) and d == 0: continue        # 壁をたたく仕掛けの場所は別に確かめる
            if not can(x, y, d):
                if random.random() < 0.33 and (x, y) != (6, 1): face(d); forward(False)
                continue
            c = (x + DX[d], y + DY[d])
            if c in seen or c in ONEWAY or (x, y) in ONEWAY: continue      # 一方通行の壁は別に確かめる
            nxt = (d, c); break
        if nxt: face(nxt[0]); forward(True); seen.add(nxt[1]); stack.append(nxt[1])
        else:
            stack.pop()
            if stack:
                px, py = stack[-1]; d = [k for k in range(4) if (x + DX[k], y + DY[k]) == (px, py)][0]; face(d); forward(True)
def route(tx, ty):
    """幅優先で道順を作って歩く（一方通行の決まりも守る）"""
    from collections import deque
    x0, y0, _ = pos(); prev = {(x0, y0): None}; q = deque([(x0, y0)])
    while q:
        x, y = q.popleft()
        if (x, y) == (tx, ty): break
        for d in range(4):
            c = (x + DX[d], y + DY[d])
            if can(x, y, d) and c not in prev: prev[c] = (x, y, d); q.append(c)
    path = []; c = (tx, ty)
    while prev[c]: path.append(prev[c][2]); c = prev[c][:2]
    for d in reversed(path): face(d); forward(True)
dfs(60)
route(3, 8); face(2); forward(False); print("  一方通行：(3,8) から北の (3,7) へは戻れない（予想どおりなら食い違いなし）")
dfs(moved + 150)
check("迷路を %d 手歩いて（進めた %d，壁 %d，通ったマス %d，入口で聞かれた %d 回），壁の表・向きの決まりと食い違い 0" % (steps, moved, blocked, len(visited), asked), bad == 0, "食い違い %d" % bad)
nes.screenshot(os.path.join(C, "shots", "maze_game1.png"))
import json; json.dump({"trail": trail}, open(os.path.join(C, "maze_trail.json"), "w"))
save("maze")
print("全部 OK" if ok else "NG あり")
