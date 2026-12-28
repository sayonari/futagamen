"""面の進行（群れの表）と物語の文．群れ＝(前の群れからの目盛り(1=約0.27秒), 列0-4, 生き物, 数)"""
TEXTROW, TEXTCOL = 19, 3
STORY = [
    ["そらは　いちまいの　ぬのです", "あらしは　その　ほつれ", "イトは　ほつれを　ほどく　こです"],
    ["むぎの　くにの　うえで　くじらが", "あめを　かかえて　おりられません", "「おもい　おもい」と　ないています"],
    ["こぼれた　なみだは　もりへ　ふり", "きのこの　いえの　あかりが", "ひとつ　また　ひとつ　きえました"],
    ["たにの　おくで　フクロウが", "かみなりを　だいて　ねむれません", "そのめを　みたら　あわせて　いちど"],
    ["よるの　まちは　まどを　しめます", "こもりうたを　わすれた　かぜが", "いれてほしくて　たたくからです"],
    ["しろい　みねで　つのの　ある　かぜが", "ふりむいて　いいました", "「あらしの　めに　ひとが　いる」"],
    ["うみの　うえに　ひかりの　カーテン", "だれかが　むこうで　ぬっています", "ずっと　ずっと　ひとりきりで"],
    ["そらを　ぬった　さいしょの　ひと", "いとに　からまって　うごけません", "あらしは　そのひとの　ためいきでした"],
    ["イトは　はりを　さしだしました", "「いっしょに　ぬおう」", "かぜが　はじめて　やみました"]]

# 英語：1 行 26 字まで
STORY_EN = [
    ["The sky is a single cloth,", "A storm is where it frays.", "Ito sets the threads free."],
    ["Above the land of wheat", "a whale, too full of rain,", 'sighs, "Heavy, so heavy."'],
    ["Tears fell upon the woods,", "and in the mushroom houses", "one by one the lamps died."],
    ["Deep in the valley, an owl", "holds thunder, wide awake.", "See its eyes, answer once."],
    ["The town shuts every pane.", "A wind with no lullaby", "knocks, asking to come in."],
    ["On the white peak, a wind", "with antlers turns to say,", '"Someone is in the Eye."'],
    ["Above the sea hangs light.", "Someone beyond is sewing,", "on and on, all alone."],
    ["The first to sew the sky", "lies bound in her thread.", "The storms were her sighs."],
    ["Ito held out her needle.", '"Let us sew it together."', "For once, the wind slept."]]
assert all(len(l) <= 26 for p in STORY_EN for l in p)
# 支度の画面：難しさ 3，その説明 3，空 8（日本語，英語）
MENU = [["やさしい", "ふつう", "むずかしい", "はじめての　ひとに", "かぜと　ちえを　あわせて", "あらしは　いそぎあし"] +
        ["%d　%s" % (i + 1, s) for i, s in enumerate(["あかつきの　みなと", "ひるの　むぎばたけ", "あめの　もり", "ゆうやけの　たに", "よるの　まち", "ゆきの　みね", "オーロラの　うみ", "あらしの　め"])],
        ["Easy", "Normal", "Hard", "Gentle winds, first steps", "Wind and wit, side by side", "Short breath, fast storms"] +
        ["%d %s" % (i + 1, s) for i, s in enumerate(["Harbor at Dawn", "Noonday Wheat", "Forest of Rain", "Sunset Valley", "Town by Night", "Snowy Peaks", "Aurora Sea", "Storm's Eye"])]]


def W(s):
    k = dict(s="sheep", f="fish", b="bird", B="beetle", j="jelly", x="fox", p="pinw", g="frog", h="hog", m="moth", t="bat", n="snail", w="wisp", v="swift")
    return [(int(a.split(",")[0]), int(a.split(",")[1]), k[a.split(",")[2][0]], int(a.split(",")[2][1:])) for a in s.split()]


# 間,列,生き物と数
WAVES = {
    1: dict(song="S1", wind=7, wsw=3, boss=0, waves=W("14,2,s5 22,1,s5 18,3,s4 14,2,f4 14,1,s5 12,4,f4 12,2,s5 6,3,f4 18,0,f5 10,2,s5 12,3,s5 6,1,f4 16,2,s6 8,4,f4 12,1,s5 10,3,f5 8,2,s6 6,0,f4")),
    2: dict(song="S2", wind=9, wsw=3, boss=1, waves=W("14,2,j4 18,1,s5 14,3,b3 16,2,f5 12,0,s5 8,4,j3 16,1,b4 12,3,s5 8,2,f4 16,4,b4 10,0,j4 10,2,s6 14,1,f5 8,3,b4 12,2,j4 8,0,s5")),
    3: dict(song="S3", wind=-8, wsw=7, boss=0, waves=W("14,2,B2 18,1,j4 14,3,g3 14,4,s5 12,0,B3 12,2,j4 10,1,s5 14,3,g4 10,2,n2 14,0,f5 10,4,j4 12,2,B3 10,1,g4 10,3,s6 12,2,n3 10,0,j4 8,4,s5 12,2,B3 8,1,f5 8,3,j4")),
    4: dict(song="S4", wind=10, wsw=7, boss=2, waves=W("14,1,v2 16,3,s5 12,2,p3 14,4,b4 12,0,v3 11,2,f5 12,3,p3 10,1,s6 12,2,B3 13,4,v3 11,0,p4 11,2,b4 12,1,f5 10,3,v3 11,2,s6 11,0,p3 10,4,v4 11,2,b4")),
    5: dict(song="S5", wind=-6, wsw=7, boss=0, waves=W("14,2,t3 16,1,w3 14,3,s5 12,0,t3 12,4,w4 12,2,f5 10,1,p3 10,3,t4 12,2,w4 10,0,s6 10,4,b4 10,2,t3 12,1,v4 10,3,w4 8,2,s5 10,0,t4 10,4,p4 10,2,w5 8,1,f5 8,3,s6")),
    6: dict(song="S6", wind=12, wsw=7, boss=3, waves=W("14,2,h3 14,1,x3 14,3,s5 12,4,h3 12,0,b4 12,2,x3 10,3,m3 12,1,h3 10,4,s6 10,2,g4 12,0,x4 10,3,h3 10,1,t3 10,2,s6 11,4,m3 11,0,h4 11,2,x4 10,3,b4")),
    7: dict(song="S7", wind=-10, wsw=7, boss=0, waves=W("14,2,m4 14,0,n3 14,4,s6 12,1,w4 12,3,m4 10,2,v5 12,0,j5 10,4,m4 10,2,n3 10,1,t4 10,3,s6 10,0,p4 10,2,m5 10,4,w4 8,1,h4 10,3,j5 8,2,s7 10,0,v5 8,4,m4 8,2,n3 8,1,s6")),
    8: dict(song="S8", wind=14, wsw=7, boss=4, waves=W("12,2,s6 12,0,v5 12,4,p4 10,1,w5 10,3,h4 10,2,b5 10,0,B3 10,4,m4 10,2,s7 8,1,t4 10,3,x4 10,2,v5 8,0,j5 10,4,g4 8,2,w5 10,1,p5 8,3,b5 8,2,s7 8,0,h5 8,4,v5")),
}
for _n, _d in ((5, 1), (6, 2), (7, 2), (8, 4)): WAVES[_n]["waves"] = [(a + _d, b, c, d) for a, b, c, d in WAVES[_n]["waves"]]      # 後半は少し間をあける
BOSSWAVE = [W("18,1,s4 30,3,f4 30,2,j3 30,0,s5"), W("18,0,b3 26,4,f4 26,2,s5 28,1,p3"), W("16,2,s5 26,0,b3 28,4,m3 26,3,h3"), W("14,2,w4 22,0,b4 22,4,f5 20,1,s6 22,3,p4 22,2,t3")]
