"""せりふ（日本語，英語）．1 行 28 字，2 行まで．/ は改行"""
L=[]
N={}
def t(name,*rows):
    N[name]=len(L);L.extend(rows)
t('MENU',("はじめる     つづける     ENGLISH","NEW      RESUME   にほんご"))
t('SUB',("","HORIDASHI: The Light Below"))
t('LAYER',("ねっこのつち","ROOT SOIL"),("みずのみち","WATERWAYS"),("ながれるすな","QUICKSANDS"),("ひかりごけ","GLOW CAVE"),("ひのかまど","THE FORGE"),("だいちのへや","OLD HEART"))
t('ENTER',
 ("Bで ほる. うえを おすと はしご./したの おんぱけいで たからを さがそう.","B digs. Hold UP to climb./Sonar below finds treasure."),
 ("みずの みち/すいもんを まわすと みずが うごく.","WATERWAYS/Gates raise or drain water."),
 ("ながれる すな/ささえを ほると くずれてくる.","QUICKSANDS/Dig a support and it falls."),
 ("ひかりごけの もり/ランプが よわい... おとだけが たより.","GLOW CAVE/Your lamp is weak. Listen."),
 ("ひの かまど/ようがんに ちかいと あつさで たおれる.","THE FORGE/Stay near lava and you burn."),
 ("だいちの へや/はじまりの あかりは ここに ある.","THE OLD HEART/Here lies the first light."))
t('SIGN',
 ("ひだりの したに ともしび,みぎの したに/しょうこうき. ねっこの ぬしより.","Lamp: lower left. Lift:/lower right. -The Root Folk"),
 ("すいもんは 3つ. みずが たかいと とべる,/ひくいと あるける.","Three gates. Swim when high,/walk when low."),
 ("もぐらの モグが なかまに! ちずに せんを/かくか,SELECTを おしたまま うごかす.","Mog the mole joins! Draw on/the map, or hold SELECT."),
 ("キノコを たたくと ひかりだす./おんぱでも すこしだけ みえる.","Hit a mushroom to light it./A ping also shows the way."),
 ("ともしびを とったら うえへ にげろ!/ようがんが あがってくるぞ.","Take the lamp, then climb!/The lava will chase you up."),
 ("いしの ばんにんは,つちを ほる おとに/めを さます.","The stone guards wake up to/the sound of digging."))
t('NEED',("ともしびが ないと うごかない./この そうの どこかに ねむっている.","The lift won't run without a/lamp. One sleeps down here."))
t('PAUSE',("ひとやすみ. ここまで ほぞんした./SELECT:おんぱ  START:もどる","Break time... Game saved./SELECT: PING  START: BACK"))
t('RETRY',("あぶない ところだった.../もういちど いこう.","That was close.../Let's try again."))
t('CHECK',("あたたかい あかりだ./たおれても ここから やりなおせる.","A warm light./Fall, and you wake up here."))
t('AFTER',
 ("ともしびが ともった!/みぎしたの しょうこうきへ いそごう.","The lamp is lit!/Go to the lower right lift."),
 ("ともしびが ともった!/しょうこうきを さがそう.","The lamp is lit!/Find the lift."),
 ("ともしびが ともった!/しょうこうきを さがそう.","The lamp is lit!/Find the lift."),
 ("ともしびが ともった!/しょうこうきを さがそう.","The lamp is lit!/Find the lift."),
 ("じめんが ゆれている...!/うえへ! うえへ にげろ!","The ground is shaking...!/Up! Climb for your life!"),
 ("6つの あかりが そろった./おくの さいだんへ すすもう.","All six lights are together./Go on to the altar."))
ITEMS=[("ふるい かいがら","OLD SEASHELL"),("こはくの むし","AMBER BUG"),("さびた すず","RUSTY BELL"),("やじりの いし","ARROWHEAD"),("どんぐりの かせき","STONE ACORN"),("こどもの コマ","SPINNING TOP"),
("ガラスの うきだま","GLASS FLOAT"),("さかなの かせき","FISH FOSSIL"),("あおい つぼ","BLUE JAR"),("しんちゅうの かぎ","BRASS KEY"),("まるい かがみ","ROUND MIRROR"),("しんじゅの くし","PEARL COMB"),
("すなどけい","HOURGLASS"),("サソリの ゆびわ","SCORPION RING"),("ラクダの おきもの","CAMEL FIGURE"),("ふるい コイン","OLD COIN"),("ほしの ばん","STAR DISK"),("すいしょうの めだま","CRYSTAL EYE"),
("ひかる たね","GLOW SEED"),("りゅうの つめ","DRAGON CLAW"),("ふえの ほね","BONE FLUTE"),("つきの いし","MOON STONE"),("きのこの ランプ","MUSHROOM LAMP"),("ちょうの はね","STONE BUTTERFLY"),
("こくようの ナイフ","OBSIDIAN KNIFE"),("ほのおの ルビー","FIRE RUBY"),("てつの かめん","IRON MASK"),("とけない ろうそく","COLD CANDLE"),("かじやの つち","SMITH HAMMER"),("りゅうの たまご","DRAGON EGG"),
("はぐるまの とり","GEAR BIRD"),("せきばんの ちず","STONE MAP"),("おうの かんむり","KING'S CROWN"),("オルゴール","MUSIC BOX"),("ちいさな まもりがみ","SMALL GUARDIAN"),("そらの うつわ","SKY VESSEL")]
RELIC=[("つちの ともしび","LAMP OF EARTH"),("みずの ともしび","LAMP OF WATER"),("すなの ともしび","LAMP OF SAND"),("こけの ともしび","LAMP OF MOSS"),("ひの ともしび","LAMP OF FIRE"),("はじまりの ともしび","THE FIRST LAMP")]
t('ITEM',*[(a+"を ほりだした!/A:みがく  B:あとで",b+" found!/A:Polish  B:Later") for a,b in ITEMS],*[("「"+a+"」を てに いれた!/あたたかい ひかりが ひろがる.",b+"!/A warm light fills the dark.") for a,b in RELIC])
t('STORY',
 ("むらの あかりが ある よる ぜんぶ きえた./つきだけが あなの うえに でている.","One night every light died./Only the moon hangs above."),
 ("あかりは ちの そこで うまれる,と/おじいさんは いっていた.","Light is born far below,/my grandfather used to say."),
 ("ニコは おんぱと ちずを かばんに いれた./...ほりだしに いこう.","Nico packed a sonar and map./...Time to dig."))
t('END',
 ("6つの ともしびを もって/ニコは あなを のぼってきた.","With six lamps in the bag/Nico climbed out of the pit."),
 ("あかりが むらに もどっていく./ひとつ,また ひとつ.","The lights return home,/one after another."),
 ("おじいさんの ランプにも ひが ともった./「おかえり.」","Grandpa's lamp is lit again./'Welcome home.'"),
 ("かばんの なかには まだ すきまが ある./ちの そこには たからが ねむっている.","There's still room in the/bag. Treasures sleep below."),
 ("かばんは たからで いっぱい./むらに ちいさな はくぶつかんが できた.","The bag is full of treasure./The village opens a museum."),
 ("36この たから すべてが そろった!/ニコは せかいいちの ほりだし やだ.","All 36 treasures found!/Nico is the finest digger."),
 ("ホリダシ  -ちていの ともしび-/おしまい     STARTで もどる","HORIDASHI: The Light Below/THE END      Press START"))
def build(code,base=0x8000):
    n=len(L);ptr=bytearray();body=bytearray();seen={}
    up=lambda s:''.join(c.upper() for c in s)
    for lang in(0,1):
        for r in L:
            s=r[lang];o=[]
            if lang:s=up(s)
            for i,part in enumerate(s.split('/')):
                assert len(part)<=29 or r is L[0] or lang,(part,len(part))
                assert len(part)<=34,(part,len(part))
                if i:o.append(0xFD)
                o+=code(part)
            o.append(0xFF);k=bytes(o)
            if k not in seen:seen[k]=len(body);body+=k
            a=base+n*4+seen[k];ptr+=bytes([a&255,a>>8])
    return bytes(ptr+body),n
if __name__=='__main__':
    for a in L:
        for lang in(0,1):
            for p in a[lang].split('/'):
                if len(p)>28:print(len(p),p)
