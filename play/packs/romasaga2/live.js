/* ロマンシング サ・ガ2：遊んでいるゲームのメモリ・VRAM・ROM から，字，地図，宝箱，仲間，敵，技の表を読む（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.ready            … ROM の表を読み終えたか
 *   LV.g(文, x, y, 色, {a, max, k, edge})  … ゲームの字（16×12）で描く．整数の位置にだけ置くので，2倍の画面でも線が抜けない．無い字があれば本体の字
 *   LV.tech(番号)，LV.item，LV.place，LV.foeName，LV.who(人)，LV.klass   … 名前
 *   LV.v(番号)          … 話の進みの小さな数（0〜15）．台本の命令が読み書きする物と同じ番号
 *   LV.party，LV.foes，LV.map，LV.chests，LV.mobs，LV.body(姿)，LV.world()，LV.region(番号)
 *   LV.rate(相手の技Lv, 難しさ) … 1回でひらめく見込み（0〜1）．ROM の表と同じ計算 */
window.LV = (function () {
  "use strict";
  var L = { ready: false, map: null, chests: [], foes: [], party: [], mobs: [], raw: null, seen: 0 }, R = {}, age = 0, busy = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  var ROMS = { font: [0xD40000, 0x8000], names: [0xDDB000, 0x3500], weap: [0xDE0000, 0x180], learn: [0xDE26EF, 0x720], mob: [0xDE7700, 0x2700], sets: [0xDE9F00, 0x600], rank: [0xDE5712, 0x400], lab: [0xDEA4A0, 60], reg: [0xDAAE00, 0xB00], tiles: [0xDAC040, 0x3FC0], wpal: [0xCA8000, 0x280], pins: [0xCA8280, 0x2000], wgfx: [0xCA9280, 0x3200], rgfx: [0xCAC480, 0x3B80], gfx: [0xD90000, 0x200], pose: [0xC0B05F, 0x7A0], box: [0xD9FE00, 0x200], odds: [0xC2CAD1, 0x2C], back: [0xC2C64A, 24] }, romBusy = false;
  // 字の並び（漢字は2バイト：$20〜$23，番号）．ゲームの字の順を，ふつうの字に直した表
  var KT = ("　あいうえおかきくけこさしすせそたちつてとなにぬねのはひふほまみむめもやゆよらりるれろわをんゃゅょっアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワンァィゥェォャュョッがぎぐげござじずぜぞだぢづでどばびぶぼガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポヴー　。、‥！帝下？国陛" +
    "様私皇魔上力戦一手何王人剣出法来兄前気武大持子水船山竜城許後石帰撃強金達殿目思分話使体立合死待入無士町間奴器取知兵命地父今我御用要秘貴海発逃装術斬解長受先倒全方雄仕道守着備殺予神槍英願世自決破助塞頼保引敵二代風精連所次物動名難救塔突防時黒功七配通日光勝平生意苦攻不必中艦信薬商爆結盾団書晶年伝的継幸巣事亡姉和付申霊残身安証宮足闘重女熱討界魂落聞部密協考皆位作島白鳥止属月性斧弓革能理心打息定探高早遺集進準追係刃最降以危族同虫溶岩化刀毒当活伐覚恐共奪" +
    "誰南始頂君会陰謀計念返護変治村度館消波負放卵運湖盟成実断両裁古速炎獣鱗帽袋花刺恋指輪ぱ相切数住場穴宝復支魚急志確関第組壊起滅浮聖策良多任役永遠回超違太鉄格口技情険乱判侵固噴具音曜言剛赤爪影鬼丈夫問争続片腕寄統暮常緒～置真預十去画終再感得娘外悪掛抜向乗夜家温頭首伏罪本張三針有土教払割北求服退眠河跡絶令怪裂砕邪歩素鋼青銀陽詩友行見弟才務経内悟送承壁街略他陣親墓勢小主末讐説状逆触勇加避就" +
    "野新直福文対織監禁師潜列味利麻増調枚占領段黙忘想明済番嵐葉悔礼従仲減欲型痛過別千労件鉱掘散貢龍可元男冷訪遊賢顔報彼騎害祝歌沈冊幻星電衝矢射液粉凝視吸獄優軽曲期学収働若穏捨選由襲借飲屋階印箱揺荒等業援詰買吐納注捕参軍甘泊色板西員久政倉美伊記清市稲順玉渡越正香挑典存誤愛誉値静頑木託責失望供草制慮戻産毎構賊売丁偉底誠近認陸訳悩少暴躍在寝薄迷深幕余然岬機即封原民特開環天境源面忍森夢研究被刻" +
    "0123456789HLP／←：骨飛百・霧妖猟廷腐屍食馬甲蛇砂泣都未候験墟栄ぇ酒覇脱病導建努暗延隷裏休案肉恩涯臣抗者答火呪根冥料港腹展歯寛条締処易圧完滞依約束警東題読暇富語興敬基汚傷訓応校疑財威況好際勧台改障座権献背犯震廃挙晴笑謝峡設々個楽母庫差銅冬半没漠移砦虹宵闇衣識鏡短空像字脳削車双腰繚瞬鳳弾観催粘血隠脈召昔弱旅門氷丸標鋭誓姿布細工貸ぴ試毛棍棒焼貸憶狂魅了妹混授万却誘惑亭満級線" +
    "路声限築現与異表嫌角巨点鎧堅盗修義形盛畑交皮呼反橋豊右左老独灰髪図踊客公帯歓迎式隊屈績奨価宿因羽効果怖渦球狭咬貝妻牙巻流雪雷舞狼").replace(/～/, "～"), IDX = {};
  Array.from(KT).forEach(function (c, i) { if (!(c in IDX)) IDX[c] = i; }); IDX["へ"] = IDX["ヘ"]; IDX["べ"] = IDX["ベ"]; IDX["ぺ"] = IDX["ペ"]; IDX["ぷ"] = IDX["プ"]; IDX["ぽ"] = IDX["ポ"]; IDX["り"] = IDX["り"]; IDX["．"] = IDX["。"]; IDX["，"] = IDX["、"]; IDX[" "] = 0; IDX["剣"] = 0xAC;
  function str(b, o, n) { var s = "", i = 0; while (i < n) { var c = b[o + i]; if (c >= 0x20 && c <= 0x23) { s += KT[(c - 0x20) << 8 | b[o + i + 1]] || ""; i += 2; continue; } if (c >= 0x50) s += KT[c - 0x50] || ""; i++; } return s.replace(/　+/g, ""); }
  L.init = function () { if (romBusy || L.ready) return; romBusy = true; var ks = Object.keys(ROMS); VR.many(ks.map(function (k) { return ROMS[k]; }), function (a) { romBusy = false; if (!a || ks.some(function (k, i) { return a[i].length < ROMS[k][1]; })) return; ks.forEach(function (k, i) { R[k] = a[i]; }); tables(); L.ready = true; }); };
  var memo = {}; function me(k, f) { return k in memo ? memo[k] : (memo[k] = f()); }
  function nm(k, base, n, w) { var E = DS.lang !== "ja" && window.RS2_EN; if (E && E[k] && E[k][n]) return E[k][n]; return L.ready ? me(k + n, function () { return str(R.names, base - 0xB000 + n * w, w); }) : ""; }
  L.tech = function (n) { return n === 0xFF ? "" : nm("t", 0xD680, n, 10); }; L.item = function (n) { return n === 0xFF ? "" : nm("i", 0xBA00, n, 10); }; L.place = function (n) { return n < 100 ? nm("p", 0xB000, n, 10) : ""; };
  L.foeName = function (n) { return nm("m", 0xCC80, n, 8); }; L.who = function (n) { return nm("h", 0xC400, n & 0x1FF, 8); };

  // ---- ゲームの字 ----
  var inks = {};
  function glyph(i, c) {
    var k = i + c; if (inks[k]) return inks[k]; var p = VR.pic(16, 16), n = parseInt(c.slice(1), 16), ink = (0xFF000000 | (n & 255) << 16 | (n & 0xFF00) | n >> 16) >>> 0, o = (i >> 3) * 256 + (i & 7) * 16, h, t, y, x;
    for (h = 0; h < 2; h++) for (t = 0; t < 2; t++) for (y = 0; y < 8; y++) { var v = R.font[o + h * 128 + t * 8 + y]; for (x = 0; x < 8; x++) if (v >> (7 - x) & 1) p.px[(h * 8 + y) * 16 + t * 8 + x] = ink; } return (inks[k] = p.done());
  }
  L.can = function (s) { return L.ready && Array.from(s).every(function (c) { return c in IDX; }); };
  L.g = function (s, x, y, c, o) {
    o = o || {}; s = String(s); if (c.length === 4) c = "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; var k = o.k || 1, t = DS.tr(s), ch = Array.from(t), max = o.max || 400, z = 12 * k, g = DS.g, full = 12; function adv(q) { return q === " " ? 4 : q >= "0" && q <= "9" ? 9 : full; } function wide() { return ch.reduce(function (n, q) { return n + adv(q); }, 0) * k; }
    if (wide() > max) full = 11; if (t !== s || !L.can(t) || wide() > max + 1) { if (o.edge) DK.txt(s, x, y, Math.min(z, max / Math.max(1, DK.fitw(s, 10)) * 10), c, o.a, o.edge, 2.2); else DK.fitx(s, x, y + 0.3, z * 0.95, c, o.a || "left", max, true); return Math.min(max, DK.fitw(s, z * 0.95)); }
    var w = wide(); if (o.a === "center") x -= w / 2; else if (o.a === "right") x -= w; x = Math.round(x); y = Math.round(y); g.save(); g.imageSmoothingEnabled = false;
    ch.forEach(function (q) { if (q !== " " && q !== "　") { var X = x - (adv(q) === 9 ? k : 0); if (o.edge) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { g.drawImage(glyph(IDX[q], o.edge), X + d[0], y + d[1], 16 * k, 16 * k); }); g.drawImage(glyph(IDX[q], c), X, y, 16 * k, 16 * k); } x += adv(q) * k; }); g.restore(); return w;
  };

  // ---- 技の表 ----
  function tables() {
    var b = R.learn, p = 0x400, i; L.from = {}; while (b[p] !== 0xFF && p < 0x5F0) { var n = b[p + 1], a = []; for (i = 0; i < n; i++) a.push([b[p + 2 + i * 2], b[p + 3 + i * 2]]); L.from[b[p]] = a; p += 2 + n * 2; }
    L.own = {}; for (p = 0x200; b[p] !== 0xFF && p < 0x280; p += 2) (L.own[b[p]] = L.own[b[p]] || []).push(b[p + 1]);      // その武器でだけ出る技
    L.back = {}; b = R.back; for (p = 0; b[p] !== 0xFF && p < 22; p += 2 + b[p + 1] * 2) for (i = 0; i < b[p + 1]; i++) (L.back[b[p]] = L.back[b[p]] || []).push([b[p + 2 + i * 2], b[p + 3 + i * 2]]);      // 攻撃を受けたときにひらめく技
    L.maker = {}; for (i = 0; i < 0x5E; i++) [R.weap[i * 4 + 2], R.weap[i * 4 + 3]].forEach(function (t) { if (t >= 0x0B && t < 0xC9) (L.maker[t] = L.maker[t] || []).push(i); });
  }
  L.R = R; L.can2 = function (t, type) { return !!(u16(R.learn, t * 2) >> type & 1); };
  L.rate = function (lv, diff) { var b = R.odds, up = lv >= diff, d = Math.abs(lv - diff), p = up ? 20 : 0; while (b[p] < d) p += 2; return b[p + 1] / 255; };
  L.dodge = function (t) { return R.learn[0x600 + t]; };
  // 武器の種類 → 素の攻撃の番号（0 長剣，1 大剣，2 斧，3 棍棒，4 槍，5 小剣，6 弓，10 体術）
  var KIND = { 1: [0], 2: [5], 3: [5, 0], 8: [1], 11: [1, 0], 4: [2], 12: [4, 2], 13: [4, 1], 5: [3], 9: [4], 10: [6], 7: [10], 14: [10] }; L.kinds = function (w) { return w < 0x5E ? KIND[R.weap[w * 4 + 1] >> 4] || [] : []; }; L.power = function (w) { return R.weap[w * 4]; };
  L.GROUP = [[0x0F, 0x27], [0x29, 0x3D], [0x3E, 0x4C], [0x4D, 0x5D], [0x5E, 0x6D], [0x70, 0x82], [0x83, 0x92], [0, -1], [0, -1], [0, -1], [0x95, 0xA2]]; L.groupOf = function (t) { for (var i = 0; i < 11; i++) if (t >= L.GROUP[i][0] && t <= L.GROUP[i][1]) return i; return -1; };
  function bit(a, n) { return !!(L.raw && L.raw[a - 0xF000 + (n >> 3)] & 0x80 >> (n & 7)); }
  L.dojo = function (t) { return bit(0xF701, t); }; L.wait = function (t) { return bit(0xF741, t) && !bit(0xF701, t); }; L.mdojo = function (t) { return bit(0xF721, t); }; L.mwait = function (t) { return bit(0xF761, t) && !bit(0xF721, t); };
  // ひらめけるか：人（type・覚えた技・空き）と，いま使う技から出る物
  L.next = function (m, w) {
    var out = [], seen = {}; L.kinds(w).forEach(function (kd) { var src = [kd].concat(m.tech.filter(function (t) { return L.groupOf(t) === kd; }), [R.weap[w * 4 + 2], R.weap[w * 4 + 3]].filter(function (t) { return t < 0xC9 && t > 10; }));
      src.forEach(function (s) { (L.from[s] || []).forEach(function (q) { var t = q[0]; if (m.tech.indexOf(t) >= 0 || L.dojo(t) || !L.can2(t, m.type)) return; if (L.own[t] && L.own[t].indexOf(w) < 0) return; if (!seen[t] || seen[t].d > q[1]) { if (!seen[t]) out.push(seen[t] = { t: t }); seen[t].d = q[1]; seen[t].s = s; } }); }); }); return out;
  };

  // ---- 敵の表 ----
  L.mob = function (id) { var o = id * 32, b = R.mob; return { hp: u16(b, o + 1), lv: b[o + 3], def: b.subarray(o + 12, o + 20), set: [b[o + 26], b[o + 27]] }; };
  L.moves = function (id) { var m = L.mob(id), o = []; m.set.forEach(function (s) { for (var i = 0; i < 8; i++) { var t = R.sets[s * 8 + i]; if (t && t !== 0xFF && o.indexOf(t) < 0) o.push(t); } }); return o; };
  L.ladder = function (t) { var o = [], p = t * 64, i; for (i = 15; i >= 0; i--) { var n = u16(R.rank, p + i * 4), id = R.rank[p + i * 4 + 2]; if (n !== 65535) o.push({ n: n, id: id }); } return o; };
  // 戦いの回数から，出てくる段（いまの回数〜2.125 倍）
  L.span = function (total) { var n = Math.min(1224, total); return [n, Math.floor(n * 2.125)]; };
  L.around = function (t, total) { var s = L.span(total), a = L.ladder(t), lo = 0, hi = 0; a.forEach(function (q, i) { if (q.n <= s[0]) lo = i; if (q.n <= s[1]) hi = i; }); return { list: a, lo: lo, hi: hi }; };
  L.usual = function (total) { var s = 0, n = 0, t; for (t = 0; t < 16; t++) { var a = L.around(t, total); for (var i = a.lo; i <= a.hi; i++) { s += L.mob(a.list[i].id).lv; n++; } } return Math.round(s / Math.max(1, n)); };

  // ---- 姿 ----
  L.body = function (g, who) {
    var key = "b" + g + "_" + (g < 32 ? who : ""); if (key in memo) return memo[key]; if (!L.ready) return null; memo[key] = null; var o = g * 4, b = R.gfx, pal = g < 32 ? 0xD4B800 + (who & 255) * 32 : 0xD48000 + b[o + 3] * 32;
    VR.many([[0xC00000 | (b[o] & 15) << 16 | b[o + 2] << 8 | b[o + 1], 288], [pal, 32]], function (a) { if (!a) { delete memo[key]; return; } var p = VR.pic(24, 24), q = VR.rgb(a[1]), i, at = u16(R.pose, 0xA0 + (b[o] >> 4) * 2) - 0xB05F + 2; for (i = 0; i < 9; i++) { var e = u16(R.pose, at + i * 2); if ((e & 0xFF) !== 0xFF) VR.sfc(p, a[0], 0, e & 0xC01F, 4, q, i % 3 * 8, (i / 3 | 0) * 8); } memo[key] = p.done(); }); return null;
  };
  // ---- 世界と地方の地図（巻物） ----
  function sheet(gfx, pal, n, map, dim) { var p = VR.pic(192, 160), c = new Uint32Array(256), q = VR.rgb(pal), i, x, y; for (i = 0; i < n; i++) c[16 + i] = q[i]; for (y = 0; y < 20; y++) for (x = 0; x < 24; x++) VR.sfc(p, gfx, 0, u16(map, (y * 24 + x) * 2), 4, c, x * 8, y * 8); return p.done(); }
  L.world = function () { return L.ready ? me("world", function () { return sheet(R.wgfx, R.wpal.subarray(0x20, 0xA0), 64, R.tiles.subarray(0xC040 - 0xC040)); }) : null; };
  L.region = function (r) { return L.ready ? me("reg" + r, function () { var p = u16(R.reg, 0x82 + r * 2) - 0xAE00; return sheet(R.rgfx, R.wpal.subarray(0xE0, 0x180), 80, R.tiles.subarray(u16(R.reg, p) - 0xC040)); }) : null; };
  L.rect = function (r) { var o = 0x42 + r * 4 - 0x40 - 0; return [R.reg[2 + r * 4], R.reg[3 + r * 4], R.reg[4 + r * 4], R.reg[5 + r * 4]]; };
  L.spots = function (r) { return me("sp" + r, function () { var o = u16(R.reg, 0x82 + r * 2) - 0xAE00 + 2, out = [], seen = {}; for (; R.reg[o] !== 0xFF; o += 9) { var q = u16(R.reg, o + 7) - 0xAE00; if (q + 7 > R.reg.length || seen[q] || u16(R.reg, o + 7) === 0xB884) continue; seen[q] = 1; out.push({ v: R.reg[o], m: R.reg[o + 1], x: R.reg[o + 2], y: R.reg[o + 3], pin: u16(R.reg, o + 5), name: R.reg[q + 2] }); } return out; }); };
  L.pin = function (n) { return me("pin" + n, function () { var p = VR.pic(16, 16), c = new Uint32Array(256), q = VR.rgb(R.wpal.subarray(0x180, 0x280)), i; for (i = 0; i < 128; i++) c[128 + i] = q[i]; VR.obj(p, R.pins, 0, n & 0x1FF, c, n >> 9 & 7, 0, 0, { w: 2 }); return p.done(); }); };

  // ---- 記録 ----
  L.v = function (n) { if (!L.raw) return 0; var b = L.raw[0x661 + (n >> 1)]; return n & 1 ? b & 15 : b >> 4; };
  L.opened = function (c) { return !!(L.raw && L.raw[0x6E1 + (c >> 3)] >> (c & 7) & 1); };
  L.money = function (m) { return DS.lang === "ja" ? m + "万クラウン" : (m * 10000).toLocaleString("en-US") + " crowns"; };
  L.inside = function (c) { var a = R.box[c * 2], b = R.box[c * 2 + 1]; return a === 0x0E ? L.money(b) : a === 0x1B ? L.item(b) : "なにかの しかけ"; };
  function man(b, o) { var t = [], i, k = b[o + 0x3C], mk = []; for (i = 0; i < 8; i++) { var q = b[o + 0x3D + i]; if (q === 0xFF) continue; if (k >> i & 1) mk.push(q); else t.push(q); } var id = u16(b, o) & 0x7FFF; return { id: id, name: id & 0x100 ? L.who(id) : L.who(id), g: b[o + 2], hp: u16(b, o + 14), mhp: u16(b, o + 16), lp: b[o + 18], mlp: b[o + 19], jp: b[o + 20], wp: b[o + 22], mwp: b[o + 23], lv: b.slice(o + 24, o + 29), mlv: b.slice(o + 29, o + 35), tech: t, mk: mk, full: t.length + mk.length >= 8, arts: Array.from(b.slice(o + 0x45, o + 0x4D)).filter(function (x) { return x !== 0xFF; }), arms: [b[o + 0x4D], b[o + 0x4E], b[o + 0x4F], b[o + 0x50]], type: b[o + 0x67], st: b[o + 4] }; }
  function people() {
    if (busy.p) return; busy.p = true; DS.read(0x7EF000, 0x900, function (b) {
      busy.p = false; if (!b || b.length < 0x900) return; var n = b[0x618], y = u16(b, 0x8AC), i, a = [], ok = n >= 1 && n <= 5 && y >= 1000 && y < 10000; for (i = 0; ok && i < n; i++) { var s = b[0x61C + i]; if (s > 4) { ok = false; break; } var m = man(b, s * 256); m.slot = s; if (m.mhp < 1 || m.mhp > 999 || m.type > 15) ok = false; a.push(m); } L.ok = ok; if (!ok) return; L.raw = b; if (!L.fight) L.party = a; L.boss = b[0x61C]; });
  }
  // ---- 戦い ----
  var shots = {}, since = 0, fixed = {}; function fight() {
    if (busy.f) return; busy.f = true; VR.many([[0x7EA000, 0xA00], [0x7EAA00, 0x500], [0x7E0E35, 90]], function (a) {
      busy.f = false; if (!a || !L.fight) return; var out = [], i, L9 = a[2], E = a[0], par = []; for (i = 0; i < 10; i++) { var o = i * 256, id = u16(E, o) & 0x1FF, e = i * 9; if (E[o] === 0xFF && E[o + 1] === 0xFF || !(E[o + 1] & 0x40) || id > 0x137) continue; var mx = u16(E, o + 16), hp = u16(E, o + 14); if (mx < 1 || mx > 60000 || hp > mx || !L.foeName(id)) continue; var live = u16(L9, e + 1) === id && L9[e] !== 0xFF; out.push({ slot: i, id: id, hp: hp, mhp: mx, lv: Math.floor((E[o + 24] + E[o + 25] + E[o + 26] + E[o + 27] + E[o + 28]) / 5), def: E.slice(o + 0x55, o + 0x5D), x: L9[e + 3], y: L9[e + 4], w: L9[e + 7], h: L9[e + 8], live: live }); }
      L.foes = out; for (i = 0; i < (L.raw ? L.raw[0x618] : 0); i++) { var m = man(a[1], i * 256); if (m.mhp > 0 && m.mhp < 1000) { m.slot = i; par.push(m); } } if (par.length) L.party = par; if (out.some(function (f) { return f.live && f.hp && !fixed[f.slot + "_" + f.id]; })) shoot(); });
  }
  function shoot() {      // 敵の姿：背景2に敵だけが描かれているので，切り出す
    if (busy.s || DS.V.bank !== 0xC2) return; busy.s = true; VR.sfcBg(function (c) { busy.s = false; if (!c || c.width !== 256 || DS.V.bank !== 0xC2) return; L.foes.forEach(function (f) { var k = f.slot + "_" + f.id; if (fixed[k] || !f.live || !f.hp || f.w < 1 || f.w > 24 || f.h < 1 || f.h > 28) return; var q = document.createElement("canvas"); q.width = f.w * 8; q.height = f.h * 8; var g = q.getContext("2d"); g.drawImage(c, -f.x * 8, -f.y * 8); var d = g.getImageData(0, 0, q.width, q.height).data, n = 0; for (var i = 3; i < d.length; i += 4) if (d[i]) n++; if (n > 40) { shots[k] = q; if (age - since > 30) fixed[k] = 1; } }); }, 1);      // 始まってすぐは色が変わる途中なので，少したってから撮った物を使い続ける
  }
  L.pic = function (f) { return shots[f.slot + "_" + f.id]; };
  // ---- 歩く場所の地図 ----
  function room(id) {
    if (busy.m) return; busy.m = true; VR.many([[0x7F0000, 0x8000], [VR.VRAM, 0x8000], [VR.PAL, 256], [0x7FA000, 0x28], [0x7FB84E, 96], [0x7FB000, 0x800], [0x7EF600, 2]], function (a) {
      busy.m = false; if (!a || !field(DS.V) || u16(a[6], 0) !== id || DS.V.map !== id) return; var m = a[0], pal = VR.rgb(a[2]), i, sum = 0; for (i = 0; i < 256; i++) sum += a[2][i]; if (sum < 1500) return;
      var uni = {}; function flat(e) { if (e in uni) return uni[e]; var k, r, q, f = -1, ok = true; for (k = 0; ok && k < 4; k++) { var n = ((e & 1023) + (k & 1) + 16 * (k >> 1)) & 1023, o = n * 32; for (r = 0; ok && r < 8; r++) for (q = 0; q < 2; q++) { var x0 = a[1][o + r * 2 + q], x2 = a[1][o + 16 + r * 2 + q]; if (x0 && x0 !== 255 || x2 && x2 !== 255) ok = false; else { var w = (x0 & 1) << q | (x2 & 1) << (2 + q); if (q) { w |= (a[1][o + r * 2] & 1) | (a[1][o + 16 + r * 2] & 1) << 2; if (f < 0) f = w; else if (f !== w) ok = false; } } } } return (uni[e] = ok); }
      var me0 = u16(a[3], 0x24) >> 2 & 4095, seen = new Uint8Array(4096), st = [me0], x0 = 63, y0 = 63, x1 = 0, y1 = 0; function empty(c) { var e = u16(m, c * 4), f = u16(m, 0x4000 + c * 4); return flat(e) && flat(f); }
      while (st.length) { var c = st.pop(); if (seen[c] || empty(c)) continue; seen[c] = 1; var x = c & 63, y = c >> 6; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (x) st.push(c - 1); if (x < 63) st.push(c + 1); if (y) st.push(c - 64); if (y < 63) st.push(c + 64); }
      if (x1 < x0) { x0 = y0 = 0; x1 = y1 = 63; } x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(63, x1 + 1); y1 = Math.min(63, y1 + 1); var W = x1 - x0 + 1, H = y1 - y0 + 1, p = VR.pic(W * 16, H * 16); p.px.fill(0xFF08090C); var tc = {};
      for (var l = 0x4000; l >= 0; l -= 0x4000) for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var e = u16(m, l + ((y + y0) * 64 + x + x0) * 4), q = tc[e]; if (q === undefined) { q = { w: 16, h: 16, px: new Uint32Array(256) }; for (var k = 0; k < 4; k++) { var n = ((e & 1023) + (e & 0x4000 ? 1 - (k & 1) : k & 1) + 16 * (e & 0x8000 ? 1 - (k >> 1) : k >> 1)) & 1023; VR.sfc(q, a[1], 0, e & 0xFC00 | n, 4, pal, (k & 1) * 8, (k >> 1) * 8); } q = tc[e] = q.px; } for (var r = 0; r < 256; r++) if (q[r]) p.px[(y * 16 + (r >> 4)) * p.w + x * 16 + (r & 15)] = q[r]; }
      var ch = [], nc = a[4][0]; for (i = 0; i < nc && i < 30; i++) { var at = u16(a[4], 2 + i * 3) >> 2 & 4095; ch.push({ x: at & 63, y: at >> 6, c: a[4][4 + i * 3] }); } L.chests = ch; L.mobs = []; for (i = 0; i < 32; i++) { var b = a[5], o2 = i * 64; if (b[o2] !== 0xFF && b[o2 + 24] === 0x18 && b[o2 + 25] >= 0x80 && b[o2 + 25] < 0x90) L.mobs.push(b[o2 + 25] & 15); }
      var old = L.map; L.map = { c: p.done(), x0: x0, y0: y0, w: W * 16, h: H * 16, id: id, sum: sum, cells: m.slice(0, 0x8000), first: old && old.id === id ? old.first : DS.tick };
    });
  }
  function stale() { var M = L.map; if (!M || busy.t) return; busy.t = true; VR.many([[VR.PAL, 256], [0x7F0000, 0x8000]], function (a) { busy.t = false; if (!a || M !== L.map || !field(DS.V)) return; var s = 0, i, n = 0; for (i = 0; i < 256; i++) s += a[0][i]; for (i = 0; i < 0x8000 && n < 1; i += 4) if (a[1][i] !== M.cells[i] || a[1][i + 1] !== M.cells[i + 1]) n++; var y = DS.V.pos >> 8 & 63, x = DS.V.pos >> 2 & 63; if (n || Math.abs(s - M.sum) > M.sum * 0.12 || x < M.x0 || y < M.y0 || x >= M.x0 + M.w / 16 || y >= M.y0 + M.h / 16) room(M.id); }); }
  function field(V) { return V.bank === 0xC0 && V.nmi >> 8 === 5; }
  L.field = field; L.atlas = function (V) { return V.bank === 0xC0 && V.nmi >> 8 > 0xD0; };
  L.on = function (V) { return L.ready && L.ok && !!L.raw && L.party.length > 0 && V.year >= 1000 && L.mode > 0; };
  var last = -1, still = 0, was = 0;
  L.tick = function (V, first) {
    age++; if (!L.ready) { if (age % 5 === 1) L.init(); return; } if (first) { last = -1; L.foes = []; L.ok = false; L.raw = null; L.map = null; L.party = []; was = 0; }
    // 割り込みの行き先のバンク：C0 歩く・地方の地図，C2 戦い（動きの間だけ C1），C3 メニュー・題名・名前入力
    L.mode = V.bank === 0xC0 ? 1 : V.bank === 0xC2 ? 2 : V.bank === 0xC3 ? 3 : V.bank === 0xC1 ? L.mode || 2 : 0; L.fight = L.mode === 2; if (age % 5 === 0 || !L.raw) people(); if (L.fight) { if (!was) { L.foes = []; shots = {}; fixed = {}; since = age; } was = 1; if (age % 2 === 0) fight(); return; } if (was) { was = 0; still = 0; L.foes = []; }
    if (!field(V)) { still = 0; return; } if (V.map !== last) { last = V.map; still = 0; L.map = null; L.chests = []; L.mobs = []; } if (V.fade !== 15) { if (still < 6) still = 0; return; } still++;
    if (!L.map && still > 2 && still % 3 === 0 || L.map && (still === 9 || still === 20)) room(V.map); else if (L.map && age % 14 === 0) stale();
  };
  return L;
})();
