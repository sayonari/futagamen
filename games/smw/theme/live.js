/* ゲームのメモリと VRAM から，コースの全体図・人物・字・世界の地図を，その場で本物の絵のまま組み立てる（素材のファイルは無い）．
 *   LV.tick(V)      … 値が届くたびに呼ぶ．要るときにだけ大きなまとまりを読む
 *   LV.course       … いまのコース {c:全体図の canvas, w, h, bg:遠景の canvas, dx, dy, coins:[[x,y]…], mid, goal, ready}．無ければ null
 *   LV.draw(V, x, y, w, h, 倍率, ox, oy, {who}) … 全体図の (ox, oy) からを画面の枠に描く
 *   LV.world        … 世界の地図 {c, x, y, w, h}（コースの外にいる間だけ新しくなる）
 *   LV.name(番号)    … そのコースの名前の絵（世界の地図の画面から写したもの．白い字の canvas）か null */
window.LV = (function () {
  "use strict";
  var L = { course: null, world: null, art: false }, ROW = 27, SCR = 0x1B0, busy = false, lastKey = "", age = 0, who = null, whoBusy = false, names = {}, band = null, bandImg = null, wBusy = false, vis = 0;

  // ---- 字とアイテムの絵：一度読めたら端末に覚えておく ----
  var FONT = { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ.,×-!"], daku: "none" };
  window.ART = window.ART || { mush: [0, 0, 16, 16], fire: [16, 0, 16, 16], star: [32, 0, 16, 16], cape: [48, 0, 16, 16], coin: [64, 0, 16, 16], block: [80, 0, 16, 16], egg: [96, 0, 16, 16] };
  function toImg(url, cb) { var im = new Image(); im.onload = function () { cb(im); }; im.src = url; }
  L.init = function () {
    var s = DS.load("smw_pic", null); if (!s) return;
    toImg(s.font, function (im) { DS.font(im, FONT); }); toImg(s.art, function (im) { DS.img.art = im; L.art = true; });
    var n = DS.load("smw_name", {}); Object.keys(n).forEach(function (k) { toImg(n[k], function (im) { names[k] = im; }); });
  };
  function grab(b16) {      // b16(番号)＝いまのコースの 16×16 の絵を返す関数
    VR.many([[VR.VRAM + 0x8000, 0x400], [VR.VRAM + 0xC000, 0x1000], [VR.PAL, 512]], function (a) {
      if (!a) return; var f = VR.pic(128, 32), i, one = [0, 0, 0xFFFFFFFF, 0xFFFFFFFF];      // 1 は字の黒いふち
      for (i = 0; i < 41; i++) VR.gb(f, a[0], i * 16, one, (i & 15) * 8, (i >> 4) * 8, 0, 0, true);
      var o = VR.pic(112, 16), pal = VR.rgb(a[2]); [[0x24, 4], [0x26, 5], [0x48, 2], [0x0E, 2]].forEach(function (q, k) { VR.obj(o, a[1], 0, q[0], pal, q[1], k * 16, 0, { w: 2 }); });
      if (b16) [[0x2B, 4], [0x124, 5]].forEach(function (q) { var t = b16(q[0]); if (t) for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) o.px[y * 112 + q[1] * 16 + x] = t[y * 16 + x]; });
      f.done(); o.done(); DS.font(f.c, FONT); DS.img.art = o.c; L.art = true; try { DS.save("smw_pic", { font: f.c.toDataURL(), art: o.c.toDataURL() }); } catch (e) {}
    });
  }

  // ---- コースの全体図 ----
  function load(V) {
    var ns = Math.max(1, Math.min(32, V.screens)), vert = V.vert & 1, n = vert ? ns * 0x200 : ns * SCR, key = lastKey; busy = true;
    VR.many([[0x7EC800, n], [0x7FC800, n], [0x7E0FBE, 0x400], [0x0D8000, 0x8000], [VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50], [0x7E0701, 2]], function (a) {
      busy = false; if (!a || key !== lastKey) return;
      var pal = VR.rgb(a[5]), chr = (a[6][0x0B] & 15) << 13, cache = {}, v = a[4];
      function b16(k, scr) {      // 16×16 の1マス＝8×8 を4枚（左上・左下・右上・右下の順）．縦の土管（$133〜$13A）は，横のコースでは画面ごとに色が変わる（$05:8776 の表．4画面でひと回り）
        var pipe = !vert && scr !== undefined && k >= 0x133 && k <= 0x13A, id = pipe ? k + 0x1000 * (1 + (scr & 3)) : k; if (cache[id] !== undefined) return cache[id]; var at = pipe ? [0x0AB0, 0x04E0, 0x0AF0, 0x0B30][scr & 3] + (k - 0x133) * 8 : (a[2][k * 2] | a[2][k * 2 + 1] << 8) - 0x8000, p = null;
        if (at >= 0 && at < 0x7FF8) { p = { w: 16, h: 16, px: new Uint32Array(256) }; for (var i = 0; i < 4; i++) VR.sfc(p, v, chr, a[3][at + i * 2] | a[3][at + i * 2 + 1] << 8, 4, pal, (i >> 1) * 8, (i & 1) * 8); p = p.px; }
        return (cache[id] = p);
      }
      var C = { ns: ns, vert: vert, lo: a[0], hi: a[1], w: vert ? 512 : ns * 256, h: vert ? ns * 256 : ROW * 16, key: key, b16: b16, at: 0, back: a[7][0] | a[7][1] ? VR.rgb(a[7])[0] : pal[0] };      // 空の色は固定色（$0701）で塗られる
      C.c = document.createElement("canvas"); C.c.width = C.w; C.c.height = C.h; C.g = C.c.getContext("2d");
      C.dx = V.c2x - V.cx / 2; C.mode = a[6][5] & 7;
      VR.sfcBg(function (c) { C.bg = C.mode === 1 ? c : null; }, 1);
      if (!L.fresh) { L.fresh = true; grab(b16); }
      L.next = C;
    });
  }
  // 通し番号 i のマスの位置（マス）
  function pos(C, i) { if (C.vert) { var s = i >> 9, r = i & 0x1FF; return [(r & 15) + (r >> 8) * 16, s * 16 + (r >> 4 & 15)]; } var m = i % SCR; return [(i / SCR | 0) * 16 + (m & 15), m >> 4]; }
  function paint(C, i) {
    var q = pos(C, i), t = C.b16((C.lo[i] | C.hi[i] << 8) & 0x1FF, q[0] >> 4), im = C.im || (C.im = C.g.createImageData ? C.g.createImageData(16, 16) : null); if (!im || !im.data || !im.data.buffer) return;
    var px = C.buf || (C.buf = new Uint32Array(im.data.buffer)); if (t) px.set(t); else px.fill(0); C.g.putImageData(im, q[0] * 16, q[1] * 16);
  }
  function survey(C) {      // 目印：ヨッシーコイン，中間のテープ，ゴール，3UP ムーン
    C.coins = []; C.mid = null; C.goal = null; C.moon = null;
    for (var i = 0; i < C.lo.length; i++) { if (C.hi[i]) continue; var k = C.lo[i], q; if (k !== 0x2D && k !== 0x38 && k !== 0x39 && k !== 0x6E) continue; q = pos(C, i); if (k === 0x2D) C.coins.push(q); else if (k === 0x38) C.mid = q; else if (k === 0x39) { if (!C.goal || q[1] < C.goal[1]) C.goal = q; } else C.moon = q; }
  }
  L.step = function () {      // 描く係から呼ぶ：少しずつ組み立てる
    var C = L.next || L.course; if (!C || C.at >= C.lo.length) return; var end = Math.min(C.lo.length, C.at + (C.at ? 1300 : 2600)); for (; C.at < end; C.at++) paint(C, C.at);
    if (C.at >= C.lo.length) { survey(C); C.ready = true; if (L.next === C) { L.course = C; L.next = null; } }
  };
  function refresh() {      // 取ったコイン・こわしたブロックを写す
    var C = L.course; if (!C || !C.ready || busy) return; busy = true;
    VR.many([[0x7EC800, C.lo.length], [0x7FC800, C.lo.length]], function (a) {
      busy = false; if (!a || C !== L.course || C.key !== lastKey) return; var n = 0, i;
      for (i = 0; i < C.lo.length; i++) if (a[0][i] !== C.lo[i] || a[1][i] !== C.hi[i]) { C.lo[i] = a[0][i]; C.hi[i] = a[1][i]; paint(C, i); n++; } if (n) survey(C);
    });
  }
  // ---- 人物（いま画面に出ているもの） ----
  function people(V) {
    if (whoBusy) return; whoBusy = true;
    VR.many([[VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000], [VR.PAL + 256, 256], [VR.REG + 1, 1]], function (a) {
      whoBusy = false; if (!a) return; var p = VR.pic(256, 224), o = a[0], c = new Uint32Array(256), i; c.set(VR.rgb(a[2]), 128); if ((a[3][0] & 7) !== 3) return;
      for (i = 127; i >= 0; i--) {
        var hi = o[512 + (i >> 2)] >> (i & 3) * 2, x = o[i * 4] - (hi & 1 ? 256 : 0), y = o[i * 4 + 1], n = o[i * 4 + 2], at = o[i * 4 + 3], big = hi & 2; if (y >= 0xF0 || y < 32 && x > 100 && x < 140 || x <= -16) continue;
        VR.obj(p, a[1], 0, n | (at & 1) << 8, c, at >> 1 & 7, x, y + 1, { w: big ? 2 : 1, flip: at & 0x40, vflip: at & 0x80 });
      }
      who = { c: p.done(), x: V.cx, y: V.cy };
    });
  }
  // ---- 世界の地図 ----
  function world(V) {
    if (wBusy) return; wBusy = true;
    VR.sfcBg(function (b2, i2) { if (!b2) { wBusy = false; return; } VR.sfcBg(function (b1) {
      wBusy = false; if (!b1 || DS.V.mode !== 0x0E) return; var sub = V.submap > 0, w = sub ? 224 : 512, h = sub ? 168 : 512, x0 = sub ? (i2.x + 16) & 511 : 0, y0 = sub ? (i2.y + 40) & 511 : 0, c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d");
      [b2, b1].forEach(function (b) { for (var j = -1; j < 1; j++) for (var i = -1; i < 1; i++) g.drawImage(b, -x0 + (i + 1) * 512, -y0 + (j + 1) * 512); });
      L.world = { c: c, w: w, h: h, sub: V.submap, sx: i2.x, sy: i2.y, x0: x0, y0: y0 };
    }, 0); }, 1);
  }
  function readName() {      // コースの名前：上の段の字（BG3 の 3〜4 段目）を写す
    VR.many([[VR.VRAM + 0xA000 + 3 * 64, 128], [VR.VRAM + 0x8000, 0x2000]], function (a) {
      if (!a) return; var k = Array.prototype.join.call(a[0]); if (k === band) return; band = k; var p = VR.pic(160, 16), n = 0, ink = [0, 0, 0, 0xFFFFFFFF];
      for (var r = 0; r < 2; r++) for (var x = 11; x < 31; x++) { var m = r * 64 + x * 2, e = a[0][m] | a[0][m + 1] << 8; if ((e & 1023) < 0x200) VR.gb(p, a[1], (e & 1023) * 16, ink, (x - 11) * 8, r * 8, e & 0x4000, e & 0x8000, true); }
      for (var i = 0; i < p.px.length; i++) if (p.px[i]) n++; bandImg = n > 20 ? p.done() : null;
    });
  }
  L.name = function (n) { return names[n] || null; };
  L.key = function (V) { return V.course + ":" + V.screens + ":" + (V.vert & 1); };
  var wasLevel = false, steady = 0;
  L.tick = function (V, showing, first) {
    if (first) wasLevel = false;      // 状態を読みこんだ直後は，同じ「コースの中」でも別のコースかもしれない
    age++; var boss = V.mode === 0x14 && V.boss & 0x80, level = V.mode === 0x14 && !boss; if (boss) L.course = L.next = null;      // ボスの部屋（$0D9B のいちばん上のビット）は，マスの並びを使わないので図にしない
    if (level) {
      if (!wasLevel) { steady = 0; lastKey = ""; if (bandImg && V.course) { names[V.course] = bandImg; try { var s = DS.load("smw_name", {}); s[V.course] = bandImg.toDataURL(); DS.save("smw_name", s); } catch (e) {} } }
      if (steady < 3) steady++; else {
        if (!lastKey) { lastKey = L.key(V) + ":" + age; load(V); } else if (age % 8 === 0) refresh();
        if (showing && age % 2 === 0) people(V);
      }
    } else { who = null; if (V.mode === 0x0E) { if (wasLevel || !L.world || age % 10 === 0) world(V); if (age % 3 === 0) readName(); } if (V.mode < 0x0B) { L.course = null; } }
    wasLevel = level;
  };
  L.retry = function () { if (!busy) lastKey = ""; };
  L.draw = function (V, x, y, w, h, s, ox, oy, op) {
    var g = DS.g, C = L.course; op = op || {}; if (!C) return false; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingEnabled = s < 1;
    var b = C.back; g.fillStyle = "rgb(" + (b & 255) + "," + (b >> 8 & 255) + "," + (b >> 16 & 255) + ")"; g.fillRect(x, y, w, h);
    // 遠景：横は半分の速さで流れる．縦は絵の 192〜432 段だけがいつも見える所なので，それより高い図では引きのばして敷く
    if (C.bg) { var bx = ((C.dx + ox / 2) % 512 + 512) % 512, hh = h / s, tall = hh > 240, by = tall ? 192 : Math.max(0, Math.min(432 - hh, V.c2y + (oy - (V.cy > 0x7FFF ? 0 : V.cy)) / 2)), sh = tall ? 240 : hh, i; for (i = 0; (i * 512 - bx) * s < w; i++) g.drawImage(C.bg, 0, by, 512, sh, x + (i * 512 - bx) * s, y, 512 * s, h); if (!op.clear) { g.fillStyle = "rgba(10,20,50,.18)"; g.fillRect(x, y, w, h); } }
    g.drawImage(C.c, x - ox * s, y - oy * s, C.w * s, C.h * s);
    if (who && op.who) g.drawImage(who.c, x + (who.x - ox) * s, y + (who.y - oy) * s, 256 * s, 224 * s);
    g.restore(); return true;
  };
  return L;
})();
