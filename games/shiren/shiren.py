"""風来のシレン（SFC）の ROM の読み方．番地は CPU の番地（HiROM，$C0 から）"""
import numpy as np
KANJI = ("ョァィゥェォー＊、・。「」人壺物" "新屋中『』見大巻規草金場風事備盾" "女装入目子上地腕輪杖男来店食番力" "気料下今発別行持時生黄強旅撃出願" "変度者回言谷理作弟方開客私剣頭絵"
 "最識思先一飛前山呪使攻武車色老座" "間魔少主酒神何待P分器成話達聞部" "太脚解切H復取肉宿三村身能心手合" "親町乗腹通矢会X日置所投払自頂消" "倉庫洞窟受返峠帰伝値爆母眠毒：長"
 "陽師全落動無仕名道娘形当面敵押不" "渓戦学足文口防小説助運預焼混乱元" "吸満戻御仲特刀付天怪竹残念越死化" "同背種林試意世知拾炎遠呼痛白代忘" "犬困棒流二盗泊竜占練用家悪亭連読"
 "早起果険選岩必弱踏妖明幸甲酔将昔" "飲唱%歩効限冒L箱掘向売真青賊国" "組失送郷誰立信姿火割石雑抜定命鉄" "的根虫荒供替奇幻後書兄住荷数薬活" "界突吹相半法紙守技穴雷存十到記修"
 "保木予婆辻指圧本都裏宝外感声直配" "夢味経験与倒速位品性様次系封字空" "迷左断引夫父耳剛赤土敗問題多若買" "初利礼注役渡倍体段遅以状終印報B" "正恵王銅重右族四異遺水月馬市滝高"
 "隠陶芸議挑求年笑商追完頼得普裂逆" "銀恨壁晴光寝霊態勝型固怒A決Y透" "択胃底錆号五農跡息姉増緑紫茶紅込" "並湿原愛工近語顔教表便減敷安笠実" "考途酬毎糸睡腐転寄階続弾巨崩跳隊"
 "掛鎌想枝糧超縛皮避仙鬼士蝕狗妹斬" "羽妙虹細深森廃脈準還V～現貫届暴" "波類路鳥頃友互嫁急楽沈覚健康俺収" "要離放許野創展示個材員談然対協評" "判々護走影術液止床始湯罠音井在移"
 "R写設G　F格゛゜拡縮骨仏捨過視" "垂殊標畠浪橋嶽逃包丁去張黒杉角坑" "蔵崖幽哭軸具UCer才希滅順美祈" "涙泥精望惑郎似鹿沢触改素駄血腰夜" "肩照情苦建額恩由飯確認管則研究負"
 "魚釣我辺境育揚孫祝疲盛景奉催吐飢" "軽支讐囲噴警召喚盤整頓響　録価未" "戸他室灯骸常属幼兵豆僧鍛冶軍締匠" "斧殺迅秘製灰褐肌朱紺秋玉焦桃桜梅" "松柳栗牙桐鉛錫丸星卵浅傾旧街瀑布"
 "源集衝好棲志継塔己紹介袋花恋制看" "板鑑登偉基例領距測量優調双胸謝納" "申違汗結晶繰丈約束傑闇証拠呂盲低" "葉坊瞬片件派貸再依共積句甘良借杯" "際休刃婦遊欲狂菜末春危熱加雨燃鉱"
 "栄暮留団埋接熟期海飾破恐勇線門反" "碑造晩彼難関築如壊打奥寒有絶慢仁")
CH = dict(enumerate("　0123456789+-?!/()[]あいうえおかがきぎくぐけげこごさざしじすずせぜそぞただちぢつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもやゆよらりるれろわをんっゃゅょぁぃぅぇぉーアイウヴエオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモヤユヨラリルレロワヲンッャュ"))
CH.update({0xB0 + i: c for i, c in enumerate(KANJI)})
def off(a): return a & 0x3FFFFF
def text(b):
    o = ""; i = 0
    while i < len(b):
        c = b[i]
        if 0xF0 <= c <= 0xF3 and i + 1 < len(b): o += CH.get((c - 0xF0) * 256 + b[i + 1], "？"); i += 2; continue
        if c >= 0xF4: o += "{%02X}" % c
        else: o += CH.get(c, "？")
        i += 1
    return o
class Rom:
    def __init__(s, d): s.d = d[512:] if len(d) % 1024 == 512 else d
    def b(s, a, n=1): return s.d[off(a):off(a) + n]
    def w(s, a): return s.d[off(a)] | s.d[off(a) + 1] << 8
    def strs(s, a, n):
        o = []; p = off(a)
        for _ in range(n):
            q = p; 
            while s.d[q] != 0xFF: q += 2 if 0xF0 <= s.d[q] <= 0xF3 else 1
            o.append(text(s.d[p:q])); p = q + 1
        return o
LV = (2, 195, 255)      # 名前の表の中での，1〜3 の強さの始まり
class Data(Rom):
    def __init__(s, d):
        super().__init__(d); s.S = s.strs(0xFE37B8, 900); s.items = s.S[315:315 + 230]; s.look = s.S[315 + 232:315 + 384]; s.places = s.S[315 + 473:315 + 506]
    def monname(s, t, lv): return s.S[(LV[lv - 1] if t < 60 else 2) + t]
    def spawn(s, x):
        """出る敵の表．x＝ダンジョンの組（0〜4） → 階ごとの [(種類, 強さ, 256 分のいくつ)]"""
        o = []; p = s.w(0xC20BA0 + 2 * x); m = s.b(0xC20BBA + x)[0]
        for f in range(1, m + 1):
            L = []
            while not L or s.b(0xC2BD78 + p)[0]: L.append([s.b(0xC2A462 + p)[0], s.b(0xC2B0ED + p)[0], s.b(0xC2BD78 + p)[0]]); p += 1
            for i, e in enumerate(L): e.append((L[i + 1][2] if i + 1 < len(L) else 256) - e[2])
            o.append([(e[0], e[1], e[3]) for e in L])
        return o
    # ---- 人と敵の絵（C1:C913 と同じ読み方）----  返す物：32x32 の色番号（0〜15）と色の組，上下のずれ
    def frame(s, ptr):
        d = s.d; p = off(ptr); b0, b1 = d[p], d[p + 1]; dy = (b0 & 63) - 64 if b0 & 32 else b0 & 63; T = {}
        if not b0 & 0xC0:
            for i in range(8): T[i] = d[p + 1 + 32 * i:p + 33 + 32 * i]; T[16 + i] = d[p + 257 + 32 * i:p + 289 + 32 * i]
        else:
            n = {0x40: 2, 0x80: 3, 0xC0: 4}[b0 & 0xC0]; y = p + 2; ctl = b1
            for c in range(n):
                if c: ctl = d[y]; y += 1
                for k, t in enumerate((c, c + 16, c + 4, c + 20)):
                    m = ctl >> 2 * k & 3
                    if m == 0: T[t] = d[y:y + 32]; y += 32
                    elif m == 1: T[t] = bytes(32)
                    else:
                        w = d[y] | d[y + 1] << 8; y += 2; o = bytearray(32)
                        if m == 2:
                            for i in range(8):
                                for h in (0, 16):
                                    if w & 1: o[2 * i + h:2 * i + h + 2] = d[y:y + 2]; y += 2
                                    w >>= 1
                        else:
                            v = b"\0\0"
                            for i in range(16):
                                if w & 1: v = d[y:y + 2]; y += 2
                                w >>= 1; o[2 * i:2 * i + 2] = v
                        T[t] = bytes(o)
        im = np.zeros((32, 32), np.uint8)
        for t, b in T.items():
            c = t & 3; r = (t >> 4 & 1) + (2 if t & 4 else 0); q = np.frombuffer(b.ljust(32, b"\0"), np.uint8); z = [np.unpackbits(q[k::2][:8].reshape(8, 1), 1) if k < 2 else np.unpackbits(q[16 + k - 2::2][:8].reshape(8, 1), 1) for k in range(4)]
            im[r * 8:r * 8 + 8, c * 8:c * 8 + 8] = z[0] | z[1] << 1 | z[2] << 2 | z[3] << 3
        return im, dy
    def anim(s, spr, k): a = s.w(0xC00000 + 2 * spr) + 4 * k; e = s.b(0xC00000 + a, 4); return e[0] | e[1] << 8 | e[2] << 16, e[3]
