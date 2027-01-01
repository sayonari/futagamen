/* スターフォックス：場面にいる物の表（人物のつながり）と，ROM の中の立体の形を読む（素材のファイルは無い）．
 *   SF.tick(V)       … 値が届くたびに呼ぶ．いる物の表を読む
 *   SF.objs          … [{a, sh:形の番地, x, y, z（自機から．z は前が＋）, st, hp, ap, kind}] ．先頭は自機
 *   SF.model(番地)    … 立体の形 {frames:[[[x,y,z],…],…], faces:[{c, n:[x,y,z], v:[点の番号]}], size}．読めていなければ null（読みはじめる）
 *   SF.draw(形, x, y, 倍率, 回し方, 色, {f:コマ}) … 面を奥から順に塗る */
window.SF = (function () {
  "use strict";
  var L = { objs: [], me: null, parts: {} }, busy = false, models = {}, wait = {}, q = 0;
  function i16(b, o) { var v = b[o] | b[o + 1] << 8; return v > 32767 ? v - 65536 : v; }
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  // ---- 立体の形：見出し 28 バイト（点の番地3・面の番地2・…・大きさ）→ 点の並びと面の並び ----
  function points(b, p) {
    var fr = [], nf = 1, depth, i, n;
    function walk(o, f) { var out = [], g = 0, r, x, y, z; while (g++ < 200 && o < b.length - 3) { var c = b[o++]; if (c === 0x04 || c === 0x38) { n = b[o++]; for (r = 0; r < n; r++) { x = b[o] << 24 >> 24; y = b[o + 1] << 24 >> 24; z = b[o + 2] << 24 >> 24; o += 3; out.push([x, y, z]); if (c === 0x38) out.push([-x, y, z]); } } else if (c === 0x08 || c === 0x34) { n = b[o++]; for (r = 0; r < n; r++) { x = i16(b, o); y = i16(b, o + 2); z = i16(b, o + 4); o += 6; out.push([x, y, z]); if (c === 0x34) out.push([-x, y, z]); } } else if (c === 0x1C) { n = b[o++]; nf = Math.max(nf, n); var k = o + (f % n) * 2; o = k + u16(b, k) + 1; } else if (c === 0x20) o = o + u16(b, o) + 1; else if (c === 0x0C) return out; else return null; } return null; }
    for (i = 0; i < nf && i < 24; i++) { var t = walk(p, i); if (!t || !t.length || t.length > 250) return null; fr.push(t); } return fr;
  }
  function faces(b, o, np) {
    var out = [], g = 0, n, i; if (b[o] === 0x30) o += 2 + b[o + 1] * 3;
    while (g++ < 400 && o < b.length) { var c = b[o]; if (c === 0) break; else if (c === 0x3C || c === 0x40) o++; else if (c === 0x28) o += 5; else if (c === 0x44) o += 3; else if (c === 0x14) { o++; while ((n = b[o]) < 0xF0 && o < b.length - 8) { if (!n || n > 12) return null; var v = []; for (i = 0; i < n; i++) { if (b[o + 6 + i] >= np) return null; v.push(b[o + 6 + i]); } out.push({ c: b[o + 2], n: [b[o + 3] << 24 >> 24, b[o + 4] << 24 >> 24, b[o + 5] << 24 >> 24], v: v }); o += 6 + n; } if (b[o] === 0xFE) break; o++; } else return null; }
    return out.length ? out : null;
  }
  L.parse = function (rom, base, pp, fp) { var P = points(rom, pp - base), F = P && faces(rom, fp - base, P[0].length); if (!P || !F) return null; var m = 1; P[0].forEach(function (a) { m = Math.max(m, Math.hypot(a[0], a[1], a[2])); }); return { frames: P, faces: F, size: m }; };
  L.model = function (sh) {
    if (sh in models) return models[sh]; if (wait[sh] || q > 2 || sh < 0xAC00 || sh > 0xE900) return null; wait[sh] = 1; q++;
    DS.read(sh, 28, function (h) { if (!h || h[1] < 0x80 || h[2] > 0x1F || h[4] < 0x80) { q--; models[sh] = false; return; } var pp = u16(h, 0), fp = u16(h, 3), lo = Math.min(pp, fp), hi = Math.min(0x10000, Math.max(pp, fp) + 0x900); DS.read(h[2] << 16 | lo, hi - lo, function (b) { q--; var M = b && L.parse(b, lo, pp, fp); if (M) { M.rad = u16(h, 16); M.hx = u16(h, 10); M.hy = u16(h, 12); M.pts = h[2] << 16 | pp; } models[sh] = M || false; }); });
    return null;
  };
  // ---- いる物の表：$7E0336 から 54 バイトずつ．頭が次の番地 ----
  L.on = function (V) { return V.main !== 0 && V.bank === 0x0D && V.cleared < 10 && V.cleared < [6, 6, 7][Math.min(2, V.route)] && SHIP[V.sh]; };      // ベノムは宇宙と地上の2面．それを終えたら（ルート3は 7），エンディング
  var SHIP = { 0xD320: 1, 0xD2CC: 1 };      // 自機の形（空の上，宇宙）
  function table(r) {
    var B = 0x336, a = B, out = [], g = 0, seen = {}, me = null, parts = {}; while (a >= B && a < 0x1200 && (a - B) % 54 === 0 && !seen[a] && g++ < 80) {
      seen[a] = 1; var o = a - B, e = { a: a, sh: u16(r, o + 4), fl: u16(r, o + 8), x: i16(r, o + 12), y: i16(r, o + 14), z: u16(r, o + 16), ry: r[o + 19], rz: r[o + 20], rx: r[o + 18], st: u16(r, o + 22) | r[o + 24] << 16, hp: r[o + 42], ap: r[o + 43] };
      if (!me) me = e; e.dz = (e.z - me.z + 32768 & 0xFFFF) - 32768; e.dx = e.x - me.x; e.dy = e.y - me.y;
      if (e.sh === 0xACA1) { if (e.st === 0x0BAE00) parts.body = e; else if (e.st === 0x0BB039) parts.l = e; else if (e.st === 0x0BB2DA) parts.r = e; e.kind = e.st === 0x09F899 ? "gate" : "none"; }
      else { var M = L.model(e.sh), mm = L.model(me.sh); e.kind = e === me ? "me" : e.fl & 0x200 ? "shot" : M && mm && M.pts === mm.pts ? "ally" : e.hp >= 127 ? "wall" : e.hp > 0 && e.ap > 0 ? "foe" : e.hp > 0 ? "thing" : "deco"; }
      out.push(e); a = u16(r, o);
    }
    out.forEach(function (e) { if (e.kind === "wall" && out.some(function (t) { return t.kind === "gate" && t.x === e.x && Math.abs(t.dz - e.dz) < 40; })) e.kind = "arch"; });
    L.objs = out; L.me = me; L.parts = parts;
  }
  L.tick = function (V) { if (!L.on(V)) { L.objs = []; L.me = null; L.parts = {}; return; } if (busy) return; busy = true; DS.read(0x7E0336, 54 * 70, function (r) { busy = false; if (r) { table(r); if (L.each) L.each(); } }); };
  // 回し方 [y まわり, x まわり, z まわり]
  L.draw = function (M, cx, cy, s, rot, col, o) {
    o = o || {}; var g = DS.g, P = M.frames[(o.f || 0) % M.frames.length], ca = Math.cos(rot[0]), sa = Math.sin(rot[0]), cb = Math.cos(rot[1]), sb = Math.sin(rot[1]), cc = Math.cos(rot[2] || 0), sc = Math.sin(rot[2] || 0), d = 3.2;
    function r3(p) { var x = p[0] * ca + p[2] * sa, z = -p[0] * sa + p[2] * ca, y = p[1] * cb - z * sb, z2 = p[1] * sb + z * cb; return [x * cc - y * sc, x * sc + y * cc, z2]; }
    var Q = P.map(function (p) { var r = r3([p[0] / M.size, p[1] / M.size, p[2] / M.size]), k = d / (d + r[2]); return [cx + r[0] * k * s, cy + r[1] * k * s, r[2]]; });
    var F = M.faces.map(function (f) { var z = 0; f.v.forEach(function (i) { z += Q[i][2]; }); return { f: f, z: z / f.v.length }; }).sort(function (a, b) { return b.z - a.z; });
    g.save(); g.lineJoin = "round"; F.forEach(function (e) { var f = e.f, v = f.v; if (v.length === 1) return; g.beginPath(); v.forEach(function (i, k) { g[k ? "lineTo" : "moveTo"](Q[i][0], Q[i][1]); }); if (v.length > 2) { var a = Q[v[0]], b = Q[v[1]], c = Q[v[2]], cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); g.closePath(); var n = r3(f.n), li = Math.max(0, Math.min(1, 0.5 - (n[0] * 0.35 + n[1] * 0.75 + n[2] * 0.55) / 127 * 0.55)); g.fillStyle = "rgba(" + Math.round(col[0] * (0.15 + li * 0.85)) + "," + Math.round(col[1] * (0.15 + li * 0.85)) + "," + Math.round(col[2] * (0.15 + li * 0.85)) + "," + (o.a || 0.92) + ")"; if (!o.wire) g.fill(); } g.strokeStyle = o.line || "rgba(" + col.join(",") + ",.9)"; g.lineWidth = o.lw || 0.5; g.stroke(); }); g.restore();
  };
  return L;
})();
