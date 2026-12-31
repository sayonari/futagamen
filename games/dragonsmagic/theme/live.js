/* ドラゴンズマジック：遊んでいるゲームのメモリ・ROM・VRAM から，面の全体図と，玉・出口・敵の置き場，城の絵を読む（素材のファイルは無い）．
 *   面の並び … $7E2000 に 16×16 のマスの値（背景の並びと同じ書き方）が，そのまま全部ある．広さは $0BBE，$0BC0（点）
 *   置いてある物 … ROM バンク 1．1つ 5 バイト（横 2，縦 2，種類 1）．$7E0D9E から 6 バイトずつの頭が様子（0 まだ，1 もう無い）
 *   足場・ロープ・出口の四角 … $0B84 の指す所（バンク 1）．1つ 7 バイト（横 2，縦 2，幅，高さ，種類）．種類 $3B 出口，$3C ぬけ道
 *   DM.pic（面の絵），DM.objs，DM.exits，DM.spr（絵），DM.castle（城の絵） */
window.DM = (function () {
  "use strict";
  // 面ごとの，置いてある物の表（ROM の $01:xxxx）
  var OBJ = [0xCBB5, 0xCE99, 0xD473, 0xD591, 0, 0xCDAF, 0xD3A4, 0xD5FE, 0xD052, 0xCD21, 0xCFB5, 0xCF1D, 0, 0xD32F, 0xD524, 0xD1F0, 0xD5F7, 0, 0xCC75, 0xD58A, 0xCE38, 0xD292, 0xD0E0, 0xCAA9];
  // 中身の絵（人物の絵の番号）
  var ART = { 0x21: 0x44, 0x22: 0x46, 0x23: 0x2E, 0x24: 0x88, 0x25: 0x28, 0x26: 0x40, 0x27: 0x42, 0x2A: 0x2A };
  var L = { pic: null, objs: [], exits: [], ropes: [], spr: {}, castle: null, key: "", paths: null, at: null }, busy = false, last = "", age = 0, cAge = -999, cKey = "";
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  function s16(v) { return v > 32767 ? v - 65536 : v; }
  function sum(b) { var s = 7; for (var i = 0; i < b.length; i++) s = (s * 31 + b[i]) | 0; return s; }
  function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  function load(V) {
    var key = V.st + ":" + V.w + "x" + V.h + ":" + V.rp, w = V.w >> 4, h = V.h >> 4, ob = OBJ[V.st]; busy = true;
    VR.many([[0x7E2000, w * h * 2], [VR.VRAM, 0x10000], [VR.PAL, 512], [0x010000 | V.rp, 900], [0x010000 | ob, 330]], function (a) {
      busy = false; if (!a || DS.V.st + ":" + DS.V.w + "x" + DS.V.h + ":" + DS.V.rp !== key) return; var m = a[0], id = key + sum(m), i, j, x, y;
      if (id !== last || !L.pic) {
        last = id; var p = VR.pic(w * 16, h * 16), pal = VR.rgb(a[2]);
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var e = u16(m, (y * w + x) * 2); for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) VR.sfc(p, a[1], 0x8000, (e & 0xFC00) | (e + (e & 0x4000 ? 1 - i : i) + 16 * (e & 0x8000 ? 1 - j : j)) & 1023, 4, pal, x * 16 + i * 8, y * 16 + j * 8); }
        L.pic = p.done();
      }
      sprites(a[1], a[2]);
      if (L.key !== key) {
        L.key = key; L.objs = []; L.exits = []; L.ropes = [];
        for (i = 0; i < 128; i++) { var o = i * 7; if (o + 7 > 900 || u16(a[3], o) === 0xFFFF) break; var r = { x: u16(a[3], o), y: u16(a[3], o + 2), w: a[3][o + 4], h: a[3][o + 5], t: a[3][o + 6] }; if (r.t === 0x3B || r.t === 0x3C) L.exits.push(r); }
        for (i = 0; i < 64; i++) { o = i * 5; if (u16(a[4], o) === 0xFFFF) break; L.objs.push({ i: i, x: u16(a[4], o), y: u16(a[4], o + 2), t: a[4][o + 4], s: 0 }); }
      }
      state();
    });
  }
  function sprites(v, pb) {
    var pal = VR.rgb(pb); Object.keys(ART).forEach(function (k) { if (L.spr[k]) return; var p = VR.pic(16, 16), n = 0; VR.obj(p, v, 0, ART[k], pal, 1, 0, 0, { w: 2 }); for (var i = 0; i < 256; i++) if (p.px[i]) n++; if (n > 20 && n < 250) { L.spr[k] = p.done(); if (L.onArt) L.onArt(); } });
  }
  function state() { if (!L.objs.length) return; var k = L.key; DS.read(0x7E0D9E, 390, function (b) { if (!b || L.key !== k) return; L.objs.forEach(function (o) { o.s = b[o.i * 6]; }); }); }
  L.boss = function (st) { return st === 4 || st === 12 || st === 17; };
  // 面の中にいるとき
  L.stage = function (V) {
    if (busy || !window.VR || L.boss(V.st) || !OBJ[V.st] || V.w < 256 || V.h < 200 || V.w * V.h > 0x800000 || V.w & 15) return; var key = V.st + ":" + V.w + "x" + V.h + ":" + V.rp;
    if (key !== L.key) { if (L.at !== key) { L.at = key; age = DS.tick; L.pic = null; L.objs = []; L.exits = []; } if (DS.tick - age > 6 && (DS.tick - age) % 8 === 0) load(V); return; }
    if ((DS.tick - age) % 60 === 0) load(V); else if (DS.tick % 6 === 0) state();
  };
  // 城の見取り図にいるとき：背景 2 が城，背景 1 が通った面の小さな絵
  L.hub = function (V, k) {
    if (busy || !window.VR || k === cKey && DS.tick - cAge < 90 || DS.tick - cAge < 12) return; cAge = DS.tick; busy = true;
    VR.sfcBg(function (b) { if (!b) { busy = false; return; } VR.sfcBg(function (f) { busy = false; if (!f || b.width !== 512) return; cKey = k; var c = mk(512, 512), g = c.getContext("2d"), q = g.createLinearGradient(0, 0, 0, 240); if (q) { q.addColorStop(0, "#101850"); q.addColorStop(1, "#b8b0d0"); } g.fillStyle = q || "#304080"; g.fillRect(0, 0, 512, 512); g.drawImage(b, 0, 0); g.drawImage(f, 0, 0); L.castle = c; if (L.onCastle) L.onCastle(c); }, 0); }, 1);
  };
  // 面と面をつなぐ道（ROM）
  L.roads = function () {
    if (L.paths || busy || !window.VR) return; busy = true; VR.many([[0x01F1E0, 62], [0x01F220, 0x780]], function (a) { busy = false; if (!a) return; var P = []; for (var i = 0; i < 31; i++) { var o = u16(a[0], i * 2) - 0xF220, l = []; for (var n = 0; n < 60; n++, o += 6) { l.push([s16(u16(a[1], o)), s16(u16(a[1], o + 2))]); if (u16(a[1], o + 4) === 0xFFFF) break; } P.push(l); } L.paths = P; });
  };
  return L;
})();
