"""特技・道具・とびらの短い説明（自分の言葉）と英語． python3 games/dqmterry/dev/texts.py → theme/text.js と theme/en.js（先に tools/build.py dqmterry）
名前は ROM から取り出すので，説明は番号で書く．英語の名前は，ほかの DQ の下画面の辞書と下の表から"""
import json, os, re
H = os.path.dirname(os.path.abspath(__file__)); TH = os.path.join(os.path.dirname(H), "theme"); R = os.path.dirname(os.path.dirname(os.path.dirname(H)))
# 特技：番号の順（0〜150）．説明｜英語
SK = """炎．敵 1体|Fire, one foe
大きな 炎．敵 1体|Big fire, one foe
とても 大きな 炎．敵 1体|Huge fire, one foe
熱い 光．敵 ぜんぶ|Heat, all foes
強い 熱の 光．敵 ぜんぶ|Strong heat, all foes
とても 強い 熱の 光．敵 ぜんぶ|Fierce heat, all foes
爆発．敵 ぜんぶ|Blast, all foes
大きな 爆発．敵 ぜんぶ|Big blast, all foes
とても 大きな 爆発．敵 ぜんぶ|Huge blast, all foes
真空の うず．敵 ぜんぶ|Wind, all foes
強い 真空の うず．敵 ぜんぶ|Strong wind, all foes
とても 強い 真空．敵 ぜんぶ|Fierce wind, all foes
氷の つぶ．敵 1体|Ice, one foe
氷の やいば．敵 ぜんぶ|Ice, all foes
はげしい 氷．敵 ぜんぶ|Fierce ice, all foes
いなずま．敵 1体|Lightning, one foe
いなずま．敵 ぜんぶ|Lightning, all foes
とても 強い いなずま|Mighty lightning
敵 1体を 一発で たおす ことが ある|May defeat one foe outright
敵 ぜんぶを 一発で たおす ことが ある|May defeat all foes outright
自分も たおれて 大爆発|A last great blast
敵を 眠らせる|Puts foes to sleep
敵を 深く 眠らせる|Puts foes fast asleep
敵の 呪文を ふうじる|Stops foes' spells
敵の 攻撃を 当たりにくく|Makes foes miss
敵を 混乱させる|Confuses foes
敵の MP を 吸う|Drains MP
うけた 呪文の MP を もらう|Takes MP from spells
敵 1体の 守りを 下げる|Lowers one foe's defence
敵 ぜんぶの 守りを 下げる|Lowers all foes' defence
仲間 1体の 守りを 上げる|Raises one ally's defence
仲間 ぜんぶの 守りを 上げる|Raises everyone's defence
敵 1体を おそくする|Slows one foe
敵 ぜんぶを おそくする|Slows all foes
仲間 1体を 速くする|Speeds up one ally
仲間 ぜんぶを 速くする|Speeds up everyone
炎や 吹雪の いきを 弱める|Weakens breath attacks
仲間 1体の 攻撃を 上げる|Raises one ally's attack
呪文に 強くなる|Resists spells
呪文を 1度 はねかえす|Bounces one spell
呪文を はねかえし続ける|Keeps bouncing spells
敵に ばける|Turns into a foe
鉄の かたまりに なる|Turns to iron
HP を 少し もどす|Heals a little
HP を もどす|Heals
HP を ぜんぶ もどす|Heals fully
みんなの HP を もどす|Heals everyone
みんなの HP を ぜんぶ もどす|Heals everyone fully
たおれた 仲間を 起こす ことが ある|May revive an ally
たおれた 仲間を かならず 起こす|Revives an ally
自分の かわりに みんなを 助ける|Falls to save everyone
どくを 消す|Cures poison
まひを 治す|Cures numbness
悪い ようすを まとめて 治す|Cures ailments
呪いを とく|Lifts curses
どくの ゆかを 歩ける|Walk safely on hazards
宝の 場所が 分かる|Finds treasure
何が 起こるか お楽しみ|Anything may happen
ふつうの 攻撃|A plain attack
強く 切るが 自分も いたい|Hits hard, hurts itself
体ごと ぶつかる．自分も いたい|Body slam, hurts itself
守りを すてて 強く なぐる|Hits hard, drops guard
命がけの 一撃|A do-or-die blow
だれかれ かまわず なぐる|Hits anyone, very hard
会心の一撃か 空ぶり|Critical hit or miss
つぎの 攻撃が 強くなる|Next attack is stronger
空へ とんで つぎに おそう|Leaps, then strikes
つぎの いきが 強くなる|Next breath is stronger
炎の 力で 切る|A fire slash
いなずまの 力で 切る|A lightning slash
真空の 力で 切る|A wind slash
氷の 力で 切る|An ice slash
メタルに 当たる|Hits metal foes
ドラゴンに 強い|Strong against dragons
けものに 強い|Strong against beasts
2回 切る|Strikes twice
あくまに 強い|Strong against devils
ゾンビに 強い|Strong against zombies
地面ごと 切りさく|Splits the earth
聖なる 真空．敵 ぜんぶ|Holy wind, all foes
2回 つづけて なぐる|Attacks twice
4回 なぐる|Four quick blows
助けを 呼ぶ|Calls for help
大声で すくませる|A stunning shout
心を しずめて つぎに そなえる|Focuses the mind
だれよりも 先に つく|Always strikes first
会心の一撃が 出やすくなる|Critical hits more likely
でたらめに 何度も 切る|Many random slashes
風の やいば．敵 1体|Wind blade, one foe
真空の 波．敵 ぜんぶ|Vacuum wave, all foes
空から いなずま|Lightning from the sky
岩を 落とす|Drops rocks
小さな 炎を ふく|Breathes a little fire
炎を ふく|Breathes fire
はげしい 炎を ふく|Breathes fierce fire
とても 強い 炎を ふく|Breathes scorching fire
冷たい いきを ふく|Breathes cold air
氷の いきを ふく|Breathes ice
吹雪を ふく|Breathes a blizzard
かがやく 吹雪を ふく|Breathes a shining blizzard
じごくの いなずま|Lightning from below
すべてを 焼く 大爆発|A great burning blast
MP を ぜんぶ 使う 大技|Spends all MP for one huge blow
どくを あたえる 攻撃|A poison attack
眠らせる 攻撃|A sleep attack
まひさせる 攻撃|A numbing attack
あまい いきで 眠らせる|Sweet breath, brings sleep
やける いきで まひさせる|Burning breath, numbs
どくの いきを ふく|Poison breath
ひどい どくの いきを ふく|Deadly poison breath
おどって 混乱させる|A confusing dance
呪いを かける|Casts a curse
うっとりさせて 休ませる|Charms a foe into resting
一発で たおす おどり|A deadly dance
砂で 目を くらませる|Sand in the eyes
光で 目を くらませる|A blinding flash
呪文や 特技に 弱くする|Makes foes easier to affect
おどって MP を へらす|Drains MP by dancing
おどって MP を 吸う|Steals MP by dancing
攻撃を かわしやすくなる|Dodges more
いっしょに おどらせる|Makes a foe dance along
なめて 休ませる|Licks a foe into resting
なめて 守りを 下げる|Licks away defence
足を はらって ころばせる|Trips a foe
水の上の けり．敵 ぜんぶ|A sweeping kick, all foes
さけんで すくませる|A frightening roar
まものを 呼ぶ|Calls monsters
うけた 攻撃を まねする|Copies the attack it takes
補助の 効き目を 消す|Clears all magical effects
みんなの 悪い ようすを 治す|Light that cures everyone
命を 吸う やみ|Darkness that takes lives
呪文を 使えない きり|A fog that stops all spells
タッツウを 呼ぶ|Summons Tatsu
デアゴを 呼ぶ|Summons Diago
サムシンを 呼ぶ|Summons Samsi
バズウを 呼ぶ|Summons Bazoo
仲間の かわりに うける|Takes a blow for an ally
みんなの 前に 立ちふさがる|Takes every blow
いきを はねかえす 風|Wind that turns breath back
こわがらせて 弱くする|Frightens foes
攻撃を ほかへ 流す|Passes the attack on
守りを かためる|Guards
とても 守りを かためる|Guards very firmly
いきなどを 吸いこむ|Swallows breath attacks
守りながら はねかえす|Guards and strikes back
おどりを ふうじる|Stops dances
いきなどを ふうじる|Shuts a foe's mouth
自分の HP を もどす|Heals itself
おどって みんなの HP を もどす|A dance that heals everyone
みんなを 起こす 歌|A song that revives
おどって みんなを 助け 自分は たおれる|A dance that saves everyone"""
IT = """1|HP を 30〜40 もどす|Heals 30-40 HP
2|HP を 60〜70 もどす|Heals 60-70 HP
3|みんなの HP を 60〜70．なくならない|Heals everyone 60-70 HP, reusable
4|みんなの HP を ぜんぶ|Heals everyone fully
5|MP を 20〜30 もどす|Restores 20-30 MP
6|MP を ぜんぶ もどす|Restores all MP
7|どくを 消す|Cures poison
8|まひを 治す|Cures numbness
9|混乱を 治す|Cures confusion
10|呪いを とく|Lifts a curse
11|眠りから 起こす|Wakes an ally
12|たおれた 仲間を 起こす|Revives an ally
13|最大HP が 5 上がる|Max HP +5
14|最大MP が 5 上がる|Max MP +5
15|攻撃力が 3 上がる|Attack +3
16|守りが 3 上がる|Defence +3
17|すばやさが 3 上がる|Agility +3
18|かしこさが 3 上がる|Wisdom +3
19|なつきやすさ ＋10．仲間の やせいも 少し 下がる|Friendliness +10; tames a little
20|なつきやすさ ＋30|Friendliness +30
21|なつきやすさ ＋100．いちばん お得|Friendliness +100. Best value
22|なつきやすさ ＋5 だけ|Friendliness +5 only
23|なつきやすさ ＋400．だいたい 仲間に なる|Friendliness +400. Nearly always works
24|敵に いかずち|Lightning on foes
25|敵に 真空の やいば|Wind blades on foes
26|敵の 呪文を ふうじる|Stops foes' spells
27|敵に マグマ|Magma on foes
28|敵に 吹雪|A blizzard on foes
29|すぐ お城へ もどる|Back to the castle at once
30|集めて メダルおじさんへ|Collect them for the medal man
31|せいかくを ゆうかんに|Makes it braver
32|せいかくを おくびょうに|Makes it timid
33|せいかくを やさしく|Makes it kinder
34|せいかくを ずるがしこく|Makes it craftier
35|せいかくを かしこく|Makes it cleverer
36|せいかくを たんじゅんに|Makes it simpler
37|敵に 炎|Fire on foes
38|つぎの 階への 穴を さす|Points to the hole down
39|つぎの 階への 穴へ とぶ|Warps to the hole down
40|しばらく まものが 出ない|Keeps monsters away
41|まものを 呼ぶ|Calls monsters
42|この階の ようすが 分かる|Shows the floor
43|旅の とちゅうで 記録できる|Save anywhere"""
# とびら：名前（16 番から後は ROM の名前の表に無いので，町の人の話から．話の無い 6 つは，ぬしの間の名前で呼ぶ）｜ひとこと｜英語の名前｜英語
GT = """たびだちのとびら|スライム，ドラキー，アントベア．まず なかまを ふやそう．弱い 敵ほど 肉なしでも 仲間に なる|Gate of Beginning|Slimes, drakees and anteaters. Weak ones may join even without meat
まちびとのとびら|ピッキーと コドラが 出る．レベル10に なったら 配合を ためそう|Gate of Villagers|Picky and Codora live here. Try breeding once you reach level 10
まもりのとびら|ドラゴンキッズは 配合の 元に べんり．ここで 1匹|Gate of Protection|Get a Dragon Kid; it is handy for breeding
おもいでのとびら|フェアリーラットと ぶちスライム．ぬしは すばやい|Gate of Memories|Fairy Rats and Spotted Slimes. The boss is fast
とまどいのとびら|とさかへびや ベビーサタン．ぬしは 呪いを 使う|Gate of Bewilderment|Crested Snakes and Baby Satans. The boss casts curses
やすらぎのとびら|ビーンファイターと ひとつめピエロ．9階まで 長い|Gate of Peace|Bean Fighters and Cyclowns. Nine floors, so bring herbs
ゆうきのとびら|アルミラージと あばれうしどり．ぬしの間は カジノ|Gate of Bravery|Almirajs and Bullbirds. The boss waits in a casino
ちからのとびら|おおなめくじ，おおみみず．力くらべの とびら|Gate of Strength|Slugs and worms. A test of strength
いかりのとびら|さいごの方で メタルスライムが 出る．にがさず たおそう|Gate of Anger|Metal Slimes appear near the end
よろこびのとびら|ドラゴスライムと ふゆうじゅ．守りの かたい ぬし|Gate of Joy|Drago Slimes and Floating Trees. The boss has a hard shell
ちえのとびら|ポイズンリザードと メーダ．どくけしそうを 持って|Gate of Wisdom|Poison Lizards and Medas. Carry antidotes
しあわせのとびら|デスフラッターと スカルガルー．ぬしは まねを する|Gate of Happiness|Death Flutters and Skullroos. The boss copies you
さそいのとびら|スライムつむりと バブルスライム．14階まで ある|Gate of Temptation|Slime Snails and Bubble Slimes. Fourteen floors
まよいのとびら|プテラノドンと よろいムカデ．ぬしは りゅう|Gate of Labyrinth|Pteranodons and Armor Centipedes. The boss is a dragon
さばきのとびら|はねスライムと キラースコップ．ぬしは かたい|Gate of Judgment|Wing Slimes and Killer Scoops. The boss is tough
かがみのとびら|ピクシーと しりょうのきし．18階の 長い 旅|Gate of Reflection|Pixies and Dead Knights. A long trip of 18 floors
ライフコッドへの とびら|スライムナイトと はさみくわがた．町の どこかに かくれている|Gate to Life Cod|Slime Knights and Stag Beetles. Hidden somewhere in town
しれんのとうへの とびら|ボックススライムと さまようよろい．ぬしは キングスライム|Gate to the Trial Tower|Box Slimes and Restless Armor. The boss is a King Slime
ふしぎどうくつへの とびら|ストーンスライムと シルバーデビル．23階|Gate to the Odd Cave|Stone Slimes and Silver Devils. 23 floors
ろうごくのまちへの とびら|ぶちキングと リザードフライ．25階|Gate to the Prison Town|Spot Kings and Dragonflies. 25 floors
ジパングへの とびら|アークデーモンと ガメゴン．25階|Gate to Jipang|Archdemons and Gamegons. 25 floors
ヘルクラウドへの とびら|おどるほうせきが 出る．ぬしは デュラン|Gate to Hell Cloud|Dancing Jewels appear. The boss is Duran
やぼうのとびら|むしの すみか．ぬしは りゅうの 王|Gate of Ambition|Home of bugs. The Dragonlord rules it
はかいのとびら|しょくぶつの すみか．ぬしは 2つ つづけて|Gate of Destruction|Home of plants. Two bosses in a row
あやつりのとびら|とりの すみか．深い階に ロックちょう|Gate of Control|Home of birds. Rocs in the depths
しはいのとびら|スライムの すみか．深い階に はぐれメタル|Gate of Domination|Home of slimes. Liquid Metals in the depths
ねだやしのとびら|あくまの すみか．ぬしは 強い 炎を ふく|Gate of Extinction|Home of devils. The boss breathes fierce fire
ねむりのとびら|ゾンビの すみか．深い階に しにがみきぞく|Gate of Sleep|Home of zombies. Reaper Lords in the depths
ぶっしつの すみか|おどるほうせきと キラーマシン．メタルドラゴンも|Den of Materials|Dancing Jewels, Killer Machines and Metal Dragons
けものの すみか|ユニコーンと パオーム．ぬしは ムドー|Den of Beasts|Unicorns and Paoms. The boss is Mudo
ドラゴンの すみか|アンドレアルと グレイトドラゴン．ぬしは 3つの 姿|Den of Dragons|Andreals and Great Dragons. The boss has three forms
かくされた とびら|99階．メタルスライムと はぐれメタルが いちばん 奥に．ぬしは さいきょう|Hidden Gate|99 floors, metals in the deepest part. The strongest boss waits"""
NM = """ドラゴスライム=Drago Slime|ぶちスライム=Spotted Slime|はねスライム=Wing Slime|スライムツリー=Tree Slime|ボックススライム=Box Slime|スライムファング=Fang Slime|ストーンスライム=Stone Slime|スライムボーグ=Slimeborg|スラッピー=Slappy|ぶちキング=Spot King|ゴールデンスライム=Golden Slime|フーセンドラゴン=Balloon Dragon|フェアリードラゴン=Fairy Dragon|ソードドラゴン=Sword Dragon|おおイグアナ=Giant Iguana|ウィングスネーク=Wing Snake|コアトル=Coatl|バトルレックス=Battle Rex|ファーラット=Fur Rat|ストロングアニマル=Strong Animal|スカルガルー=Skullroo|スーパーテンツク=Super Tentsuku|アイアンタートル=Iron Turtle|フェアリーラット=Fairy Rat|ユニコーン=Unicorn|ダークホーン=Dark Horn|はなカワセミ=Flower Kingfisher|ミストウイング=Mist Wing|ガンコどり=Stubborn Bird|キラーグース=Killer Goose|サンダーバード=Thunder Bird|ロックちょう=Roc|ファンキーバード=Funky Bird|にじくじゃく=Rainbow Peacock|かりゅうそう=Fire Weed|はなまどう=Flower Mage|ふゆうじゅ=Floating Tree|コハクそう=Amber Weed|オニオーン=Oni-Onion|ダンスキャロット=Dance Carrot|ヘルボックル=Hell Bockle|マンドラゴラ=Mandragora|ビーンファイター=Bean Fighter|エビルシード=Evil Seed|ローズバトラー=Rose Battler|わたぼう=Watabou|とうちゅうかそう=Caterpillar Fungus|リップス=Lips|テールイーター=Tail Eater|デスファレーナ=Death Falena|ヘルホーネット=Hell Hornet|ホーンビートル=Horn Beetle|ダンジョンえび=Dungeon Shrimp|スカルライダー=Skull Rider|ヘルビースト=Hell Beast|きりさきピエロ=Slasher Clown|アクバー=Akubar|ずしおうまる=Zushiomaru|ジャミラス=Jamiras|デュラン=Duran|やたがらす=Yatagarasu|ダーククラブ=Dark Crab|マッドロン=Madlon|ウインドマージ=Wind Merge|ボーンプリズナー=Bone Prisoner|まおうのつかい=Demon Lord's Envoy|エビルワンド=Evil Wand|ネジまきどり=Wind-up Bird|あくまのカガミ=Devil's Mirror|のろいのランプ=Cursed Lamp|ムドー=Mudo|デスタムーア=Deathtamoor|ダークドレアム=Dark Dream
ボミエ=Slow|ピオラ=Speed|マジックバリア=Magic Barrier|マホターン=Turn Spell|キアラル=Cure All|つうじょうこうげき=Attack|もろばぎり=Double-edged Cut|すてみ=Reckless Blow|とっこう=Suicide Attack|まじんぎり=Demon Cut|ちからをためる=Charge Up|たかくとびあがる=High Jump|いきをすいこむ=Deep Breath|かえんぎり=Fire Slash|いなずまぎり=Bolt Slash|しんくうぎり=Vacuum Slash|マヒャドぎり=Ice Slash|メタルぎり=Metal Cut|ドラゴンぎり=Dragon Cut|けものぎり=Beast Cut|つばめがえし=Swallow Cut|あくまぎり=Devil Cut|ゾンビぎり=Zombie Cut|だいせつだん=Great Severing|グランドクロス=Grand Cross|れんぞくこうげき=Double Attack|ばくれつけん=Multi-fists|なかまをよぶ=Call Friends|おおごえでさけぶ=Yell|せいしんとういつ=Focus|しっぷうづき=Swift Thrust|きあいをためる=Psyche Up|さみだれぎり=Rain Slash|しんくうは=Vacuum Wave|がんせきおとし=Rock Throw|しゃくねつ=Scorch|こおりのいき=Ice Breath|ジゴスパーク=Hell Spark|ビッグバン=Big Bang|マダンテ=Magic Burst|もうどくのいき=Venom Breath|メダパニダンス=Confusing Dance|のろいのことば=Curse Words|ぱふぱふ=Puff-puff|しのおどり=Death Dance|すなけむり=Sand Cloud|マホトラおどり=MP Drain Dance|みかわしきゃく=Dodge Steps|ひゃくれつなめ=Hundred Licks|あしばらい=Leg Sweep|すいめんげり=Water Kick|ひかりのはどう=Light Wave|やみのはどう=Dark Wave|くろいきり=Black Fog|タッツウしょうかん=Call Tatsu|デアゴしょうかん=Call Diago|サムシンしょうかん=Call Samsi|バズウしょうかん=Call Bazoo|みがわり=Stand-in|におうだち=Guardian|おいかぜ=Tailwind|きょうふう=Gale|うけながし=Parry|ぼうぎょ=Guard|だいぼうぎょ=Full Guard|すべてをすいこむ=Suck All|やいばのぼうぎょ=Blade Guard|おどりふうじ=Dance Shut|くちをふさぐ=Mouth Shut|ハッスルダンス=Hustle Dance|せいれいのうた=Spirit Song|メガザルダンス=Life Dance
アモールのみず=Amor Water|げっけいじゅ=Laurel|くんせいにく=Beef Jerky|ほねつきにく=Rib|くさったにく=Bad Meat|しもふりにく=Sirloin|ふぶきのつえ=Blizzard Staff|ぼうけんたん=Adventure Tale|こわいはなしのほん=Scary Book|ほのおのつえ=Fire Staff|ももんじゃのしっぽ=Momonja Tail|ルーラのつえ=Return Staff|レミラーマそう=Treasure Grass|たびのしおり=Travel Bookmark
けもの=Beast|とり=Bird|しょくぶつ=Plant|むし=Bug|あくま=Devil|ゾンビ=Zombie|ぶっしつ=Material|？？？？=????|スライム=Slime|ドラゴン=Dragon"""
if __name__ == "__main__":
    sk = [r.split("|") for r in SK.split("\n")]; it = {r.split("|")[0]: r.split("|")[1:] for r in IT.split("\n")}; gt = [r.split("|") for r in GT.split("\n")]; assert len(sk) == 151 and len(gt) == 32, (len(sk), len(gt))
    open(os.path.join(TH, "text.js"), "w", encoding="utf-8").write("/* 説明の文．dev/texts.py が作る（直す時は dev/texts.py を直して作り直す） */\nwindow.TWX = " + json.dumps({"skill": [r[0] for r in sk], "item": {k: v[0] for k, v in it.items()}, "gate": [r[:2] for r in gt]}, ensure_ascii=False, indent=0) + ";\n")
    FC = {}; dic = lambda p: {m[1]: m[2] for m in re.finditer(r'"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"', open(p, encoding="utf-8").read())}
    for g in ("dq5", "dq4", "dq3gb", "dq12gb", "dq3", "dq1", "dq2"):
        for k, v in dic(R + "/games/%s/theme/en.js" % g).items(): FC.setdefault(k, v)
    hira = lambda s: "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s); HF = {hira(k): v for k, v in FC.items()}; own = dict(p.split("=") for p in NM.replace("\n", "|").split("|")); en = {}; miss = []
    t = open(R + "/dist/themes/DQMTERRY_DqmTerryDS/assets/data.js", encoding="utf-8").read(); D = json.loads(t[t.index("{"):t.rindex("}") + 1])
    for n in D["names"] + D["skills"][:151] + D["items"] + D["fam"]:
        if not n: continue
        e = own.get(n) or FC.get(n) or HF.get(hira(n)); en[n] = (e[:1].upper() + e[1:]) if e else n
        if not e: miss.append(n)
    for r in sk: en[r[0]] = r[1]
    for v in it.values(): en[v[0]] = v[1]
    for r in gt: en[r[0]] = r[2]; en[r[1]] = r[3]
    en.update(json.load(open(H + "/en_dqmterry.json", encoding="utf-8")))
    open(os.path.join(TH, "en.js"), "w", encoding="utf-8").write("/* 英語の辞書．dev/texts.py が作る */\nwindow.DS_EN = " + json.dumps(en, ensure_ascii=False, indent=0) + ";\n"); print(len(en), "無い：", miss)
