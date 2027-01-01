/* スウィートホームの下画面の芯（絵は描かない）：ゲームの記憶を読んで，5人・道具のありか・仕掛けの進み具合・道・戦いの見込みを出す．番地と表の意味は games/sweethome/NOTES.md */
window.CO = (function () {
  "use strict";
  var D = window.SH, C = { S: null, ready: false }, V = DS.V, N = 5;
  // ---------------- 記憶 ----------------
  var BASE = 0x6100, LEN = 0x4E0, busy = false, last = -99;
  function m(a) { return C.S ? C.S[a - BASE] : 0; }
  function z(a) { return V.zp ? V.zp[a] : 0; }
  function ob(a) { return V.ob ? V.ob[a - 0x400] : 0; }
  C.m = m; C.z = z; C.ob = ob;
  // 変わりにくい所（仕掛けの印・床の道具）は，ときどきまとめて読む．人の体力などは毎回とどく
  C.poll = function (force) {
    if (busy && DS.tick - last < 60) return; if (!force && C.S && DS.tick - last < 5) return; busy = true; last = DS.tick;
    DS.read(BASE, LEN, function (b) { busy = false; if (!b) return; C.S = b; C.ready = true; C.ver++; });
  };
  C.ver = 0;
  C.live = function () { if (!C.S || !V.sv) return; for (var i = 0; i < V.sv.length; i++) C.S[i] = V.sv[i]; };
  C.mode = function () { return z(0x50) * 256 + z(0x51); };
  C.playing = function () { return z(0x50) === 1 && C.ready; };
  C.walking = function () { return z(0x50) === 1 && z(0x51) === 2; };
  C.battle = function () { return z(0x50) === 1 && z(0x51) === 10 && z(0x52) >= 1 && z(0x52) <= 8; };
  C.closeup = function () { return z(0x50) === 1 && z(0x51) === 3; };
  // ---------------- 名前（入力した字） ----------------
  var KN = {}, put = function (b, t) { Array.from(t).forEach(function (c, i) { KN[b + i] = c; }); };
  put(0xA0, "あいうえおかきくけこさしすせそたちつてとなにぬねの"); put(0xB9, "まみむめもやゆよらりるれろわをんっゃょ"); put(0xF0, "はひふへほ"); put(0xE4, "0123456789"); KN[0xD1] = "ゅ"; KN[0xCF] = "！"; KN[0xFA] = "゙"; KN[0xCD] = "゙"; KN[0xF9] = "゚"; KN[0xFF] = "";
  var DEF = ["かずお", "あきこ", "たぐち", "あすか", "えみ"];
  C.name = function (i) { var s = "", k; for (k = 0; k < 6; k++) s += KN[m(0x6128 + i * 6 + k)] || ""; s = s.normalize("NFC").replace(/[゙゚]/g, ""); return s || DEF[i]; };
  C.isDef = function (i) { return C.name(i) === DEF[i]; };
  // ---------------- 5人 ----------------
  var w16 = function (lo, hi) { return m(lo) | m(hi) << 8; }, keep = {};
  C.who = function (i) {
    var dead = m(0x6199 + i) >= 128, a = { i: i, dead: dead, hp: dead ? 0 : w16(0x6194 + i, 0x6199 + i) + 1, mx: w16(0x619E + i, 0x61A3 + i) + 1, lv: Math.min(19, m(0x61A8 + i)) + 1, mp: m(0x61CB + i) >= 128 ? 0 : w16(0x61C6 + i, 0x61CB + i) + 1, mm: w16(0x61B2 + i, 0x61B7 + i) + 1, st: dead ? 0 : Math.min(5, m(0x6180 + i)), room: m(0x61FD + i), down: m(0x6296 + i), slot: [m(0x6255 + i), m(0x625A + i), m(0x625F + i), m(0x6264 + i)], use: [m(0x6269 + i), m(0x626E + i), m(0x6273 + i), m(0x6278 + i)], eq: m(0x627D + i), act: m(0x621B + i) };
    a.next = Math.max(0, (w16(0x61D0 + i, 0x61D5 + i)) - w16(0x61DA + i, 0x61DF + i)); a.pos = pos(i); return a;
  };
  function pos(i) {
    if (C.walking() || z(0x51) === 4) { if (ob(0x400 + i)) keep[i] = [m(0x61FD + i), ((ob(0x451 + i) << 8 | ob(0x46C + i)) >> 4), ((ob(0x4A2 + i) << 8 | ob(0x4BD + i)) >> 4)]; }
    if (!keep[i] || keep[i][0] !== m(0x61FD + i)) { if (!V.cp) return [m(0x61FD + i), 8, 8]; return [m(0x61FD + i), (V.cp[i] << 8 | V.cq[i]) >> 4, (V.cr[i] << 8 | V.cs[i]) >> 4]; }
    return keep[i];
  }
  C.cur = function () { return Math.min(4, m(0x6179)); };
  C.forget = function () { keep = {}; };
  // 組：先頭の人を頭に，いっしょに歩いている人の並び
  C.groups = function () {
    var g = [], i, seen = {}; for (i = 0; i < N; i++) { var c = m(0x616A + i); if (c >= 128) continue; var q = [i]; if (c === 1 || c === 2) q.push(m(0x616F + i)); if (c === 2) q.push(m(0x6174 + i)); q = q.filter(function (k) { if (k > 4 || seen[k]) return false; seen[k] = 1; return true; }); if (q.length) g.push(q); }
    for (i = 0; i < N; i++) if (!seen[i]) g.push([i]); return g;
  };
  C.group = function (i) { var G = C.groups(), k; for (k = 0; k < G.length; k++) if (G[k].indexOf(i) >= 0) return G[k]; return [i]; };
  C.has = function (list, ids) { var i, k; for (i = 0; i < list.length; i++) { var s = C.who(list[i]).slot; for (k = 0; k < 4; k++) if (ids.indexOf(s[k]) >= 0) return list[i]; } return -1; };
  // ---------------- 仕掛けの印 ----------------
  C.bit = function (n) { return m(0x62C2 + (n >> 3)) >> (n & 7) & 1; };           // 変わったマス（開いた扉など）
  C.flag = function (n) { return m(0x6302 + (n >> 3)) >> (n & 7) & 1; };          // なくなった物（ガラス・ひも・影・岩など）
  C.shut = function (n) { return m(0x6332 + (n >> 3)) >> (n & 7) & 1; };          // 終わった大写しの仕掛け
  C.msg = function (n) { return m(0x6312 + (n >> 3)) >> (n & 7) & 1; };
  // ---------------- 道具のありか ----------------
  C.wood = [];      // 板を渡した所：{r, x, y, b}（印の番号 b＝420〜447）
  Object.keys(D.room).forEach(function (r) { var R = D.room[r]; r = +r; R.id = r; R.k = new Uint8Array(R.w * R.h); R.cc = new Uint8Array(R.w * R.h); for (var i = 0; i < R.c.length; i++) { var c = R.c.charCodeAt(i) - 0x30; if (c > 0x2C) c--; R.cc[i] = c; } for (i = 0; i < R.cc.length; i++) { var d = R.d[R.cc[i]]; if (d[2] >= 416 && d[2] < 448) C.wood.push({ r: r, x: R.x + i % R.w, y: R.y + (i / R.w | 0), b: d[2] }); } });
  // 床の道具 i 番：[番号, 組の情報]．いまいる部屋の分は，部屋を出るまで $634A に書きもどされないので，動いている側（$05EC〜）を見る
  var FIRST = {}; D.floor.forEach(function (f, i) { if (FIRST[f[0]] === undefined) FIRST[f[0]] = i; });
  function floor(i) { var f = D.floor[i], md = z(0x51); if (z(0x50) === 1 && (md === 2 || md === 4) && z(0x4B) === f[0] && !z(0x59) && z(0x52) < 5) { var j = i - FIRST[f[0]]; return ob(0x41B + 6 + j) === 0x10 && ob(0x400 + 6 + j) ? [ob(0x5EC + j), ob(0x607 + j), (ob(0x457 + j) << 8 | ob(0x472 + j)) >> 4, (ob(0x4A8 + j) << 8 | ob(0x4C3 + j)) >> 4] : [ob(0x5EC + j), ob(0x607 + j)]; } return [m(0x634A + i), m(0x644A + i)]; }
  C.items = function () {
    var o = [], i; if (!C.S) return o;
    for (i = 0; i < 157; i++) { var w = floor(i), v = w[0], id = v & 127, f = D.floor[i]; if (!id || id > 0x47) continue; o.push({ id: id, hid: v >> 7, n: w[1], r: f[0], x: w[2] === undefined ? f[1] : w[2], y: w[2] === undefined ? f[2] : w[3], k: i }); }
    C.wood.forEach(function (w) { if (C.bit(w.b)) { var n = m(0x654A + w.b - 416); o.push({ id: n < 5 ? 11 : 12, n: n, r: w.r, x: w.x, y: w.y, k: 1000 + w.b, set: 1 }); } });
    for (i = 0; i < N; i++) { var a = C.who(i); a.slot.forEach(function (id, s) { if (id) o.push({ id: id, n: a.use[s], who: i, s: s, r: a.pos[0], x: a.pos[1], y: a.pos[2] }); }); } return o;
  };
  // ---------------- 道 ----------------
  // マスの性質：0 床 1 かべ 2 上の段 3 きけんな床 6 草や水たまり 7 ねばねば 9 縦の階段 A 横の階段 B 橋（上と下） C 階段の入り口 D くい E はしごのくい F ボートの岸 10 出入り口 11 カギ 12 鉄 13 2コ 14 鏡 15 金 16 湖 17 地下室 18 氷 19 砂の流れ 1A 流れ
  var LOCK = { 8: [16], 0x11: [3, 8], 0x12: [34], 0x13: [26], 0x14: [16], 0x15: [27], 0x17: [28] };
  var STOP = { rope: [5, 10], ropev: [5, 10], shade: [47], glass: [2, 7], logs: [42], water: [16], flame: [24], gate: [34], statueg: [19], fire: [-1], statue2: [-2], statueb: [-3], statue53: [-3] };
  var SOLID = { man: 1, butler: 1, ghost: 1, maid: 1, note: 1, bones: 1, blood: 1, trap: 1, doll: 1, paper: 1, knight: 1, diary: 1, cart: 1, cat: 0, yama: 0 };
  C.STOP = STOP; C.LOCK = LOCK;
  // 物が まだ そこにあるか
  C.there = function (R, e) {
    var t = e[3], v = e[4];
    if (t === 0x0A || t === 0x15 || t === 0x17 || t === 0x1C || t === 0x24 || t === 0x60 || t === 0x62 || t === 0x63 || t === 0x39 || t === 0x3A || t === 0x3F || t === 0x1A) return !C.flag(v);
    if (t === 0x1E) return !m(0x65B7); if (t === 0x1F) return R.id !== 0x11 || !m(0x614C); if (t === 0x51) return !m(0x65B8) && R.id === [6, 8][m(0x6114) & 1]; if (t === 0x53) return m(0x6117) < 128; if (t === 0x52) return !(m(0x6107) & 0x20); if (t === 0x25) return !m(0x65D7); if (t === 0x54) return !!m(0x6149); if (t === 0x38) return !C.flag(v);
    if (t === 0x2E) return R.id === 0x38 && !m(0x6118) && C.has([0, 1, 2, 3, 4], [28]) >= 0; if (t === 0x08 && R.id === 0x42) return true; if (t === 0x06) return !m(0x614C); if (t === 0x00 && R.id === 0x2A) return !C.flag(80);
    if (t === 0x20 || t === 0x21) return true; if (t === 0x0E) return true; if (t === 0x61 && R.id === 0x23) return !m(0x65D3); if (t === 0x61 && R.id === 0x24) return !m(0x65D4); return true;
  };
  var KEYS = Object.keys(D.room).map(Number), OFF = {}, TOT = 0; KEYS.forEach(function (r) { OFF[r] = TOT; TOT += D.room[r].w * D.room[r].h; });
  C.cell = function (r, x, y) { var R = D.room[r]; if (!R) return -1; x -= R.x; y -= R.y; return x < 0 || y < 0 || x >= R.w || y >= R.h ? -1 : OFF[r] + y * R.w + x; };
  C.at = function (c) { for (var i = KEYS.length - 1; i >= 0; i--) if (c >= OFF[KEYS[i]]) { var R = D.room[KEYS[i]], k = c - OFF[KEYS[i]]; return [KEYS[i], R.x + k % R.w, R.y + (k / R.w | 0)]; } };
  var ON = new Uint8Array(TOT), K = new Uint8Array(TOT), B = new Int16Array(TOT), O = new Array(TOT), E = {}, built = "", posts = null, WD = {}; C.wood.forEach(function (w) { WD[C.cell(w.r, w.x, w.y)] = w.b; });
  C.kindAt = function (r, x, y) { var c = C.cell(r, x, y); return c < 0 ? 1 : K[c]; };
  C.objAt = function (r, x, y) { var c = C.cell(r, x, y); return c < 0 ? null : O[c]; };
  // いまの印から，マスの性質と じゃま物を並べる（変わったときだけ）
  C.grid = function () {
    var s = "", a; if (!C.S) return; for (a = 0x62C2; a < 0x6345; a++) s += String.fromCharCode(m(a)); for (a = 0; a < 157; a++) { var w0 = floor(a); s += w0[0] ? "1" + (w0[2] === undefined ? "" : w0[2] + "." + w0[3]) : "0"; } s += [m(0x614C), m(0x65B7), m(0x6149), m(0x6107) & 0x20, m(0x65D3), m(0x65D4), m(0x6118), m(0x6117), m(0x6114), m(0x65B8), m(0x65D7), m(0x614D)].join(",");
    if (s === built) return; built = s; C.gver = (C.gver || 0) + 1;
    KEYS.forEach(function (r) { var R = D.room[r], o = OFF[r], i; for (i = 0; i < R.cc.length; i++) { var d = R.d[R.cc[i]], on = d[2] !== undefined && C.bit(d[2]); K[o + i] = on ? d[4] : d[1]; ON[o + i] = d[4]; B[o + i] = d[2] === undefined ? -1 : on ? -2 : d[2]; O[o + i] = null; } });
    KEYS.forEach(function (r) { var R = D.room[r]; R.o.forEach(function (e) { if (!e[0] || !(STOP[e[0]] || SOLID[e[0]] || e[0] === "statue") || !C.there(R, e)) return; var c = C.cell(r, e[1], e[2]); if (c >= 0) O[c] = e; }); });
    for (a = 0; a < 157; a++) { var wf = floor(a), v = wf[0], f = D.floor[a]; if (v && v < 128) { var c = C.cell(f[0], wf[2] === undefined ? f[1] : wf[2], wf[2] === undefined ? f[2] : wf[3]); if (c >= 0) O[c] = ["item", f[1], f[2], v & 127]; } }
    E = {}; KEYS.forEach(function (r) { D.room[r].e.forEach(function (e) { var c = C.cell(r, e[0], e[1]); if (c < 0 || !D.room[e[2]]) return; var R = D.room[r], d = R.d[R.cc[c - OFF[r]]]; if (K[c] === 0x10 || K[c] === 0x0C || K[c] === 0x0E || (K[c] in LOCK && d[4] === 0x10) || (d[4] === 0x0C)) E[c] = C.cell(e[2], e[3], e[4]); }); });
    if (!posts) { posts = {}; for (c = 0; c < TOT; c++) if (K[c] === 0x0D) { var p = C.at(c), R = D.room[p[0]]; for (var q = 0; q < 4; q++) { var dx = [1, -1, 0, 0][q], dy = [0, 0, 1, -1][q]; for (var n = 2; n < 7; n++) { var t = C.cell(p[0], p[1] - dx * n, p[2] - dy * n); if (t < 0) break; if (K[t] !== 1 && K[t] !== 0x0D && K[t] !== 0x16) { var land = C.cell(p[0], p[1] + dx, p[2] + dy), near = C.cell(p[0], p[1] - dx, p[2] - dy); if (near >= 0 && K[near] === 1 && land >= 0) (posts[t] = posts[t] || []).push([c, n, dx, dy]); break; } } } } }
  };
  // いまの部屋で 動く・押せる物（像・老人・ボート・トロッコ）は，表の場所でなく いまの場所をメモリから読む → [[種類, x, y]…]
  var LIVE = { 0x1F: "statueb", 0x2C: "cart", 0x2D: "boat", 0x2E: "yama", 0x51: "statueb", 0x53: "statue53", 0x61: "statue", 0x62: "statue2" };
  C.LIVE = LIVE; C.liveIn = function (r) { var md = z(0x51); return z(0x50) === 1 && z(0x4B) === r && (md === 2 || md === 4 || md === 0x0B); };
  C.liveObjs = function () { var o = [], k, t; for (k = 6; k < 27; k++) { t = ob(0x41B + k); if (ob(0x400 + k) && ob(0x436 + k) & 8 && LIVE[t]) o.push([t, (ob(0x451 + k) << 8 | ob(0x46C + k)) / 16, (ob(0x4A2 + k) << 8 | ob(0x4BD + k)) / 16]); } return o; };
  // ボートのいる所（湖にいる間は メモリから．ほかの部屋にいる時は 最後に見た所，なければ はじめの所）
  var boats = [[9, 21], [11, 21]];
  C.boats = function () { if (C.walking() && z(0x4B) === 0x10) { var o = []; for (var k = 6; k < 27; k++) if (ob(0x400 + k) && ob(0x41B + k) === 0x2D) o.push([(ob(0x451 + k) << 8 | ob(0x46C + k)) >> 4, (ob(0x4A2 + k) << 8 | ob(0x4BD + k)) >> 4]); if (o.length) boats = o; } return boats; };
  C.flow = function (r) { return !(r === 0x23 && m(0x65D3) || r === 0x24 && m(0x65D4)); };      // 流れが 止まっていないか
  C.objOf = function (r, t) { return D.room[r].o.filter(function (e) { return e[3] === t; })[0] || null; };
  C.exitOf = function (c) { return E[c]; };
  C.walkable = function (c) { var k = K[c]; return k !== 1 && k !== 4 && k !== 0x0D && k !== 0x16 && !(k in LOCK) && k !== 0x0E; };
  /* いまの人から goal(マスの番号) が真になる所まで．opt＝{who: 人, from: [部屋,x,y], free: どこでも通れることにする}
     → {path: [マス…], cost, need: [{ids, c, why}…]}．need＝途中で使う物（持っていなくても道は出す） */
  C.route = function (from, goal, team, opt) {
    opt = opt || {}; C.grid(); var s = C.cell(from[0], from[1], from[2]); if (s < 0) return null; var L = 10, dist = new Int32Array(TOT * L).fill(1 << 29), prev = new Int32Array(TOT * L).fill(-1), why = {}, BK = [], cur = 0, mine = {}, others = {};
    (team || []).forEach(function (i) { C.who(i).slot.forEach(function (v) { mine[v] = 1; }); }); for (var i = 0; i < 5; i++) C.who(i).slot.forEach(function (v) { others[v] = 1; });
    var crowd = {}; for (i = 0; i < 5; i++) if ((team || []).indexOf(i) < 0) { var q0 = C.who(i).pos, z0 = C.cell(q0[0], q0[1], q0[2]); if (z0 >= 0) crowd[z0] = 1; }
    var BT = {}; C.boats().forEach(function (b) { BT[C.cell(0x10, b[0], b[1])] = 1; });
    var EQ = team && team.length ? C.who(team[0]).eq : 0, PICK = mine[20], BOOT = mine[17], GLOV = mine[41], size = (team || []).length, woods = mine[11] || mine[12];
    var cr = z(0x4B), LV = null; if (C.liveIn(cr)) { LV = {}; C.liveObjs().forEach(function (v) { if (v[0] !== 0x2D) LV[C.cell(cr, v[1] | 0, v[2] | 0)] = v[0]; }); }
    var DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
    function roomy(r, x, y) { var c = C.cell(r, x, y), o; if (c < 0) return false; var k = K[c]; if (k === 1 || k === 3 || k === 4 || k === 7 || k === 0x0D || k === 0x16 || k === 0x10 || k in LOCK || k === 0x0E || crowd[c]) return false; o = O[c]; if (LV && r === cr) { if (LV[c] !== undefined) return false; if (o && LIVE[o[3]] && o[0] !== "item") o = null; } return !o; }      // 像を 押しこめるマスか
    function pass(r, x, y) { var c = C.cell(r, x, y), k = K[c]; return c >= 0 && k !== 1 && k !== 4 && k !== 0x0D; }
    function LOGC(c) { return B[c] >= 411 && B[c] < 416; }
    function push(c, d, p, w) { if (d < dist[c]) { dist[c] = d; prev[c] = p; if (w) why[c] = w; else delete why[c]; (BK[d] = BK[d] || []).push(c); } }
    function tool(ids) { return ids.some(function (v) { return mine[v]; }) ? 3 : opt.strict ? -1 : ids.some(function (v) { return others[v]; }) ? 70 : 260; }
    if (K[s] !== 0x0B || opt.lev !== 1) push(s * L + (K[s] === 7 && !(BOOT && EQ === 17) ? Math.max(2, Math.min(5, 5 - m(0x65A2))) : 0), 0, -1);      // ねばねばの上にいる時は，もう歩いた分から数える（$65A2＝のこり）
    if (K[s] === 0x0B && opt.lev !== 0) push(s * L + 1, 0, -1); var best = -1;
    while (cur < BK.length && best < 0) {
      var q = BK[cur]; if (!q || !q.length) { cur++; continue; } var u = q.pop(); if (dist[u] !== cur) continue; var c = u / L | 0, lev = u % L, ck = K[c]; if (goal(c) && (c !== s || opt.here)) { best = u; break; }
      var R = C.at(c), W = D.room[R[0]].w, x = R[1], y = R[2], k;
      var fl = ck === 0x1A && C.flow(R[0]);      // 流れの中：1歩ごとに かならず 右へ1マス．上下を押すと ななめ．ななめ先が 壁なら まっすぐ 上下（実測）
      for (k = 0; k < (fl ? 3 : 4); k++) {
        var ny = y + (fl ? [0, 1, -1][k] : DY[k]), nx = x + (fl ? (k && !pass(R[0], x + 1, ny) ? 0 : 1) : DX[k]), n = C.cell(R[0], nx, ny), vert = !fl && k > 1; if (n < 0) continue; if (fl && k && !pass(R[0], x, ny)) continue; var pd = -1; var nk = K[n], cost = 1, w = null, o = O[n], t;
        if (ck === 9 && !vert && nk !== 9 && nk !== 0x10) continue; if (ck === 0x0A && vert && nk !== 0x0A) continue; if (nk === 9 && !vert && ck !== 9) continue; if (nk === 0x0A && vert && ck !== 0x0A) continue;
        if (B[n] >= 416 && B[n] < 448 && nk === 1) { t = tool([11, 12]); if (t < 0) continue; cost += t; w = { ids: [12, 11], c: n, why: "gap" }; }
        else if (R[0] === 0x19 && nk === 1 && B[n] >= 0 && ON[n] !== 1) { nk = ON[n]; if (ck !== 1) { cost = 20; w = { ids: [], c: n, why: "echo" }; } }      // 闇の底：立ちふさがる霊を たおすと ひらく所
        else if (nk === 1 || nk === 4 || nk === 0x0D) continue;
        else if (nk === 0x16) { if (B[n] >= 411 && B[n] < 416) { t = tool([21]); if (t < 0) continue; cost += t; w = { ids: [21], c: n, why: "log" }; } else if ((ck === 0x16 && !LOGC(c) || ck === 0x0F && BT[n]) && !opt.noboat) { cost = ck === 0x0F ? 8 : 1; if (ck === 0x0F) { w = { ids: [], c: n, why: "boat", n: size }; if (size > 2) cost += 400; } } else continue; }
        else if (nk === 0x0E) { if (!m(0x6149)) { t = tool([39]); if (t < 0) continue; cost += t; w = { ids: [39], c: n, why: "ladder" }; } }
        else if (nk in LOCK) { t = tool(LOCK[nk]); if (t < 0) continue; cost += t; w = { ids: LOCK[nk], c: n, why: nk === 0x14 ? "mirror" : nk === 8 ? "rock" : "door" }; }
        if (ck === 0x16 && !LOGC(c) && nk !== 0x16 && nk !== 0x0F) continue;
        if (nk === 3) cost = GLOV ? 2 : 6; else if (nk === 7) cost = BOOT ? 1 : 2; else if (nk === 0x18) { cost = PICK ? 2 : 30; } else if (nk === 0x1A) cost = C.flow(R[0]) ? 3 : 1; else if (nk === 0x19) cost = 14;
        if (nk === 0x1A && ck !== 0x1A && C.flow(R[0])) { if (size > 1) cost += 60; w = w || { ids: [], c: n, why: "flow" }; }
        var wear = nk === 3 && GLOV ? 41 : nk === 7 && BOOT ? 17 : nk === 0x18 ? 20 : 0;      // 身につける物（組に持っている人がいても，つかうまでは きかない）
        if (wear && EQ !== wear && ck !== nk && !w) w = { ids: [wear], c: n, why: wear === 20 && !PICK ? "slide" : "wear" };
        if (WD[n] && nk !== 1) { t = m(0x654A + WD[n] - 416); if (t < Math.max(1, size)) { cost += 60; w = { ids: [], c: n, why: "weak", n: t }; } }
        if (crowd[n] && !goal(n)) cost += 40;
        if (LV && R[0] === cr) { if (o && LIVE[o[3]] && o[0] !== "item") o = null; t = LV[n]; if (t === 0x61 || t === 0x62) o = C.objOf(cr, t); else if (t === 0x2C) { if (!goal(n)) continue; } else if (t === 0x2E || t === 0x51 || t === 0x53 || t === 0x1F) { if (goal(n)) { push(n * L, cur + cost, u, w); continue; } if (opt.strict) continue; cost += 400; w = w || { ids: [], c: n, why: "event" }; } }
        if (o && !w) {
          if (o[0] === "item") { if (!goal(n)) cost += 2; if (!opt.items) { if (!goal(n)) continue; } }
          else if (STOP[o[0]]) { var ids = STOP[o[0]]; if (o[0] === "shade" && R[0] === 0x2A) ids = [-1]; if (ids[0] < 0) { if (opt.strict) continue; cost += 400; w = { ids: [], c: n, why: "event", o: o }; } else { t = tool(ids); if (t < 0) continue; cost += t; w = { ids: ids, c: n, why: o[0] }; } }
          else if (o[0] === "statue") { if (o[4] === 2 && !m(0x614D)) { if (opt.strict) continue; cost += 400; w = { ids: [], c: n, why: "event", o: o }; } else if (o[4] === 3 && !C.flag(43)) { if (opt.strict) continue; cost += 400; w = { ids: [], c: n, why: "event", o: o }; } else { if (!roomy(R[0], nx + DX[k], ny + DY[k])) continue; pd = k; cost += 4; w = { ids: [], c: n, why: "push" }; } }
          else if (!goal(n)) continue;
        }
        if (pd < 0 && lev >= 6 && lev - 6 === k) { if (!roomy(R[0], nx + DX[k], ny + DY[k])) continue; pd = k; cost += 2; }      // 押している像が 前にある
        // 橋：上の段（性質 2 から来た人）と 下の段
        var nl = 0; if (nk === 0x0B) nl = ck === 0x0B ? (lev > 5 ? 0 : lev) : ck === 2 || ck === 9 || ck === 0x0A ? 1 : 0; if (nk === 7 && !BOOT) { t = ck === 7 && lev > 1 && lev < 6 ? lev - 1 : 0; if (t >= 4) { cost += 200; w = w || { ids: [], c: n, why: "sticky" }; nl = 2; } else nl = t + 2; }
        if (pd >= 0) nl = 6 + pd;
        if (ck === 0x0B && nk !== 0x0B) { if (lev === 1 && (nk === 0 || nk === 0x0F)) continue; if (!lev && nk === 2) continue; }
        if (E[n] !== undefined && (nk === 0x10 || nk === 0x0C || nk === 0x0E || nk in LOCK)) { if (goal(n)) push(n * L + nl, cur + cost, u, w); else push(E[n] * L, cur + cost + 1, u, w || { ids: [], c: n, why: "exit" }); continue; }
        push(n * L + nl, cur + cost, u, w);
      }
      (posts && posts[c] || []).forEach(function (p) { if (K[p[0]] !== 0x0D) return; var h = C.at(p[0]), t = tool(p[1] > 4 ? [18] : [13, 18]), land = C.cell(h[0], h[1] - p[2], h[2] - p[3]); if (t < 0) return; [C.cell(h[0], h[1] + p[2], h[2] + p[3]), land].forEach(function (g) { if (g >= 0 && K[g] !== 1 && K[g] !== 0x0D && K[g] !== 0x16) push(g * L, cur + 4 + t, u, { ids: p[1] > 4 ? [18] : [13, 18], c: p[0], why: "post" }); }); });
    }
    if (best < 0) return null; var path = [], need = []; for (u = best; u >= 0; u = prev[u]) { path.push(u / L | 0); if (why[u] && why[u].why !== "exit") { var wy = Object.assign({}, why[u]); wy.at = path.length - 1; need.push(wy); } } path.reverse(); need.reverse(); need.forEach(function (n) { n.at = path.length - 1 - n.at; }); if (need.some(function (n) { return n.why === "push"; })) plan();
    // 像のある部屋：おした後の像の場所まで考えて 道を引きなおす（通れなければ stuck．部屋に入りなおすと 像は もどる）
    function plan() {
      for (var n = 0; n < need.length; n++) if (need[n].why === "push") {
        var i0 = need[n].at, i1 = i0, r = C.at(path[i0])[0], adj = function (a, b) { var p = C.at(a), q = C.at(b); return p[0] === q[0] && Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) === 1; };
        while (i0 > 0 && adj(path[i0 - 1], path[i0])) i0--; while (i1 < path.length - 1 && adj(path[i1], path[i1 + 1])) i1++;
        var st = []; if (LV && r === cr) Object.keys(LV).forEach(function (c) { if (LV[c] === 0x61) st.push(+c); }); else D.room[r].o.forEach(function (e) { if (e[0] === "statue") st.push(C.cell(r, e[1], e[2])); });
        var p = solve(r, path[i0], path[i1], st), m = i1 - i0 + 1; if (!p) { need[n].why = "stuck"; return; }
        var np = path.slice(0, i0).concat(p, path.slice(i1 + 1)), gone = p.length - m; need = need.filter(function (q, j) { return q.at < i0 || q.at > i1 || j === n || q.why !== "push"; }); need.forEach(function (q) { if (q.at > i1) q.at += gone; else if (q.at >= i0) { var j = p.indexOf(q.c); q.at = j >= 0 ? i0 + j : q.at; if (q.why === "push") { j = p.findIndex(function (c) { return st.indexOf(c) >= 0; }); q.at = i0 + Math.max(0, j); q.c = p[Math.max(0, j)]; } } }); path = np; n = need.findIndex(function (q) { return q.why === "push" && q.at >= i0; }); if (n < 0) return; while (n + 1 < need.length && need[n + 1].at < i0 + p.length) n++;
      }
    }
    function solve(r, from, to, st) {
      var q = [[from, st.slice().sort(), -1]], seen = {}, h; seen[from + "|" + q[0][1]] = 1;
      for (h = 0; h < q.length && h < 40000; h++) {
        var u = q[h], p = C.at(u[0]), k; if (u[0] === to) { var o = []; for (k = h; k >= 0; k = q[k][2]) o.push(q[k][0]); return o.reverse(); }
        for (k = 0; k < 4; k++) { var c = C.cell(r, p[1] + DX[k], p[2] + DY[k]), s2 = u[1], i; if (c < 0) continue; i = s2.indexOf(c); if (i >= 0) { var b = C.cell(r, p[1] + 2 * DX[k], p[2] + 2 * DY[k]); if (b < 0 || s2.indexOf(b) >= 0 || !open(b, true)) continue; s2 = s2.slice(); s2[i] = b; s2.sort(); } else if (c !== to && !open(c)) continue; var key = c + "|" + s2; if (!seen[key]) { seen[key] = 1; q.push([c, s2, h]); } }
      } return null;
    }
    function open(c, push) { var k = K[c], o = O[c]; return !(k === 1 || k === 4 || k === 0x0D || k === 0x16 || k in LOCK || k === 0x0E || push && (k === 0x10 || k === 3 || k === 7)) && !(crowd[c] && push) && !(o && o[0] !== "statue"); } return { path: path, cost: cur, need: need };
  };
  C.near = function (r, x, y) { var t = C.cell(r, x, y), s = {}; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var c = C.cell(r, x + d[0], y + d[1]); if (c >= 0) s[c] = 1; }); return function (c) { return s[c] === 1 && C.walkable(c) && !C.O(c); }; };
  C.O = function (c) { return O[c]; };
  C.onto = function (r, x, y) { var t = C.cell(r, x, y); return function (c) { return c === t; }; };
  C.inRoom = function (r) { var a = OFF[r], b = a + D.room[r].w * D.room[r].h; return function (c) { return c >= a && c < b; }; };
  // ---------------- 戦い ----------------
  var GH = function (e) { return D.foe[e][6]; };
  // 0〜255 のくじを 0〜n−1 にする，ゲームのやり方（n 以上なら余り）
  function roll(n) { var p = new Array(n).fill(0), i; if (!n) return [1]; for (i = 0; i < 256; i++) p[i < n ? i : i % n] += 1 / 256; return p; }
  C.atk = function (a, ghost) { var w = a.slot[3] - 0x34; return w < 0 || w > 19 ? 0 : D.wp[ghost ? 1 : 0][w]; };
  // ふつうの攻撃・道具・いのり の傷．[最小, 最大, 平均, 全部の確率]
  function dmg(base, rnd, e, w) { var p = roll(rnd), df = D.foe[e][2], lo = 1e9, hi = 0, av = 0, o = []; p.forEach(function (q, i) { if (!q) return; var d = Math.max(0, base + i + w - df) + 1; o.push([d, q]); lo = Math.min(lo, d); hi = Math.max(hi, d); av += d * q; }); return { lo: lo, hi: hi, av: av, p: o }; }
  C.hit = function (a, e) { return dmg(D.lv[1][a.lv - 1], D.lv[0][a.lv - 1], e, C.atk(a, GH(e))); };
  C.useful = function (id, e) { var t = D.tool[id]; return t && (t[2] || t[0].indexOf(e) >= 0) ? t[1] : 0; };
  C.toolHit = function (a, id, e) { var v = C.useful(id, e); if (!v) return 0; return Math.max(0, v + C.atk(a, GH(e)) - D.foe[e][2]) + 1; };
  // いのり：バーの長さ s（0〜127）→ 使う こころのちから と 傷
  C.pray = function (a, s, e) { var q = D.pray[0][a.lv - 1] >> 3, use = (D.pray[1][a.lv - 1] * s >> 7) + 1, pw = q * s >> 8; return { use: use, d: e === undefined ? 0 : Math.max(0, pw + C.atk(a, GH(e)) - D.foe[e][2]) + 1, pw: pw }; };
  C.prayMax = function (a, e) { var s, b = null; for (s = 127; s >= 0; s--) { b = C.pray(a, s, e); if (b.use <= a.mp) return b; } return null; };
  // 受ける傷
  C.take = function (a, e) { var f = D.foe[e], p = roll(f[5]), q = roll(D.def[1][a.i]), lo = 1e9, hi = 0, av = 0, o = {}; p.forEach(function (x, i) { q.forEach(function (y, j) { if (!x || !y) return; var d = Math.max(0, f[4] + i - D.def[0][a.i] - j) + 1; o[d] = (o[d] || 0) + x * y; lo = Math.min(lo, d); hi = Math.max(hi, d); av += d * x * y; }); }); return { lo: lo, hi: hi, av: av, p: o }; };
  C.acts = function (e) { var L = D.foe[e][7], n = L.length, o = {}; L.forEach(function (v) { var k = v[0] === 0 || v[0] === 8 ? 0 : v[0]; o[k] = (o[k] || 0) + (1 - D.miss[Math.min(6, v[1])]) / n; }); return o; };      // 種類 → 1回の番で起きる割合
  C.foe = function () { var e = m(0x624E), h = m(0x6250) << 8 | m(0x6252); if (e > 30) return null; var n = Math.min(5, ob(0x62A) || 0), L = [], i; n = Math.min(5, m(0x622A)); for (i = 0; i < n; i++) L.push(m(0x622B + 1 + i)); return { e: e, hp: m(0x6250) >= 128 ? 0 : h + 1, mx: D.foe[e][1], who: L.filter(function (v) { return v < 5; }), t: D.foe[e] }; };
  // このまま全員が武器で攻めつづけたら：倒しきるまでに，だれかが倒れる割合（くじを引いて数える．毎回同じくじ）
  C.forecast = function (F, plan) {
    var n = (plan && plan.n) || 1500, k, seed = 12345, fall = {}, turns = 0, any = 0, lose = 0, R = function () { seed = seed + 0x6D2B79F5 | 0; var q = Math.imul(seed ^ seed >>> 15, 1 | seed); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }, A = F.who.map(function (i) { var a = C.who(i), h = C.hit(a, F.e), t = C.take(a, F.e); return { i: i, hp: a.hp, h: h.p, t: Object.keys(t.p).map(function (d) { return [+d, t.p[d]]; }), st: a.st }; }), L = D.foe[F.e][7], pick = function (p) { var r = R(), i; for (i = 0; i < p.length; i++) if ((r -= p[i][1]) <= 0) return p[i][0]; return p[p.length - 1][0]; };
    if (!A.length) return null;
    for (k = 0; k < n; k++) {
      var hp = F.hp, P = A.map(function (a) { return { i: a.i, hp: a.hp, a: a, st: a.st }; }), t = 0, dead = 0;
      while (hp > 0 && P.length && t < 60) { t++; for (var i = 0; i < P.length && hp > 0; i++) hp -= pick(P[i].a.h); if (hp <= 0) break; var g = P[Math.floor(R() * P.length)], v = L[Math.floor(R() * L.length)]; if (R() < D.miss[Math.min(6, v[1])]) continue; if (v[0] >= 6 && v[0] !== 8) { P.splice(P.indexOf(g), 1); continue; } if (v[0] > 0 && v[0] < 6 && g.st < v[0]) { g.st = v[0]; continue; }      /* もう同じか重い状態の人には，ふつうの攻撃になる（E:ADF0） */ g.hp -= pick(g.a.t); if (g.hp <= 0) { dead++; fall[g.i] = (fall[g.i] || 0) + 1; P.splice(P.indexOf(g), 1); } }
      turns += t; if (dead) any++; if (hp > 0) lose++;
    }
    for (k in fall) fall[k] /= n; return { any: any / n, fall: fall, turns: turns / n, lose: lose / n };
  };
  C.zone = function (r, x, y) { var q = D.room[r] && D.room[r].z; if (!q) return null; var v = q[1][(q[0] === 1 ? x : y) >> 4]; return v ? D.zl[v] : null; };
  return C;
})();
