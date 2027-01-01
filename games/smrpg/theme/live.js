/* スーパーマリオRPG：遊んでいるゲームのメモリ・VRAM・ROM から，部屋の地図・宝箱・敵の絵と名前を，その場で組み立てる（素材のファイルは無い）．
 *   RL.tick(V) … 値が届くたびに呼ぶ
 *   RL.map     … いまの部屋 {c, w, h, x0, y0, kx, ky, room, chests:[{x, y, z, open, hide}]}
 *   RL.foes    … 戦っている敵 [{id, hp, max, x, y, weak, nul}]，RL.party … 戦っている仲間 [{hp, max}]
 *   RL.enemy(id) / RL.item(id) / RL.next(レベル) … ROM の表（名前・能力・弱点，道具の名前，次のレベルまでの経験値） */
window.RL = (function () {
  "use strict";
  var L = { map: null, foes: [], party: [], bag: [], who: null, battle: false }, R = null, romBusy = false, npcs = null, busy = false, key = -1, steady = 0, age = 0, objBusy = false, whoBusy = false, btBusy = false, wait = 0;
  var ROM = 0xC00000, X = VR.X, C = VR.CART;
  function w16(b, i) { return b[i] | b[i + 1] << 8; }
  // ---- 字の番号（名前入力の画面で1字ずつ確かめた．カタカナは ひらがな＋1） ----
  var CH = {}; [[0x60, "ぁぃぅぇぉゃゅょ"], [0x70, "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"], [0xCE, "がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ"]].forEach(function (q) { Array.from(q[1]).forEach(function (c, i) { CH[q[0] + i * 2] = c; CH[q[0] + i * 2 + 1] = String.fromCharCode(c.charCodeAt(0) + 0x60); }); });
  CH[0x5E] = "っ"; CH[0x5F] = "ッ"; CH[0x5B] = "ー"; CH[0x2A] = "・"; CH[0x21] = "!"; CH[0x3F] = "?"; CH[0xCC] = CH[0xCD] = "ヴ"; for (var ci = 0; ci < 26; ci++) CH[0x41 + ci] = String.fromCharCode(65 + ci); for (ci = 0; ci < 10; ci++) CH[0x30 + ci] = "" + ci;
  function str(b, o, n) { var s = ""; for (var i = 0; i < n; i++) s += CH[b[o + i]] || " "; return s.replace(/\s+$/, "").replace(/^\s+/, ""); }
  function rom() {
    if (R || romBusy) return; romBusy = true;
    VR.many([[ROM + 0x390026, 0x1E00], [ROM + 0x398C11, 0x800], [ROM + 0x3A41FC, 0xF00], [ROM + 0x3A1AFF, 60], [ROM + 0x148000, 0x404]], function (a) { romBusy = false; if (a && w16(a[3], 0) === 16) R = { foe: a[0], nm: a[1], it: a[2], xp: a[3], np: a[4] }; });
  }
  L.enemy = function (id) { if (!R) return null; var o = w16(R.foe, id * 2) - 0x26; if (o < 0 || o + 16 > R.foe.length) return null; var b = R.foe; return { name: str(R.nm, id * 8, 8), hp: w16(b, o), atk: b[o + 3], def: b[o + 4], matk: b[o + 5], mdef: b[o + 6], nul: b[o + 12] & 0xF0, weak: b[o + 13] & 0xF0 }; };
  L.item = function (id) { return R && id < 256 ? str(R.it, id * 15 + 1, 10) : ""; };
  L.next = function (lv, xp) { return R && lv > 0 && lv < 30 ? Math.max(0, w16(R.xp, (lv - 1) * 2) - xp) : 0; };

  // ---- 部屋の地図 ----
  function load(V) {
    var room = V.room & 511, k = key, sx = V.sx, sy = V.sy, px = V.px >> 4, py = V.py >> 4; busy = true;
    VR.many([[0x7F0000, 0x4000], [0x7F5000, 0x2000], [VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50], [0x7E00C0, 4], [C + 0x2000, 6]], function (a) {
      busy = false; if (!a || k !== key || L.battle) return; sx = w16(a[5], 0); sy = w16(a[5], 2); px = w16(a[6], 0) >> 4; py = w16(a[6], 2) >> 4; var pz = w16(a[6], 4); pz = pz > 0x7FFF ? 0 : pz >> 4;
      var chr = (a[4][0x0B] & 15) << 13, vr = a[2], pal = VR.rgb(a[3]), cache = [{}, {}], back = pal[0];
      function cell(n, t) { var q = cache[n][t]; if (q !== undefined) return q; var p = { w: 16, h: 16, px: new Uint32Array(256) }, i, any = 0; for (i = 0; i < 4; i++) VR.sfc(p, vr, chr, w16(a[1], (n ? 0x1000 : 0) + (t * 4 + i) * 2), 4, pal, (i & 1) * 8, (i >> 1) * 8); for (i = 0; i < 256; i++) if (p.px[i]) any++; return (cache[n][t] = any ? p.px : null); }
      function at(n, x, y) { return w16(a[0], (n ? 0x2000 : 0) + (y * 64 + x) * 2) & 511; }
      // いま見えている並び（VRAM）と照らして，画面の位置と図の位置の差を求める
      var bg = (a[4][7] >> 2 & 63) << 11, cx = sx >> 4 & 63, cy = sy >> 4 & 63, best = null, ox, oy, s = [], i, j; for (j = 1; j < 13; j += 2) for (i = 1; i < 14; i += 2) s.push([i, j]);
      var tie = function (d) { d &= 1023; return Math.min(d, 1024 - d); };      // 画面の中のマリオは，ほぼ (136, 128)．同じ柄がくり返す部屋で，遠くの似た所を選ばないように，そこからのずれも点に入れる
      for (oy = 0; oy < 64; oy++) for (ox = 0; ox < 64; ox++) { var hit = 0; for (i = 0; i < s.length; i++) { var X1 = cx + s[i][0], Y1 = cy + s[i][1], t = at(0, (X1 + ox) & 63, (Y1 + oy) & 63), e = w16(vr, bg + ((Y1 & 15) * 2 * 32 + (X1 & 15) * 2) * 2); if (w16(a[1], t * 8) === e) hit++; if (i === 20 && hit < 5) break; } var far = tie(ox * 16 + sx - px + 136) + tie(oy * 16 + sy - py + pz + 128), sc = hit - far * 0.05; if (!best || sc > best[3]) best = [hit, ox, oy, sc]; }
      // マリオのいる所から，つながっている所だけを切り出す（同じ図にある，ほかの部屋は出さない）
      var on = new Uint8Array(4096), mark = new Uint8Array(4096), x, y, q = [], X0 = 64, Y0 = 64, XX = 0, YY = 0, mx = Math.min(63, px >> 4), my = Math.min(63, Math.max(0, py >> 4)); for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) if (cell(0, at(0, x, y)) || cell(1, at(1, x, y))) on[y * 64 + x] = 1;
      var r, dx, dy; for (r = 0; r < 12 && !q.length; r++) for (dy = -r; dy <= r; dy++) for (dx = -r; dx <= r; dx++) { x = mx + dx; y = my + dy; if (!q.length && x >= 0 && y >= 0 && x < 64 && y < 64 && on[y * 64 + x]) { q.push(y * 64 + x); mark[y * 64 + x] = 1; } } if (!q.length) { key = -1; wait = 6; return; }
      while (q.length) { var c = q.pop(); x = c & 63; y = c >> 6; X0 = Math.min(X0, x); XX = Math.max(XX, x + 1); Y0 = Math.min(Y0, y); YY = Math.max(YY, y + 1); for (dy = -1; dy < 2; dy++) for (dx = -1; dx < 2; dx++) { var nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 63 || ny > 63) continue; var m = ny * 64 + nx; if (on[m] && !mark[m]) { mark[m] = 1; q.push(m); } } }
      var w = (XX - X0) * 16, h = (YY - Y0) * 16, p = VR.pic(w, h), n, u; for (y = Y0; y < YY; y++) for (x = X0; x < XX; x++) { if (!mark[y * 64 + x]) continue; for (n = 0; n < 4; n++) { var ly = n & 1 ? 0 : 1, tn = at(ly, x, y); u = cell(ly, tn); if (!u) continue; for (var c4 = 0; c4 < 4; c4++) { if ((w16(a[1], (ly ? 0x1000 : 0) + (tn * 4 + c4) * 2) >> 13 & 1) !== n >> 1) continue; for (j = (c4 >> 1) * 8; j < (c4 >> 1) * 8 + 8; j++) for (i = (c4 & 1) * 8; i < (c4 & 1) * 8 + 8; i++) if (u[j * 16 + i]) p.px[((y - Y0) * 16 + j) * w + (x - X0) * 16 + i] = u[j * 16 + i]; } }      /* 奥の並びにも，手前より上に出るマス（優先の桁）がある */ }
      L.map = { c: p.done(), w: w, h: h, x0: X0 * 16, y0: Y0 * 16, kx: best[1] * 16, ky: best[2] * 16, room: room, back: back, chests: [], fit: best[0] / s.length, mark: mark }; readNpc(room);
    });
  }
  function readNpc(room) {
    npcs = null; if (!R || room > 509) return; var a = w16(R.np, room * 2), b = w16(R.np, room * 2 + 2); if (b <= a) return; DS.read(ROM + 0x140000 + a, b - a, function (d) { if (!d) return; var o = 1, l = [], n, i; while (o + 12 <= d.length) { n = d[o] & 15; var t = d[o] >> 4 & 3; l.push(t); o += 12; for (i = 0; i < n; i++) { l.push(t); o += 4; } } npcs = { room: room, t: l }; });
  }
  function objects() {
    if (objBusy || !L.map || !npcs || npcs.room !== L.map.room || !npcs.t.length) return; objBusy = true; var N = npcs, M = L.map;
    DS.read(C + 0x2000 + 7 * 0x60, N.t.length * 0x60, function (b) {
      objBusy = false; if (!b || M !== L.map) return; var out = []; N.t.forEach(function (t, i) { var o = i * 0x60; if (t !== 1) return; var x = w16(b, o) >> 4, y = w16(b, o + 2) >> 4, z = w16(b, o + 4) >> 4, gone = b[o + 6] & 0x20, was = seen[M.room + ":" + i]; if (!gone) seen[M.room + ":" + i] = 1; if (gone && !(b[o + 7] & 0x80) && !was) return; out.push({ x: x, y: y, z: z, open: !!gone, hide: !gone && !(b[o + 7] & 0x80), i: i }); });
      M.chests = out;
    });
  }
  var seen = {};
  // ---- 人物の絵 ----
  // 優先の桁が 0 の物は，背景のうしろに隠れて見えない（つくえや棚の覆い）ので描かない
  function compose(a, skip) { var p = VR.pic(256, 224), o = a[0], c = new Uint32Array(256), i; c.set(VR.rgb(a[2]), 128); for (i = 127; i >= 0; i--) { var hi = o[512 + (i >> 2)] >> (i & 3) * 2, x = o[i * 4] - (hi & 1 ? 256 : 0), y = o[i * 4 + 1], at = o[i * 4 + 3], big = hi & 2; if (y >= 0xE0 || x <= -16 || !(at & 0x30) || skip && skip(x + (big ? 8 : 4), y + (big ? 8 : 4), i)) continue; VR.obj(p, a[1], (at & 1) * 0x2000, o[i * 4 + 2], c, at >> 1 & 7, x, y + 1, { w: big ? 2 : 1, flip: at & 0x40, vflip: at & 0x80 }); } return p.done(); }
  var OBJ = [[VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000], [VR.PAL + 256, 256], [VR.REG + 1, 1], [0x7E00C0, 4]];
  function people() { if (whoBusy) return; whoBusy = true; VR.many(OBJ, function (a) { whoBusy = false; if (!a || (a[3][0] & 7) !== 3 || !L.map || L.battle) return; L.who = { c: compose(a), sx: w16(a[4], 0), sy: w16(a[4], 2) }; }); }
  // ---- 戦い ----
  L.pic = {}; var stored = DS.load("smrpg_pic", {});
  function flat(d) { var c = {}, n = 0; for (var i = 0; i < d.length; i += 4) if (d[i + 3]) { var k = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; if (!c[k]) { c[k] = 1; if (++n > 3) return false; } } return true; }
  L.portrait = function (id) { if (L.pic[id]) return L.pic[id]; if (stored[id]) { var im = new Image(); im.onload = function () { var c = document.createElement("canvas"); c.width = im.width; c.height = im.height; var g = c.getContext("2d"); g.drawImage(im, 0, 0); var q = g.getImageData && g.getImageData(0, 0, im.width, im.height); if (q && q.data && q.data.length && flat(q.data)) { delete L.pic[id]; delete stored[id]; DS.save("smrpg_pic", stored); } }; im.src = stored[id]; return (L.pic[id] = im); } return null; };
  function battle() {
    if (btBusy) return; btBusy = true; DS.read(0x7EFA80, 0x580, function (b) {
      btBusy = false; if (!b || !L.battle) return; var f = [], p = [], k; for (k = 0; k < 11; k++) { var o = k * 0x80, hp = w16(b, o + 0x11), mx = w16(b, o + 0x13); if (b[o] & 0x80 || !mx || mx > 20000 || hp > mx) continue; if (k < 3) p.push({ id: b[o + 1], hp: hp, max: mx }); else f.push({ k: k, id: b[o + 1], hp: hp, max: mx, x: b[o + 0x3B], y: b[o + 0x3C], nul: b[o + 0x4C] & 0xF0, weak: b[o + 0x4D] & 0xF0 }); }
      L.foes = f; L.party = p; L.fresh = true;
    });
  }
  var shotAt = 0;
  function island(d) {      // となりの敵の切れはしや，はなれた影を落とす：8×8 のマスでつながった，いちばん大きなかたまりだけ残す
    var c = new Int32Array(896), g = new Int16Array(896), x, y, k, best = 0, bn = 0, id = 0; for (y = 0; y < 224; y++) for (x = 0; x < 256; x++) if (d[(y * 256 + x) * 4 + 3]) c[(y >> 3) * 32 + (x >> 3)]++;
    for (k = 0; k < 896; k++) if (c[k] && !g[k]) { var q = [k], n = 0; g[k] = ++id; while (q.length) { var m = q.pop(), mx = m & 31, my = m >> 5; n += c[m]; for (y = -1; y < 2; y++) for (x = -1; x < 2; x++) { var ax = mx + x, ay = my + y, j = ay * 32 + ax; if (ax >= 0 && ax < 32 && ay >= 0 && ay < 28 && c[j] && !g[j]) { g[j] = id; q.push(j); } } } if (n > bn) { bn = n; best = id; } }
    for (y = 0; y < 224; y++) for (x = 0; x < 256; x++) if (g[(y >> 3) * 32 + (x >> 3)] !== best) d[(y * 256 + x) * 4 + 3] = 0;
  }
  function shoot() {      // 敵の絵を写す：いちばん近い敵の持ち物とみなして分ける
    var need = L.foes.filter(function (f) { return f.hp > 0 && !L.portrait(f.id); }); if (!need.length || whoBusy) return; whoBusy = true;
    VR.many(OBJ, function (a) {
      whoBusy = false; if (!a || (a[3][0] & 7) !== 3 || !L.battle) return;
      need.forEach(function (f) {
        if (L.pic[f.id]) return; var full = compose(a, function (x, y) { if (x < 104) return true; var best = null; L.foes.forEach(function (q) { if (q.hp <= 0) return; var d = Math.abs(q.x - x) + Math.abs(q.y - 18 - y) * 0.8; if (!best || d < best[0]) best = [d, q]; }); return !best || best[1].k !== f.k || best[0] > 70; });
        var g = full.getContext("2d"), im = g.getImageData && g.getImageData(0, 0, 256, 224), d = im && im.data; if (!d || !d.length) return; island(d); g.putImageData(im, 0, 0); var X0 = 256, Y0 = 224, X1 = 0, Y1 = 0, x, y, n = 0; for (y = 0; y < 224; y++) for (x = 0; x < 256; x++) if (d[(y * 256 + x) * 4 + 3]) { X0 = Math.min(X0, x); X1 = Math.max(X1, x + 1); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y + 1); n++; } if (n < 80 || flat(d)) return;      // 登場の前は，影（1〜3色）しか出ていない
        var c = document.createElement("canvas"); c.width = X1 - X0; c.height = Y1 - Y0; c.getContext("2d").drawImage(full, -X0, -Y0); L.pic[f.id] = c; try { stored[f.id] = c.toDataURL(); DS.save("smrpg_pic", stored); } catch (e) {}
      });
    });
  }
  function bag() { DS.read(0x7FF882, 29, function (b) { if (!b) return; var n = {}, o = []; for (var i = 0; i < 29; i++) { var v = b[i]; if (v === 255) continue; if (!(v in n)) { n[v] = o.length; o.push([v, 0]); } o[n[v]][1]++; } L.bag = o; L.bagN = o.reduce(function (s, q) { return s + q[1]; }, 0); }); }
  L.field = function (V) { return V.bank === 0xC0 && V.live === 1 && V.lv0 > 0 && V.lv0 < 31 && V.mh0 > 0 && V.mh0 < 1000 && V.px > 0; };
  L.tick = function (V, tab) {
    age++; rom(); var was = L.battle; L.battle = V.bank === 0xC2; if (!R) return;
    if (L.battle) { L.who = null; if (!was) { L.foes = []; shotAt = age + 14; } battle(); if (age > shotAt && age % 6 === 0) shoot(); if (age % 10 === 0) bag(); steady = 0; return; }
    if (was) { L.foes = []; key = -1; wait = 4; }
    if (!L.field(V)) { steady = 0; if (V.bank === 0xC3) { L.map = null; key = -1; } return; }
    if (age % 12 === 0) bag(); if (wait > 0) { wait--; return; } if (steady < 4) { steady++; return; }
    var room = V.room & 511; if (room !== key && !busy) { if (L.map && L.map.room !== room) L.map = null; key = room; load(V); }
    var M = L.map; if (M && !busy) { var tx = V.px >> 8, ty = Math.max(0, (V.py >> 8) - 1), i, ok = false; for (i = 0; i < 4; i++) if (M.mark[Math.min(4095, (ty + i) * 64 + tx)]) ok = true; if (!ok) { key = -1; wait = 5; } if (age % 4 === 0) objects(); if (tab === 0 && age % 2 === 0) people(); }
  };
  L.cam = function (M, sx, sy) { function f(v) { v &= 1023; return v > 860 ? v - 1024 : v; } return [f(sx + M.kx), f(sy + 1 + M.ky)]; };
  return L;
})();
