/* MOTHER2：遊んでいるゲームのメモリと ROM から，字，仲間の姿，町の地図・まわりの地図，プレゼントの場所，敵の姿と数字，PSI の表を読む（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.item(番号)，LV.enemy，LV.psiName(組)  … 名前　LV.man(仲間, 向き) … 仲間の姿　LV.pic(敵) … 敵の姿
 *   LV.area   … まわりの地図 {c, x0, y0（世界の点）, z（1点＝世界の何点か）}　LV.town … 町の地図 {n, c, x, y, icons}
 *   LV.party，LV.foes，LV.gifts，LV.sw(旗)，LV.psi[] */
window.LV = (function () {
  "use strict";
  var L = { ready: false, area: null, town: null, party: [], foes: [], gifts: [], psi: [], money: 0, bank: 0 }, R = {}, age = 0, busy = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  function u32(b, o) { return (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0; }
  var ROMS = { item: [0xD57000, 0x17E0], foe: [0xD5A440, 0x457B], npc: [0xCF89C1, 0x6930], put: [0xCF6223, 0x279E], psi: [0xD59A06, 0x330], pname: [0xD59D30, 0xAA], exp: [0xD59E00, 0x640], act: [0xD58B1E, 0x2F0], sprp: [0xEF6541, 0x740], batp: [0xCE62EE, 0x226], batc: [0xCE6514, 0x400], owc: [0xC30000, 0x100], sec: [0xD7A800, 0xA00], tab: [0xEF621D, 0x160], tsec: [0xEFA022, 0x1E00], icon: [0xE1E1B6, 0xE0], tmap: [0xE030E5, 24] };
  var CH = [0xD60000, 0xD62800, 0xD65000, 0xD68000, 0xD6A800, 0xD6D000, 0xD70000, 0xD72800, 0xD75000, 0xD78000], romBusy = false;
  L.init = function () {
    if (romBusy || L.ready) return; romBusy = true; var ks = Object.keys(ROMS);
    VR.many(ks.map(function (k) { return ROMS[k]; }), function (a) { romBusy = false; if (!a) return; ks.forEach(function (k, i) { R[k] = a[i]; }); tables(); L.ready = true; VR.many(CH.map(function (c) { return [c, 0x2800]; }), function (b) { if (b) R.tiles = b; }); });
  };
  // ---- 圧縮をほどく ----
  var REV = new Uint8Array(256); (function () { for (var i = 0; i < 256; i++) { var r = 0; for (var k = 0; k < 8; k++) if (i >> k & 1) r |= 128 >> k; REV[i] = r; } })();
  function unpack(b, max) {
    var o = new Uint8Array(max), n = 0, p = 0; while (p < b.length && n < max) { var c = b[p]; if (c === 255) break; var k = c >> 5, l = c & 31, i, q; if (k === 7) { k = c >> 2 & 7; l = (c & 3) << 8 | b[++p]; } l++; p++;
      if (k === 0) { for (i = 0; i < l; i++) o[n++] = b[p++]; } else if (k === 1) { for (i = 0; i < l; i++) o[n++] = b[p]; p++; } else if (k === 2) { for (i = 0; i < l; i++) { o[n++] = b[p]; o[n++] = b[p + 1]; } p += 2; } else if (k === 3) { for (i = 0; i < l; i++) o[n++] = b[p] + i; p++; } else { q = b[p] << 8 | b[p + 1]; p += 2; for (i = 0; i < l; i++) { var v = o[k === 6 ? q - i : q + i]; o[n++] = k === 5 ? REV[v] : v; } } }
    return o.subarray(0, n);
  }
  // ---- 字 ----
  var MOJI = " !\"#$ー&'!?αβγΣΩ/0123456789()「」♪○•ABCDEFGHIJKLMNOPQRSTUVWXYZ:・…^.あぁかがさざただなはばぱまやゃらいぃきぎしじちぢにひびぴみわっりうぅくぐすずつづぬふぶぷむゆゅるえぇけげせぜてでねへべぺめんをれおぉこごそぞとどのほぼぽもよょろアァカガサザタダナハバパマヤャライィキギシジチヂニヒビピミワッリウゥクグスズツヅヌフブプムユュルエェケゲセゼテデネヘベペメンヲレオォコゴソゾトドノホボポモヨョロ";
  function str(b, o, n) { var s = "", i; for (i = 0; i < n && b[o + i]; i++) s += MOJI[b[o + i] - 32] || ""; return s; }
  var memo = {}; function me(k, f) { return k in memo ? memo[k] : (memo[k] = f()); }
  L.item = function (n) { return L.ready && n > 0 && n < 254 ? me("i" + n, function () { return str(R.item, n * 24, 10); }) : ""; };
  L.kind = function (n) { return R.item[n * 24 + 10]; };
  L.enemy = function (n) { return L.ready && n < 231 ? me("e" + n, function () { return str(R.foe, n * 77, 10); }) : ""; };
  L.psiName = function (g) { return L.ready ? me("p" + g, function () { return str(R.pname, (g - 1) * 10, 10); }) : ""; };
  // ---- 表 ----
  function tables() {
    var i, j, pos = {}; for (i = 0; i < 1280; i++) { var p = u16(R.put, i * 2) - 0x6223; if (p < 0xA00 || p > R.put.length - 2) continue; var n = u16(R.put, p); for (j = 0; j < n; j++) { var o = p + 2 + j * 4; pos[u16(R.put, o)] = [(i & 31) * 256 + R.put[o + 3], (i >> 5) * 256 + R.put[o + 2]]; } }
    L.gifts = []; for (i = 0; i < 1584; i++) { var q = i * 17; if (R.npc[q] === 2 && pos[i]) L.gifts.push({ x: pos[i][0], y: pos[i][1], spr: u16(R.npc, q + 1), f: u16(R.npc, q + 6), it: u16(R.npc, q + 13) }); }
    L.psi = []; for (i = 1; i < 53; i++) { var e = i * 15; L.psi.push({ g: R.psi[e], lv: R.psi[e + 1], need: [R.psi[e + 6], R.psi[e + 7], 0, R.psi[e + 8]], pp: R.act[u16(R.psi, e + 4) * 12 + 3] }); }
  }
  L.toNext = function (c, lv, xp) { return lv > 98 ? 0 : Math.max(0, u32(R.exp, ((c - 1) * 100 + lv + 1) * 4) - xp); };
  L.expSpan = function (c, lv) { return u32(R.exp, ((c - 1) * 100 + lv + 1) * 4) - u32(R.exp, ((c - 1) * 100 + lv) * 4); };
  L.sw = function (n) { return !!(L.flags && L.flags[n - 1 >> 3] >> (n - 1 & 7) & 1); };
  // ---- 仲間・もの・敵の姿 ----
  var men = {};
  L.man = function (n, dir, fr) {
    if (!L.ready) return null; var k = n + ":" + dir + ":" + (fr || 0); if (men[k]) return men[k]; if (men[k] === 0) return null; men[k] = 0;
    DS.read(0xC00000 | u32(R.sprp, n * 4) & 0x3FFFFF, 41, function (h) { if (!h) { delete men[k]; return; } var H = h[0], W = h[1] >> 4, at = u16(h, 9 + (dir * 2 + (fr || 0)) * 2), flip = at & 1; DS.read(h[8] << 16 | at & 0xFFFE, H * W * 32, function (d) { if (!d) { delete men[k]; return; } var p = VR.pic(W * 8, H * 8), pal = VR.rgb(R.owc.subarray((h[3] >> 1 & 7) * 32, (h[3] >> 1 & 7) * 32 + 32)), i; for (i = 0; i < H * W; i++) VR.sfc(p, d, 0, i | (flip ? 0x4000 : 0), 4, pal, (flip ? W - 1 - i % W : i % W) * 8, (i / W | 0) * 8); men[k] = p.done(); }); }); return null;
  };
  var pics = {}, want = 0, SZ = { 1: [4, 4], 2: [8, 4], 3: [4, 8], 4: [8, 8], 5: [16, 8], 6: [16, 16] };
  L.pic = function (id) {
    if (!L.ready || id > 230) return null; if (pics[id] !== undefined) return pics[id] || null; var s = u16(R.foe, id * 77 + 11); if (!s) return (pics[id] = 0) || null; if (want > 1) return null; pics[id] = 0; want++; var o = (s - 1) * 5, z = SZ[R.batp[o + 4]] || [4, 4], pn = R.foe[id * 77 + 36];
    DS.read(0xC00000 | u32(R.batp, o) & 0x3FFFFF, 0xF00, function (b) { want--; if (!b) { delete pics[id]; return; } var g = unpack(b, 8192), p = VR.pic(z[0] * 8, z[1] * 8), pal = VR.rgb(R.batc.subarray(pn * 32, pn * 32 + 32)), i, x0 = 999, y0 = 999, x1 = 0, y1 = 0; for (i = 0; i < z[0] * z[1] && i * 32 < g.length; i++) { var B = i >> 4, bw = z[0] >> 2; VR.sfc(p, g, 0, i, 4, pal, ((B % bw) * 4 + (i & 3)) * 8, ((B / bw | 0) * 4 + (i >> 2 & 3)) * 8); }
      for (i = 0; i < p.px.length; i++) if (p.px[i]) { var x = i % p.w, y = i / p.w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } if (x1 <= x0) return; var c = p.done(), q = document.createElement("canvas"); q.width = x1 - x0; q.height = y1 - y0; q.getContext("2d").drawImage(c, -x0, -y0); pics[id] = q; }); return null;
  };
  L.foe = function (id) { var o = id * 77, e = R.foe; return { hp: u16(e, o + 16), xp: u32(e, o + 20), money: u16(e, o + 24), lv: e[o + 37], w: [e[o + 46], e[o + 47], e[o + 48], e[o + 49], e[o + 50]], rate: e[o + 70], drop: e[o + 71], boss: e[o + 69] }; };
  // ---- まわりの地図：ROM のマス（32 点）を組み立てる．1 点＝世界の 2 点に縮める ----
  var sets = {}, small = {};
  function tset(t, cb) { if (sets[t]) { if (sets[t].g) cb(); return; } sets[t] = { wait: 1 }; var n = u16(R.tab, t * 2); VR.many([[0xC00000 | u32(R.tab, 64 + n * 4) & 0x3FFFFF, 0x3400], [0xC00000 | u32(R.tab, 144 + n * 4) & 0x3FFFFF, 0x4400], [0xC00000 | u32(R.tab, 224 + t * 4) & 0x3FFFFF, 1536]], function (a) { if (!a) { delete sets[t]; return; } sets[t] = { g: unpack(a[0], 0x7100), m: unpack(a[1], 0x8000), c: a[2] }; cb(); }); }
  function block(X, Y) { var o = (Y >> 3) << 8 | X; return R.tiles[Y & 7][o] | (R.tiles[Y & 4 ? 9 : 8][o] >> (Y & 3) * 2 & 3) << 8; }
  // ゲームと同じく，いまの場所と違う絵の組の区画は黒くする（となりの別の部屋を見せない）
  L.setAt = function (x, y) { return R.sec[(y >> 7) * 32 + (x >> 8)] >> 3; };
  function mini(s, b) {      // 32×32 のマスを 16×16 に
    var k = s << 10 | b; if (small[k]) return small[k]; var T = sets[s >> 3], p = { w: 32, h: 32, px: new Uint32Array(1024) }, pal = new Uint32Array(128), i, o = new Uint32Array(256); pal.set(VR.rgb(T.c.subarray((s & 7) * 192, (s & 7) * 192 + 192)), 32);
    for (i = 0; i < 16; i++) { var e = u16(T.m, b * 32 + i * 2), t = (e & 1023) * 32; if (t + 32 <= T.g.length) VR.sfc(p, T.g.subarray(t, t + 32), 0, e & 0xFC00, 4, pal, (i & 3) * 8, (i >> 2) * 8); }
    for (i = 0; i < 256; i++) { var x = (i & 15) * 2, y = (i >> 4) * 2, r = 0, g = 0, u = 0; [0, 1, 32, 33].forEach(function (d) { var c = p.px[y * 32 + x + d]; r += c & 255; g += c >> 8 & 255; u += c >> 16 & 255; }); o[i] = (0xFF000000 | (u >> 2) << 16 | (g >> 2) << 8 | r >> 2) >>> 0; }
    return (small[k] = o);
  }
  var BW = 56, BH = 40, job = null;
  function area(px, py) {      // 何コマかに分けて描く（1回で全部描くと止まって見えるため）
    if (!R.tiles) return; if (!job) { var me0 = L.setAt(px, py), bx = Math.max(0, Math.min(256 - BW, (px >> 5) - BW / 2)), by = Math.max(0, Math.min(320 - BH, (py >> 5) - BH / 2)); job = { set: me0, bx: bx, by: by, need: [me0], y: 0, p: VR.pic(BW * 16, BH * 16) }; job.need.forEach(function (t) { tset(t, function () {}); }); }
    if (!job.need.every(function (t) { return sets[t] && sets[t].g; })) { job.need.forEach(function (t) { tset(t, function () {}); }); return; }
    var J = job, n = 0, x; for (; J.y < BH && n < 14; J.y++, n++) for (x = 0; x < BW; x++) { var X = J.bx + x, Y = J.by + J.y, o; if (R.sec[(Y >> 2) * 32 + (X >> 3)] >> 3 !== J.set) continue; o = mini(R.sec[(Y >> 2) * 32 + (X >> 3)], block(X, Y)); for (var i = 0; i < 16; i++) J.p.px.set(o.subarray(i * 16, i * 16 + 16), (J.y * 16 + i) * J.p.w + x * 16); }
    if (J.y >= BH) { L.area = { set: J.set, c: J.p.done(), x0: J.bx * 32, y0: J.by * 32, w: BW * 32, h: BH * 32 }; job = null; }
  }
  // ---- 町の地図（ゲームの「まちのちず」と同じ絵） ----
  var towns = {};
  function town(V) {
    var c = ((V.y >> 7) * 32 + (V.x >> 8)) * 3, k = R.tsec[c], n = (k & 15) - 1; if (n < 0 || n > 5) { L.town = null; return; } if (towns[n]) { L.town = { n: n, c: towns[n].c, icons: towns[n].icons, x: R.tsec[c + 1], y: R.tsec[c + 2], dir: k >> 4 & 7 }; return; } if (busy.tw) return; busy.tw = true;
    DS.read(0xC00000 | u32(R.tmap, n * 4) & 0x3FFFFF, 0x2C00, function (b) { busy.tw = false; if (!b) return; var d = unpack(b, 0x4900), p = VR.pic(256, 224), pal = VR.rgb(d.subarray(0, 64)), g = d.subarray(0x840), i, q = 0, m = 0, ic = []; for (i = 0; i < 896; i++) VR.sfc(p, g, 0, u16(d, 0x40 + i * 2), 4, pal, (i & 31) * 8, (i >> 5) * 8); for (; m < n; m++) { while (R.icon[q] !== 255) q += 5; q++; } while (R.icon[q] !== 255 && q < R.icon.length) { ic.push({ x: R.icon[q], y: R.icon[q + 1], k: R.icon[q + 2], f: u16(R.icon, q + 3) }); q += 5; } towns[n] = { c: p.done(), icons: ic }; });
  }
  // ---- 毎回の読みこみ ----
  var past = {};
  function people() {
    if (busy.p) return; busy.p = true;
    DS.read(0x7E9AA9, 470 + 564 + 128, function (b) {
      busy.p = false; if (!b) return; L.flags = b.subarray(1034, 1162); L.money = u32(b, 57); L.bank = u32(b, 61); var p = [], i, t = DS.tick; for (i = 0; i < 4; i++) { var c = b[119 + i]; if (c < 1 || c > 4) continue; var o = 470 + (c - 1) * 94, lv = b[o + 4], m = { c: c, name: str(b, o, 4), lv: lv, xp: u32(b, o + 5), mhp: u16(b, o + 9), mpp: u16(b, o + 11), af: b.subarray(o + 13, o + 20), st: b.subarray(o + 20, o + 27), items: b.subarray(o + 34, o + 48), eq: b.subarray(o + 48, o + 52), hp: u16(b, o + 68), to: u16(b, o + 70), pp: u16(b, o + 74) }; if (lv < 1 || lv > 99 || !m.mhp || m.mhp > 999) continue;
        // 転がる速さを，前に見た値との差から測る（めくれ方はゲームの速さの設定と，コマンドを選んでいる間の半分で変わる）
        var q = past[c]; m.rate = q ? q.rate : 0; if (!q || q.hp < m.hp || t - q.t > 60) past[c] = { hp: m.hp, t: t, rate: m.rate }; else if (t - q.t >= 8) { var r = (q.hp - m.hp) / (t - q.t) * 15; if (r > 0.5) m.rate = q.rate ? q.rate * 0.4 + r * 0.6 : r; past[c] = { hp: m.hp, t: t, rate: m.rate }; } p.push(m); }
      if (p.length) L.party = p; else L.party = [];
    });
  }
  function fight() { if (busy.f) return; busy.f = true; DS.read(0x7EA1AE + 8 * 78, 24 * 78, function (b) { busy.f = false; if (!b || !DS.V.btl) return; var o = [], i; for (i = 0; i < 24; i++) { var a = i * 78, id = u16(b, a); if (!b[a + 12] || b[a + 14] !== 1 || id < 1 || id > 230) continue; o.push({ slot: i, id: id, hp: u16(b, a + 17), mhp: u16(b, a + 21), row: b[a + 16], x: b[a + 68], dead: b[a + 29] === 1, r: [b[a + 58], b[a + 56], b[a + 57], b[a + 55], b[a + 60], b[a + 59]], af: b.subarray(a + 29, a + 36) }); } if (o.length || L.foes.length) L.foes = o; }); }
  L.on = function (V) { return L.ready && L.party.length > 0 && V.lead > 0 && V.lead < 5; };
  var still = 0, lx = 0, ly = 0;
  L.tick = function (V, first) {
    age++; if (!L.ready) { if (age % 5 === 1) L.init(); return; } if (first) { L.foes = []; past = {}; L.area = null; job = null; } if (age % 2 === 0 || first) people(); if (V.btl) { if (age % 2 === 0) fight(); return; } L.foes = []; if (!L.on(V) || !V.x && !V.y) return;
    if (Math.abs(V.x - lx) + Math.abs(V.y - ly) > 900) { still = 0; job = null; } lx = V.x; ly = V.y; still++; if (still < 2) return; if (age % 3 === 0) town(V);
    var A = L.area; if (job && job.set !== L.setAt(V.x, V.y)) job = null; if (job || !A || A.set !== L.setAt(V.x, V.y) || V.x < A.x0 + 330 && A.x0 > 0 || V.x > A.x0 + A.w - 330 && A.x0 + A.w < 8192 || V.y < A.y0 + 190 && A.y0 > 0 || V.y > A.y0 + A.h - 190 && A.y0 + A.h < 10240) area(V.x, V.y);
  };
  L.R = R; return L;
})();
