"""道具・敵・ワナ・道のりの短い説明（自分の言葉で書いた物）と，その英語． python3 games/shiren/dev/texts.py → theme/text.js と theme/en.js
道具と敵の日本語の名前は ROM から取り出すので，ここには番号だけを書く"""
import json, os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); TH = os.path.join(os.path.dirname(H), "theme"); R = os.path.dirname(os.path.dirname(os.path.dirname(H)))
# 番号 | 説明 | 英語の名前 | 英語の説明
ITEM = """
0|はじめの 武器．もっと 強い物が 出たら 取りかえよう|Club|A starter weapon. Swap it when you can
1|少し 強い 剣．はじめのうちは たよれる|Longsword|A bit stronger. Good early on
2|これで たおすと，まものの肉に なることが ある|Bufu's Cleaver|Foes it kills may turn into meat
3|ふつうに 強い 剣．鍛えて 長く 使える|Katana|A solid blade worth upgrading
4|ドラゴンの なかまに 大きく 効く|Dragonkiller|Hits dragon types hard
5|とても 強い 剣．見つけたら 本命に|Dotanuki|A great sword. Make it your main
6|幻の 剛剣．最強に 近い|Manji Kabura|A legendary blade, near the best
7|ゆうれいの なかまに 大きく 効く|Scythe of Peace|Hits ghost types hard
8|壁を 掘って 道を 作れる．使うと こわれることも|Pickaxe|Digs through walls, but may break
9|攻撃が かならず 当たる|Sure-hit Sword|Never misses
10|会心の一撃が 出やすい|Minotaur's Axe|Lands critical hits
11|前の 3方向を いちどに 切れる|Kamaitachi|Cuts three tiles ahead at once
12|1ツ目の なかまに 大きく 効く|Cyclops Bane|Hits one-eyed foes hard
13|力や レベルを 吸う 敵に 大きく 効く|Drain Buster|Hits draining foes hard
14|どうたぬきを きたえぬいた 先に ある 剣|Kajin Fumato|What a fully forged Dotanuki becomes
15|剛剣マンジカブラを きたえぬいた 先に ある 秘剣|Kabura Sutegi|The last form of the Manji Kabura
16|遠くから うてる．装備して L ボタン|Wooden arrow|Shoot from afar: equip, then press L
17|木の矢より 強い．強い敵の ために 残そう|Iron arrow|Stronger. Save them for tough foes
18|敵を つきぬけて 飛ぶ．一列に 並んだら 使い時|Silver arrow|Pierces a whole line of foes
22|さびず，おなかも へりにくい．軽い 盾|Leather shield|Never rusts and slows hunger
23|青銅の 盾．鉄甲までの つなぎに|Bronze shield|A stopgap before iron
24|毒を はねかえす|Antivenom shield|Repels poison
25|木の盾．さびない|Wooden shield|Never rusts
26|守りの かなめ．鍛えるなら これから|Iron shield|A sturdy base for upgrades
27|ドラゴンの 炎の ダメージを へらす|Dragon shield|Softens dragon fire
28|とても かたい 盾．見つけたら 本命に|Fuuma shield|Very tough. Make it your main
29|受けた ダメージの 半分を 相手に 返す|Battle Counter|Returns half the damage you take
30|とても かたいが，おなかが へりやすい|Heavy shield|Very tough, but you hunger faster
31|魔法を はねかえす|Echo shield|Bounces magic back
32|敵の 攻撃が 当たりにくい|Dodge shield|Foes miss more often
33|見た目だけ．高く 売れる|Showy shield|All looks. Sell it for a good price
34|はじめは かたいが，うけるたびに 弱くなる|Disposable shield|Strong at first, weaker with every hit
35|爆発の ダメージを へらす|Blast shield|Softens explosions
36|道具や お金を ぬすまれない|Walrus shield|Thieves cannot rob you
37|風魔の盾を きたえぬいた 先に ある 盾|Spiral Fuuma|What a fully forged Fuuma becomes
40|HP が 少し もどる．満タンで 飲むと 最大HP が 少し ふえる|Medicinal herb|Heals a little; at full HP raises max HP
41|HP が たくさん もどる．ピンチの ために 1つは 残そう|Otogiriso|Heals a lot. Always keep one
42|レベルが 1つ 上がる|Happy grass|Gain one level
43|見えない ワナや 敵が 見えるように なる|Eyedrop grass|Reveals traps and unseen foes
44|正面に 火を ふく．遠くまで 届く|Dragon grass|Breathe fire in a line
45|しばらく 無敵．囲まれた時の 切り札|Invincible grass|Brief invincibility. Your trump card
46|レベルが 5つ 上がる|Angel seed|Gain five levels
47|たおれた時 1度だけ 生き返る．壺に 入れておくと 効かない|Revival grass|Revives you once. Not from inside a pot
48|しばらく 姿が 消える|Invisible grass|Turn invisible for a while
49|レベルが 1つ 下がる．敵に 投げよう|Wiggle grass|Lose one level. Throw it at a foe
50|レベルが 3つ 下がる．敵に 投げよう|Unlucky seed|Lose three levels. Throw it at a foe
51|レベルが 1 に なってしまう．ぜったいに 飲まない|Very unlucky seed|Drops you to level 1. Never drink it
52|しばらく 大あばれする．自分では 止められない|Kigny seed|You go berserk for a while
53|見わけた 物を わすれてしまう|Amnesia grass|You forget what you identified
55|最大HP が ふえる|Life grass|Raises max HP
56|おなかの 大きさが ふえる|Stomach seed|Raises max fullness
57|おなかの 大きさが へる|Shrink seed|Lowers max fullness
58|小話を 1つ．役には 立たない|Story seed|Just tells a little story
59|力が 1 ふえる|Strength grass|Strength +1
60|さがった 力を もとに もどす|Antidote grass|Restores lost strength
61|力と HP が へり，足も おそくなる．敵に 投げよう|Poison grass|Saps strength and slows you. Throw it
62|しばらく まっすぐ 歩けない．敵に 投げよう|Confusion grass|You stagger. Better thrown at a foe
63|しばらく 眠ってしまう．敵に 投げよう|Sleep grass|You fall asleep. Better thrown at a foe
64|ただの 草．少しだけ おなかの 足しに|Weed|Just a weed
86|装備の 呪いが とける|Exorcism scroll|Lifts curses on your gear
87|道具の 正体が わかる．高そうな 物に 使おう|Identify scroll|Identifies an item. Use it on a good one
88|この階の 地形が ぜんぶ わかる|Light scroll|Shows the whole floor
89|壺の はいる数が ふえる|Pot scroll|A pot holds more
90|部屋の 敵 ぜんぶに ダメージ|Vacuum scroll|Damages every foe in the room
91|この階では 口が 使えない．食べる・読むが できない|Gag scroll|No eating or reading on this floor
93|ワナが たくさん ふえる|Trap scroll|Fills the floor with traps
94|こまった時に 読むと いいことが ある|Pinch scroll|Read it in trouble for some luck
95|この階の 敵が 2倍の 速さに なる．気をつけて|Haste scroll|Foes move twice as fast. Beware
96|部屋の 敵が みんな 眠る．にげる 時に|Slumber scroll|Puts the room to sleep. Good for escape
97|この階では 与える ダメージが ふえる|Power-up scroll|You hit harder on this floor
99|自分も まきこむ 大爆発|Blast scroll|A huge blast that hurts you too
100|階が 1つの 大部屋に なる|Big room scroll|The floor becomes one big room
101|まものが たくさん あらわれる．読んだら すぐ 通路へ|Monster house scroll|Monsters swarm. Run to a corridor
102|部屋の 敵が 混乱する|Confusion scroll|Confuses the room
103|投げて 当てた 種類の 敵が もう 出なくなる|Genocide scroll|Throw it: that kind never appears again
104|書いた 巻物に なる．読んだことのある 名前を 書こう|Blank scroll|Write any scroll name you know
105|地図を わすれてしまう|Lost scroll|You forget the map
106|装備中の 剣が 1 強くなる|Heaven's blessing|Weapon +1
107|装備中の 盾が 1 強くなる|Earth's blessing|Shield +1
108|剣と 盾が さびなくなる|Plating scroll|Gear stops rusting
109|壺の 中身を こわさずに 出せる|Extraction scroll|Empties a pot without breaking it
110|この階では 物を 拾えない|No-pickup scroll|You cannot pick up items here
111|足もとに 置くと，その上では 攻撃されない|Sanctuary scroll|Lay it down: foes cannot hit you there
124|敵の 特技を ふうじる|Sealing staff|Seals a foe's special move
125|敵を 遠くへ ふきとばす．囲まれた時に|Knockback staff|Blows a foe far away
126|敵の レベルが 上がる．経験値かせぎの 上級技|Happy staff|Levels a foe up. For experts
127|敵の レベルが 下がる|Unlucky staff|Levels a foe down
128|敵が 自分の 身がわりに ねらわれる|Decoy staff|Foes attack the target instead of you
129|敵と 場所を 入れかわる|Switching staff|Swap places with a foe
130|敵を まものの肉に かえる|Bufu's staff|Turns a foe into meat
131|何が 起きるか わからない|Skull mage's staff|Anything can happen
132|敵が 動けなくなる．さわるまで そのまま|Paralysis staff|Freezes a foe until you hit it
133|敵を 階段の 所へ 飛ばして 動けなくする|Postpone staff|Sends a foe to the stairs, frozen
134|自分の うけた 痛みを 敵にも|Pain-sharing staff|A foe feels your pain too
147|かくし通路が わかり，水の上も 歩ける|Passage bracelet|Finds hidden paths; walk on water
148|店で 値切れる|Haggle bracelet|Bargain in shops
149|自分は ワナに かからず，敵が かかる|Trapper bracelet|Traps catch foes, not you
150|レベルが 上がりも 下がりも しない|Level-lock bracelet|Your level never changes
151|HP の もどりは 早いが，おなかも 早く へる|Recovery bracelet|Heal faster, hunger faster
152|剣も 盾も さびない|Rustproof bracelet|Gear never rusts
153|会心の一撃が 出やすい|Critical bracelet|More critical hits
154|痛い一撃を うけやすい．はずそう|Unlucky-hit bracelet|You take critical hits. Take it off
155|持ち物が 呪われない|Curse-ward bracelet|Nothing gets cursed
156|投げた 物が どこまでも つきぬける|Far-throw bracelet|Thrown items pierce everything
157|歩くだけで 経験値が ふえる|Happy bracelet|Gain EXP as you walk
158|持ち物を 落としてしまう．はずそう|Leaky bracelet|You drop items. Take it off
159|敵と 道具の 場所が わかる|Clairvoyance bracelet|Shows foes and items
160|混乱しなくなる|Focus bracelet|You cannot be confused
161|拾った 物の 正体が すぐ わかる|Identify bracelet|Identifies what you pick up
174|おなかが 50% ふくれる|Rice ball|Fills 50%
175|おなかが 100% ふくれる|Big rice ball|Fills 100%
176|少し ふくれるが，体を こわす|Rotten rice ball|Fills a little but makes you ill
177|いっぱいに なり，おなかの 大きさも ふえる|Huge rice ball|Fills you up and raises the maximum
178|ときどき ふしぎな 力が つく|Special rice ball|Sometimes grants a strange power
180|入れたり 出したり できる．いちばん 使いやすい 壺|Holding pot|Put in and take out freely
181|中に 入って 敵を やりすごせる|Hiding pot|Hide inside until foes pass
182|入れた 物が 2つに ふえる|Doubling pot|Doubles what you put in
183|入れておくと 剣や 盾が 強くなる|Upgrade pot|Gear inside slowly improves
184|入れた 物の 正体が わかる|Identify pot|Identifies what you put in
185|押すと HP が もどる．飲み薬の かわりに|Back pot|Press it to heal
186|入れた 物が 渓谷の宿場の 倉庫へ とどく|Storehouse pot|Sends items to the inn's storehouse
187|入れておくと 剣や 盾が 弱くなる|Weakening pot|Gear inside slowly weakens
189|入れた 物が なくなる．大事な物は 入れない|Bottomless pot|Items vanish. Never use it
190|中に まものが いる|Monster pot|There is a monster inside
191|入れた 物が べつの 物に かわる|Change pot|Turns items into something else
192|剣・盾・杖を 1つに まとめる．先に 入れた物が もとに なる|Fusion pot|Merges gear. The first one is the base
193|ぬすっトドが 入っている|Walrus pot|A thieving walrus is inside
194|ガイバラの 作品．持って帰って 見せよう|Gaibara's pot|A work by Gaibara. Take it home
195|ガイバラの 作品．ほめる 所は ない|Silly pot|A work by Gaibara. Nothing to praise
196|かべに 当てても 割れない|Unbreakable pot|Does not break
197|かべに 当てると 爆発する|Stress-relief pot|Explodes when it hits a wall
224|食べると その まものに 変身できる．投げても 使える|Monster meat|Eat it to become that monster
225|黄金郷の 手がかり|Golden feather|A clue to the golden land
226|帰るまでが 冒険．なくさない ように|Happy box|Bring it home safely
227|ふしぎな 箱|Strange box|A strange box
229|お金．敵に 投げても ダメージに なる|Gitan|Money. It hurts when thrown, too
"""
# 種類 | 特技の 見出し | 気をつけること | 英語の名前 3 つ | 英語の見出し | 英語の説明．（わざは，1〜3 の強さの敵を となりに 置いて 実際に 見て 確かめた．NOTES.md）
MON = """
1|ふつうの 敵|剣で なぐれば だいじょうぶ．強さ3は 名前は 弱そうでも とても かたい|Mamel/Pit Mamel/Cave Mamel|Plain foe|Just hit it. The third form is far tougher than it looks
2|2倍の 速さ|1歩 動く間に 2回 動く．にげても 追いつかれる．通路で むかえうとう|Death Reaper/Hell Reaper/Grim Reaper|Double speed|Acts twice per turn. You cannot outrun it, so fight in a corridor
3|力 じまん|わざは 無いが 一撃が 重い．杖や 草で 弱らせてから|Gather/Killer Gather/Hell Gather|Sheer power|No tricks, just heavy blows. Weaken it with staffs first
4|矢を うつ|遠くから まっすぐ うってくる．列を ずらして 近づこう．たまった 矢は 拾える|Bowboy/Crossbowboy/Bowboy X|Shoots arrows|Fires along straight lines. Approach off-line, then collect the arrows
5|お金を ぬすむ|ぬすむと ワープして にげる．近づく前に 矢で たおそう．たおすと 取り返せる|Gamara/Gamagucci/Gamagon|Steals gitan|Warps off with your money. Shoot it first; kill it to get the money back
6|石を 投げる|はなれていても 石が 飛んでくる．列を ずらし，となりまで 近づけば 石は 無い|Debuta/Debucho/Debuton|Throws rocks|Rocks hurt from afar. Get next to it and it only punches
7|ふしぎな 呪文|へんな呪文で 体の 調子を くるわせる．遠くから 矢で|Mist Hermit/Straw Hermit/Haze Hermit|Odd spells|Its spells mess you up. Use arrows from a distance
8|体が 炎|一撃が 重い．矢を 節約せず 遠くから|Fire Priest/Fire Priest 2/Fire Priest 3|Living flame|Hits hard. Do not spare the arrows
9|さびさせる|くさった液で 剣や 盾が 弱くなる．盾を はずすか，矢で たおそう|Mudster/Mudder/Muddy|Rusts gear|Its spit weakens your gear. Take the shield off or shoot it
10|道具を ぬすむ|物を 1つ ぬすんで ワープする．寝ている うちに たおすか，近よらない|Thief Walrus/Green Walrus/Iron Walrus|Steals items|Takes an item and warps. Kill it asleep or keep away
11|寄っては 離れる|なぐっては さがる．追いかけず，近づくのを 待って なぐろう|Parthenos/Parthenos X/Parthenos X|Hit and run|Hits, then backs off. Do not chase; strike when it returns
12|おこると こわい|なぐられると あばれだす．はじめの 数発で たおせる ように|Kigny Tribe/Kigny Tribe 2/Kigny Tribe 3|Goes berserk|Rages once hurt. Kill it in a few blows
13|レベルを 下げる|クネクネーの おどりで レベルが 下がる．となりに 来る前に 矢か 杖で|Wiggle Honey/Wiggle Honey X/Wiggle Honey X|Drains levels|Its dance lowers your level. Stop it before it gets close
14|姿が 見えない|「何者か」に なぐられたら これ．めぐすり草か，通路で まわりを なぐろう|Ether Devil/Ether Devil X/Ether Devil X|Invisible|Hit by "someone"? That is it. Use eyedrop grass or swing in a corridor
15|道具に 化ける|落ちている 道具の ふりを する．あやしい物には 矢を 1本|N'dubba/N'duluu/N'bama|Poses as an item|Pretends to be loot. Test suspicious items with an arrow
16|鉄の 頭|わざは 見せないが なぐり合いに 強い．強さ2からは 一撃が 50 ごえ|Iron Head/Chain Head/Giga Head|Iron brawler|A strong brawler. From the second form each hit is over 50
17|草を 投げる|毒草を 投げてくる．強さ2は 混乱，強さ3は 眠り草．どく消し草を 持とう|Ghost Radish/Dizzy Radish/Sleepy Radish|Throws herbs|Throws poison; the second form confuses and the third puts you to sleep
18|力を 吸う|力の 上限まで さがる．近づく前に たおしたい|Sucker Larva/Sucker Bug/Sucker Adult|Drains strength|Lowers even your maximum strength. Kill it before it reaches you
19|装備を はじく|剣や 盾を たたき落とす．落ちたら すぐ 拾おう．通路では うしろに 飛ぶ|Cell Armor/Chrome Armor/Titan Armor|Knocks gear off|Knocks your sword or shield to the floor. Pick it up at once
20|炎を ふく|となりで 30 の 炎．強さ3は はなれていても 50．ドラゴンシールドが 効く|Dragon/Sky Dragon/Arch Dragon|Breathes fire|30 fire damage; the third form does 50 from afar. A dragon shield helps
21|痛恨の 一撃|ときどき 2倍の ダメージ．HP は いつも 多めに|Tauros/Minotaur/Megataur|Critical blows|Sometimes deals double damage. Keep your HP high
22|なかまを 治す|ほかの 敵の HP を もどす．先に これから たおそう|Healing Rabbit/Carbuncle X/Carbuncle X|Heals others|Restores other foes. Take it out first
23|たおすと ゆうれいに|たおすと ぼうれい武者が 出て，ほかの 敵に のりうつる．まわりに 敵が いない所で|Oni Warrior/Hannya Warrior/Shogun|Leaves a ghost|Its ghost possesses other foes. Fight it away from them
24|のりうつる|ほかの 敵に のりうつって レベルを 上げる．見つけたら まっさきに|Ghost Warrior/Ghost Warrior X/Ghost Warrior X|Possesses foes|Enters another foe and levels it up. Kill it on sight
25|弱ると にげる|HP が へると チキンに なって にげる．強さ3は 2倍の 速さ|Master Chicken X/Master Chicken/Great Chicken|Turns chicken|Flees as a chicken when weak. The third form has double speed
26|にげまわる|2倍の 速さで にげる．経験値が 多い．矢で ねらおう|Chicken/Chicken X/Chicken X|Runs away|Flees at double speed. Worth lots of EXP, so shoot it
27|じっと している|近づくまで 動かないことが 多い．眠っている うちに 通りすぎても よい|Dark Owl/Dark Owl X/Dark Owl X|Sits still|Often waits until you come near. You may simply pass by
28|刃物 使い|わざは 見せない．強さ2からは 一撃が 30 ちかい|Knife Gator/Sabre Gator/Blade Gator|Blade user|No tricks. From the second form each hit is near 30
29|宝を 持って にげる|にげるだけで なぐってこない．たおすと いい物を 落とすことが ある．すみに 追いこもう|Peetan/Runaway Peetan/Flying Peetan|Flees with loot|Only runs away. Corner it for a chance at a good item
30|まっこうの 強さ|なぐり合いは 1発 50．まともに 戦わず 杖と 矢で|Frontal Warrior/Frontal Fighter/Frontal Master|Head-on power|About 50 per hit. Use staffs and arrows, not fists
31|なかまを 呼ぶ|音楽で 強い 敵を 呼びよせる．まっさきに たおす|Schubell/Mendelus/Beltoven|Calls friends|Its music brings strong foes. Kill it first
32|道を ふさぐ 竜|通路で 会ったら いったん 部屋へ．ドラゴンキラーが 効く|Blocking Dragon/Dragon Head/Slew Dragon|Blocks the way|Back into a room if you meet it in a corridor
33|壁を ぬける|壁の 中から なぐり，また もどる．部屋の まん中で 待とう|Pakorepkin/Pakorepkina/Pakorepking|Walks through walls|Strikes from inside walls. Wait in the middle of a room
34|大砲を うつ|遠くから 20，強さ3は 40．列を ずらして 近づこう．強さ1は 足が おそい|Pop Tank/Stubborn Tank/Ittetsu Tank|Fires shells|20 damage from afar, 40 for the third form. Approach off-line
35|おにぎりに かえる|持ち物を 大きいおにぎりに．強さ2からは 自分も おにぎりに される．大事な物は 壺へ|Rice Ball Changer/Rice Ball Boss/Rice Ball Chief|Makes rice balls|Turns items into rice balls, and later you too. Keep valuables in pots
36|呪いを かける|強さ1は 盾，強さ2は 装備ぜんぶ，強さ3は 持ち物ぜんぶ．おはらいの巻物を|Curse Girl/Curse Sister/Curse Mother|Casts curses|Curses your shield, then all gear, then the whole bag. Carry an exorcism scroll
37|杖を ふる|何が 起こるか わからない．列を ずらして 近づき，すばやく たおそう|Skull Mage/Skull Wizard/Skull Lord|Waves a staff|Anything may happen. Come in off-line and finish it fast
38|催眠術|あやつられて 草を 飲み，装備を はずす．悪い草は 持ち歩かない|Gaze/Super Gaze/Hyper Gaze|Hypnosis|Makes you drink herbs and remove gear. Carry no bad herbs
39|おなかを へらす|ハラヘリーで 強さ1は 10%，強さ2は 30% へる．はなれた 所から|Spinning Polygon/Dancing Polygon/Singing Polygon|Makes you hungry|Its spell takes 10% fullness, 30% for the second form
40|さいごの 相手|体力 250．ふういんの杖や 一時しのぎも ためそう|Demon Bug/Demon Bug 2/Demon Bug 3|The last foe|250 HP. Try your staffs
41|壁を 掘る|掘って どこからでも 来る．むれて いたら 通路の 角で 1体ずつ|Soldier Ant/Captain Ant/General Ant|Digs walls|Tunnels in from anywhere. Fight them one by one at a corner
42|ワナを 作る|歩いた 所に ワナを のこす．そのあとは 踏まない|Trickroid/Trickroid X/Trickroid X|Lays traps|Leaves traps behind. Do not walk in its tracks
43|投げとばす|つかんで 投げる．落ちた先の ワナと 敵に 注意|Dremlas/Mad Dremlas/Hard Dremlas|Throws you|Grabs and throws you. Mind what is behind you
44|がっしり 体型|わざは 見せない．序ばんでは 手ごわいので 矢を|Haboon/Mamoon/Nishikeen|Sturdy|No tricks, but tough early on. Use arrows
45|草を だめにする|草を 雑草に かえる．強さ2は 壺の 中，強さ3は 何でも．たいせつな草は 壺へ|Field Raider/Pot Raider/Item Raider|Ruins items|Turns herbs into weeds; the second form ruins pots, the third anything
46|矢を うつ 戦車|はなれた 所から 矢が 飛ぶ．列を ずらそう|Kid Tank/Tiny Tank/Kid Tank X|Shoots arrows|Fires arrows from afar. Stay off its line
56|小さな 山賊|わざは 無い．はじめの うちは 1体ずつ 相手に|Bandit Kid/Bandit/Bandit Chief|Little bandit|No tricks. Take them one at a time
57|天狗の 子|わざは 無い．強くは ないが むれると 危ない|Tengu Kid/Crow Tengu/Tengu Master|Young tengu|Weak alone, risky in a group
"""
TRAP = """落とし穴|下の階へ 落ちる|Pitfall|Drops you one floor
トラばさみ|しばらく 動けない|Bear trap|Holds you for a while
バネ|どこかへ 飛ばされる|Spring|Flings you somewhere
木の矢の ワナ|矢が 飛んでくる|Arrow trap|An arrow flies at you
毒矢の ワナ|力が さがる|Poison arrow|Saps your strength
さびの ワナ|盾が さびる|Rust trap|Rusts your shield
眠りガス|しばらく 眠る|Sleep gas|Puts you to sleep
地雷|HP が 半分に へる|Mine|Halves your HP
つまずく石|ころんで 物を 落とす|Trip stone|You fall and drop items
警報|敵が みんな 起きる|Alarm|Wakes every foe
召喚スイッチ|敵に 囲まれる|Summon switch|Foes surround you
大部屋スイッチ|かべが くずれて 大部屋に|Big room switch|The walls collapse
おにぎりの ワナ|おにぎりに される|Rice ball trap|You become a rice ball
回転盤|目が 回る|Spinner|Makes you dizzy
おなかの ワナ|おなかが へる|Hunger trap|Makes you hungry
まぼろしの ワナ|物が ちがって 見える|Illusion trap|Nothing looks right
ワナふえの ワナ|まわりに ワナが ふえる|Trap maker|More traps appear
落石|大きな 岩が 落ちてくる|Falling rock|A boulder falls on you
ぬるま湯|おにぎりが いたむ|Lukewarm water|Spoils your rice balls
のろまの ワナ|足が おそくなる|Slow trap|Slows you down
大型地雷|とても 大きな 爆発|Big mine|A huge explosion
時限爆弾|少しして 爆発する|Time bomb|Explodes after a while
装備はずし|装備が はずれる|Strip trap|Removes your gear
ふきとばしの ワナ|かべまで 飛ばされる|Blast trap|Blows you into a wall
拾えずの ワナ|この階では 拾えない|No-pickup trap|You cannot pick up items here"""
# 道のり（大きな迷路「こばみ谷」30 階）：名前の番号（ROM の場所の名前）| はじめの階 | おわりの階 | 種類（d 道，v 村・ひと休み）| ひとこと | 英語
ROAD = """
0|0|0|v|旅の はじまり．倉庫が あり，たおれても 預けた物は 残る|Canyon Inn|The start. Items in the storehouse survive your defeats
1|1|2|d|敵は 弱い．まず 剣と 盾，おにぎりを 集めよう|Old Cedar Road|Weak foes. Gather a sword, a shield and rice balls
2|3|4|d|ボウヤーと ハブーンに 注意．レベル5を めやすに|Mountain Stream|Watch for Bowboys and Haboons. Aim for level 5
3|4|4|v|食べ物を 買い足せる．店と 宿，かじ屋で 剣を 1 強く|Bamboo Village|Shops, an inn and a smith who adds +1
4|5|6|d|死の使いが 出はじめる．通路で むかえうとう|Pegasus Ridge|Death Reapers appear. Fight them in corridors
5|7|7|d|妖怪にぎり変化が 出たら，大事な物を 壺へ|Mountaintop Forest|Protect your items in pots
6|7|7|v|大きな町．ガイバラの 家，かじ屋．先の ために 弟切草を|Mountaintop Town|A big town with a smith. Stock up on healing herbs
7|8|9|d|ここから 迷路が 広い．デブータの 石と 死の使いに 注意|Old Mine at Mt. Nebri|Larger mazes. Beware of rocks and reapers
8|9|9|v|ひと休み．道具を ととのえてから 先へ|Janus Valley|Rest and sort your items here
9|10|11|d|ノロージョと 火炎入道．盾が 弱いと つらい|Cavern in the Cliff|Curse Girls and Fire Priests. You need a decent shield
10|12|14|d|オヤジ戦車の 大砲は 列を ずらす．ぬすっトドにも 注意|Cave of the Mountain Spirits|Stay off the tanks' line of fire. Mind the thieves
11|14|14|v|ひと休み．この先は 敵が ぐっと 強くなる|Cryptic Rock Valley|Rest here. Foes get much stronger from now on
13|15|16|d|ギャザーと くねくねハニー．となりに 来る前に たおそう|Waterfall Marsh|Gathers and Wiggle Honeys. Kill them before they reach you
14|17|21|d|ミノタウロスの 痛恨は 70 ごえ．HP は いつも 満タンに|Table Mountain|Minotaurs can deal over 70. Keep your HP full
15|21|21|v|さいごの 村．買い物は ここまで|Underground Stream Village|The last village. Do your shopping here
14|22|25|d|スーパーゲイズと チェインヘッド．悪い草は 捨てておく|Table Mountain|Super Gazes and Chain Heads. Throw bad herbs away
16|26|26|d|死神と ガイコツまおう．にげる 道具を 惜しまない|Ravine of Illusions|Grim Reapers and Skull Lords. Use your escape items
17|27|27|d|ドラゴンヘッドが 強い．無敵草の 出番|Phantom Trials|Dragon Heads are strong. Time for invincible grass
18|28|28|d|炎と 死神．部屋に 長く いない|Dragon Trials|Fire and reapers. Do not linger
19|29|29|d|あと 少し．階段を 見つけたら 迷わず 進もう|Final Trials|Almost there. Take the stairs as soon as you see them
22|30|30|d|さいごの 相手が 待つ．持っている物を ぜんぶ 使おう|Foot of the Rainbow|The last foe awaits. Use everything you have
"""
UI = {}
def rows(s, n): return [r.split("|") for r in s.strip().split("\n")]
if __name__ == "__main__":
    items = {r[0]: r[1] for r in rows(ITEM, 4)}; mons = {r[0]: [r[1], r[2]] for r in rows(MON, 6)}; traps = [r.split("|")[:2] for r in TRAP.split("\n")]; road = [[int(r[0]), int(r[1]), int(r[2]), r[3], r[4]] for r in rows(ROAD, 6)]
    open(os.path.join(TH, "text.js"), "w", encoding="utf-8").write("/* 説明の文．dev/texts.py が作る（直す時は dev/texts.py を直して作り直す） */\nwindow.STX = " + json.dumps({"item": items, "mon": mons, "trap": traps, "road": road}, ensure_ascii=False, indent=0) + ";\n")
    p = os.path.join(R, "dist", "themes", "SHIREN_ShirenDS", "assets", "data.js"); en = {}
    if os.path.exists(p):
        t = open(p, encoding="utf-8").read(); D = json.loads(t[t.index("{"):t.rindex("}") + 1])
        for r in rows(ITEM, 4): en[D["items"][int(r[0])]] = r[2]
        for r in rows(MON, 6):
            for k, e in enumerate(r[3].split("/")): en[D["mons"][int(r[0])][0][k]] = e
        COL = dict(zip("赤 青 黄 緑 白 黒 紫 茶 灰 水".split(), "Red Blue Yellow Green White Black Purple Brown Grey Aqua".split()))
        exec(open(os.path.join(H, "looks.py"), encoding="utf-8").read(), {"D": D, "en": en})
        for r in rows(ROAD, 6): en[D["places"][int(r[0])]] = r[5]
    for r in rows(ITEM, 4): en[r[1]] = r[3]
    for r in rows(MON, 6): en[r[1]] = r[4]; en[r[2]] = r[5]
    for r in TRAP.split("\n"): a = r.split("|"); en[a[0]] = a[2]; en[a[1]] = a[3]
    for r in rows(ROAD, 6): en[r[4]] = r[6]
    en.update(json.load(open(os.path.join(H, "en_shiren.json"), encoding="utf-8")))
    open(os.path.join(TH, "en.js"), "w", encoding="utf-8").write("/* 英語の辞書．dev/texts.py が作る */\nwindow.DS_EN = " + json.dumps(en, ensure_ascii=False, indent=0) + ";\n"); print(len(items), len(mons), len(traps), len(road), len(en))
