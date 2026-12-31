/* ストリートファイターII：遊んでいるゲームの RAM・VRAM・ROM から，人物の絵と当たり判定を読む（素材のファイルは無い）
 *   SL.tick(V)   … 値が届くたびに呼ぶ
 *   SL.snap      … {c: 人物・飛び道具の絵（256×224）, cam, P: [{x, y, boxes}], shots: […]}   当たり判定の箱は [左, 上, 右, 下, 種類]（世界の座標）
 *                   種類：h＝やられる所，w＝特別に弱い所，a＝攻撃の当たる所，p＝体のぶつかる所
 *   SL.face[人物] … {c: 立ち姿の絵, hx, hy: 頭のまん中, right: 右向きか} */
window.SL = (function () {
  "use strict";
  var L = { snap: null, face: {}, tab: {} }, skew = 0, busy = false, age = 0, wait = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; } function s16(b, o) { var v = u16(b, o); return v > 32767 ? v - 65536 : v; } function s8(v) { return v > 127 ? v - 256 : v; }
  function table(p) { if (L.tab[p]) return L.tab[p]; if (!wait[p]) { wait[p] = 1; DS.read(SF.box + p, Math.min(0xE00, 0x10000 - p), function (b) { delete wait[p]; if (b) L.tab[p] = b; }); } return null; }
  var KIND = [[0, 0x3A, 4, "h"], [2, 0x3B, 4, "h"], [4, 0x3C, 4, "h"], [6, 0x3D, 4, "w"], [8, 0x3E, 12, "a"], [10, 0x3F, 4, "p"]];
  function boxes(r, o, shot) {
    var t = table(u16(r, o + 0x22)), x = s16(r, o + 7), y = s16(r, o + 0xA), f = r[o + 0x14] & 0x40 ? -1 : 1, out = []; if (!t) return out;
    KIND.forEach(function (k) { var i = r[o + k[1]]; if (!i || shot && k[3] !== "a") return; var e = u16(t, k[0]) + i * k[2]; if (e + 4 > t.length) return; var cx = x + s8(t[e]) * f, cy = y - s8(t[e + 1]), w = t[e + 2], h = t[e + 3]; if (w && h) out.push([cx - w, cy - h, cx + w, cy + h, k[3]]); }); return out;
  }
  function person(o, v, pal, set, sx, rec, ch, right, boxs, cam) {      // 立っている姿を1枚だけ写しておく（人物は組の色で見分ける）
    var p = VR.pic(112, 120), n = 0, i, x0 = Math.round(sx) - 56, y0 = 84; for (i = 127; i >= 0; i--) { var y = o[i * 4 + 1], h = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, x = o[i * 4] - (h & 1 ? 256 : 0), at = o[i * 4 + 3]; if ((at >> 1 & 7) !== set || y < 60 || y > 200) continue; if (x < x0 - 8 || x > x0 + 104) continue; n++; VR.obj(p, v, 0, (o[i * 4 + 2] | (at & 1) << 8), pal, set, x - x0, y + 1 - y0, { flip: at & 64, vflip: at & 128, w: h & 2 ? 2 : 1 }); }
    if (n < 6) return; var m = 0; for (i = 0; i < p.px.length; i += 5) if (p.px[i]) m++; if (m < 250) return; var top = -1, sum = 0, cnt = 0; for (i = 0; i < p.px.length; i++) if (p.px[i]) { var yy = i / 112 | 0; if (top < 0) { var run = 0; for (var q = i; q < i + 112 && q < p.px.length; q++) if (p.px[q]) run++; if (run < 4) continue; top = yy; } if (yy < top + 18) { sum += i % 112; cnt++; } else break; }
    rec[ch] = { c: p.done(), hx: cnt ? sum / cnt : 56, hy: Math.max(0, top) + 15, right: right }; if (L.gotFace) L.gotFace(ch, rec[ch]);
  }
  L.tick = function (V) {
    age++; if (!SF.fight(V)) { L.snap = null; return; } if (busy) return; busy = true;
    var want = SF.want ? SF.want() : [[VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000], [VR.PAL, 512], [SF.base, 0x400], [SF.proj, 0xA0], [SF.cam, 2]]; want.push([VR.OAM, 512]); VR.many(want, function (a) {      // 人物の表を前後で2回読み，読む間に コマが進んでいたら（絵が まざるので）使わない
      busy = false; if (!a) return; var z = a.pop(), j = 0; while (j < 512 && z[j] === a[0][j]) j++; if (j < 512 && ++skew < 3) return; skew = 0; if (SF.snap) return SF.snap(a, person, L); var o = a[0], v = a[1], pal = VR.rgb(a[2]), r = a[3], cam = s16(a[5], 0), p = VR.pic(256, 224), i; if (!r[0] || !r[0x200]) return;
      for (i = 127; i >= 0; i--) { var y = o[i * 4 + 1]; if (y >= 224 || y < 24 || (o[i * 4 + 3] >> 1 & 7) < 4 && y < 186) continue; var h = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, x = o[i * 4] - (h & 1 ? 256 : 0), at = o[i * 4 + 3]; VR.obj(p, v, 0, o[i * 4 + 2] | (at & 1) << 8, pal, at >> 1 & 7, x, y + 1, { flip: at & 64, vflip: at & 128, w: h & 2 ? 2 : 1 }); }
      var P = [0, 0x200].map(function (q) { return { x: s16(r, q + 7), y: s16(r, q + 0xA), st: r[q + 3], ch: r[q + 0xD1], right: !!(r[q + 0x14] & 0x40), boxes: boxes(r, q, false) }; }), shots = []; [0, 0x50].forEach(function (q) { if (a[4][q] === 1) shots.push({ x: s16(a[4], q + 7), y: s16(a[4], q + 0xA), boxes: boxes(a[4], q, true) }); });
      L.snap = { c: p.done(), cam: cam, P: P, shots: shots, t: DS.tick };
      if (age > 20) P.forEach(function (q, k) { if (q.st === 0 && q.boxes.length && !L.face[q.ch] && Math.abs(P[0].x - P[1].x) > 40 && q.ch < 12) person(o, v, pal, k ? 6 : 4, q.x - cam, L.face, q.ch, q.right, q.boxes, cam); });
    });
  };
  return L;
})();
