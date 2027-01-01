/* メトロイドII の世界．ROM の面（256×256 ドットの画面 16×16 枚 × 7）と扉の命令をたどって，「いまの酸の深さで，サムスのいる所から行ける画面」を並べる．
 *   元のゲームは画面どうしを扉の命令でつないでいて，そのままでは 1 枚の地図にならない．サムスに近い画面から順に置き，場所が重なる遠い画面は置かない．
 *   WD.go(画面, 絵の組, 残り, しらべる物)  … 数え直しを始める（少しずつ進む）／WD.step(ミリ秒) … 進める／WD.map … できた物
 *     map = { list: [{b, p, s, x, y, d 何枚先か, from 前の画面, dir 前の画面から出た向き}], at: {"x,y": 画面}, by: {"b:p": 画面} }
 *   WD.pic(画面) … 256×256 の絵／WD.thumb(画面) … 64×64
 * 番地と確かめ方は NOTES.md */
window.WD = (function () {
  "use strict";
  var W = { map: null, busy: false, xray: false }, B = {}, OFF = {}, k;
  for (k in window.M2D || {}) { var s0 = atob(M2D[k][1]), a0 = new Uint8Array(s0.length); for (var i0 = 0; i0 < a0.length; i0++) a0[i0] = s0.charCodeAt(i0); B[k] = a0; OFF[k] = M2D[k][0]; }
  function r8(b, a) { return B[b][a - OFF[b]]; } function r16(b, a) { return r8(b, a) | r8(b, a + 1) << 8; }
  var R = 1, L = 2, U = 4, D = 8, DX = { 1: 1, 2: -1, 4: 0, 8: 0 }, DY = { 1: 0, 2: 0, 4: -1, 8: 1 }, OPP = { 1: 2, 2: 1, 4: 8, 8: 4 }, DIRS = [1, 2, 4, 8];
  function shift(p, d) { return ((p >> 4) + DY[d] & 15) << 4 | (p & 15) + DX[d] & 15; }
  // ---- 扉の命令 ----
  var sc = {}; function script(i) {
    if (sc[i]) return sc[i]; var o = r16(5, 0x42E5 + i * 2), out = [], n = 0; if (o < 0x46E5 || o > 0x55A2) return (sc[i] = out); while (n++ < 40) {
      var c = r8(5, o), h = c >> 4, l = c & 15; if (c === 0xFF || c === undefined) break;
      if (h === 0) { if (l === 1) out.push(["g", r8(5, o + 1), r16(5, o + 2)]); o += 8; } else if (h === 1) { out.push(["t", l]); o++; } else if (h === 2) { out.push(["c", l]); o++; } else if (h === 3) { out.push(["s", l]); o++; } else if (h === 4) { out.push(["w", l, r8(5, o + 1)]); o += 2; } else if (h === 6) o += 3; else if (h === 8) { o += 9; } else if (h === 9) { out.push(["l", r8(5, o + 1), r16(5, o + 2)]); o += 4; } else if (h === 11) { if (l === 1) out.push(["g", r8(5, o + 1), r16(5, o + 2)]); o += 4; } else o++;
    } return (sc[i] = out);
  }
  function outcome(i, cnt, dep) { var o = {}, s = script(i); for (var j = 0; j < s.length; j++) { var c = s[j]; if (c[0] === "l") { if (cnt <= c[1] && (dep || 0) < 6) { var q = outcome(c[2], cnt, (dep || 0) + 1); for (var x in q) o[x] = q[x]; return o; } } else if (c[0] === "g") o.g = [c[1], c[2]]; else if (c[0] === "t") o.t = r16(8, 0x7F1A + c[1] * 2); else if (c[0] === "c") o.c = r16(8, 0x7EEA + c[1] * 2); else if (c[0] === "s") o.s = r8(8, 0x7EFA + c[1] * 4); else if (c[0] === "w") o.w = [c[1], c[2]]; } return o; }
  function scroll(b, p) { return r8(b, 0x4200 + p) & 15; } function door(b, p) { return r16(b, 0x4300 + p * 2) & 0x7FF; }
  function key(s) { return s.g[0] + "." + s.g[1] + "." + s.t + "." + s.c + "." + s.s; }
  // 画面のマス（8×8 が 32×32）：絵の番号と，性質
  function tilesOf(b, p, s) { var a = r16(b, 0x4000 + p * 2), o = new Uint8Array(1024), y, x; for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) { var m = r8(b, a + y * 16 + x) & 127, t = s.t + m * 4, q = y * 64 + x * 2; o[q] = r8(8, t); o[q + 1] = r8(8, t + 1); o[q + 32] = r8(8, t + 2); o[q + 33] = r8(8, t + 3); } return o; }
  // 歩ける所のかたまりの番号（酸の中は通れない．こわせるブロックは通れる）
  var labs = {}; function labels(b, p, s, wet) {      // wet＝酸の中も通れることにする（サムスが酸につかっている間）
    var id = b + ":" + p + ":" + key(s) + (wet ? "w" : ""); if (labs[id]) return labs[id]; var t = tilesOf(b, p, s), l = new Uint8Array(1024), i, n = 0, st = []; for (i = 0; i < 1024; i++) { var c = r8(8, s.c + t[i]); l[i] = (t[i] >= s.s || c & 0x60 || t[i] < 4) && (wet || !(c & 0x10)) ? 255 : 0; }
    for (i = 0; i < 1024; i++) if (l[i] === 255) { if (n < 250) n++; st.push(i); l[i] = n; while (st.length) { var q = st.pop(), x = q & 31; if (x < 31 && l[q + 1] === 255) { l[q + 1] = n; st.push(q + 1); } if (x && l[q - 1] === 255) { l[q - 1] = n; st.push(q - 1); } if (q < 992 && l[q + 32] === 255) { l[q + 32] = n; st.push(q + 32); } if (q > 31 && l[q - 32] === 255) { l[q - 32] = n; st.push(q - 32); } } }
    return (labs[id] = l);
  }
  function edge(d, i) { return d === R ? i * 32 + 31 : d === L ? i * 32 : d === U ? i : 992 + i; }
  // 行き先の扉が，こちらへ戻ってくるか
  function back(b, p, z, d) { var q = [door(z[0], z[1])], sn = {}; while (q.length) { var j = q.pop(); if (!j || sn[j]) continue; sn[j] = 1; var s = script(j); for (var i = 0; i < s.length; i++) { if (s[i][0] === "l") q.push(s[i][2]); else if (s[i][0] === "w" && s[i][1] === b && shift(s[i][2], OPP[d]) === p) return true; } } return false; }
  // ---- 広がりを数える ----
  var job = null; W.go = function (b, p, s, cnt, tx, ty) {
    var l, n0 = 0, i, S = {}, wet = 0; for (; wet < 2 && !n0; wet++) { l = labels(b, p, s, wet); if (tx === undefined) break; for (var r = 0; r < 6 && !n0; r++) for (i = 0; i < 9 && !n0; i++) { var xx = tx + (i % 3 - 1) * r, yy = ty + ((i / 3 | 0) - 1) * r; if (xx >= 0 && yy >= 0 && xx < 32 && yy < 32) n0 = l[yy * 32 + xx]; } } wet = tx !== undefined && wet === 2 && n0 ? 1 : 0; if (!wet) l = labels(b, p, s);
    if (n0) S[n0] = 1; else for (i = 0; i < 1024; i++) if (l[i]) S[l[i]] = 1; var root = { b: b, p: p, s: s, x: 0, y: 0, d: 0, from: null, dir: 0, wet: wet }; job = { cnt: cnt, q: [], h: 0, seen: {}, M: { list: [root], at: { "0,0": root }, by: {}, cnt: cnt, root: root } }; job.M.by[b + ":" + p] = root; for (i in S) { job.q.push([root, +i]); job.seen[b + ":" + p + ":" + key(s) + ":" + i] = 1; } W.busy = true;
  };
  W.step = function (ms) {
    if (!job) return; var t = Date.now(), J = job, M = J.M; while (J.h < J.q.length) { if ((J.h & 7) === 7 && Date.now() - t > ms) return; var e = J.q[J.h++], n = e[0], b = n.b, p = n.p, l = labels(b, p, n.s, n.wet), c = scroll(b, p), dr = door(b, p), o = dr ? outcome(dr, J.cnt) : {};
      for (var di = 0; di < 4; di++) { var d = DIRS[di], any = false, i; for (i = 0; i < 32; i++) if (l[edge(d, i)] === e[1]) { any = true; break; } if (!any) continue; var z, s2 = n.s, warp = false; if (!(c & d)) z = [b, shift(p, d)]; else { var w = o.w || [b, p]; warp = !!o.w; z = [w[0], shift(w[1], d)]; if (o.g || o.t || o.c || o.s) s2 = { g: o.g || n.s.g, t: o.t || n.s.t, c: o.c || n.s.c, s: o.s || n.s.s }; } if (!B[z[0]] || z[0] < 9) continue;
        var m = labels(z[0], z[1], s2), hit = {}, got = false; for (i = 0; i < 32; i++) if (l[edge(d, i)] === e[1] && m[edge(OPP[d], i)]) { hit[m[edge(OPP[d], i)]] = 1; got = true; } if (!got && warp && back(b, p, z, d)) { for (i = 0; i < 32; i++) if (m[edge(OPP[d], i)]) { hit[m[edge(OPP[d], i)]] = 1; got = true; } if (!got) for (i = 0; i < 1024; i++) if (m[i]) hit[m[i]] = 1; }
        var wt = 0; if (!got && n.wet && n.d < 6) { m = labels(z[0], z[1], s2, 1); for (i = 0; i < 32; i++) if (l[edge(d, i)] === e[1] && m[edge(OPP[d], i)]) { hit[m[edge(OPP[d], i)]] = 1; wt = 1; } }      // 酸の中から 岸まで
        for (var q in hit) { var id = z[0] + ":" + z[1] + ":" + key(s2) + (wt ? "w" : "") + ":" + q; if (J.seen[id]) continue; J.seen[id] = 1; var nk = z[0] + ":" + z[1], v = M.by[nk]; if (!v) { v = M.by[nk] = { b: z[0], p: z[1], s: s2, x: n.x + DX[d], y: n.y + DY[d], d: n.d + 1, from: n, dir: d, wet: wt }; M.list.push(v); if (!M.at[v.x + "," + v.y]) { M.at[v.x + "," + v.y] = v; v.on = true; } } J.q.push([(v.s === s2 || key(v.s) === key(s2)) && !v.wet === !wt ? v : { wet: wt, b: v.b, p: v.p, s: s2, x: v.x, y: v.y, d: v.d, from: v.from, dir: v.dir }, +q]); } } }
    job = null; W.busy = false; M.list[0].on = true; W.map = M;
  };
  // ---- 画面にいる物 ----
  var th = {}; W.things = function (b, p) { var id = b << 8 | p; if (th[id]) return th[id]; var a = r16(3, 0x42E0 + ((b - 9) * 256 + p) * 2), o = [], n = 0; while (n++ < 40 && a >= 0x50E0 && r8(3, a) !== 0xFF && r8(3, a) !== undefined) { o.push([r8(3, a), r8(3, a + 1), r8(3, a + 2), r8(3, a + 3)]); a += 4; } return (th[id] = o); };
  // セーブの柱があるか（マスの性質 $80）→ 画面の中の場所か null
  var sv = {}; W.savept = function (v) { var id = v.b + ":" + v.p + ":" + v.s.t + ":" + v.s.c; if (sv[id] !== undefined) return sv[id]; var t = tilesOf(v.b, v.p, v.s); for (var i = 0; i < 1024; i++) if (r8(8, v.s.c + t[i]) & 0x80) return (sv[id] = [(i & 31) * 8 + 8, (i >> 5) * 8]); return (sv[id] = null); };
  // ---- 絵 ----
  // 面の絵の組 → [岩 4 色（明るい順），空気 4 色]
  var TONE = { "7.24576": [["f0f0ff", "a8a0e0", "6858a8", "302850"], ["50589c", "3c4484", "2c3470", "1c2458"]], "7.22528": [["ffe8b0", "e0a050", "985828", "502810"], ["5c4050", "483244", "382638", "2a1c2c"]], "7.16384": [["d8ffa0", "78d058", "308848", "104830"], ["305c60", "24484e", "1a383e", "12282e"]], "7.18432": [["fff0c0", "e8b858", "a87030", "583818"], ["4c5478", "3a4264", "2c3452", "202640"]], "8.27068": [["ffe0d0", "e89078", "a85048", "582028"], ["44507c", "343e68", "283054", "1c2240"]], "8.29116": [["d8f8ff", "78c8e8", "3880b0", "184060"], ["5c4878", "483864", "382a50", "281e3c"]], "7.20480": [["ffd8f0", "e080c0", "984080", "502048"], ["403c70", "30305c", "242448", "181834"]] }, CAVE = [["ffd8c0", "d88868", "904838", "481c1c"], ["3c4470", "2e365c", "222a4a", "181e38"]];
  function hex(h) { return (0xFF000000 | parseInt(h.slice(4), 16) << 16 | parseInt(h.slice(2, 4), 16) << 8 | parseInt(h.slice(0, 2), 16)) >>> 0; } var tn = {}; function tone(s) { var i = s.g[0] + "." + s.g[1]; return tn[i] || (tn[i] = (TONE[i] || CAVE).map(function (q) { return q.map(hex); })); }
  var ACID = ["fff8a0", "ffc830", "ff8818", "d84810"].map(hex), WATER = ["c8f0ff", "60b8f8", "2878d8", "184898"].map(hex), SPIKE = ["ffffff", "ff9090", "d83848", "701028"].map(hex), SAVE = ["ffffff", "a0ffe0", "30c8a0", "107060"].map(hex), HID = ["ffffff", "ffe840", "f09020", "a04008"].map(hex);
  function draw(b, p, s, n) {      // n＝1 辺のドット（256 か 64）
    var t = tilesOf(b, p, s), T = tone(s), P = VR.pic(n, n), i, y, x, f = 256 / n, gb = s.g[0], ga = s.g[1]; for (i = 0; i < 1024; i++) { var q = t[i], c = r8(8, s.c + q), pal = c & 0x10 && q >= s.s && ga !== 0x6000 ? ACID : c & 1 && q >= s.s ? WATER : c & 8 ? SPIKE : c & 0x80 ? SAVE : W.xray && (q < 4 || c & 0x60) ? HID : q >= s.s ? T[1] : T[0], ty = (i >> 5) * 8, tx = (i & 31) * 8, a = ga + (q & 127) * 16;
      if (f === 1) for (y = 0; y < 8; y++) { var lo = r8(gb, a + y * 2), hi = r8(gb, a + y * 2 + 1); for (x = 0; x < 8; x++) P.px[(ty + y) * 256 + tx + x] = pal[[3, 0, 1, 2][(lo >> 7 - x & 1) | (hi >> 7 - x & 1) << 1]]; }
      else for (y = 0; y < 2; y++) for (x = 0; x < 2; x++) { var sum = 0, k2; for (k2 = 0; k2 < 4; k2++) { var l1 = r8(gb, a + (y * 4 + k2) * 2) >> (x ? 0 : 4) & 15, h1 = r8(gb, a + (y * 4 + k2) * 2 + 1) >> (x ? 0 : 4) & 15; for (var j = 0; j < 4; j++) sum += [3, 0, 1, 2][(l1 >> j & 1) | (h1 >> j & 1) << 1]; } P.px[((ty >> 2) + y) * 64 + (tx >> 2) + x] = pal[pal === T[1] ? 2 : Math.min(3, Math.round(sum / 16))]; } }
    return P.done();
  }
  var full = {}, lru = [], small = {}, bud = 0; W.frame = function () { bud = 14; };
  function get(st, v, n, max) { var id = v.b + ":" + v.p + ":" + key(v.s) + (W.xray ? "x" : ""); if (st[id]) return st[id]; if (bud <= 0) return null; var t = Date.now(), c = st[id] = draw(v.b, v.p, v.s, n); bud -= Date.now() - t + 0.3; if (max) { lru.push(id); if (lru.length > max) delete st[lru.shift()]; } return c; }
  W.pic = function (v) { return get(full, v, 256, 48); }; W.thumb = function (v) { return get(small, v, 64, 0); };
  W.DX = DX; W.DY = DY; W.script = script; W.ready = !!B[9]; return W;
})();
