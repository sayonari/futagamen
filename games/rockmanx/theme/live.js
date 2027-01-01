/* ロックマンX：ROM の圧縮された絵（ボスの顔・武器の印）と，本体のメモリのコースのデータから，ステージの全体図をその場で組み立てる（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.face(k)      … ボスの顔 40×48（1〜8．ステージの番号と同じ）
 *   LV.weapon(k)    … 武器の印 16×16（0 バスター，1〜8）　LV.pic.x／tank0〜2 … エックスの顔，サブタンク（空・半分・満タン）
 *   LV.items[k]     … ステージ k の [{t "heart" "tank" "capsule" "door", x, y, bit}]（ROM の置き場所の表から）
 *   LV.map          … いまのステージ {stage, at(画面x, 画面y) → 128×128 の絵か null, x0, y0, x1, y1（画面の数）} */
window.LV = (function () {
  "use strict";
  var L = { ready: false, on: false, pic: {}, items: [], map: null }, B = {}, fly = 0, need = [], left = 0;
  function pc(a) { return (a >> 16 & 0x7F) << 15 | a & 0x7FFF; }
  function r8(o) { var b = B[o >> 15]; return b ? b[o & 0x7FFF] : 0; }
  function u16(o) { return r8(o) | r8(o + 1) << 8; }
  function rgb(w) { var r = w & 31, g = w >> 5 & 31, b = w >> 10 & 31; return (0xFF000000 | (b << 3 | b >> 2) << 16 | (g << 3 | g >> 2) << 8 | (r << 3 | r >> 2)) >>> 0; }
  function pal(o) { var p = new Uint32Array(16), i; for (i = 1; i < 16; i++) p[i] = rgb(u16(o + (i - 1) * 2)); return p; }
  // ゲームの圧縮：8 個ごとに「どれが生の値か」の印と，残りをうめる値
  function dec(i) { var o = 0x376FA + i * 5, n = u16(o) + 7 >> 3, q = pc(u16(o + 2) | r8(o + 4) << 16), out = new Uint8Array(n * 8), z = 0, c, f, k; while (n--) { c = r8(q++); f = r8(q++); for (k = 0; k < 8; k++) out[z++] = c << k & 0x80 ? r8(q++) : f; } return out; }
  function put(p, d, t, pl, x, y, hf) { VR.sfc(p, d, 0, t & 1023 | (hf ? 0x4000 : 0), 4, pl, x, y); }
  var faces = [], weps = [];
  function setup() {
    var d = dec(82), i, j, k, p, pw = pal(0x2DF82), pt = pal(0x2DFA2), px = pal(0x2DF02); function q(t, pl, mir) { p = VR.pic(16, 16); for (j = 0; j < 4; j++) put(p, d, mir ? t[j >> 1] : t[j], pl, (j & 1) * 8, (j >> 1) * 8, mir && j & 1); return p.done(); }
    for (k = 0; k < 9; k++) { var t = k < 8 ? 144 + k * 2 : 176; weps.push(q([t, t + 1, t + 16, t + 17], pw)); } L.pic.tank2 = q([129, 136], pt, true); L.pic.tank1 = q([122, 136], pt, true); L.pic.tank0 = q([121, 130], pt, true); L.pic.x = q([219, 220, 235, 236], px);
    d = dec(55); var P = [0, 0x2DA42, 0x2DA62, 0x2DA82, 0x2DAA2].map(function (o) { return o ? pal(o) : null; }), rows = function (b) { return [0, 1, 2, 3, 4, 5].map(function (r) { return b + r * 16; }); };
    // 1〜8：[左上のタイル, 色, 左右対称か, 行のタイル]
    var S = [null, [rows(0x106), 1], [[0x1CA, 0x1DA, 0x1E0, 0x1F0, 0x1E6, 0x1F5], 4], [rows(0x100), 2], [rows(0x161), 1, 1], [rows(0x16A), 3], [[0x1C1, 0x1D1, 0x1C4, 0x1D4, 0x1C7, 0x1D7], 3, 1], [rows(0x10B), 1], [rows(0x164), 3]];
    for (k = 1; k < 9; k++) { var s = S[k], w = s[2] ? 48 : 40, r; p = VR.pic(w, 48); for (r = 0; r < 6; r++) for (i = 0; i < w / 8; i++) { if (k === 5 && i === 4 && r < 3 || k === 2 && r === 5 && i > 2) continue; var c = s[2] && i > 2 ? 5 - i : i; put(p, d.subarray((s[0][r] - 16 + c) * 32), 0, P[s[1]], i * 8, r * 8, s[2] && i > 2); } faces[k] = p.done(); }
    for (k = 0; k < 13; k++) L.items.push(events(k)); L.ready = true;
  }
  L.face = function (k) { return faces[k]; }; L.weapon = function (k) { return weps[k]; };
  function events(k) {      // 列ごとに [種類, 縦2, 番号, 細かい番号, 横2]．横の最上位の印で列が終わる
    var o = 0x28000 + (u16(0x282C2 + k * 2) & 0x7FFF), end = k < 12 ? 0x28000 + (u16(0x282C4 + k * 2) & 0x7FFF) : o + 60, out = [], t, y, i, s, x; while (o < end - 8) { if (r8(o++) === 255) break; do { t = r8(o); y = u16(o + 1); i = r8(o + 3); s = r8(o + 4); x = u16(o + 5); o += 7; var X = x & 0x7FFF; if (X > 8191 || y > 6143) break; if (t === 0 && i === 11) out.push({ t: "heart", x: X, y: y, bit: s }); else if (t === 0 && i === 5 && s & 0xF0 && !(s & 15)) out.push({ t: "tank", x: X, y: y, bit: s }); else if (t === 3 && i === 0x4D) out.push({ t: "capsule", x: X, y: y, bit: { 4: 2, 5: 1, 8: 8 }[k] || 0 }); else if (t === 0 && i === 7) out.push({ t: "door", x: X, y: y }); } while (!(x & 0x8000) && o < end); }
    if (k === 2) out.push({ t: "capsule", x: 1660, y: 424, bit: 4 }); return out;
  }
  // ---- ステージの全体図 ----
  var busy = false, stay = 0, key = "";
  function build() {
    if (busy) return; busy = true; var V = DS.V, tp = V.tp | V.tpb << 16, st = V.stage; VR.many([[0x7E2000, 0x6600], [0x7EE800, 0x400], [tp, 0x2000], [VR.VRAM + 0x2000, 0x8000], [0x7E0300, 256]], function (a) {
      busy = false; if (!a || DS.V.stage !== st || !L.on) return; var pl = VR.rgb(a[4]), T = a[2], R = a[0], A = a[1], used = {}, scr = {}, t16 = {}, i; for (i = 0; i < 128; i += 16) pl[i] = 0;
      function half(n) { if (t16[n]) return t16[n]; var f = { w: 16, h: 16, px: new Uint32Array(256) }, h = new Uint32Array(64), j, x, y; if (n * 8 + 8 <= T.length) for (j = 0; j < 4; j++) VR.sfc(f, a[3], 0, T[n * 8 + j * 2] | T[n * 8 + j * 2 + 1] << 8, 4, pl, (j & 1) * 8, (j >> 1) * 8); for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) { var r = 0, g = 0, b = 0, c = 0; for (j = 0; j < 4; j++) { var w = f.px[(y * 2 + (j >> 1)) * 16 + x * 2 + (j & 1)]; if (w) { c++; r += w & 255; g += w >> 8 & 255; b += w >> 16 & 255; } } if (c > 1) h[y * 8 + x] = (0xFF000000 | (b / c | 0) << 16 | (g / c | 0) << 8 | r / c | 0) >>> 0; } return (t16[n] = h); }
      function screen(s) { if (scr[s] !== undefined) return scr[s]; if ((s + 1) * 512 > R.length) return (scr[s] = null); var p = VR.pic(128, 128), k, z, any = false; for (k = 0; k < 256; k++) { var h = half((R[s * 512 + k * 2] | R[s * 512 + k * 2 + 1] << 8) & 0x3FF), o = (k >> 4) * 8 * 128 + (k & 15) * 8; for (z = 0; z < 64; z++) if (h[z]) { p.px[o + (z >> 3) * 128 + (z & 7)] = h[z]; any = true; } } return (scr[s] = any ? p.done() : null); }
      var m = { stage: st, x0: 32, y0: 32, x1: 0, y1: 0, at: function (x, y) { return x < 0 || y < 0 || x > 31 || y > 31 ? null : screen(A[y * 32 + x]); } }, cnt = {}, row = DS.V.y >> 8; for (i = 0; i < 1024; i++) cnt[A[i]] = (cnt[A[i]] || 0) + 1; m.used = function (x, y) { var s = A[y * 32 + x]; return (cnt[s] < 30 || y === row) && !!screen(s); };
      for (i = 0; i < 1024; i++) if (m.used(i & 31, i >> 5)) { m.x0 = Math.min(m.x0, i & 31); m.x1 = Math.max(m.x1, (i & 31) + 1); m.y0 = Math.min(m.y0, i >> 5); m.y1 = Math.max(m.y1, (i >> 5) + 1); } L.map = m;
    });
  }
  // ---- 値が届くたび ----
  L.tick = function (V, first) {
    if (first) { L.map = null; stay = 0; key = ""; } if (!need.length && !L.ready && !left) { need = [0x05, 0x06]; for (var i = 0; i < 0x30; i++) if (need.indexOf(i) < 0) need.push(i); left = need.length; }
    for (var k = 6; k > 0 && need.length && fly < 6; k--) (function (n) { fly++; DS.read((n | 0x80) << 16 | 0x8000, 0x8000, function (b) { fly--; if (!b) { need.push(n); return; } B[n] = b; if (--left === 0) setup(); }); })(need.shift());
    L.select = V.m1 === 2 && V.m2 === 0 && V.m3 === 1; L.on = V.m1 === 2 && V.m2 === 4 && V.m3 >= 4 && V.m3 < 10; if (!L.on) { stay = 0; if (!L.select) return; L.map = null; key = ""; return; }
    if (L.map && L.map.stage !== V.stage) L.map = null; var k2 = V.stage + ":" + V.tp; if (!V.paused && V.hp & 127 && V.bright === 15 && V.x) { if (k2 !== key) { stay = 0; key = k2; } if (++stay === 6 || !L.map && stay > 6 && stay % 10 === 0) build(); } else if (stay < 6) stay = 0;
  };
  return L;
})();
