/* ヨッシーアイランド：遊んでいるゲームのメモリと ROM から，コースの全体図・部屋のつながり・赤コインと花の場所を，その場で組み立てる（素材のファイルは無い）．
 *   YL.tick(V)  … 値が届くたびに呼ぶ　　YL.step() … 描く係から呼ぶ（図を少しずつ描く）
 *   YL.room     … いまの部屋 {a, c, x0, y0, w, h, marks, ready, ver}（x0, y0 は図の左上の，ゲームの中の位置）
 *   YL.rooms    … いまのコースの部屋の一覧 [{a, n, spr, ex, idx, page, thumb, marks}]
 *   YL.left(r)  … その部屋に残っている {red, flower}（まだ入っていない部屋は，はじめから置いてある数） */
window.YL = (function () {
  "use strict";
  var L = { room: null, rooms: [], lv: -1, art: false, who: null, score: null, mem: null }, R = null, romBusy = false, key = "", steady = 0, busy = false, next = null, age = 0, whoBusy = false, seen = {};
  var RED = 0x65, FLOWER = { 0xFA: 1, 0x110: 1, 0xB8: 2 }, STARS = { 0xB9: 1, 0xC1: 1 }, CLOUD = { 0xB5: 1, 0xBA: 1, 0xBB: 1, 0xBD: 1, 0xBE: 1, 0xBF: 1, 0xC0: 1 }, DOOR = { 0x93: "door", 0x131: "lock", 0x4E: "lock", 0x12: "boss" };
  function w16(b, i) { return b[i] | b[i + 1] << 8; }
  function lin(p) { return 0x400000 + (p >= 0x400000 ? p & 0x1FFFFF : (p >> 16 & 0x7F) * 0x8000 + (p & 0x7FFF)); }      // どちらの書き方の番地も，続きで読める番地に直す

  // ---- ROM の表（はじめに1回） ----
  function rom() {
    if (R || romBusy) return; romBusy = true;
    var old = DS.tag === "v10";      // 1.0版だけ，コースの入口と部屋の場所の表が別の所にある
    VR.many([[lin(old ? 0x17F3A3 : 0x0FE20D), 0x400], [lin(old ? 0x17F77F : 0x0FE5E9), 0xDE * 6], [lin(0x1284EC), 256], [lin(0x18B2A4), 0xAC00]], function (a) { romBusy = false; if (a) R = { ent: a[0], ptr: a[1], siz: a[2], tab: a[3] }; });
  }
  function entry(l) { var i = w16(R.ent, l * 2); return R.ent[0x8A + i]; }
  function ptr(a, k) { var o = a * 6 + k * 3; return R.ptr[o] | R.ptr[o + 1] << 8 | R.ptr[o + 2] << 16; }
  function parse(a, ob, sp) {      // 部屋のデータ：人物の並びと，出口の表
    var r = { a: a, spr: [], ex: [], idx: null, page: 0 }, o = 10, n = 0, i;
    for (i = 0; i + 2 < sp.length && !(sp[i] === 255 && sp[i + 1] === 255); i += 3) r.spr.push([w16(sp, i) & 511, sp[i + 2], sp[i + 1] >> 1]);
    while (o < ob.length && ob[o] !== 255 && n++ < 1500) o += ob[o] === 0 || (R.siz[ob[o]] & 3) < 2 ? 4 : 5;
    for (o++; o + 4 < ob.length && ob[o] < 128 && r.ex.length < 40; o += 5) r.ex.push([ob[o], ob[o + 1], ob[o + 2], ob[o + 3], ob[o + 4]]);
    r.marks = r.spr.map(function (s) { var t = s[0], k = t === RED ? "red" : FLOWER[t] === 1 ? "flower" : FLOWER[t] ? "cflower" : STARS[t] ? "star" : CLOUD[t] ? "cloud" : t === 0x4F ? "ring" : t === 0x0D ? "goal" : DOOR[t]; return k ? { k: k, x: s[1], y: s[2] } : null; }).filter(Boolean);
    return r;
  }
  // コースの入口から，出口の表をたどって部屋を集める（ほかのコースの入口には入らない）
  function explore(lv) {
    L.lv = lv; L.rooms = []; var main = {}, i, want = [entry(lv)], done = {}; for (i = 0; i < 0x45; i++) if (i % 12 < 9) main[entry(i)] = 1; delete main[want[0]];
    (function go() {
      if (L.lv !== lv) return; var a = want.shift(); if (a === undefined) { L.rooms.done = true; return; } if (done[a]) return go(); done[a] = 1;
      VR.many([[lin(ptr(a, 0)), 0xC00], [lin(ptr(a, 1)), 0x400]], function (b) {
        if (!b || L.lv !== lv) return; var r = parse(a, b[0], b[1]); r.n = L.rooms.length; var s = seen[lv + ":" + a]; if (s) { r.idx = s.idx; r.page = s.page; r.thumb = s.thumb; } L.rooms.push(r);
        r.ex.forEach(function (e) { if (e[1] < 0xDE && !main[e[1]] && !done[e[1]]) want.push(e[1]); }); go();
      });
    })();
  }
  L.find = function (a) { for (var i = 0; i < L.rooms.length; i++) if (L.rooms[i].a === a) return L.rooms[i]; return null; };
  // 取ったかどうか：ゲームの記憶（画面1枚につき 16 桁）を見る
  L.got = function (r, m) { if (!r.idx || !L.mem) return false; var s = r.idx[(m.y >> 4) * 16 + (m.x >> 4)]; if (s > 127) return false; return !!(w16(L.mem, (r.page & 3) * 128 + (s & 63) * 2) & (0x8000 >> (m.x & 15))); };
  L.left = function (r) { var o = { red: 0, flower: 0 }; r.marks.forEach(function (m) { if (L.got(r, m)) return; if (m.k === "red") o.red++; else if (m.k === "flower" || m.k === "cflower") o.flower++; }); return o; };

  // ---- いまの部屋の図 ----
  function areaOf(V) { var p = V.sprlo | V.sprhi << 16, a; for (a = 0; a < 0xDE; a++) if (ptr(a, 1) === p) return a; return -1; }
  function load(V) {
    var k = key, a = areaOf(V), lv = V.level, page = V.page; busy = true;
    VR.many([[0x7F8000, 0x8000], [0x700CAA, 128], [VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50]], function (b) {
      busy = false; if (!b || k !== key) return; var idx = new Uint8Array(b[1]), i, j, X0 = 99, X1 = 0, Y0 = 99, Y1 = 0;
      function blank(n) { for (j = 0; j < 512; j++) if (b[0][n * 512 + j]) return false; return true; } var use = []; for (i = 0; i < 128; i++) use.push(idx[i] < 128 && !blank(idx[i] & 63)); if (use.indexOf(true) < 0) { key = ""; return; }      // 何も置いていない画面は図に入れない
      for (i = 0; i < 128; i++) if (use[i]) { X0 = Math.min(X0, i & 15); X1 = Math.max(X1, (i & 15) + 1); Y0 = Math.min(Y0, i >> 4); Y1 = Math.max(Y1, (i >> 4) + 1); } if (X1 <= X0) { key = ""; return; }
      var C = { a: a, lv: lv, key: k, page: page, idx: idx, m: b[0], v: b[2], pal: VR.rgb(b[3]), chr: (b[4][0x0B] & 15) << 13, x0: X0 * 256, y0: Y0 * 256, w: (X1 - X0) * 256, h: (Y1 - Y0) * 256, at: 0, list: [], cache: {}, ver: 0 };
      for (i = 0; i < 128; i++) if (use[i]) C.list.push([i, idx[i] & 63]); C.c = document.createElement("canvas"); C.c.width = C.w; C.c.height = C.h; C.g = C.c.getContext("2d");
      var r = L.find(a); if (r) { r.idx = idx; r.page = page; } seen[lv + ":" + a] = { idx: idx, page: page, thumb: r && r.thumb };
      if (!L.fresh) { L.fresh = true; grab(b[2], C.pal); } next = C;
    });
  }
  function cell(C, k) {      // 16×16 の1マス：番号の上位＝組，下位＝組の中の番号 → 8×8 を4枚（左上・右上・左下・右下）
    var q = C.cache[k]; if (q !== undefined) return q; var o = 0x14E + w16(R.tab, Math.min(166, k >> 8) * 2) + (k & 255) * 8, p = { w: 16, h: 16, px: new Uint32Array(256) }, n = 0, i;
    if (o + 8 > R.tab.length) return (C.cache[k] = null); for (i = 0; i < 4; i++) VR.sfc(p, C.v, C.chr, w16(R.tab, o + i * 2), 4, C.pal, (i & 1) * 8, (i >> 1) * 8); for (i = 0; i < 256; i++) if (p.px[i]) n++; return (C.cache[k] = n ? p.px : null);
  }
  function paint(C, s, i) {      // s＝画面の順番，i＝その中のマス
    var q = C.list[s], k = w16(C.m, (q[1] * 256 + i) * 2), t = cell(C, k), im = C.im || (C.im = C.g.createImageData ? C.g.createImageData(16, 16) : null); if (!im || !im.data || !im.data.buffer) return;
    var px = C.buf || (C.buf = new Uint32Array(im.data.buffer)); if (t) px.set(t); else px.fill(0); C.g.putImageData(im, (q[0] & 15) * 256 - C.x0 + (i & 15) * 16, (q[0] >> 4) * 256 - C.y0 + (i >> 4) * 16);
  }
  L.step = function () {
    var C = next || L.room; if (!C || C.ready || !R) return; var n = C.list.length * 256, end = Math.min(n, C.at + 1800); for (; C.at < end; C.at++) paint(C, C.at >> 8, C.at & 255);
    if (C.at >= n) { C.ready = true; C.ver++; L.room = C; next = null; thumb(C); }
  };
  function thumb(C) {      // 部屋の札に使う小さな絵
    var r = L.find(C.a); if (!r) return; var c = document.createElement("canvas"); c.width = 288; c.height = 96; var g = c.getContext("2d"), s = Math.min(288 / C.w, 96 / C.h); g.imageSmoothingEnabled = true; g.drawImage(C.c, (288 - C.w * s) / 2, (96 - C.h * s) / 2, C.w * s, C.h * s); r.thumb = c; if (seen[C.lv + ":" + C.a]) seen[C.lv + ":" + C.a].thumb = c;
  }
  function refresh() {
    var C = L.room; if (!C || !C.ready || busy) return; busy = true;
    VR.many([[0x7F8000, 0x8000], [0x7E03C0, 0x200]], function (b) {
      busy = false; if (!b || C !== L.room || C.key !== key) return; L.mem = b[1]; var n = 0, s, i, o; for (s = 0; s < C.list.length; s++) for (i = 0; i < 256; i++) { o = (C.list[s][1] * 256 + i) * 2; if (b[0][o] !== C.m[o] || b[0][o + 1] !== C.m[o + 1]) { C.m[o] = b[0][o]; C.m[o + 1] = b[0][o + 1]; paint(C, s, i); n++; } } if (n) C.ver++;
    });
  }
  // ---- ゲームの絵：たまご・赤コイン・雲・かぎ（人物の絵の，いつも同じ所にある） ----
  window.ART = window.ART || { eggG: [0, 0, 16, 16], eggY: [16, 0, 16, 16], eggR: [32, 0, 16, 16], eggB: [48, 0, 16, 16], red: [64, 0, 16, 16], cloud: [80, 0, 16, 16], key: [96, 0, 16, 16], face: [112, 0, 16, 16] };
  function grab(v, pal) {
    var p = VR.pic(128, 16); [[0x80, 0], [0x80, 2], [0x80, 1], [0x80, 3], [0xA0, 1], [0xCA, 3], [0xEE, 2], [0x0E, 5]].forEach(function (q, i) { VR.obj(p, v, 0x8000, q[0], pal, q[1], i * 16, 0, { w: 2 }); });
    DS.img.art = p.done(); L.art = true; try { DS.save("yoshi_art", p.c.toDataURL()); } catch (e) {}
  }
  L.init = function () { var s = DS.load("yoshi_art", null); if (s) { var im = new Image(); im.onload = function () { DS.img.art = im; L.art = true; }; im.src = s; } };
  function people(V) {      // いま上の画面に出ている人物を，図の上にも写す
    if (whoBusy) return; whoBusy = true; var x = V.cx, y = V.cy;
    VR.many([[VR.OAM, 544], [VR.VRAM + 0x8000, 0x4000], [VR.PAL + 256, 256], [VR.REG + 1, 1]], function (a) {
      whoBusy = false; if (!a || (a[3][0] & 7) !== 2) return; var p = VR.pic(256, 224), o = a[0], c = new Uint32Array(256), i; c.set(VR.rgb(a[2]), 128);
      for (i = 127; i > 4; i--) { var hi = o[512 + (i >> 2)] >> (i & 3) * 2, sx = o[i * 4] - (hi & 1 ? 256 : 0), sy = o[i * 4 + 1], at = o[i * 4 + 3]; if (sy >= 0xF0 || sx <= -16) continue; VR.obj(p, a[1], 0, o[i * 4 + 2] | (at & 1) << 8, c, at >> 1 & 7, sx, sy + 1, { w: hi & 2 ? 2 : 1, flip: at & 0x40, vflip: at & 0x80 }); }
      L.who = { c: p.done(), x: x, y: y };
    });
  }
  L.inside = function (V) { return V.mode === 0x0F || V.mode === 0x10; };
  L.tick = function (V, showing, first) {
    if (first) { key = ""; steady = 0; L.room = next = null; L.who = null; }      // 状態を読みこんだ直後は，同じ場面でも別の部屋かもしれない
    age++; rom(); if (!R) return;
    if (age % 20 === 1) DS.read(0x7E02B8, 72, function (b) { if (b) L.score = b; });
    if (V.mode === 0x0F && V.level < 72 && V.level % 12 < 11) {
      if (V.level !== L.lv) { L.room = next = null; seen = {}; explore(V.level); }
      if (steady < 3) { steady++; return; } var k = V.level + ":" + V.sprlo + ":" + V.sprhi;
      if (!key && L.rooms.done) { key = k + ":" + age; load(V); } else if (key && age % 7 === 0) refresh(); if (showing && age % 2 === 0 && !V.pause) people(V);
    } else if (V.mode !== 0x10) { steady = 0; key = ""; next = null; L.who = null; if (V.mode < 0x0B || V.mode > 0x10) L.room = null; }
  };
  // 図の (ox, oy) からを，画面の枠へ
  L.draw = function (x, y, w, h, s, ox, oy, who) {
    var g = DS.g, C = L.room; if (!C) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingEnabled = s < 0.75; g.drawImage(C.c, x - ox * s, y - oy * s, C.w * s, C.h * s);
    if (who && L.who) g.drawImage(L.who.c, x + (L.who.x - C.x0 - ox) * s, y + (L.who.y - C.y0 - oy) * s, 256 * s, 224 * s); g.restore();
  };
  return L;
})();
