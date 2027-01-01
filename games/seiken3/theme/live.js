/* 聖剣伝説3：遊んでいるゲームのメモリ・VRAM・ROM から，字，名前，地図，仲間と敵の記録を読む（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.ready            … ROM の表を読み終えたか
 *   LV.where            … "title" まだ冒険が始まっていない／"map" 歩く場面
 *   LV.name(種類, 番号) … 名前．種類は weapon armor spell item mon class place
 *   LV.text(文, x, y, 高さ, 色, {a, max, edge})  … ゲームの字（14×14）で描く．無い字が混ざるときは本体の字
 *   LV.icon(種類, 番号) … リングの絵（item，spell）．無ければ null
 *   LV.hero[3]，LV.foes，LV.map，LV.exits，LV.f(番号)（話の印の下 4 ビット），LV.fh(番号)（上 4 ビット），LV.have(品物) */
window.LV = (function () {
  "use strict";
  var L = { ready: false, where: "title", hero: [null, null, null], foes: [], map: null, exits: [], flags: null, ring: [], store: null, face: [null, null, null], pics: {}, world: null, sprites: {} }, R = {}, busy = {}, age = 0;
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  L.u16 = u16;
  // ---- ROM の表（はじめに1回だけ，およそ 150KB） ----
  var ROMS = { font: [0xFE2F00, 0x604A], ptr: [0xC4B31E, 0xCC8], str: [0xFB8500, 0x4000], tree: [0xF89800, 0x6800], foe: [0xD10000, 0x1200], learn: [0xD1BCC0, 0x720], m0: [0xD13F10, 0x800], m2: [0xD1475C, 0x2140], exit: [0xCB49DC, 0x2000], icon: [0xFCF520, 0x4CC0], ipal: [0xFD5300, 0x840], ipal2: [0xCDAE00, 0x200] };
  L.init = function () {
    if (busy.rom || L.ready) return; busy.rom = true; var ks = Object.keys(ROMS);
    VR.many(ks.map(function (k) { return ROMS[k]; }), function (a) { busy.rom = false; if (!a) return; ks.forEach(function (k, i) { R[k] = a[i]; }); trees(); L.ready = true; });
  };
  L.R = R;
  // ---- 字：番号 0x20 から ----
  var T = " !”“▼%‘’()*+,-./0123456789:「」=○?●ABCDEFGHIJKLMNOPQRSTUVWXYZ×…時月日～abcdefghijklmnopqrstuvwxyz、。ー♥あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょぁぃぅぇぉッャュョァィゥェォアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンがぎぐげござじずぜぞだぢづでどばびぶべぼガギグゲゴザジズゼゾダヂヅデドバビブベボヴぱぴぷぺぽパピプペポ" +
    "『王人魔様獣行女私光法＿国見聖力司祭都剣間子兵出神攻手風大城敵師方英入雄中町界導何母地火使者聞精思死達世前待男夜気言事変紅知回今生目士』近撃霊蓮窟船洞道会金域最上下戦備武命屋器呪滝父来港市心像復明装盗薬悪水用理一開喰術仲話賊竜旅強自守杖不押森村動闇原団名軍宿召侵身代内分急殺斬石定殿必領・衣喚古始性全誰伝土本以黄後黒込塞" +
    "山持失場親先通々炎外館騎空体脱防木与立裂高樹商消真早草部落休教橋穴邪主勝信説占選槍弟天宝亡戻化供銀血再残止所旋着瞳能秘陛返影花我顔兄決結交口助同白氷品封要牢狼→安暗囲運牙換技泣業具形元呼湖御根砂作首周少雪走属他谷帝投毒姫夢雷裏流印音家幻庫寝跡設倉的闘突飛壁帽娘滅油由【】愛羽奥海各革帰玉建枯向考実若種新声争続追度逃波彼表" +
    "負物砲北味面友輪遺危許胸禁減現合昨治終住盾初書星西昔単頂東当頭忍熱売妃百文望妹密眠無傭妖乱冷烈連［］異仮加可解街岳寒感岩機脚仇去漁極恵拳犬好孔頃在姿糸次取小数青赤切想増息足対帯隊長直底鉄南難配発抜半避閉放霧迷野了零←↓違井右雨遠怪巻関岸期吸宮巨苦君系賢戸護航降字示室灼弱受集十常情飾色進針陣勢成相送憎族打退短段値昼朝調怒" +
    "倒塔読謎反皮病貧舞噴平別辺未勇利率両涙↑阿位意液荷害格覚完官汗希美貴公探良耀起乗島魂幽念眼活超伯爵堕救共果断忘年効困存予然仕多二植絶態悲惑恐険捨静幼引収途畑翼廊客庭得敗買泊役和広造匹有路育改却逆深吹遅珍令永過階継刻支状食板礼老係験重証干潜側孫暖箱粉墓欲緑恋員学記義凶経欠悟幸左災散産修正醒素太笛店透背媒爆歩末矢林例弓語更" +
    "荒罪耳祝将晶象賞触寸線創低転統伏門練労移円恩温灰境狂件権玄虎枝誌射朱週純処除昇衝雀制善僧巣弾点凍破馬杯髪胞枚民綿毛猛羅燕塩乙画冠球刑絹候功香彩疾蛇従匠床浄図銭閃但鳥刀浜夕曜葉陽嵐里侶臨";
  var GI = {}; (function () { for (var i = T.length - 1; i >= 0; i--) GI[T[i]] = i; GI["　"] = 0; GI["，"] = GI["、"]; GI["．"] = GI["。"]; GI["！"] = GI["!"]; GI["？"] = GI["?"]; GI["〜"] = GI["～"]; })();
  // ---- 名前：文の木（2 本）と，くり返し語の木（2 本）でつめてある ----
  var tr = [];
  function trees() { for (var i = 0; i < 4; i++) { var a = u16(R.tree, i * 2) - 0x9800; tr.push({ a: a, n: (R.tree[a] << 8 | R.tree[a + 1]) + 1 }); } }
  function bits(b, o) { return { b: b, o: o, v: 0, n: 0 }; }
  function walk(t, q) { var k = 1; while (k < t.n) { if (!q.n) { q.v = q.b[q.o] << 8 | q.b[q.o + 1]; q.o += 2; q.n = 16; } q.n--; var j = q.v >> q.n & 1; k += R.tree[t.a + 2 * k + j] + 1; } return R.tree[t.a + t.n + k]; }
  function str(at) {
    var st = [[bits(R.str, at - 0x8500), 0]], s = "", guard = 0;
    while (st.length && guard++ < 60) { var q = st[st.length - 1], c = walk(tr[q[1]], q[0]); if (!c) { st.pop(); continue; } if (c < 16) { c = c << 8 | walk(tr[q[1] + 1], q[0]); if (c >= 0x410) { var a = u16(R.tree, (c - 0x40C) * 2) - 0x9800; if (a < 0) return s; st.push([bits(R.tree, a), 2]); continue; } if (c >= 0x400) continue; } if (c < 0x20) break; s += T[c - 0x20] || ""; }
    return s.replace(/^[「『]/, "").replace(/\(.*/, "");
  }
  var BASE = { weapon: 0, armor: 0x200, spell: 0x400, item: 0x600, mon: 0x854, "class": 0xA74, place: 0xC5E }, memo = {};
  L.name = function (k, n) { if (!L.ready || n < 0 || n > 0x3FF) return ""; var key = k + n; return key in memo ? memo[key] : (memo[key] = str(u16(R.ptr, BASE[k] + n * 2))); };
  // ---- 描く：14×14．字の線が抜けないよう，いったん整数倍にふくらませてから縮める ----
  var cut = {}, cutN = 0;
  function rows(i) { var o = i * 25, r = [], acc = 0, k, v; for (k = 0; k < 7; k++) { v = R.font[o + k * 2] << 8 | R.font[o + k * 2 + 1]; r.push(v >> 2); acc = acc << 2 | v & 3; } r.push(acc); acc = 0; for (k = 7; k < 12; k++) { v = R.font[o + k * 2] << 8 | R.font[o + k * 2 + 1]; r.push(v >> 2); acc = acc << 2 | v & 3; } r.push(acc << 4 | R.font[o + 24] >> 4); return r; }
  var gl = {};
  function glyph(i) { if (gl[i]) return gl[i]; var r = rows(i), m = 0, y, a = 0, b = 13; for (y = 0; y < 14; y++) m |= r[y]; if (i < 0x5B && m) { while (!(m >> (13 - a) & 1)) a++; while (!(m >> (13 - b) & 1)) b--; a--; b++; } return (gl[i] = { r: r, a: i ? a : 0, w: i ? b - a + 1 : 6 }); }
  function adv(s) { var n = 0, i; for (i = 0; i < s.length; i++) n += glyph(GI[s[i]]).w; return n; }
  function hex(c) { var n = parseInt(c.slice(1), 16); return (0xFF000000 | (n & 255) << 16 | n & 0xFF00 | n >> 16) >>> 0; }
  function line(s, col, edge, up) {
    var k = s + "|" + col + (edge || "") + up; if (cut[k]) return cut[k]; if (++cutN > 900) { cut = {}; cutN = 0; }
    var w = adv(s) + 4, h = 18, p = VR.pic(w * up, h * up), ink = hex(col), ed = edge ? hex(edge) : 0, X, i, x, y, m = new Uint8Array(w * h);
    for (i = 0, X = 2; i < s.length; i++) { var q = glyph(GI[s[i]]); for (y = 0; y < 14; y++) for (x = Math.max(0, q.a); x < q.a + q.w && x < 14; x++) if (q.r[y] >> (13 - x) & 1) m[(y + 2) * w + X + x - q.a] = 1; X += q.w; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var c = m[y * w + x] ? ink : 0, dx, dy; if (!c && ed) for (dy = -1; dy < 2 && !c; dy++) for (dx = -1; dx < 2; dx++) if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && m[(y + dy) * w + x + dx]) { c = ed; break; } if (c) for (dy = 0; dy < up; dy++) for (dx = 0; dx < up; dx++) p.px[(y * up + dy) * w * up + x * up + dx] = c; }
    return (cut[k] = p.done());
  }
  L.can = function (s) { if (DS.lang !== "ja" || !L.ready) return false; for (var i = 0; i < s.length; i++) if (!(s[i] in GI)) return false; return true; };
  L.textW = function (s, h) { s = String(s); return L.can(s) ? adv(s) * h / 14 : DK.fitw(s, h * 0.95); };
  L.text = function (s, x, y, h, col, o) {
    o = o || {}; s = String(s); var g = DS.g; if (!s) return 0;
    if (!L.can(s)) { var m0 = o.max || 300; if (o.edge) { var z9 = h * 0.94 * Math.min(1, m0 / Math.max(1, DK.fitw(s, h * 0.94))); DK.txt(s, x, y + h * 0.04, z9, col, o.a, o.edge, 2); } else DK.fitx(s, x, y + h * 0.04, h * 0.94, col, o.a, m0, true); return Math.min(m0, DK.fitw(s, h * 0.94)); }
    var S = g.canvas.width / 320, k = h / 14, w = adv(s) * k, z = o.max && w > o.max ? o.max / w : 1, px = k * S, near = Math.abs(px - Math.round(px)) < 0.02 && z === 1, up = Math.max(1, Math.min(4, Math.ceil(px - 0.02))), c = line(s, col, o.edge, up), x0 = o.a === "center" ? x - w * z / 2 : o.a === "right" ? x - w * z : x;
    x0 = Math.round(x0 * S) / S; y = Math.round(y * S) / S; g.save(); g.imageSmoothingEnabled = !near; g.drawImage(c, x0 - 2 * k * z, y - 2 * k, c.width / up * k * z, c.height / up * k); if (!near) g.drawImage(c, x0 - 2 * k * z, y - 2 * k, c.width / up * k * z, c.height / up * k);      // 縮めた細い線が薄くならないよう，重ねて濃くする
    g.restore(); return w * z;
  };
  // 折り返し（ゲームの字）．行数を返す
  L.wrap = function (s, x, y, w, h, col, lh) { s = String(s); if (!L.can(s)) return DS.sysWrap(s, x, y, w, h * 0.88, col, lh); var out = [], l = ""; for (var i = 0; i < s.length; i++) { if (s[i] === " " && l && adv(l) * h / 14 > w * 0.72) { out.push(l); l = ""; continue; } if (adv(l + s[i]) * h / 14 > w) { out.push(l); l = ""; } l += s[i]; } if (l) out.push(l); out.forEach(function (q, j) { L.text(q, x, y + j * lh, h, col); }); return out.length; };
  // ---- リングの絵：16×16，3 枚重ね（24 バイト × 4），色は 7 つずつ ----
  function draw3(k, pal) {
    var p = VR.pic(16, 16), o = k * 96, q, x, y, t = pal >= 0xFD5300 ? R.ipal.subarray(pal - 0xFD5300) : R.ipal2.subarray(pal - 0xCDAE00), c = VR.rgb(t.subarray(0, 14)); if (c.length < 7) return null;
    for (q = 0; q < 4; q++) for (y = 0; y < 8; y++) { var a = R.icon[o + q * 24 + y * 2], b = R.icon[o + q * 24 + y * 2 + 1], d = R.icon[o + q * 24 + 16 + y]; for (x = 0; x < 8; x++) { var v = a >> (7 - x) & 1 | (b >> (7 - x) & 1) << 1 | (d >> (7 - x) & 1) << 2; if (v) p.px[((q >> 1) * 8 + y) * 16 + (q & 1) * 8 + x] = c[v - 1]; } }
    return p.done();
  }
  L.icon = function (kind, n) { if (!L.ready || kind !== "item" || n < 1) return null; var k = "i" + n; if (k in memo) return memo[k]; var t = window.S3 && S3.ICON[n]; return (memo[k] = t ? draw3(t[0], t[1]) : null); };
  // ---- 表 ----
  L.stat = function (n) { var o = n * 36, b = R.foe; return { none: b[o + 17] | b[o + 19], drain: b[o + 18], half: b[o + 20], weak: b[o + 21] }; };
  // 覚える呪文：[{s 呪文, k 能力 1〜6, v 値, t 的}]．d は 1 ビット目＝はじめの分かれ道が闇，2 ビット目＝2 つめが闇
  L.learn = function (c, tier, d) { var p = tier === 0 ? 24 * c : tier === 1 ? 0x90 + 44 * (c * 2 + (d & 1)) : 0x2A0 + 48 * (c * 4 + (d & 1) * 2 + (d >> 1 & 1)), n = tier === 0 ? 6 : tier === 1 ? 11 : 12, o = [], i; for (i = 0; i < n; i++) { var q = p + i * 4; if (R.learn[q + 3] && R.learn[q] !== 255 && R.learn[q + 1]) o.push({ s: R.learn[q + 3], k: R.learn[q + 1] >> 5, v: R.learn[q + 1] & 31, t: R.learn[q] }); } return o; };
  L.maxes = function (c, tier, d) { var b = tier < 2 ? R.m0 : R.m2, o = tier === 0 ? 0x78 * c : tier === 1 ? 0x2D0 + 0x78 * (c * 2 + (d & 1)) : 0x162 * (c * 4 + (d & 1) * 2 + (d >> 1 & 1)); return [0, 1, 2, 3, 4, 5].map(function (i) { return b[o + i]; }); };
  L.classNo = function (c, tier, d) { return c * 7 + (tier === 0 ? 0 : tier === 1 ? 1 + (d & 1) : 3 + (d & 1) * 2 + (d >> 1 & 1)); };
  L.exitTo = function (w) { var i = w & 0x7FF; if (!L.ready || i >= 0x7F8) return null; return { loc: u16(R.exit, i * 4 + 2) & 0x7FF, x: R.exit[i * 4] & 63, y: R.exit[i * 4 + 1] & 63 }; };
  L.f = function (n) { return L.flags ? L.flags[n] & 15 : 0; }; L.fh = function (n) { return L.flags ? L.flags[n] >> 4 : 0; };
  L.have = function (n) { var k = 0; L.ring.forEach(function (r) { if (r.n === n) k += r.c; }); return k + (L.store ? L.store[n] : 0); };
  // ---- 記録（1人ぶん．b は記録の +$90 から） ----
  function rec(b, i) { var q = { i: i, kind: u16(b, 0), hp: u16(b, 2), mp: u16(b, 4), st: [b[6], b[7], b[8], b[9], b[10], b[11]], g: b[0x0C], mhp: u16(b, 0x12), mmp: u16(b, 0x14), gm: b[0x1C], next: u16(b, 0x1F), lv: b[0x21] + 1, ch: b[0x23], tier: b[0x24], dk: b[0x25], a1: b[0x31], a2: b[0x32], up: b[0x35], up2: b[0x36], sp3: b[0x37], none: b[0x41] | b[0x43], drain: b[0x42], half: b[0x44], weak: b[0x45], sab: b[0x4E], sp: [], sl: {} }; if (b.length > 0xC0) for (var k = 0; k < 12; k++) if (b[0xB5 + k]) { q.sp.push(b[0xB5 + k]); q.sl[b[0xB5 + k]] = b[0xC1 + k] || 0; } return q; }
  L.heroOk = function (h) { return h && (h.kind & 0xF8) === 0x80 && h.ch < 6 && h.mhp > 0 && h.mhp < 1000 && h.lv < 100 && h.hp <= 999; };
  function heroes(V) {
    if (busy.h) return; var ps = [0, 1, 2].map(function (i) { return V["p" + i]; }); if (!ps[0]) return; busy.h = true;
    VR.many(ps.map(function (p) { return [0x7F0000 | (p || 0x8000) + 0x90, 0xD0]; }), function (a) { busy.h = false; if (!a || L.where === "title") return; a.forEach(function (b, i) { var h = ps[i] ? rec(b, i) : null; L.hero[i] = h && V.memb >> i & 1 && L.heroOk(h) ? h : null; if (L.hero[i] && L.names) h.nm = L.names[i]; }); });
  }
  var top = {};
  function foes(V) {
    if (busy.f) return; var ks = [], k; for (k = 3; k < 16; k++) if (V["p" + k] >= 0x8000) ks.push(k); if (!ks.length) { L.foes = []; return; } busy.f = true; var loc = V.loc;
    VR.many(ks.map(function (k) { return [0x7F0000 | V["p" + k] + 0x90, 0x50]; }), function (a) {
      busy.f = false; if (!a || L.where !== "map" || loc !== DS.V.loc) return; var o = [], me = L.sprites[0];
      a.forEach(function (b, j) { var e = rec(b, ks[j]), s = L.sprites[ks[j]]; if (e.kind > 0x7F || !e.hp || !e.mhp || e.hp > 65000 || !s) return; if (e.kind < 0x61 && e.mhp > 9999) { top[ks[j]] = Math.max(top[ks[j]] || 0, e.hp); e.mhp = top[ks[j]]; }      // 話の中の一騎打ちの相手は，最大の欄が ほかの使い方をされている
        e.x = s.x; e.y = s.y; e.boss = e.kind >= 0x61; e.d = me ? Math.hypot(s.x - me.x, s.y - me.y) : 0; if (!e.boss && e.d > 300) return; o.push(e); });
      o.sort(function (p, q) { return (q.boss ? 1 : 0) - (p.boss ? 1 : 0) || p.d - q.d; }); L.foes = o;
    });
  }
  // ---- 人物の位置：番号の表（$7F042E〜）から，その人物の記録をさがす ----
  function places(V) {
    var n = V.nspr; if (busy.s || !n || n > 200) return; busy.s = true; var loc = V.loc;
    DS.read(0x7F042E, n, function (b) {
      if (!b) { busy.s = false; return; } var ad = [], i; for (i = 0; i < n; i += 2) { var p = u16(b, i); if (p >= 0x400) ad.push(p); } if (!ad.length) { busy.s = false; return; }
      VR.many(ad.map(function (p) { return [0x7F0000 | p + 0x83, 0x2C]; }), function (a) { busy.s = false; if (!a || loc !== DS.V.loc) return; var id = {}, o = {}; a.forEach(function (c) { id[c[0x2B]] = { x: u16(c, 0), y: u16(c, 4) }; }); for (i = 0; i < 16; i++) { var s = V["s" + i]; if (s && id[s]) o[i] = id[s]; } L.sprites = o; });
    });
  }
  function purse() {
    if (busy.b) return; busy.b = true; DS.read(0x7E2C00, 0x400, function (b) {
      busy.b = false; if (!b) return; L.flags = b.subarray(0x300, 0x400); L.store = b.subarray(0x238, 0x2A0); L.ring = []; var i, k; for (i = 0; i < 10; i++) { var n = b[0x2E9 + i]; if (n && n < 0x67) L.ring.push({ n: n, c: Math.min(9, b[0x2F3 + i]), i: i }); }
      L.names = [0, 1, 2].map(function (i) { var s = ""; for (k = 0; k < 6; k++) { var c = u16(b, i * 12 + k * 2); if (!c) break; s += T[c - 0x20] || ""; } return s; });
    });
  }
  // ---- 顔（上の画面の顔の絵）と，敵の姿（いまの人物の絵の並びから） ----
  function shots(V) {
    if (busy.o || V.bright !== 15 || V.camx > 0x2000) return; busy.o = true; var loc = V.loc, cx = V.camx, cy = V.camy, S = L.sprites;
    VR.many([[VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000], [VR.PAL + 256, 256]], function (a) {
      busy.o = false; if (!a || loc !== DS.V.loc || DS.V.bright !== 15) return; var o = a[0], v = a[1], all = new Uint8Array(512), i, k, sum = 0; all.set(a[2], 256); var pal = VR.rgb(all); for (i = 0; i < 256; i++) sum += a[2][i];
      var O = []; for (i = 0; i < 128; i++) { var h = o[512 + (i >> 2)] >> ((i & 3) * 2), x = o[i * 4] - (h & 1 ? 256 : 0), y = o[i * 4 + 1], at = o[i * 4 + 3]; O.push({ x: x, y: y > 232 ? y - 256 : y, n: o[i * 4 + 2] | (at & 1) << 8, a: at, w: h & 2 ? 4 : 2 }); }
      O.forEach(function (q) { var m = (q.n - 0x1E0) / 2; if (m < 0 || m > 2 || m % 1 || q.w !== 2 || !L.hero[m]) return; var key = L.hero[m].ch * 20 + L.hero[m].tier * 4 + L.hero[m].dk, was = L.face[m], r = bright(pal, q.a >> 1 & 7); if (was && was.key === key && was.sum > r * 1.02) return; var p = VR.pic(16, 16); VR.obj(p, v, 0, q.n, pal, q.a >> 1 & 7, 0, 0, { w: 2 }); L.face[m] = { c: p.done(), key: key, sum: r }; });
      L.foes.forEach(function (e) {
        var s = S[e.i]; if (!s) return; var key = e.kind, old = L.pics[key], X = s.x - cx, Y = s.y - cy, R0 = e.boss ? 88 : 26, U = e.boss ? 120 : 44; if (old && old.n > 5 && !e.boss || X < R0 * 0.6 || X > 256 - R0 * 0.6 || Y < 40 || Y > 214) return;
        for (k in S) if (+k !== e.i && Math.abs(S[k].x - s.x) < (e.boss ? 40 : 36) && Math.abs(S[k].y - s.y) < (e.boss ? 40 : 40)) return;
        var p = VR.pic(192, 160), n = 0, x0 = 192, y0 = 160, x1 = 0, y1 = 0; for (var j = 127; j >= 0; j--) { var q = O[j], mx = q.x + q.w * 4 - X, my = q.y + q.w * 4 - Y; if (Math.abs(mx) > R0 || my > 10 || my < -U || q.n >= 0x1E0 || q.y > 200) continue; var px = q.x - X + 96, py = q.y - Y + 140; if (px < 0 || py < 0 || px + q.w * 8 > 192 || py + q.w * 8 > 160) continue; VR.obj(p, v, 0, q.n, pal, q.a >> 1 & 7, px, py, { w: q.w, flip: q.a & 0x40, vflip: q.a & 0x80 }); n++; x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px + q.w * 8); y1 = Math.max(y1, py + q.w * 8); }
        if (n < 2) return; var c = crop(p.done(), x0, y0, x1, y1); if (!c || c.width < 10 || c.height < 10) return; var z = c.width * c.height; if (e.boss && solid(c) < 0.4) return; if (!old || z > old.z * 1.02 || sum > old.sum * 1.03 && z > old.z * 0.8) L.pics[key] = { c: c, z: z, sum: sum, n: (old ? old.n : 0) + 1 }; else old.n++;
      });
    });
  }
  function bright(pal, set) { var s = 0, i; for (i = 1; i < 16; i++) { var c = pal[128 + set * 16 + i]; s += (c & 255) + (c >> 8 & 255) + (c >> 16 & 255); } return s; }
  function solid(c) { var d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, n = 0, i; for (i = 3; i < d.length; i += 4) if (d[i]) n++; return n * 4 / d.length; }      // 背景に描かれる主は，人物の絵だけだと 手足しか写らないので使わない
  function crop(c, x0, y0, x1, y1) { var w = x1 - x0, h = y1 - y0, d = c.getContext("2d").getImageData(x0, y0, w, h).data, a = w, b = h, e = 0, f = 0, x, y; for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { a = Math.min(a, x); e = Math.max(e, x + 1); b = Math.min(b, y); f = Math.max(f, y + 1); } if (e <= a) return null; var q = document.createElement("canvas"); q.width = e - a; q.height = f - b; q.getContext("2d").drawImage(c, -x0 - a, -y0 - b); return q; }
  // ---- 場所の全体図：2 枚の並び（$7EC000，$7EE000．64×64，2 バイト＝番号と裏返し）＋組み立て表（$7E8C00，$7E9600）＋VRAM の絵 ----
  function room(V) {
    if (busy.m) return; busy.m = true; var loc = V.loc, W = V.w1, H = V.h1;
    VR.many([[0x7EC000, 0x4000], [0x7E8C00, 0x1400], [VR.VRAM + 0x2000, 0x8000], [VR.PAL, 256], [0x7E6500, 0x200]], function (a) {
      busy.m = false; var D = DS.V; if (!a || D.loc !== loc || D.bright !== 15 || D.w1 !== W || W < 2 || H < 2 || W > 64 || H > 64) return; var i, sum = 0; for (i = 2; i < 256; i++) sum += a[3][i]; if (sum < 300) return;
      var pal = VR.rgb(a[3]), lift = light(pal), two = D.w2 === W && D.h2 === H, memoC = {}, p = VR.pic(W * 16, H * 16), back = (lift[0] | 0xFF000000) >>> 0, x, y, k;
      function cell(l, w) { var key = l * 65536 + w; if (memoC[key]) return memoC[key]; var q = { w: 16, h: 16, px: new Uint32Array(256) }, pr = new Uint8Array(256), id = w & 255, fh = w >> 8 & 0x40, fv = w >> 8 & 0x80; for (var j = 0; j < 4; j++) { var e = u16(a[1], l * 0xA00 + id * 8 + j * 2), jx = j & 1, jy = j >> 1; if (fh) { e ^= 0x4000; jx ^= 1; } if (fv) { e ^= 0x8000; jy ^= 1; } if ((e & 1023) * 32 < 0x8000) VR.sfc(q, a[2], 0, e & 0xDFFF, 4, lift, jx * 8, jy * 8); if (e & 0x2000) for (var r = 0; r < 64; r++) pr[(jy * 8 + (r >> 3)) * 16 + jx * 8 + (r & 7)] = 1; } q.pr = pr; return (memoC[key] = q); }
      var void1 = 0;
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var A = cell(0, u16(a[0], y * 128 + x * 2)), B = two ? cell(1, u16(a[0], 0x2000 + y * 128 + x * 2)) : null, any = 0; for (k = 0; k < 256; k++) { var v1 = A.px[k], v2 = B ? B.px[k] : 0, v = v1 && (A.pr[k] || !(v2 && B.pr[k])) ? v1 : v2 || v1; if (v) any = 1; p.px[(y * 16 + (k >> 4)) * W * 16 + x * 16 + (k & 15)] = v || back; } if (!any) void1++; }
      L.map = { c: p.done(), w: W * 16, h: H * 16, loc: loc, sum: sum, cells: a[0], area: D.area }; exits(a[4], W, H);
    });
  }
  function light(pal) { var m = 0, i, o = new Uint32Array(pal.length); for (i = 0; i < 128; i++) m = Math.max(m, pal[i] & 255, pal[i] >> 8 & 255, pal[i] >> 16 & 255); var s = 0, n = 0; for (i = 0; i < 128; i++) if (i % 16) { s += (pal[i] & 255) + (pal[i] >> 8 & 255) + (pal[i] >> 16 & 255); n += 3; } var av = s / n, k = av < 70 ? Math.min(1.9, 88 / Math.max(20, av)) : 1; for (i = 0; i < pal.length; i++) { var r = Math.min(255, (pal[i] & 255) * k), g = Math.min(255, (pal[i] >> 8 & 255) * k), b = Math.min(255, (pal[i] >> 16 & 255) * k); o[i] = (0xFF000000 | b << 16 | g << 8 | r) >>> 0; } return o; }
  function exits(b, W, H) {
    var g = {}, t, k; for (t = 0; t < 2; t++) for (k = 0; k < 64; k++) { var o = t * 256 + k * 4, x = b[o], y = b[o + 1], w = u16(b, o + 2); if (x === 255) break; if ((w & 0x3800) === 0x2800 || x > W || y > H) continue; var to = L.exitTo(w); if (!to) continue; (g[to.loc] = g[to.loc] || []).push([x, y]); }
    L.exits = []; for (k in g) { var left = g[k].slice(); while (left.length) { var c = [left.shift()], more = true; while (more) { more = false; for (t = left.length - 1; t >= 0; t--) if (c.some(function (q) { return Math.abs(q[0] - left[t][0]) < 4 && Math.abs(q[1] - left[t][1]) < 4; })) { c.push(left.splice(t, 1)[0]); more = true; } } var sx = 0, sy = 0; c.forEach(function (q) { sx += q[0]; sy += q[1]; }); L.exits.push({ to: +k, x: Math.min(W - 0.5, sx / c.length + 0.5), y: Math.min(H - 0.5, sy / c.length + 0.5) }); } }
  }
  function stale(V) { var M = L.map; if (!M || busy.m || busy.q) return; busy.q = true; VR.many([[0x7EC000, 0x4000], [VR.PAL, 256]], function (a) { busy.q = false; if (!a || M !== L.map || DS.V.loc !== M.loc || DS.V.bright !== 15) return; var i, s = 0, n = 0; for (i = 2; i < 256; i++) s += a[1][i]; for (i = 0; i < 0x4000; i++) if (a[0][i] !== M.cells[i]) { n = 1; break; } if (n || s > M.sum * 1.06) room(DS.V); }); }
  // ---- 世界：1 行 256 マスをつめてある（$E80000）．絵は $E90004，色は $E96080．1 マスを 2×2 点に縮める ----
  function lz(b) { var n = 5 - b[0], mask = (1 << n) - 1, size = b[2] << 8 | b[3], o = 4, out = new Uint8Array(size + 300), k = 0; while (k < size && o < b.length) { var c = b[o++]; if (c < 128) { for (c++; c > 0; c--) out[k++] = b[o++]; continue; } c &= 127; var d = ((c & mask) << 8 | b[o++]) + 1; for (var l = (c >> n) + 3; l > 0; l--) { out[k] = out[k - d]; k++; } } return out; }
  L.wake = function () {
    if (L.world || busy.w || !L.ready) return; busy.w = true;
    VR.many([[0xE80000, 0x8A00], [0xE90004, 0x2920], [0xE96080, 512]], function (a) {
      busy.w = false; if (!a) return; var g = lz(a[1]), c = VR.rgb(a[2]), q = new Uint32Array(1024), t, k, x, y, p = VR.pic(512, 512);
      for (t = 0; t < 236; t++) for (k = 0; k < 4; k++) { var r = 0, gr = 0, b = 0; for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) { var v = c[g[t * 64 + ((k >> 1) * 4 + y) * 8 + (k & 1) * 4 + x]]; r += v & 255; gr += v >> 8 & 255; b += v >> 16 & 255; } q[t * 4 + k] = (0xFF000000 | (b >> 4) << 16 | (gr >> 4) << 8 | r >> 4) >>> 0; }
      for (y = 0; y < 256; y++) { var o = u16(a[0], y * 2), row = [], n; while (row.length < 256 && o < a[0].length) { var e = a[0][o++]; if (e < 0xF8) { row.push(e); continue; } if (e === 0xFA) continue; var z = a[0][o++], len = row.length; if (e === 0xF9) { v = row[len - (z >> 4) - 1]; for (n = (z & 15) + 1; n > 0; n--) row.push(v); } else if (e === 0xFC) { for (k = 0, n = (z & 15) + 1; k < n; k++) row.push(row[len - (z >> 4) - 1 + k]); } else { v = row[len - 1]; for (n = (z & 127) + 1; n > 0; n--) { v = v + (z < 128 ? 1 : -1) & 255; row.push(v); } } } for (x = 0; x < 256; x++) for (k = 0; k < 4; k++) p.px[(y * 2 + (k >> 1)) * 512 + x * 2 + (k & 1)] = q[row[x] * 4 + k] || q[0]; }
      L.world = p.done();
    });
  };
  // ---- 場面を見分けて，要る物だけ読む ----
  var last = -1, still = 0;
  L.tick = function (V, first) {
    age++; if (!L.ready) { if (age % 5 === 1) L.init(); return; } if (first) { last = -1; L.map = null; L.foes = []; L.hero = [null, null, null]; L.face = [null, null, null]; L.sprites = {}; L.flags = null; }
    var ok = V.memb > 0 && V.memb < 8 && V.p0 >= 0x8000 && V.c0 < 6 && (V.loc & 0xFFF) > 0 && (V.loc & 0xFFF) < 1114 && V.nspr < 0x200; L.fly = ok && V.flym > 0 && V.flym < 8 && (V.fx > 0 || V.fy > 0); var was = L.where; L.where = ok ? "map" : "title";
    if (!ok) { if (was !== "title") { L.hero = [null, null, null]; L.foes = []; L.map = null; L.flags = null; L.ring = []; L.face = [null, null, null]; L.sprites = {}; } last = -1; return; }
    L.loc = V.loc & 0x7FF; L.lit = V.bright === 15; if (V.loc !== last) { last = V.loc; still = 0; L.map = null; L.exits = []; L.foes = []; L.sprites = {}; top = {}; }
    heroes(V); if (L.fly) { L.foes = []; L.map = null; L.sprites = {}; still = 0; if (age % 5 === 1 || !L.flags) purse(); return; }
    if (age % 5 === 1 || !L.flags) purse(); if (age % 2) places(V); else foes(V);
    if (!L.lit) { still = 0; return; } still++; if (!L.map && still > 2 && still % 4 === 3) room(V); else if (L.map && age % 20 === 9) stale(V); if (still > 4 && age % 7 === 3) shots(V);
  };
  return L;
})();
