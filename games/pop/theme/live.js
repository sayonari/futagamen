/* プリンス・オブ・ペルシャ：いまの面の部屋・仕掛け・人物を，遊んでいるゲームのメモリから読む．部屋の絵は build.py の assets/r<面>.png（1部屋 240×192，横6×縦4）
 *   PP.tick(V) … 値が届くたびに呼ぶ／ PP.play(V) … 冒険の画面か
 *   PP.lev … {lv, pos: {部屋: [横, 縦]}, w, h（部屋の数）, img, obj（仕掛け 720）, spec（扉の あき具合など 720）, links: [{b: [部屋, マス], g: [部屋, マス], open}], guard: [部屋ごとのマス]}
 *   PP.spr … いま上に出ている人物の絵 {c, room}
 *   PP.word(面, 最大体力, 時間) … ゲームと同じ作り方の合い言葉（ROM $02:D894 を写した） */
window.PP = (function () {
  "use strict";
  var L = { lev: null, spr: null, who: null }, busy = false, sb = false, age = 0, imgs = {}, still = 0;
  var AL = "AIQYEMU34BJRZFNVW5CKS1GOPX6DLT2H";
  L.play = function (V) { return V.f1 === 0 && V.f2 === 129 && V.lvl < 27 && V.lvl !== 20 && V.hpm > 0 && V.hpm < 16; };
  L.word = function (lv, hp, t) {
    var v = [0, 0, 0, 0, 0, 0, 0, 0], i, k; lv = Math.min(lv, 19); hp = Math.min(hp, 15); function b(x, n) { return x >> n & 1; }
    for (i = 0; i < 5; i++) v[i] |= 8 * b(lv, i); for (i = 0; i < 4; i++) { v[3 - i] |= 4 * b(hp, i) | b(t, 4 + i); v[i] |= 2 * b(t, i); }
    v[4] |= b(t, 8) << 1 | b(t, 9); v[5] |= b(t, 10) << 3 | b(t, 11) << 2 | b(t, 12) << 1 | b(t, 13); v[6] |= b(t, 14) << 1 | b(t, 15);
    var c = 0x600, s = 0; for (i = 0; i < 8; i++) { c = c & 0xFF00 | v[i] << 4 & 255; for (k = 0; k < 4; k++) { c = c << 1 & 0xFFFF; if (c >= 0x1000) c ^= 0x1600; } s += v[i]; } s &= 31;
    for (i = 0; i < 4; i++) v[i] |= 16 * b(c, 8 + i); for (i = 0; i < 3; i++) v[4 + i] |= 16 * b(s, i); v[6] |= (b(s, 3) << 1 | b(s, 4)) << 2;
    return v.slice(0, 7).map(function (x) { return AL[x & 31]; }).join("");
  };
  function layout(K, used, start) {      // 部屋のつながりから，並べ方を決める．行き来の合う つながりを先に
    var pos = {}, occ = {}, q, ps; pos[start] = [0, 0]; occ["0,0"] = 1; for (ps = 1; ps >= 0; ps--) { q = Object.keys(pos).map(Number); while (q.length) { var a = q.shift(); [[-1, 0, 1], [1, 0, 0], [0, -1, 3], [0, 1, 2]].forEach(function (m, d) { var b = K[a * 4 + d]; if (b > 23 || !used[b] || pos[b] || ps && K[b * 4 + m[2]] !== a) return; var p = [pos[a][0] + m[0], pos[a][1] + m[1]]; if (occ[p]) return; pos[b] = p; occ[p] = 1; q.push(b); }); } }
    var x0 = 99, y0 = 99, x1 = -99, y1 = -99, k; for (k in pos) { x0 = Math.min(x0, pos[k][0]); y0 = Math.min(y0, pos[k][1]); x1 = Math.max(x1, pos[k][0]); y1 = Math.max(y1, pos[k][1]); } for (k in pos) pos[k] = [pos[k][0] - x0, pos[k][1] - y0]; return { pos: pos, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function read(V) {
    busy = true; DS.read(0x7FE170, 0x1240, function (b) {
      busy = false; if (!b || !L.play(DS.V)) return; var lv = DS.V.lvl, S = L.lev, i, O = b.subarray ? b.subarray(0, 720) : b.slice(0, 720), T = b.slice(1440, 2160), E = b.slice(2160, 2880), K = b.slice(0xF40, 0xFA0), start = b[0xFA0], g = Array.from(b.slice(0xFA4, 0xFBC));
      var key = lv + ":" + Array.from(K).join(); if (!S || S.key !== key) {
        var used = {}; for (i = 0; i < 24; i++) { for (var j = 1; j < 30; j++) if (T[i * 30 + j] !== T[i * 30]) { used[i] = 1; break; } } if (!used[start]) return; S = layout(K, used, start); S.key = key; S.lv = lv; S.start = start; S.links = [];
        for (i = 0; i < 720; i++) if (O[i] === 4 || O[i] === 5) { var a = b[0x1034 + E[i]], m = b[0x1134 + E[i]], r = (m >> 5) << 2 | a >> 5 & 3, c = a & 31; if (r < 24 && c < 30 && S.pos[r] && S.pos[i / 30 | 0]) S.links.push({ b: [i / 30 | 0, i % 30], g: [r, c], open: O[i] === 4, door: O[r * 30 + c] === 7 }); }
        S.img = imgs[lv]; if (!S.img) { S.img = imgs[lv] = new Image(); S.img.src = "assets/r" + lv + ".png"; } L.whole = null; L.lev = S;
      }
      S.obj = O; S.spec = E; S.guard = g;
    });
  }
  function sprites() {      // 上に出ている人物の絵．王子・敵・炎・薬も，ここに入る
    sb = true; var room = DS.V.view; VR.many([[VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000], [VR.PAL, 512]], function (a) {
      sb = false; if (!a || !L.play(DS.V) || DS.V.view !== room) return; var o = a[0], v = { length: 65536 }, pal = VR.rgb(a[2]), p = VR.pic(240, 192), i; var full = L.buf || (L.buf = new Uint8Array(65536)); full.set(a[1], 0xC000);
      for (i = 127; i >= 0; i--) { var y = o[i * 4 + 1]; if (y >= 224) continue; var h = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, x = o[i * 4] - (h & 1 ? 256 : 0), at = o[i * 4 + 3], n = o[i * 4 + 2] | (at & 1) << 8; VR.obj(p, full, 0xC000, n, pal, at >> 1 & 7, x - 8, y + 1 - 16, { flip: at & 64, vflip: at & 128, w: h & 2 ? 2 : 1 }); }
      L.spr = { c: p.done(), room: room };
    });
  }
  // 面の全体を1枚に（縮めて使う）
  L.map = function () {
    var S = L.lev; if (!S || !S.img || !S.img.width) return null; if (L.whole && L.whole.key === S.key) return L.whole.c; var z = S.w > 8 ? 0.5 : 0.65, c = DK.mk(S.w * 240 * z, S.h * 192 * z), g = c.getContext("2d"), k; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high";
    for (k in S.pos) g.drawImage(S.img, k % 6 * 240, (k / 6 | 0) * 192, 240, 192, S.pos[k][0] * 240 * z, S.pos[k][1] * 192 * z, 240 * z + 0.5, 192 * z + 0.5); L.whole = { key: S.key, c: c }; return c;
  };
  L.tick = function (V) { age++; if (!L.play(V)) { still = 0; L.spr = null; if (V.f2 !== 129) L.lev = null; return; } if (still < 4) { still++; return; } if (!busy && (V.hp > 0 || !L.lev || L.lev.lv === V.lvl) && (age % 3 === 0 || !L.lev || L.lev.lv !== V.lvl)) read(V); if (!sb) sprites(); };
  return L;
})();
