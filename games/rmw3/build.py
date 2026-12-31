"""ロックマンワールド 1〜5 の素材（5 本で共通．2〜5 のフォルダの物は，ここへのつなぎ）．どれも手元の ROM から dist/ にだけ作る．
  assets/data.js … 面ごとの部屋・置いてある物・絵，武器とボスの表（取り出しは rmw.py，絵の場所は recipe.json）
  assets/art.png … ロックマン・ボス・武器の弾の絵．白黒の濃さに色を付けた物"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import rmw

ME = ("#ffffff", "#58b0ff", "#1858c8", "#0c1430")
# 武器：番号 → (ゲームの略号, 名前, 色)
CONF = {
 1: {"w": [("P", "ロックバスター", "#4898f0"), ("CU", "ローリングカッター", "#e87830"), ("EL", "サンダービーム", "#f0c828"), ("IC", "アイススラッシャー", "#48b8e8"), ("FI", "ファイヤーストーム", "#e84028"), ("CA", "キャリー", "#58b868"), ("HE", "アトミックファイヤー", "#f07820"), ("FL", "タイムストッパー", "#8868d8"), ("QU", "クイックブーメラン", "#d83858"), ("BU", "バブルリード", "#38a878"), ("EN", "ミラーバスター", "#a8a038")],
     "boss": {1: ("カットマン", 0x1E, 1), 2: ("アイスマン", 0x20, 3), 3: ("エレキマン", 0x22, 2), 4: ("ファイヤーマン", 0x24, 4)}, "wily": {5: 1, 6: 2, 7: 3}, "skip": [8]},
 2: {"w": [("P", "ロックバスター", "#4898f0"), ("RC", "ラッシュコイル", "#e05848"), ("RM", "ラッシュマリン", "#4078d8"), ("RJ", "ラッシュジェット", "#d84878"), ("TP", "タップスピン", "#48a8d0"), ("AR", "エアーシューター", "#5890e8"), ("WD", "リーフシールド", "#58a840"), ("ME", "メタルブレード", "#c88828"), ("CL", "クラッシュボム", "#e86830"), ("NE", "ニードルキャノン", "#7888a8"), ("HA", "ハードナックル", "#8898a8"), ("MG", "マグネットミサイル", "#d84848"), ("SG", "サクガーン", "#a868c8")],
     "boss": {0: ("ハードマン", 0x68, 10), 1: ("タップマン", 0x69, 4), 2: ("マグネットマン", 0x6A, 11), 3: ("ニードルマン", 0x6B, 9), 4: ("クラッシュマン", 0x6C, 8), 5: ("メタルマン", 0x6D, 7), 6: ("ウッドマン", 0x6E, 6), 7: ("エアーマン", 0x6F, 5)}, "wily": {8: 1}, "skip": [], "order": [4, 5, 6, 7, 0, 1, 2, 3]},
 3: {"w": [("P", "ロックバスター", "#4898f0"), ("RC", "ラッシュコイル", "#e05848"), ("SP", "スパークショック", "#e0b020"), ("GE", "ジェミニレーザー", "#58a0e0"), ("SN", "サーチスネーク", "#58a848"), ("SH", "シャドーブレード", "#8858c0"), ("PU", "スクリュークラッシャー", "#c84898"), ("RJ", "ラッシュジェット", "#d84878"), ("DI", "ダイブミサイル", "#3878d0"), ("SK", "スカルバリア", "#889050"), ("DR", "ドリルボム", "#c06838"), ("DU", "ダストクラッシャー", "#a08058")],
     "boss": {1: ("スパークマン", 0x10, 2), 2: ("ジェミニマン", 0x11, 3), 3: ("スネークマン", 0x12, 4), 4: ("シャドーマン", 0x0D, 5), 5: ("ダイブマン", 0x14, 8), 6: ("スカルマン", 0x15, 9), 7: ("ドリルマン", 0x16, 10), 8: ("ダストマン", 0x17, 11)}, "wily": {9: 1, 10: 2, 11: 3}, "skip": []},
 4: {"w": [("P", "ロックバスター", "#4898f0"), ("RC", "ラッシュコイル", "#e05848"), ("TO", "レインフラッシュ", "#48a058"), ("BR", "フラッシュストッパー", "#e8c030"), ("PH", "ファラオショット", "#e08830"), ("RI", "リングブーメラン", "#d05848"), ("BE", "ビート", "#3868d8"), ("BA", "バラードクラッカー", "#7848b0"), ("RJ", "ラッシュジェット", "#d84878"), ("CR", "クリスタルアイ", "#50b8d8"), ("NA", "ナパームボム", "#a86848"), ("ST", "パワーストーン", "#a08048"), ("CH", "チャージキック", "#c04838")],
     "boss": {1: ("トードマン", 0x20, 2), 2: ("ブライトマン", 0x1A, 3), 3: ("ファラオマン", 0x19, 4), 4: ("リングマン", 0x37, 5), 5: ("クリスタルマン", 0x2A, 9), 6: ("ナパームマン", 0x36, 10), 7: ("ストーンマン", 0x3A, 11), 8: ("チャージマン", 0x28, 12)}, "wily": {9: 1, 10: 2, 12: 3, 19: 4}, "skip": [], "more": {0x3F: "バラード"}, "plate": 8},
 5: {"w": [("P", "ロックンアーム", "#4898f0"), ("RC", "ラッシュコイル", "#e05848"), ("ME", "グラブバスター", "#8898c0"), ("VE", "バブルボム", "#d868a8"), ("MA", "フォトンミサイル", "#d85030"), ("NE", "ソルトウォーター", "#3890d0"), ("TA", "タンゴ", "#48a868"), ("EA", "スパークチェイサー", "#c0a030"), ("RJ", "ラッシュジェット", "#d84878"), ("JU", "エレクトリックショック", "#e8b828"), ("SA", "ブラックホール", "#7858b8"), ("PL", "ブレイクダッシュ", "#685890"), ("UR", "ディープディガー", "#509890")],
     "boss": {1: ("マーキュリー", 0x17, 2), 2: ("ビーナス", 0x37, 3), 3: ("マーズ", 0x3A, 4), 4: ("ネプチューン", 0x36, 5), 5: ("ジュピター", 0x3D, 9), 6: ("サターン", 0x3E, 10), 7: ("プルート", 0x3F, 11), 8: ("ウラノス", 0x40, 12)}, "wily": {9: 1, 13: 2}, "skip": [], "crystal": 4},
}


def mix(a, b, t): return tuple(int(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5))
def hexa(c): return "#%02x%02x%02x" % tuple(c)


def build(g, theme, rom):
    v = int(g["id"][3:]); C = CONF[v]; R = json.load(open(os.path.join(g["dir"], "recipe.json"))); b64 = lambda b: base64.b64encode(bytes(b)).decode(); out = os.path.join(theme, "assets")
    D = {"v": v, "w": [list(w) for w in C["w"]], "st": [], "boss": [], "order": C.get("order"), "plate": C.get("plate", 0), "crystal": C.get("crystal", 0), "kind": {}}
    names = {s: (b[0], C["w"][b[2]][2]) for s, b in C["boss"].items()}
    for s, b in sorted(C["boss"].items()): D["boss"].append([s, b[0], b[1], b[2], rmw.damage(v, rom, b[1])]); D["kind"][b[1]] = [b[0], rmw.damage(v, rom, b[1]), s]
    for k, n in C.get("more", {}).items(): D["kind"][k] = [n, rmw.damage(v, rom, k), -1]
    for s in sorted(set(C["boss"]) | set(C["wily"])):
        x = rmw.stage(v, rom, s)
        if not x or str(s) not in R["tiles"]: continue
        rooms, quad = x; gfx = bytearray(0x1000)      # 背景の絵 256 枚（前半＝番号 0〜$7F，後半＝$80〜$FF）
        for a, n, p in R["tiles"][str(s)]:
            for k in range(n): t = (a + k) & 0xFF; gfx[t * 16:t * 16 + 16] = rom[p + k * 16:p + k * 16 + 16]
        D["st"].append({"s": s, "n": names[s][0] if s in names else "ワイリーステージ " + str(C["wily"][s]), "c": names[s][1] if s in names else "#7868a8", "bgp": R["bgp"][str(s)], "q": b64(quad), "g": b64(gfx), "r": [{"id": r["id"], "x": r["x"], "y": r["y"], "w": r["w"], "m": b64(r["m"]), "it": r["it"], "go": r["go"], "b": r["boss"], "e": r["en"]} for r in rooms]})
    # 敵の番号のうち，表に当てはまる物（とりでの連戦など）も効き目を引けるように
    for r in {e for st in D["st"] for q in st["r"] for e in q["e"]}:
        if r not in D["kind"]:
            d = rmw.damage(v, rom, r)
            if d and max(d[1:]) > 1: D["kind"][r] = ["", d, -1]
    if v == 1:
        for k in range(0x26, 0x32, 2): D["kind"][k] = ["", rmw.damage(1, rom, k), -1]
    for st in D["st"]:
        for q in st["r"]: q.pop("e")
    # 絵
    col = {"me": ME}; ART = {}; parts = []; x = 0; H = 64
    for i, w in enumerate(C["w"]): col["w%d" % i] = ("#ffffff", w[2], hexa(mix(w[2], "#000000", .45)), "#101018")
    for s, b in C["boss"].items(): c = C["w"][b[2]][2]; col["b%d" % s] = ("#fff4e8", hexa(mix(c, "#ffffff", .12)), hexa(mix(c, "#000000", .42)), "#101018")
    sheet = np.zeros((H, 2048, 4), np.uint8)
    for n, (w, h, L) in R["spr"].items():
        pal = [mix(c, "#000000", 0) for c in col[n]]
        for px, py, o, f, obp in reversed(L):
            t = rom[o:o + 16]
            for r in range(8):
                for k in range(8):
                    c = (t[r * 2] >> (7 - k) & 1) | (t[r * 2 + 1] >> (7 - k) & 1) << 1
                    if c: X = x + px + (7 - k if f & 1 else k); Y = py + (7 - r if f & 2 else r); sheet[Y, X, :3] = pal[obp >> (2 * c) & 3]; sheet[Y, X, 3] = 255
        a = sheet[:h, x:x + w, 3]; ys, xs = np.where(a); ART[n] = [int(x + xs.min()), int(ys.min()), int(np.ptp(xs) + 1), int(np.ptp(ys) + 1)]; x += w + 2
    Image.fromarray(sheet[:, :x]).save(os.path.join(out, "art.png"), optimize=True)
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.ART = " + json.dumps(ART) + ";\nwindow.RMW = " + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
