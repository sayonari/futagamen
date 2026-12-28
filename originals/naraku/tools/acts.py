"""演目：文（日本語・英語），共演者の表，台本．台本は tools/build.py が src/script.s の命令に直す"""
TX = [("", "")]; TXN = {"none": 0}
def T(k, ja, en):
    if k not in TXN: TXN[k] = len(TX); TX.append((ja, en))
    return TXN[k]
# 題名の画面の演目（6 つ続き番号）
for i, (j, e) in enumerate([("ゆきの つじ", "THE SNOWY CROSSROADS"), ("うずしおの かね", "BELL OF THE WHIRLPOOL"), ("きつねの よめいり", "THE FOX WEDDING"), ("からくりじょう", "THE CLOCKWORK CASTLE"), ("つきの むかえぶね", "BOAT TO THE MOON"), ("ならくの ぬし", "LORD OF THE PIT")]): T("act%d" % (i + 1), "だい%sまく　「%s」" % ("123456"[i], j), "ACT %d %s" % (i + 1, e))
T("start", "STARTで まくあき　さゆうで えらぶ", "START: PLAY  LEFT RIGHT: ACT")
T("diff0", "むずかしさ「ふつう」　じょうげで かえる", "NORMAL MODE  UP DOWN: CHANGE"); T("diff1", "むずかしさ「やさしい」　じょうげで かえる", "EASY MODE  UP DOWN: CHANGE")
CREDITS = [("ごけんぶつ ありがとうございます", "THANK YOU FOR WATCHING"), ("すずまる　やくしゃ", "SUZUMARU - THE ACTOR"), ("くろごねずみ　うらかた", "KUROKO MICE - THE CREW"), ("だるま　たこ　きつね", "DARUMA, OCTOPUS, FOX"), ("からくりたいしょう　つきうさぎ", "CLOCKWORK LORD, MOON HARE"), ("ならくの ぬし　にわいりの やく", "AND THE LORD OF THE PIT"), ("うえと したで ひとつの しばい", "ABOVE AND BELOW, ONE PLAY"), ("また あいましょう　これぎり！", "SEE YOU AGAIN. CURTAIN!")]
for i, c in enumerate(CREDITS): T("cred%d" % i, *c)
# 口上の板：24 字×7 行．0-5 演目，6 番付，7 幕，8- 大団円
STORY = [
 (["だい1まく　ゆきの つじ", "", "ははの かたみの ふえを", "とうぞくに うばわれた すずまる．", "ゆきの つじで まちぶせだ．", "「あしあとまでは", "　　　　かくせまい！」"], ["ACT 1  SNOWY CROSSROADS", "", "THIEVES STOLE THE FLUTE", "OF HIS LATE MOTHER.", "SUZUMARU LIES IN WAIT.", "'YOU CANNOT HIDE", "      YOUR FOOTPRINTS!'"]),
 (["だい2まく　うずしおの かね", "", "ふえを のせた ふねが しずんだ．", "うみの そこの つりがねを", "おおだこが だいて はなさない．", "「そのかね ならして", "　　　　　おこしてやる！」"], ["ACT 2  WHIRLPOOL BELL", "", "THE FLUTE'S SHIP SANK.", "A GIANT OCTOPUS HUGS", "THE BELL OF THE DEEP.", "'I WILL RING IT", "      AND WAKE YOU UP!'"]),
 (["だい3まく　きつねの よめいり", "", "はまべで きいた ふえの ねは", "きつねの よめいり ぎょうれつ．", "ひとか きつねか みわけよ．", "「あかりを あてれば", "　　　しっぽが でるぞ！」"], ["ACT 3  THE FOX WEDDING", "", "THE FLUTE IS HEARD IN", "A FOX WEDDING PARADE.", "WHICH ONES ARE FOXES?", "'SHINE A LIGHT AND", "      TAILS WILL SHOW!'"]),
 (["だい4まく　からくりじょう", "", "きつねが つげた ふえの ゆくえ．", "はぐるまの しろの たいしょう．", "まえは てつの よろい．", "「ならば しろごと", "　　　まわして みせよう！」"], ["ACT 4  CLOCKWORK CASTLE", "", "THE FOX KNEW WHERE:", "A LORD OF COGS HAS IT.", "HIS FRONT IS ALL IRON.", "'THEN WE WILL TURN", "     THE WHOLE CASTLE!'"]),
 (["だい5まく　つきの むかえぶね", "", "とりもどした ふえを ふくと", "つきから むかえが おりてきた．", "ふえの ぬしは つきの ひめ．", "「ははうえ！", "　　　　いま まいります！」"], ["ACT 5  BOAT TO THE MOON", "", "HE PLAYS THE FLUTE AND", "THE MOON SENDS A BOAT.", "ITS OWNER: MOON PRINCESS", "'MOTHER!", "       I AM COMING!'"]),
 (["おおづめ　ならくの ぬし", "", "ぶたいの そこから こえが する．", "「はなやかなのは うえばかり．", "　だれも わしを みぬ！」", "こやが うなり せりが あばれる．", "うらかた たのむぞ！"], ["FINALE  LORD OF THE PIT", "", "A VOICE FROM BELOW:", "'ALL EYES ARE UPSTAIRS.", " NO ONE LOOKS AT ME!'", "THE THEATRE RISES UP.", "CREW, I NEED YOU!"]),
 (["ばんづけ", "", ' おひねり                 もん', "", ' ぴったり                 かい', "", " ひょうばん"], ["TODAY'S BILL", "", ' TIPS', "", " PERFECT CUES", "", " REVIEW"]),
 (["まく！", "", "すずまる　めを まわした．", "", "こうけんの ねずみが みずを", "もってきた．　もう いちど！", ""], ["CURTAIN!", "", "SUZUMARU SAW STARS.", "", "THE MICE BRING WATER.", "ONCE MORE, FROM THE TOP!", ""]),
 (["だいだんえん", "", "ぬしは はじめて", "はくしゅを あびた．", "「うえも したも ひとつの しばい．", "　よい ものだのう．」", ""], ["GRAND FINALE", "", "FOR THE FIRST TIME", "THE LORD HEARD APPLAUSE.", "'UP HERE, DOWN THERE,", " IT IS ALL ONE PLAY.'", ""]),
 (["", "それからは まいばん", "ぶたいの したから", "ふえに あわせて", "ひくい はなうたが きこえる．", "", ""], ["", "NOW EVERY NIGHT", "FROM UNDER THE STAGE", "A LOW HUM FOLLOWS", "THE SONG OF THE FLUTE.", "", ""]),
]
RANK = [("まずまず", "SO SO"), ("なかなか", "NICE"), ("じょうじょう", "SUPERB"), ("おおいり！", "SOLD OUT")]
SHOUT = {"YO": "よっ！", "MATTE": "まってた！", "NARAKU": "ならくや！", "LAUGH": "あははは", "SHIN": "しーん…"}
# 共演者：ai 0 歩いて打つ 1 忍び 2 転がる 3 とびうお 4 かに 5 ただよう 6 射る 7 落ちる 8 はねる
FOES = dict(  # 名前=(ai, 体力, 絵, 色の組, 速さ, 印 1=赤だけ 2=白だけ, 点)
    mino=(0, 1, ["mino0", "mino1", "mino2"], 1, 11, 0, 2), nin=(1, 1, ["nin0", "nin1"], 2, 13, 0, 4), ball=(2, 1, ["ball0", "ball1"], 1, 22, 0, 1),
    tobi=(3, 1, ["tobi0", "tobi1"], 2, 18, 0, 2), kani=(4, 1, ["kani0", "kani1"], 1, 9, 0, 3), ashi=(9, 2, ["ashi0", "ashi1"], 1, 0, 0, 3),
    kage=(1, 1, ["kage0", "kage1"], 1, 12, 0, 4), hi=(5, 1, ["hi0", "hi1"], 2, 9, 1, 3), ao=(5, 1, ["ao0", "ao1"], 2, 9, 2, 3),
    cha=(4, 2, ["cha0", "cha1"], 1, 10, 0, 3), yumi=(6, 1, ["yumi0", "yumi1", "yumi2"], 1, 0, 0, 4), hagu=(2, 2, ["hagu0", "hagu1"], 1, 20, 0, 2),
    usa=(5, 2, ["usa0", "usa1"], 1, 8, 0, 4), gan=(10, 1, ["gan0", "gan1"], 1, 24, 0, 2), kasa=(8, 1, ["kasa0", "kasa1"], 2, 16, 0, 3), tsuchi=(7, 2, ["tsuchi0", "tsuchi1"], 1, 0, 0, 3),
)
SHOTS = dict(  # 名前=(絵, 色の組, 印の和, 寿命) BAD1 CUT2 GRAV4 PICK8 HOM16 ANIM32 WALK64
    FAN=("fan", 0, 32, 64), SPARK=("spark", 3, 32, 14), COIN=("coin", 3, 4 | 8, 250), ZABU=("zabu", 0, 1 | 2 | 4 | 32, 200), BASKET=("basket", 3, 4 | 1, 200),
    SNOWB=("snowb", 1, 1 | 2 | 4, 200), WAVE=("wave", 1, 1 | 2 | 64 | 32, 120),
    NEEDLE=("needle", 1, 1 | 2, 160), FIRE=("fire", 2, 1 | 2 | 16 | 32, 200), STAR=("star", 2, 1 | 2 | 32, 200), INK=("ink", 1, 1 | 2 | 4, 200),
)
# ---- 台本 ----
class S:
    def __init__(s): s.o = []; s.n = 0
    def __getattr__(s, op): return lambda *a: (s.o.append((op, a)), s)[1]
    def at(s, name): s.o.append(("label", (name,))); return s
LIFT, BON, LIGHT, SNOW, TSUKE, DRUM, WIRE = 1, 2, 4, 8, 16, 32, 64
C = dict(lift=1, bon=2, light=3, snow=4, tsuke=5, drum=6, wire=7)
R_, L_ = 240, 14


def act1():
    a = S(); a.song("A1").cp().tools(LIFT | SNOW | TSUKE | DRUM).w(30).tx(T("a1a", "かさの とうぞくだ！　Bで きれ", "THIEVES! SLASH WITH B"))
    a.sp("mino", R_, 176, 1).w(40).sp("mino", R_, 176, 1).wn(0)
    a.tx(T("a1b", "うらかた！　まんなかの せりを", "CREW! RAISE THE MIDDLE LIFT")).sp("mino", R_, 176, 1).cue("lift", 1, 90).wq().sp("mino", L_, 176, 0).sp("mino", R_, 176, 1).wn(1)
    a.sp("ball", R_, 176, 1).w(20).sp("ball", R_, 120, 1).wn(0)
    a.tx(T("a1c", "みえない しのび！　ゆきを ふらせ", "UNSEEN NINJA! MAKE IT SNOW")).sp("nin", R_, 176, 1).cue("snow", 30, 100).wq().sp("nin", L_, 176, 0).tx(T("a1d", "ゆきの うえの あしあとを ねらえ", "STRIKE AT THE FOOTPRINTS")).wn(0)
    a.set("lf0", 0).set("lf1", 0).set("lf2", 0)
    a.cp().tools(LIFT | BON | SNOW | TSUKE | DRUM).tx(T("a1e", "おどうへ にげた！　ぼんを まわせ", "TO THE SHRINE! TURN IT!")).sp("mino", R_, 176, 1).sp("mino", 200, 176, 1).cue("bon", 0, 110).wq()
    a.w(15).sp("mino", R_, 176, 1).sp("mino", L_, 176, 0).w(30).sp("nin", R_, 176, 1).w(30).sp("ball", L_, 176, 0).wn(1)
    a.tx(T("a1f", "たいこで あしを とめろ！", "DRUM THEM OFF THEIR FEET!")).sp("mino", R_, 176, 1).sp("mino", L_, 176, 0).sp("mino", R_, 176, 1).cue("drum", 4, 90).wq().wn(0).w(20)
    a.cp().tx(T("a1g", "ゆきだまだ！　せりを かいだんに", "SNOWBALLS! MAKE STAIRS")).sp("ball", R_, 176, 1).cue("lift", 0, 80).wq().sp("ball", R_, 176, 1).sp("mino", R_, 176, 1).cue("lift", 1, 70).wq().sp("ball", L_, 176, 0).cue("lift", 2, 70).wq().sp("nin", 128, 110, 1).sp("mino", L_, 176, 0).wn(0); heal_lifts(a).w(16)
    a.cp().song("BOSS1").boss(1, "b1").w(20).wb().end()
    b = a; b.at("b1").tx(T("b1a", "ゆきが うごいた！　おおだるま！", "THE SNOW MOVES! BIG DARUMA!")).se("ROAR").bf(1).shk(20).w(25).bf(0)
    b.at("b1l")
    for i, x in ((1, 0), (2, 72), (0, -72)):
        b.bobon(1).bm(x, 20).w(30).bobon(0).by(-8).w(6).by(8).w(5).shk(16).se("THUD").by(0)
        if i != 0: b.sh("WAVE", 128 + 40, 168, 22, 0)      # 雪けむりは左・右・両方の順．太刀で払える
        if i != 1: b.sh("WAVE", 128 - 40, 168, -22, 0)
        b.w(34)
        b.bf(1).w(10).aim("SNOWB", 128, 90, -2).w(14).bh(31, "b1s%d" % i).jp("b1t%d" % i).at("b1s%d" % i).aim("SNOWB", 128, 90, -3).at("b1t%d" % i).w(14).bf(0)      # 二つ目の玉は，相手が弱ってから
        b.tx(T("b1b", "だるまの したの せりを あげろ！", "RAISE THE LIFT UNDER HIM!")).cue("lift", i, 90).wq()
        b.shk(12).se("THUD").bf(2).by(20).bo(8).tx(T("b1c", "ころんだ！　いまだ！", "HE FELL! NOW!")).w(62).bo(0).set("lf0", 0).set("lf1", 0).set("lf2", 0).by(0).bf(0).w(8)
        b.bh(24, "b1h%d" % i).jp("b1n%d" % i).at("b1h%d" % i).rsp("mino").w(10).at("b1n%d" % i)
    b.jp("b1l"); return a
def heal_lifts(a): return a.set("lf0", 0).set("lf1", 0).set("lf2", 0)


def act2():
    """二：床は海．せり＝三そうの舟．裏方が上げ下げして助ける"""
    a = S(); a.song("A2").cp().tools(LIFT | SNOW | TSUKE | DRUM).set("lf0", 20).set("lf1", 20).set("lf2", 20).w(24).tx(T("a2a", "うみに おちるな！　ふねを とべ", "STAY DRY! HOP THE BOATS"))
    a.sp("tobi", 90, 196, 0).w(40).sp("tobi", 168, 196, 1).w(40).sp("tobi", 230, 196, 1).wn(0)
    a.sp("kani", 200, 120, 1).tx(T("a2b", "うらかた！　みぎの ふねを たかく", "CREW! RIGHT BOAT, UP HIGH")).cue("lift", 2, 90).wq().w(10).sp("kani", 128, 100, 0).wn(0)
    a.cp().tx(T("a2c", "たこの あしだ！　うえへ にげろ", "TENTACLES! GET UP HIGH")).sp("ashi", 56, 200, 0).w(40).sp("ashi", 200, 200, 0).cue("lift", 1, 80).wq().w(30).sp("ashi", 128, 200, 0).wn(0)
    a.cp().tools(LIFT | BON | SNOW | TSUKE | DRUM).set("lf0", 20).set("lf1", 20).set("lf2", 20).tx(T("a2d", "うみの そこへ！　ぼんを まわせ", "DOWN TO THE DEEP! TURN IT")).cue("bon", 0, 110).wq().set("lf0", 24).set("lf1", 24).set("lf2", 24).w(16)
    a.sp("kani", 56, 100, 0).w(24).sp("kani", 200, 100, 1).w(40).sp("ashi", 128, 200, 0).wn(1).tx(T("a2e", "たいこを ならせ！　かにが ひるむ", "BEAT THE DRUM! STUN THEM")).sp("kani", 128, 100, 0).sp("kani", 200, 100, 1).cue("drum", 5, 90).wq().wn(0).w(16)
    a.cp().set("lf0", 20).set("lf1", 20).set("lf2", 20).tx(T("a2f", "うみの うえへ もどれ！　ぼんだ！", "BACK TO THE SURFACE! TURN!")).cue("bon", 0, 100).wq().set("lf0", 20).set("lf1", 32).set("lf2", 20).w(16).sp("tobi", 90, 196, 0).w(28).sp("tobi", 168, 196, 1).w(28).sp("kani", 128, 90, 0).w(30).sp("ashi", 56, 200, 0).cue("lift", 0, 80).wq().wn(0).w(16)
    a.cp().song("BOSS1").boss(2, "b").w(20).wb().end()
    b = a; b.at("b").set("lf0", 20).set("lf1", 20).set("lf2", 20).bobon(1).tx(T("b2a", "かねを かえせ！　おおだこ！", "GIVE THE BELL BACK, OCTOPUS!")).se("ROAR").bf(1).w(24).bf(0).at("l")
    for i, x in enumerate((40, -44, 0)):
        b.bm(x, 14).bf(1).w(10).aim("INK", 128, 74, -2).w(10).aim("INK", 128, 74, -3).w(10).bf(0).sp("ashi", (56, 200, 128)[i], 200, 0).w(34)
        b.bh(24, "h%d" % i).jp("n%d" % i).at("h%d" % i).sp("tobi", 90, 196, 0).w(12).at("n%d" % i)
        b.tx(T("b2b", "たいこで たこの めを まわせ！", "DRUM THE OCTOPUS DIZZY!")).bm(0, 20).cue("drum", 6, 90).wq().bf(2).bobon(0).by(6).bo(8).tx(T("b2c", "めが まわった！　かねを うて", "DIZZY! STRIKE THE BELL!")).cue("lift", 1, 30).w(70).wq().bo(0).by(0).bf(0).bobon(1).w(6)
    b.jp("l"); return a


def act3():
    """三：暗い野．明かりを当てると化けた狐が見える．赤い火は赤，白い火は白の衣で"""
    a = S(); a.song("A3").cp().tools(LIFT | LIGHT | SNOW | TSUKE | DRUM).set("lxd", 0).w(24).tx(T("a3a", "くらやみに だれか いる…", "SOMEONE LURKS IN THE DARK"))
    a.sp("kage", R_, 176, 1).cue("light", 190, 100).wq().set("lxd", 190).tx(T("a3b", "あかりで きつねが みえるぞ！", "THE LIGHT SHOWS THE FOX!")).w(30).sp("kage", L_, 176, 0).w(20).cue("light", 60, 90).wq().wn(0)
    a.tx(T("a3c", "したとBで はやがわり　ひのいろに", "DOWN AND B: MATCH THE FIRE")).sp("hi", R_, 140, 1).w(40).sp("ao", L_, 120, 0).wn(0).sp("ao", R_, 130, 1).sp("hi", L_, 150, 0).wn(1)
    a.cp().tools(LIFT | BON | LIGHT | SNOW | TSUKE | DRUM).tx(T("a3d", "ざしきへ！　ぼんを まわせ", "INTO THE HALL! TURN IT")).cue("bon", 0, 110).wq().w(10)
    a.sp("kage", R_, 176, 1).sp("kage", L_, 176, 0).cue("light", 128, 80).wq().w(20).sp("ao", R_, 120, 1).w(20).sp("hi", L_, 120, 0).wn(1).tx(T("a3e", "せりを あげて！　うえに ひだまが", "LIFTS! FIREBALLS ABOVE")).sp("ao", 40, 70, 0).sp("hi", 216, 70, 1).cue("lift", 1, 90).wq().sp("kage", R_, 176, 1).wn(0); heal_lifts(a).cp().set("lxd", 0).tx(T("a3f", "みぎか ひだりか！　てらして さがせ", "LEFT OR RIGHT? SEARCH!")).sp("kage", R_, 176, 1).cue("light", 200, 80).wq().sp("kage", L_, 176, 0).w(16).cue("light", 60, 80).wq().sp("hi", R_, 110, 1).wn(1).sp("ao", L_, 110, 0).sp("kage", R_, 176, 1).cue("light", 180, 80).wq().wn(0).w(16)
    a.cp().song("BOSS1").boss(3, "b").w(20).wb().end()
    b = a; b.at("b").bobon(1).tx(T("b3a", "せんぼん ちょうちんの おおぎつね", "FOX OF A THOUSAND LANTERNS")).se("ROAR").bf(1).w(24).bf(0).at("l")
    for i, x in enumerate((44, -48, 0)):
        b.set("lxd", 0).bm(x, 18).w(20).bf(1).w(6).sh("FIRE", 128, 92, 12 if i % 2 else -12, 1).w(16).sh("FIRE", 128, 92, -20, 1).w(6).sh("FIRE", 128, 92, 20, 1).w(18).bf(0).bh(26, "h%d" % i).jp("n%d" % i).at("h%d" % i).sp(("ao", "hi", "ao")[i], 230, 90, 1).at("n%d" % i).w(20)
        b.tx(T("b3b", "あかりを めに あてろ！", "SHINE THE LIGHT IN ITS EYES!")).cue("light", 128 + x, 100).wq().se("CLANG").bf(2).by(12).bobon(0).bo(8).tx(T("b3c", "めが くらんだ！　きれ！", "BLINDED! CUT NOW!")).cue("lift", (2, 0, 1)[i], 40).w(70).wq().bo(0).by(0).bf(0).bobon(1); heal_lifts(b).w(8)
    b.jp("l"); return a


def act4():
    """四：前は鉄，後ろは木．盆を回して裏をとる"""
    a = S(); a.song("A4").cp().tools(LIFT | BON | SNOW | TSUKE | DRUM).w(24).tx(T("a4a", "はぐるまを とびこえろ！", "JUMP THE ROLLING GEARS!")).sp("hagu", R_, 176, 1).w(30).sp("cha", R_, 176, 1).w(24).sp("hagu", R_, 176, 1).wn(0)
    a.tx(T("a4b", "ゆみの にんぎょうだ！　せりで とべ", "BOW DOLL! LAUNCH IT!")).sp("yumi", 200, 120, 1).cue("lift", 2, 80).wq().sp("cha", L_, 176, 0).w(20); heal_lifts(a).wn(0)
    a.sp("yumi", 56, 120, 0).sp("yumi", 200, 120, 1).tx(T("a4c", "ぼんを まわせ！　てきを うらへ", "TURN IT! SPIN THEM AWAY!")).cue("bon", 0, 110).wq().cp().w(10).sp("cha", R_, 176, 1).sp("hagu", L_, 176, 0).w(20).sp("yumi", 128, 100, 1).wn(0)
    a.tx(T("a4d", "たいこで からくりを とめろ！", "DRUM! JAM THE MACHINES!")).sp("cha", R_, 176, 1).sp("cha", L_, 176, 0).sp("hagu", R_, 176, 1).cue("drum", 5, 80).wq().w(20).sp("yumi", 200, 120, 1).cue("lift", 2, 70).wq().wn(0); heal_lifts(a).w(16)
    a.cp().tx(T("a4e", "はぐるまの れつだ！　せりへ のれ", "A ROW OF GEARS! RIDE A LIFT")).cue("lift", 1, 80).wq().sp("hagu", R_, 176, 1).w(16).sp("hagu", L_, 176, 0).w(16).sp("hagu", R_, 176, 1).w(20).sp("yumi", 56, 120, 0).tx(T("a4f", "ぼんで みんな はこびだせ！", "CARRY THEM ALL AWAY!")).cue("bon", 0, 100).wq().w(12).sp("cha", R_, 176, 1).sp("cha", L_, 176, 0).wn(0); heal_lifts(a).w(16)
    a.cp().song("BOSS2").boss(4, "b").w(20).wb().end()
    b = a; b.at("b").tx(T("b4a", "からくり たいしょう！", "THE CLOCKWORK LORD!")).se("ROAR").bf(1).w(24).bf(0).at("l")
    for i in range(3):
        b.bf(1).w(8).sh("NEEDLE", 84, 100, -30, 2).sh("NEEDLE", 172, 100, 30, 2).w(12).aim("NEEDLE", 128, 100, 2).w(16).bf(0).sp("hagu", (R_, L_, R_)[i], 176, (1, 0, 1)[i]).w(30).bh(26, "h%d" % i).jp("n%d" % i).at("h%d" % i).sp("cha", (L_, R_, L_)[i], 176, (0, 1, 0)[i]).w(10).at("n%d" % i)
        b.tx(T("b4b", "まえは てつだ！　ぼんで うらへ！", "IRON FRONT! TURN HIM ROUND!")).cue("bon", 0, 110).wq().bf(2).bo(8).tx(T("b4c", "せなかの ぜんまいを うて！", "HIT THE KEY ON HIS BACK!")).cue("lift", 1, 50).w(40).bf(1).w(4).bf(2).w(30).wq().bo(0).bf(0); heal_lifts(b).w(6).tx(T("b4d", "たいしょうが むきなおる！", "HE TURNS BACK!")).set("reva", 1).w(36)
    b.jp("l"); return a


def act5():
    """五：宙乗り．綱の巻き上げが高さになる"""
    a = S(); a.song("A5").set("fly", 1).cp().tools(SNOW | TSUKE | DRUM | WIRE).set("fly", 1).w(20).tx(T("a5a", "ちゅうのり！　じゅうじで とべ", "YOU FLY! USE THE D-PAD"))
    a.sp("gan", 246, 90, 1).w(16).sp("gan", 246, 110, 1).w(16).sp("gan", 246, 130, 1).wn(0).tx(T("a5b", "つなを まけ！　うえへ！", "WIND THE ROPE! GO UP!")).cue("wire", 74, 90).wq().sp("gan", 246, 60, 1).w(12).sp("gan", 246, 74, 1).sp("usa", 240, 60, 1).wn(0)
    a.tx(T("a5c", "したからも くるぞ！　つなを のばせ", "BELOW NOW! LOWER THE ROPE")).cue("wire", 146, 90).wq().sp("usa", 240, 150, 1).sp("gan", 10, 120, 0).w(20).sp("gan", 246, 150, 1).wn(0).cp().set("fly", 1)
    a.tx(T("a5d", "ふぶきで うさぎの めを くらませ", "CONFETTI! DAZZLE THE HARES")).sp("usa", 240, 70, 1).sp("usa", 240, 130, 1).cue("snow", 36, 90).wq().sp("gan", 10, 80, 0).w(14).sp("gan", 246, 100, 1).w(14).sp("gan", 10, 130, 0).wn(0).w(12)
    a.cp().set("fly", 1).tx(T("a5e", "かりの むれだ！　つなで かわせ", "A FLOCK! WEAVE THROUGH")).sp("gan", 246, 80, 1).w(8).sp("gan", 246, 96, 1).w(8).sp("gan", 246, 112, 1).cue("wire", 140, 70).wq().w(8).sp("gan", 246, 146, 1).w(8).sp("gan", 246, 130, 1).w(8).sp("gan", 10, 150, 0).cue("wire", 80, 70).wq().sp("usa", 240, 90, 1).sp("usa", 16, 90, 0).wn(0).w(12)
    a.cp().set("fly", 1).song("BOSS2").boss(5, "b").w(20).wb().end()
    b = a; b.at("b").set("fly", 1).bobon(1).tx(T("b5a", "つきの もんばん　おおうさぎ！", "THE GREAT HARE, MOON'S GUARD")).se("ROAR").bf(1).w(24).bf(0).at("l")
    for i, x in enumerate((48, -48, 24)):
        b.bm(x, 20).bf(1).w(8).sh("STAR", 200, 60, -36, 0).w(8).sh("STAR", 200, 60, -30, 1).w(8).sh("STAR", 60, 40, 24, 2).w(14).bf(0).w(8).tx(T("b5b", "つなで よけろ！", "DODGE WITH THE ROPE!")).cue("wire", (140, 80, 140)[i], 60).wq().aim("STAR", 128, 40, 2).w(10).sh("STAR", 236, (90, 150, 90)[i], -40, 0).w(24).bh(26, "h%d" % i).jp("n%d" % i).at("h%d" % i).sp("gan", 246, 100, 1).at("n%d" % i)
        b.tx(T("b5c", "かみふぶきを あびせろ！", "BURY HIM IN CONFETTI!")).cue("snow", 40, 90).wq().bf(2).bobon(0).by(10).bo(8).tx(T("b5d", "はくしょん！　いまだ！", "ACHOO! NOW!")).w(66).bo(0).by(0).bf(0).bobon(1).w(6)
    b.jp("l"); return a


def act6():
    """六：道具がひとりでに暴れる．裏方はしずめ役"""
    a = S(); a.song("A6").cp().tools(LIFT | BON | SNOW | TSUKE | DRUM).w(20).tx(T("a6a", "どうぐが あばれだした！", "THE PROPS HAVE GONE WILD!")).set("storm", 1).sp("kasa", R_, 176, 1).w(30).sp("tsuchi", 90, 60, 0).w(20).cue("lift", 0x81, 90).wq().sp("kasa", L_, 176, 0).wn(0)
    a.tx(T("a6b", "うらかた！　せりを おさえろ！", "CREW! HOLD THE LIFTS DOWN!")).cue("lift", 0x80, 80).wq().cue("lift", 0x82, 80).wq().set("storm", 0); heal_lifts(a).sp("mino", R_, 176, 1).sp("mino", L_, 176, 0).w(20).sp("tsuchi", 160, 60, 0).wn(0)
    a.cp().tx(T("a6c", "ならくへ！　ぼんを まわせ！", "TO THE PIT! TURN THE STAGE!")).cue("bon", 0, 110).wq().w(10).sp("hagu", R_, 176, 1).sp("kasa", L_, 176, 0).w(26).sp("hagu", L_, 176, 0).sp("tsuchi", 128, 60, 0).wn(0)
    a.tx(T("a6d", "ツケに あわせて きりぬけろ！".replace("ツケ", "つけ"), "KEEP THE BEAT! CLAPPERS!")).sp("kasa", R_, 176, 1).sp("kasa", L_, 176, 0).cue("tsuke", 4, 90).wq().sp("mino", R_, 176, 1).sp("tsuchi", 100, 60, 0).cue("lift", 1, 80).wq().wn(0).w(16); heal_lifts(a)
    a.cp().set("storm", 1).tx(T("a6e", "また せりが！　おさえて まわせ！", "LIFTS! HOLD THEM, THEN TURN!")).sp("kasa", R_, 176, 1).cue("lift", 0x82, 90).wq().cue("lift", 0x80, 80).wq().set("storm", 0); heal_lifts(a).cue("bon", 0, 100).wq().w(10).sp("tsuchi", 60, 60, 0).w(16).sp("tsuchi", 190, 60, 0).sp("mino", R_, 176, 1).cue("drum", 5, 80).wq().wn(0).w(16)
    a.cp().song("LAST").boss(6, "b").w(20).wb().end()
    b = a; b.at("b").tx(T("b6a", "わしを みろ！　うえばかり みるな！", "LOOK AT ME! NOT ONLY ABOVE!")).se("ROAR").shk(40).bf(1).w(30).bf(0).at("l")
    for i in range(3):
        b.set("storm", 1).w(10).sp("tsuchi", (80, 180, 128)[i], 60, 0).w(20).tx(T("b6b", "せりの はだ！　おさえこめ！", "THOSE LIFTS ARE TEETH! HOLD!")).cue("lift", 0x80 | (0, 2, 1)[i], 90).wq().set("storm", 0); heal_lifts(b)
        b.bf(1).shk(10).sh("FIRE", 72, 60, 10, 1).sh("FIRE", 184, 60, -10, 1).w(30).sh("WAVE", 128, 168, 30, 0).sh("WAVE", 128, 168, -30, 0).w(20).bf(0).bh(26, "h%d" % i).jp("n%d" % i).at("h%d" % i).sp("kasa", R_, 176, 1).w(16).at("n%d" % i)
        b.tx(T("b6c", ("たいこで だまらせろ！", "つけを うて！　きを ひけ！", "ゆきを くちへ ふらせろ！")[i], ("DRUM HIM QUIET!", "CLAP! CATCH HIS EYE!", "SNOW IN HIS MOUTH!")[i]) if 0 else T("b6c%d" % i, ("たいこで だまらせろ！", "つけを うて！　きを ひけ！", "ふぶきを くちへ！")[i], ("DRUM HIM QUIET!", "CLAP! CATCH HIS EYE!", "CONFETTI IN HIS MOUTH!")[i])).cue(("drum", "tsuke", "snow")[i], (6, 4, 40)[i], 90).wq()
        b.bf(2).bo(8).tx(T("b6d", "くちを あけた！　きりこめ！", "HIS MOUTH IS OPEN! STRIKE!")).cue("lift", 1, 40).w(66).wq().bo(0).bf(0); heal_lifts(b).w(8)
    b.jp("l"); return a


ACTS = [act1(), act2(), act3(), act4(), act5(), act6()]
ACTSP = {   # 演目ごとの共演者・飛び物・動く絵の色（1 組・2 組），雪か紙ふぶきか，床が海か，宙乗りか
    1: dict(foes=["mino", "nin", "ball"], shots=["snowb"], p1=[0x0F, 0x17, 0x37], p2=[0x0F, 0x16, 0x20], snow=0),
    2: dict(foes=["tobi", "kani", "ashi"], shots=["ink"], p1=[0x0F, 0x16, 0x37], p2=[0x0F, 0x12, 0x20], snow=1, sea=1),
    3: dict(foes=["kage", "hi", "ao"], shots=["fire"], p1=[0x0F, 0x17, 0x37], p2=[0x0F, 0x16, 0x20], snow=1),
    4: dict(foes=["cha", "yumi", "hagu"], shots=["needle"], p1=[0x0F, 0x16, 0x37], p2=[0x0F, 0x00, 0x20], snow=1),
    5: dict(foes=["usa", "gan"], shots=["star"], p1=[0x0F, 0x16, 0x20], p2=[0x0F, 0x27, 0x37], snow=1, fly=1),
    6: dict(foes=["kasa", "tsuchi", "mino", "hagu"], shots=["fire"], p1=[0x0F, 0x17, 0x37], p2=[0x0F, 0x27, 0x20], snow=1),
}
