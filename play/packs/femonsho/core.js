/* ファイアーエムブレム 紋章の謎：ROM とメモリの読み方，動ける範囲，戦いの見込みの計算（画面には何も描かない．node でも動く）
 *   FE.rom({88:…, 8A:…, 8B:…, 8C:…})  … ROM の4つの銀行（それぞれ $8000〜$FFFF の 32KB）
 *   FE.load(部隊 $7F4430〜 0xD00, 地図 $7F2800〜 0x800, 地形の番号, 幅の端, 高さの端)  → 盤面
 *   FE.reach(盤面, 番号)   … 動けるマスの重さ（255＝行けない）．ゲームの $7F3800 と同じ並び
 *   FE.fight(攻める側, 守る側, 距離, …) … 命中・必殺・傷・順番（ゲームの $83B0B8〜$83BA63 と同じ計算） */
(function (root) {
  "use strict";
  var FE = {}, R = null;
  // ---- ROM ----
  FE.rom = function (b) { R = b; };
  function b88(a) { return R[0x88][a - 0x8000]; }
  function w88(a) { return b88(a) | b88(a + 1) << 8; }
  function b8C(a) { return R[0x8C][a - 0x8000]; }
  function w8C(a) { return b8C(a) | b8C(a + 1) << 8; }
  function b8B(a) { return R[0x8B][a - 0x8000]; }
  function w8B(a) { return b8B(a) | b8B(a + 1) << 8; }
  // 字の並び（8B 銀行の表）：[字の番号, …]．0xFFFD・0xFFFE は改行
  FE.T = { name: 0xD662, cls: 0xDD30, item: 0xDF58, land: 0xF48E, chap: 0xC94E };
  FE.glyphs = function (table, i) { var a = w8B(table + i * 2), o = []; while (o.length < 40) { var v = w8B(a); a += 2; if (v >= 0xFFF0) break; o.push(v); } return o; };
  FE.tile = function (g) { var a = 0x9AF8 + g * 4, t = w8B(a), u = w8B(a + 2); return [t & 0x3FF, u === 0xFFFF ? -1 : u & 0x3FF]; };      // 字の番号 → 上の絵と下の絵
  FE.item = function (id) { var a = 0xA6E9 + id * 14, r = b88(a + 11); return { id: id, kind: b88(a), icon: b88(a + 1), lv: b88(a + 2), mt: b88(a + 3), hit: b88(a + 4), crit: b88(a + 5), wt: b88(a + 6), uses: b88(a + 8), price: w88(a + 9), range: r, hold: b88(a + 12), eff: b88(a + 13) }; };
  FE.cls = function (c) { var a = 0x906C + c * 9; return { st: b88(a), sk: b88(a + 1), sp: b88(a + 2), mv: b88(a + 3), df: b88(a + 4), rs: b88(a + 5), hp: b88(a + 8) }; };
  FE.chr = function (c) { var a = 0x9201 + c * 17, k = ["st", "sk", "sp", "lk", "df", "rs", "hp", "wl"], g = ["st", "sk", "sp", "lk", "df", "rs", "hp", "wl"], o = { grow: {} }; k.forEach(function (n, i) { o[n] = b88(a + i); }); g.forEach(function (n, i) { o.grow[n] = b88(a + 9 + i); }); return o; };
  var SH = { st: 0, df: 1, sk: 2, sp: 3, lk: 4, rs: 5, hp: 6, wl: 7 };
  function list88(a) { var o = []; while (b88(a) !== 255 && o.length < 64) o.push(b88(a++)); return o; }
  FE.avoid = function (c, t) { return b88(w88(0xC29E + c * 3) + t); };
  FE.cost = function (c, t) { return b88(w88(0xB383 + c * 3) + t); };
  // 人の組：そばにいると効く
  FE.bonds = function () { var a = 0xCD31, o = []; while (b88(a) !== 255 && o.length < 60) { o.push([b88(a), b88(a + 1), b88(a + 2)]); a += 3; } return o; };
  var BOND = null;
  // ---- 盤面 ----
  FE.unit = function (u, i) {
    var o = i * 32, w = 0x800 + i * 16; if (u[o + 1] === 255 || u[o + 22] === 255 && u[o] === 255) return null;
    var it = [], tl = [], k; for (k = 0; k < 4; k++) { if (u[w + k] !== 255) it.push({ id: u[w + k], n: u[w + 4 + k], slot: k }); if (u[w + 8 + k] !== 255) tl.push({ id: u[w + 8 + k], n: u[w + 12 + k], slot: k }); }
    return { i: i, foe: i >= 32, chr: u[o], cls: u[o + 1], lv: u[o + 2], hp: u[o + 3], max: u[o + 4], exp: u[o + 5], tile: u[o + 6] | u[o + 7] << 8, mv: u[o + 8], st: u[o + 9], sk: u[o + 10], sp: u[o + 11], df: u[o + 12], rs: u[o + 13], lk: u[o + 14], wl: u[o + 15],
      y: u[o + 16], x: u[o + 17], fl: u[o + 18], alt: u[o + 20], name: u[o + 22], face: u[o + 23], ai: u[o + 24], walk: u[o + 26], flee: u[o + 28], gold: u[o + 30] | u[o + 31] << 8, arms: it, tools: tl, done: !!(u[o + 18] & 1) };
  };
  FE.load = function (u, m, set, w, h) {
    var B = { w: w + 1, h: h + 1, u: [], at: {}, land: new Uint8Array(1024), tile: new Uint16Array(1024) }, i, t = R[0x8A], p = t[0x1F8 + set * 3] | t[0x1F9 + set * 3] << 8;
    for (i = 0; i < 64; i++) { var q = FE.unit(u, i); if (q && q.x < 32 && q.y < 32) B.u[i] = q; }
    for (i = 0; i < 1024; i++) { var v = m[i * 2] | m[i * 2 + 1] << 8; if (v >= 0x400 && v < 0x8000) { q = B.u[v & 63]; if (q && q.x === (i & 31) && q.y === i >> 5) { B.at[i] = q; v = q.tile; } else { var o = (v & 63) * 32; v = u[o + 6] | u[o + 7] << 8; } } B.tile[i] = v & 0x3FF; B.land[i] = t[p - 0x8000 + (v & 0x3FF)]; }
    return B;
  };
  // 動けるマス．敵の居る所は通れない．味方の居る所は通れるが止まれない（stop で見る）
  FE.reach = function (B, u, from, mv) {
    var d = new Uint8Array(1024).fill(255), max = mv === undefined ? Math.min(u.mv, 12) : mv, s = from === undefined ? u.y * 32 + u.x : from, buck = [[s]], c, k; d[s] = 0;
    for (c = 0; c <= max; c++) { var q = buck[c] || []; for (k = 0; k < q.length; k++) { var a = q[k]; if (d[a] !== c) continue; var x = a & 31, y = a >> 5;
      for (var n = 0; n < 4; n++) { var X = x + (n === 0 ? 1 : n === 1 ? -1 : 0), Y = y + (n === 2 ? 1 : n === 3 ? -1 : 0); if (X < 1 || Y < 1 || X >= B.w - 1 || Y >= B.h - 1) continue;      // 地図のふちの1マスには入れない
       
        var b = Y * 32 + X, o = B.at[b], z = FE.cost(u.cls, B.land[b]); if (z === 255 || o && o.foe !== u.foe) continue; z += c; if (z <= max && z < d[b]) { d[b] = z; (buck[z] = buck[z] || []).push(b); } } } }
    return d;
  };
  FE.stop = function (B, u, a) { var o = B.at[a]; return !o || o === u; };
  // ---- 武器 ----
  FE.isArm = function (id) { var k; return id < 0x7D && (!!((k = b88(0xA6E9 + id * 14)) & 0xD7) || k === 0); };
  FE.canUse = function (u, id) {
    if (!FE.isArm(id)) return false; var it = FE.item(id); if (list88(w88(0xA4B1 + it.hold * 2)).indexOf(u.cls) < 0) return false;
    if (it.lv & 0x80) { var p = w88(0xA48E + (it.lv & 0x7F) * 2), n = 0; while (b88(p) !== 255 && n++ < 9) if (b88(p++) === u.name) return true; return false; }
    return it.lv <= u.wl;
  };
  // 距離 d で使えるか．1＝となり，2＝ひとつ空けて，3〜10＝シューターなど
  FE.hits = function (it, d) { var f = it.range; if (f & 4) return d >= 3 && d <= 10; return d === 1 ? !!(f & 1) : d === 2 ? !!(f & 2) : false; };
  FE.spans = function (it) { if (it.range & 4) return [3, 4, 5, 6, 7, 8, 9, 10]; var o = []; if (it.range & 1) o.push(1); if (it.range & 2) o.push(2); return o; };
  FE.magic = function (it) { return !!(it.kind & 0x18); };
  FE.bow = function (it) { return it.kind === 4; };
  FE.flies = function (c) { return c === 9 || c === 10 || c === 0x28; };
  // はじめの欄の武器だけが，受けるときに使われる
  // 武器を持たない竜は，生まれつきのブレス（$83849F の表）
  FE.breath = function (c, ch) { for (var i = 0; i < 8; i++) if (R[0x83][0x49F + i] === c) { var v = R[0x83][0x4AD + i]; return v === 0x2C && ch !== undefined && ch < 0x15 ? 0x2A : v; } return -1; };
  FE.held = function (u) { var a = u.arms[0], b; if (!a && [0x10, 0x26, 0x28, 0x29, 0x2B, 0x2C].indexOf(u.cls) >= 0 && (b = FE.breath(u.cls, FE.chapter)) >= 0) return FE.item(b); return a && a.slot === 0 && FE.canUse(u, a.id) ? FE.item(a.id) : null; };
  // ---- 戦い ----
  function has(u, id) { return u.tools.some(function (t) { return t.id === id; }); }
  // そばの人の助け（3 マス以内）
  FE.aid = function (B, u, at) {
    if (!BOND) BOND = FE.bonds(); var s = 0, x = at & 31, y = at >> 5; B.u.forEach(function (o) { if (!o || o === u || o.foe !== u.foe || Math.abs(o.x - x) + Math.abs(o.y - y) > 3) return;
      if (has(o, 0x3C) || has(o, 0x6B)) s += 10; BOND.forEach(function (b) { if (b[0] === o.name && b[1] === u.name) s += b[2]; }); }); return s;
  };
  // 武器 it を持つ A の，B に対する値
  function side(A, it, D, landD, aidA, aidD) {
    var light = has(A, 0x7D), dLight = has(D, 0x7D); if (!it) return { hit: 0, atk: 0, crit: 0, def: 0, as: A.sp };
    var s20 = function (v) { return Math.min(20, v); }, lk = D.lk === 255 ? 0 : s20(D.lk), ev = (FE.magic(it) || light ? 0 : FE.avoid(D.cls, landD)) + s20(D.sp) + lk + aidD; if (ev & 0x80) ev = 0; ev = Math.min(100, ev);
    var h = it.hit + aidA; if (h > 255) h = 0; h = Math.min(140, (s20(A.sk) * 2 + h) & 255) - ev; h = Math.max(0, Math.min(100, h));
    var st = s20(A.st), atk = it.mt & 0x80 ? 40 : it.id === 9 ? it.mt : Math.min(40, st + it.mt);
    return { hit: h, atk: atk, crit: crit(A, it, D, aidA, aidD, dLight), def: it.kind & 0x80 ? 0 : FE.magic(it) ? s20(D.rs) : s20(D.df), as: Math.max(0, s20(A.sp) - it.wt), id: it.id };
  }
  function crit(A, it, D, aidA, aidD, dLight) { var ev = dLight ? 100 : (D.lk === 255 ? 0 : Math.min(20, D.lk)) + aidD; if (ev & 0x80) ev = 0; var c = it.crit + Math.min(20, A.sk) + aidA; if (c & 0x80) return 0; return Math.max(0, Math.min(100, c - ev)); }
  function effect(it, D) { if (has(D, 0x6D) || has(D, 0x7D)) return false; return list88(w88(0xA633 + it.eff * 2)).indexOf(D.cls) >= 0 && EFF[it.id]; }
  // 特効の並びが本物の武器（ほかは表が空の所を指す）
  var EFF = {}; [0x03, 0x08, 0x0B, 0x0C, 0x0D, 0x0E, 0x12, 0x18, 0x19, 0x1A, 0x1B, 0x1C, 0x1D, 0x25, 0x27, 0x29, 0x2A, 0x2C, 0x2D, 0x2F, 0x30, 0x31, 0x33, 0x34].forEach(function (k) { EFF[k] = 1; });
  FE.EFF = EFF;
  // P(0〜99 のくじ <= h)，P(くじ < c)：くじは 1 バイト × 100 ÷ 256
  function pLe(h) { return Math.min(256, Math.ceil((h + 1) * 2.56)) / 256; }
  function pLt(c) { return c <= 0 ? 0 : Math.min(256, Math.ceil(c * 2.56)) / 256; }
  FE.pHit = function (h) { return pLe(h); };
  /* A が先に攻める．返り＝{a, d：それぞれ {hit, atk, crit, def, dmg, n（回数）, can, eff}, seq：順番} */
  FE.fight = function (A, ia, D, dist, op) {
    op = op || {}; var id = op.id !== undefined ? op.id : FE.held(D), a = side(A, ia, D, op.landD || 0, op.aidA || 0, op.aidD || 0), d = side(D, id, A, op.landA || 0, op.aidD || 0, op.aidA || 0);
    a.can = !!ia; d.can = !!id && !(id.range & 4) && FE.hits(id, dist);
    [[a, ia, A, D, id], [d, id, D, A, ia]].forEach(function (q) { var s = q[0], it = q[1]; if (!it) { s.dmg = 0; return; } s.eff = !!effect(it, q[3]); if (s.eff) { var b = Math.min(33, s.atk - Math.min(20, q[2].st)); s.atk = Math.min(99, b * 3 + Math.min(20, q[2].st)); }
      if (q[4] && q[4].id === 0x2B && !(q[2].foe && it.id === 0x2B)) s.atk >>= 1;      // 「やみのブレス」を構えた相手へは半分
      if (it.id === 0x38 && q[2].foe) s.atk = 255; var own = q[4]; if (it.kind & 0x80 && own && own.kind & 0x80) s.def = Math.min(20, q[3].df);      // ブレスは守りをつらぬく（受ける側もブレスのときだけ守りが効く）
      s.dmg = it.id === 0x38 ? -1 : Math.max(0, s.atk - s.def); if (!q[2].foe && it.kind & 0x10 && q[3].cls === 0x2A) s.can = false; if (has(q[3], 0x3E) && !has(q[2], 0x7D)) s.can = false; });
    // ここからは味方だけの決まり：マフー・悪魔の武器・3姉妹・6章の4人には当たらない
    [[a, ia, A, D, id], [d, id, D, A, ia]].forEach(function (q) { var s = q[0], it = q[1], u = q[2]; s.self = 0; if (!it || u.foe) return; if (q[4] && q[4].id === 0x37 && it.id !== 0x36) s.can = false;
      if (it.id === 5 || it.id === 0x22) s.self = pLt(21 - Math.min(20, u.lk)); if (op.tri) { s.dmg = Math.min(33, s.dmg) * 3; s.crit = 0; } if (op.chapter === 6 && [0x2F, 0x1C, 0x2A, 0x1E].indexOf(q[3].name) >= 0) s.hit = -1; });
    var diff = a.as - d.as; a.twice = diff >= 3; d.twice = -diff >= 3; a.n = a.can ? (a.twice ? 2 : 1) : 0; d.n = d.can ? (d.twice ? 2 : 1) : 0;
    a.own = d.can || id ? d.def : undefined; d.own = a.def;
    return { a: a, d: d, seq: ["a", "d"].concat(a.twice ? ["a"] : d.twice ? ["d"] : []) };
  };
  // 終わりの体力の分かれ方．返り＝{win：相手を倒す, lose：自分が倒れる, hp：{残り体力:割合}（攻める側）, hpD：同（受ける側）}
  FE.odds = function (F, hpA, hpD) {
    var st = {}, out = { win: 0, lose: 0, hpA: {}, hpD: {} }; st[hpA + "," + hpD] = 1;
    F.seq.forEach(function (w) { var s = F[w], nx = {}; for (var k in st) { var p = st[k], h = k.split(",").map(Number), i = w === "a" ? 1 : 0, add = function (v, q) { if (q <= 0) return; var g = h.slice(); g[v[0]] = Math.max(0, g[v[0]] - v[1]); var z = g.join(","); nx[z] = (nx[z] || 0) + q; };
      if (!h[0] || !h[1] || !s.can) { add([0, 0], p); continue; } var ph = s.hit < 0 ? 0 : pLe(s.hit), pc = pLt(s.crit), d = s.dmg < 0 ? h[i] - 1 : s.dmg, bf = s.self || 0;
      add([0, 0], p * (1 - ph)); add([i, Math.min(33, d) * 3], p * ph * pc * (1 - bf)); add([i, d], p * ph * (1 - pc) * (1 - bf)); if (bf) add([1 - i, d], p * ph * bf); } st = nx; });
    for (var k in st) { var h = k.split(",").map(Number); out.hpA[h[0]] = (out.hpA[h[0]] || 0) + st[k]; out.hpD[h[1]] = (out.hpD[h[1]] || 0) + st[k]; if (!h[0]) out.lose += st[k]; if (!h[1]) out.win += st[k]; }
    return out;
  };
  // ---- 敵の攻撃が届く所 ----
  // 頭の動き（$7F4418）：1・2・12・13 はその場から動かずに攻める（2 は攻めない）
  FE.still = function (u) { return u.ai === 1 || u.ai === 0x12 || u.ai === 0x13; };
  FE.calm = function (u) { return u.ai === 2; };
  // ほかの敵が居るマスも，その敵が先にどけば立てるので数に入れる
  FE.threat = function (B, e) {      // → {cells：攻められるマス→[立つマス…] , arms}
    var held = FE.held(e), arms = held && !e.arms.length ? [held] : e.arms.filter(function (a) { return FE.canUse(e, a.id); }).map(function (a) { return FE.item(a.id); }), out = { e: e, arms: arms, cell: new Uint8Array(1024), from: new Uint8Array(1024) }; if (!arms.length || FE.calm(e)) return out;
    var d = FE.still(e) ? null : FE.reach(B, e), sp = {}, a, k; arms.forEach(function (i) { FE.spans(i).forEach(function (s) { sp[s] = 1; }); }); sp = Object.keys(sp).map(Number); out.sp = sp;
    for (a = 0; a < 1024; a++) if (d ? d[a] !== 255 && (FE.stop(B, e, a) || B.at[a].foe === e.foe && !FE.still(B.at[a]) && B.at[a].mv > 0) : a === e.y * 32 + e.x) { out.from[a] = 1; for (k = 0; k < sp.length; k++) FE.ring(a, sp[k], B, function (b) { out.cell[b] = 1; }); }
    return out;
  };
  FE.ring = function (a, r, B, f) { var x = a & 31, y = a >> 5; for (var i = -r; i <= r; i++) { var j = r - Math.abs(i), X = x + i; if (X < 0 || X >= B.w || X > 31) continue; if (y + j < B.h && y + j < 32) f((y + j) * 32 + X); if (j && y - j >= 0) f((y - j) * 32 + X); } };
  /* 味方 u がマス c で敵の番を迎えるとき．threats＝全部の敵の threat．返り＝{n：来る敵の数, die：全員に攻められたとき倒れる割合, max：全部当たったときの傷, hit：一番痛い1発, list} */
  FE.danger = function (B, u, c, threats, op) {
    op = op || {}; var come = [], lc = B.land[c], aid = FE.aid(B, u, c);
    threats.forEach(function (t) { if (!t.cell[c] || op.skip && op.skip[t.e.i]) return; var best = null;
      t.arms.forEach(function (it) { FE.spans(it).forEach(function (r) { var ps = []; FE.ring(c, r, B, function (b) { if (t.from[b] && b !== c) ps.push(b); }); if (!ps.length) return; var la = B.land[ps[0]], F = FE.fight(t.e, it, u, r, { landA: la, landD: lc, aidD: aid }); if (!F.a.can) return; var w = (F.a.dmg < 0 ? 99 : F.a.dmg) * F.a.n * (F.a.hit + 1); if (!best || w > best.w) best = { w: w, F: F, it: it, r: r, ps: ps, t: t }; }); }); if (best) come.push(best); });
    come.sort(function (p, q) { return q.w - p.w; });
    // 立つ場所の取り合い：隣のマスは限りがある
    var seat = {}, list = []; function put(q, seen) { for (var i = 0; i < q.ps.length; i++) { var b = q.ps[i]; if (seen[b]) continue; seen[b] = 1; if (!seat[b] || put(seat[b], seen)) { seat[b] = q; return true; } } return false; }
    come.forEach(function (q) { if (put(q, {})) list.push(q); });
    var hp = {}, max = 0, big = 0; hp[u.hp] = 1;
    list.forEach(function (q) { var nx = {}, F = q.F; if (F.a.dmg > 0) { max += F.a.dmg * F.a.n; big = Math.max(big, F.a.dmg); } for (var h in hp) { h = +h; if (!h) { nx[0] = (nx[0] || 0) + hp[h]; continue; } var s = { a: Object.assign({}, F.a, { self: 0 }), d: { can: false }, seq: F.a.n > 1 ? ["a", "a"] : ["a"] }, r = FE.odds(s, 1, h).hpD; for (var z in r) nx[z] = (nx[z] || 0) + r[z] * hp[h]; } hp = nx; });
    return { n: list.length, all: come.length, die: hp[0] || 0, max: max, big: big, list: list };
  };
  // ---- 章の出来事（8C 銀行） ----
  function rows(a, n) { var o = []; while (b8C(a) !== 255 && o.length < 400) { var r = []; for (var i = 0; i < n; i++) r.push(b8C(a + i)); o.push(r); a += n; } return o; }
  // 訪ねる所：kind 0 民家，1 店，2 闘技場，3 村，4 制圧，5 とびら，6 はね橋，7 宝箱
  FE.places = function (map) { return rows(0x917C, 10).concat(rows(0x9AD3, 10)).filter(function (r) { return r[0] === map; }).map(function (r) { return { who: r[1], x: r[2], y: r[3], cond: r[4], kind: r[5], ev: r[6] | r[7] << 8, tile: r[8] | r[9] << 8 }; }); };
  // 砂などに隠れた物：[x, y, 品物, 済みの印]
  FE.hidden = function (map) { return rows(0x9FDE, 7).filter(function (r) { return r[0] === map; }).map(function (r) { return { x: r[1], y: r[2], cond: r[3], item: r[4], flag: r[5] | r[6] << 8 }; }); };
  // 話すと仲間になる組
  FE.talks = function (map) { var a = 0x89C6, o = []; while (b8B(a) !== 255 && o.length < 60) { if (b8B(a) === map) o.push({ who: b8B(a + 1), to: b8B(a + 2), cond: b8B(a + 3), ev: w8B(a + 4) }); a += 6; } return o; };
  var LEN = { 1: 3, 2: 3, 3: 4, 4: 4, 5: 2, 6: 4, 7: 2, 8: 3, 9: 9, 10: 2, 11: 2, 12: 3, 13: 4, 16: 4, 17: 3, 18: 3, 19: 5, 21: 4, 22: 5, 23: 1, 25: 1, 28: 7, 29: 1, 31: 5, 33: 6, 34: 2, 35: 1, 36: 4, 37: 2, 38: 5, 40: 2, 41: 4, 42: 1, 43: 2, 44: 1, 45: 1, 46: 2, 47: 3, 48: 3, 50: 1 };
  FE.walk = function (a, f) { for (var n = 0; n < 200; n++) { var op = b8C(a), l = LEN[op]; if (!op) return; if (op === 0x14) { a = w8C(a + 1); continue; } if (op === 0x18) { l = 4; while (b8C(a + l) < 254) l++; l += b8C(a + l) === 255 ? 1 : 2; } if (!l) return; f(op, a); a += l; } };
  // 出来事の中身：{item, gold, join, shop}
  FE.event = function (ev) { var o = {}; if (ev === 0xFFFF) return o; FE.walk(w8C(0x8004 + ev * 2), function (op, a) { if (op === 22) o.item = b8C(a + 1); if (op === 21 && !o.gold) o.gold = b8C(a + 1) | b8C(a + 2) << 8; if (op === 12 && !b8C(a + 1)) o.join = b8C(a + 2); if (op === 16) o.shop = b8C(a + 1); if (op === 0x27) o.arena = true; }); return o; };
  // 増援：[{turn, side, list：[{n, pct, x, y, type}]}]
  FE.waves = function (map) { var a = w8C(0xA11C + map * 2), o = []; while (w8C(a) !== 0xFFFF && o.length < 12) { var t = w8C(a), w = { turn: t, list: [], join: 0 }; FE.walk(w8C(a + 3), function (op, p) { if (op === 28) w.list.push({ n: b8C(p + 2), pct: b8C(p + 3), x: b8C(p + 4), y: b8C(p + 5), type: b8C(p + 6) }); }); if (w.list.length) o.push(w); a += 6; } return o; };
  FE.proto = function (type) { var a = 0x9D6D + type * 19; return { chr: b88(a), cls: b88(a + 1), lv: b88(a + 2), name: b88(a + 3), arm: b88(a + 8) }; };
  // 話の印（$7E07E1〜）と，その出来事の条件．分からない条件は「満たしている」とする
  FE.flag = function (fl, n) { return !!(fl[n >> 3] >> (n & 7) & 1); };
  FE.ok = function (cond, B, fl, bag) {
    if (cond === 255) return true; var a = w8C(0xA04F + cond * 3), n = 0;
    while (n++ < 20) { var op = b8C(a), v = b8C(a + 1); if (op === 255) return true; if (op === 1) { if (FE.flag(fl, v | b8C(a + 2) << 8)) return false; a += 3; continue; } if (op === 2 && !B.u.some(function (u) { return u && u.chr === v; })) return false; if ((op === 0 || op === 4) && !(bag && bag[v])) return false; a += 2; }
    return true;
  };
  // ---- 育ち ----
  FE.KEYS = ["hp", "st", "sk", "sp", "lk", "wl", "df", "rs"];
  FE.grow = function (u, k) {      // いまの成長率（星のかけら・オーブをふくむ）
    var g = FE.chr(u.chr).grow[k], a = 0x3DCC; u.tools.forEach(function (t) { if (t.id === 0x7E) g += 30; else if (t.id >= 0x6E && t.id < 0x79) { var v = FE.SHARD ? FE.SHARD[(t.id - 0x6E) * 8 + SH[k]] : 0; g += v > 127 ? v - 256 : v; } }); return Math.max(0, g);
  };
  FE.SH = SH;
  // ---- 文字列（本体の字で書くとき） ----
  var KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽぁぃぅぇぉゃっゅょアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポァィゥェォャッュョ", GK = { 0xC5: "兵", 0xC3: "ー", 0xC2: " ", 0xC6: "書", 0xC9: "杖", 0xC7: "石", 0xC8: "竜", 0xAF: "M", 0xCA: "星", 0xE3: "城", 0xD4: "門" }, MEMO = {};
  FE.str = function (table, i) { var E = root.FE_EN && root.FE_EN[table]; if (E && E[i]) return E[i]; var k = table + ":" + i; return k in MEMO ? MEMO[k] : (MEMO[k] = FE.glyphs(table, i).map(function (g) { return GK[g] || KANA[g] || ""; }).join("")); };
  FE.toGlyph = function (s) { return Array.from(s).map(function (c) { var i = KANA.indexOf(c); if (i >= 0) return i; if (c >= "0" && c <= "9") return c === "0" ? 0x9F : 0x9F + +c; for (var k in GK) if (GK[k] === c) return +k; return -1; }); };
  // 店の品
  FE.shop = function (i) { var o = []; for (var k = 0; k < 8; k++) { var v = b8C(0x9044 + i * 8 + k); if (v < 0x7F) o.push(v); } return o; };
  FE.join = function (map, chr) { var a = w88(0x8000 + map * 2), n = 0; while (b88(a) !== 255 && n++ < 70) { if (b88(a) === chr) return { name: b88(a + 3), cls: b88(a + 1), lv: b88(a + 2) }; a += 19; } return null; };
  // 仲間になったときのレベルと兵種（能力は「兵種の元＋本人の元」で，レベルは足されない）
  var JM = {}; FE.first = function (chr) { if (chr in JM) return JM[chr]; var r = null; for (var m = 1; m < 0x30 && !r; m++) r = FE.join(m, chr); return (JM[chr] = r); };
  FE.mapOf = function (ch) { return R[0x84][0xC15 + ch]; };
  // はじめから居た敵の宝・村：まだ残っているか
  FE.left = function (B, p) { var a = p.y * 32 + p.x; return p.kind === 3 ? B.land[a] === 8 : p.kind === 7 || p.kind === 5 || p.kind === 6 ? B.tile[a] !== p.tile : true; };
  root.FE = FE; if (typeof module !== "undefined") module.exports = FE;
})(typeof window !== "undefined" ? window : globalThis);
