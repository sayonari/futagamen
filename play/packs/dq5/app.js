/* ドラゴンクエストV 天空の花嫁 の下画面．時代で表紙の色が変わる冒険の書
 *  ちず     … 世界地図（3 つの世界）と，町・洞くつ・塔 362 枚の全体図．階段の行き先，宝の中身（取ると印が消える）
 *  つぎは   … 次に行く所のヒントを，弱い順に 3 段．物語のひみつは，封をして分ける
 *  なかま   … 馬車の中まで 8 人の強さと，これから覚える技．まものじいさんに預けた仲間も
 *  まもの   … このあたりに出る敵，仲間になる 40 種の見わけ，図鑑．効く呪文と仲間になる割合
 *  もちもの … だれが何を持っているか（ふくろも）と，場所ごとの宝の残り
 *  戦いの間は，敵 1 体ずつの HP と，効く呪文・仲間になる割合の画面になる．メモリへは何も書かない */
(function () {
  "use strict";
  var W = 320, K = window.DK, B = window.BK, C = B.C, D = window.DQ, G = window.GAME, Q = window.GUIDE, S = D.act;
  var TABS = ["ちず", "つぎは", "なかま", "まもの", "もちもの"], q = function (k, d) { return +(DS.q.get(k) || d || 0); };
  var tab = q("tab"), near = DS.q.get("near") !== "0", who = q("who"), sub = q("sub"), msub = q("ms"), isub = q("is"), page = q("page"), ipage = 0, tpage = 0, tpages = 1, sel = null, look = null, hint = DS.load("dq5_hint", true), battle = null, peek = false, quiet = 0, skin = -1, ranch = null, ranchT = 0, item = null, ppage = 0;
  if (DS.q.get("look")) { var lk = DS.q.get("look").split("."); look = { a: +lk[0], f: +lk[1] }; }
  var save = DS.load("dq5", { seen: {}, kills: {}, open: {}, reach: null, own: {} }); if (!save.own) save.own = {};
  function persist() { DS.save("dq5", save); }
  function useSkin(e) { if (skin !== e) { skin = e; B.skin(G.skins[e]); } }
  var T = function (s, x, y, z, c, a, m, b) { K.fitx(s, x, y, z, c, a, m, b); };
  var num = function (n, x, y, z, c, a) { K.num(n, x, y, z, c, { al: a || "right" }); };

  // まものの仲間は戦いの絵を小さくして使う（帯の札に収まる大きさに）
  var face0 = B.face; B.face = function (m, x, y, s, sil) { if (!K.has(m.spr)) return face0(m, x, y, s, sil); var z = K.size(m.spr), k = Math.min(17 / z[0], 17 / z[1], 1) * s, g = DS.g; g.imageSmoothingEnabled = k < 1; g.imageSmoothingQuality = "high"; K.artc(m.spr, x, y, k, sil ? { sil: sil } : null); g.imageSmoothingEnabled = false; };
  // 文を，分かち書きの空きの所で折り返す（句読点が行の頭に来ない）．max 行に入らなければ字を小さくする
  function para(str, x, y, w, z, c, lh, max) {
    var t = DS.tr(str), g = DS.g, tk = t.split(/([ 　]+|(?<=[．，]))/).filter(function (q) { return q; }), L, i; function fit() { L = [""]; tk.forEach(function (q) { var l = L.length - 1; if (K.fitw2(L[l] + q, z) > w && L[l]) L.push(/^[ 　]+$/.test(q) ? "" : q); else L[l] += L[l] || !/^[ 　]+$/.test(q) ? q : ""; }); }
    K.fitw2 = K.fitw2 || function (a, k) { g.font = k + "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; return DS.g.measureText(a).width; }; fit(); while (max && L.length > max && z > 7) { z -= 0.4; lh -= 0.4; fit(); }
    g.font = z + "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textAlign = "left"; g.textBaseline = "top"; g.fillStyle = c; for (i = 0; i < L.length; i++) g.fillText(L[i], x, y + i * lh); return L.length;
  }
  function small(sp, cx, cy, w, h, o) { var z = K.size(sp), s = Math.min(w / z[0], h / z[1], 1), g = DS.g; g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = "high"; K.artc(sp, cx, cy, s, o); g.imageSmoothingEnabled = false; }

  // ---- 場所の名前 ----
  function area(a) { return D.area[a] || ["", "h", 1, 0]; }
  function floors(a) { var o = []; Object.keys(D.maps).forEach(function (k) { var p = k.split("."); if (+p[0] === a) o.push(+p[1]); }); return o.sort(function (x, y) { return x - y; }); }
  function floorName(a, f) {
    var k = area(a), m = D.maps[a + "." + f]; if (!m || k[2] < 2) return ""; var d = m.d; if (k[1] === "w") return d ? "中 " + d + "層" : "外から"; if (k[1] === "d") return d ? "奥へ " + d + "層" : "入口"; if (k[1] === "n") return "その" + (floors(a).indexOf(f) + 1); return d ? "建物の中" : "";
  }
  function giftName(k, v) { return k === "g" ? v + " ゴールド" : k === "m" ? "まものの箱！" : k === "i" ? D.items[v] || "？" : "からっぽ"; }

  // ---- 地図の絵 ----
  var grids = {}, maps = {}, order = [];
  function words(s) { var b = atob(s), n = b.length >> 1, o = new Uint16Array(n); for (var i = 0; i < n; i++) o[i] = b.charCodeAt(i * 2) | b.charCodeAt(i * 2 + 1) << 8; return o; }
  function grid(a, f, w) { var k = a < 0 ? "w" + w : a + "." + f, m = a < 0 ? D.world[w] : D.maps[k]; if (!m) return null; if (!grids[k]) grids[k] = words(m.g); return { k: k, m: m, w: m.w, h: m.h, g: grids[k], out: a < 0 }; }
  function cells(m, x0, y0, w, h) {
    var c = K.mk(w * 16, h * 16), g = c.getContext("2d"), im = DS.img.cells; g.imageSmoothingEnabled = false; if (!im || !im.width) return null;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var X = x0 + x, Y = y0 + y; if (m.out) { X = (X + m.w) % m.w; Y = (Y + m.h) % m.h; } else if (X < 0 || Y < 0 || X >= m.w || Y >= m.h) continue; var v = m.g[Y * m.w + X]; g.drawImage(im, (v & 127) * 16, (v >> 7) * 16, 16, 16, x * 16, y * 16, 16, 16); }
    return c;
  }
  function keep(k, fn) { if (maps[k]) return maps[k]; var c = fn(); if (!c) return null; maps[k] = c; order.push(k); if (order.length > 4) delete maps[order.shift()]; return c; }
  function chest(x, y, s) { var g = DS.g, p = K.pulse(18); g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "rgba(255,240,120," + (0.5 + p * 0.5) + ")"; g.lineWidth = 1.8; g.beginPath(); g.arc(0, 0, 8 + p, 0, 7); g.stroke(); g.fillStyle = "#e89820"; g.strokeStyle = "#30140a"; g.lineWidth = 1; K.rr(g, -5, -4, 10, 8, 1.6); g.fill(); g.stroke(); g.fillStyle = "#b04818"; g.fillRect(-4.4, -0.8, 8.8, 4.2); g.fillStyle = "#fff4b0"; g.fillRect(-1, -1.6, 2, 3); g.restore(); }
  function spark(x, y, s) { K.glint(x, y, (6 + K.pulse(14) * 2) * s, "#fff"); K.glint(x, y, (3.4 + K.pulse(14) * 1.4) * s, "#40c0ff"); }
  function has(c) { return c[3] !== "n"; }
  function left(V, m) { return m.ch.concat(m.fl).filter(function (c) { return has(c) && !G.got(V, c[2]); }).length; }
  function total(m) { return m.ch.concat(m.fl).filter(has).length; }

  // ---- ちず ----
  var MX = 5, MY = 47, MW = 228, MH = 162, RX = 239, RW = 78;
  function side(title, fn) { B.page(RX, 44, RW, 168, "side", 11); B.serif(title[0], RX + RW / 2, 47.4, 10.5, C.ink, "center", RW - 8); if (title[1]) T(title[1], RX + RW / 2, 60, 9.6, C.red, "center", RW - 8, true); B.rule(RX + 5, 73, RW - 10); fn(RX + 5, 76, RW - 10); }
  function wild(L, x, y, w, h) {
    T("出る まもの", x, y, 8.6, C.sub, "left", w); DS.hit("wild", x, y, w, h); if (!L.length) { T("出ません", x + w / 2, y + 16, 10.5, C.sub, "center", w); return; }
    var n = Math.min(6, L.length), c = n > 4 ? 3 : 2, r = Math.ceil(n / c), cw = w / c, rh = (h - 11) / r; L.slice(0, 6).forEach(function (id, i) { var z = K.size("m" + id), s = Math.min((cw - 1) / z[0], (rh - 1) / z[1], 1); small("m" + id, x + (i % c + 0.5) * cw, y + 11 + ((i / c | 0) + 0.5) * rh, cw - 1, rh - 1, save.seen[id] ? null : { sil: "rgba(60,50,50,.7)" }); });
  }
  function foot(x, w, here, a) {
    var y = 153; if (a >= 0 && floors(a).length > 1) { B.plate("prev", x, y, 22, 17, "◀"); T("ほかの階", x + w / 2, y + 4, 8, C.sub, "center", 23); B.plate("next", x + w - 22, y, 22, 17, "▶"); }
    B.plate("hint", x, y + 20, w, 16, hint ? "しるし：出す" : "しるし：かくす", hint, 9.6); if (!here) B.plate("here", x, y + 39, w, 17, "いまの 場所へ", false, 9.6); else B.plate(a >= 0 ? "zoomw" : "zoom", x, y + 39, w, 17, a >= 0 ? "せかいちず" : near ? "ぜんたいを 見る" : "ちかくを 見る", false, 9.6);
  }
  function drawMap(V) {
    var g = DS.g, P = G.pos(V), at = look || { a: P.a, f: P.f }, ms = G.front(V), e = G.era(V); cover(V, ms); if (at.a < 0) return drawWorld(V, P, ms, at.a === P.a, at.w === undefined ? P.w : at.w);
    var here = at.a === P.a && at.f === P.f, m = grid(at.a, at.f); if (!m) { B.page(40, 80, 240, 80, "nomap", 5); T("ここの 地図は ありません", 160, 112, 13, C.ink, "center", 220, true); return; }
    var b = [0, 0, m.w, m.h], im = keep(m.k, function () { return cells(m, 0, 0, m.w, m.h); }), fit = Math.min(MW / b[2], MH / b[3], 16), z = near && here ? Math.max(fit, 10.6667) : fit, vw = MW / z, vh = MH / z, ck = here ? [P.x + 0.5, P.y + 0.5] : [b[2] / 2, b[3] / 2], x0, y0;
    x0 = b[2] <= vw ? -(vw - b[2]) / 2 : Math.max(0, Math.min(b[2] - vw, ck[0] - vw / 2)); y0 = b[3] <= vh ? -(vh - b[3]) / 2 : Math.max(0, Math.min(b[3] - vh, ck[1] - vh / 2)); x0 = Math.round(x0 * z * 3) / z / 3; y0 = Math.round(y0 * z * 3) / z / 3;
    B.frame(MX, MY, MW, MH); var sx = function (x) { return MX + (x + 0.5 - x0) * z; }, sy = function (y) { return MY + (y + 0.5 - y0) * z; }, big = z >= 8, s = Math.max(0.5, Math.min(1, z / 11)), H = [];
    B.box(MX, MY, MW, MH, function () {
      g.fillStyle = "#100c14"; g.fillRect(MX, MY, MW, MH); if (im) { g.imageSmoothingEnabled = z < 5.3 || Math.abs(z % 5.33333) > 0.01 && z < 10; g.imageSmoothingQuality = "high"; g.drawImage(im, MX - x0 * z, MY - y0 * z, b[2] * z, b[3] * z); g.imageSmoothingEnabled = false; }
      if (hint) {
        var L = [], done = {}; m.m.st.forEach(function (t) {
          var x = sx(t[0]), y = sy(t[1]); if (x < MX - 4 || x > MX + MW + 4 || y < MY - 4 || y > MY + MH + 4) return; var d = t[2] < 0 ? "そとへ" : t[2] !== at.a ? area(t[2])[0] : "dwn".indexOf(area(at.a)[1]) >= 0 ? mark(at.a, t[3]) : ""; if (!d) return; var u = d + Math.round(t[0] / 3) + "," + Math.round(t[1] / 3); if (done[u]) return; done[u] = 1; L.push({ x: x, y: y, s: d, r: z * 0.5, dup: true, z: big ? 9.5 : 8, must: big }); H.push(["go:" + (t[2] < 0 ? -1 : t[2]) + "." + t[3], x, y]);
        }); B.labels(L, MX, MY, MW, MH);
        m.m.ch.forEach(function (c, i) { if (!has(c)) return; if (G.got(V, c[2])) { g.fillStyle = "rgba(10,8,8,.45)"; g.fillRect(sx(c[0]) - z / 2, sy(c[1]) - z / 2, z, z); return; } chest(sx(c[0]), sy(c[1]), s); H.push(["ch:" + i, sx(c[0]), sy(c[1])]); });
        m.m.fl.forEach(function (c, i) { if (!has(c) || G.got(V, c[2])) return; spark(sx(c[0]), sy(c[1]), s); H.push(["fl:" + i, sx(c[0]), sy(c[1])]); });
      }
      if (here) B.hero(sx(P.x), sy(P.y) + z * 0.4, big ? 1.333 : 0.8, ms[0] && ms[0].spr);
    });
    DS.hit("zoom", MX, MY, MW, MH); H.forEach(function (h) { DS.hit(h[0], h[1] - 9, h[2] - 9, 18, 18); });
    side([area(at.a)[0], floorName(at.a, at.f)], function (x, y, w) {
      var n = left(V, m.m), t = total(m.m); if (!t) T("たからは ありません", x, y, 8.6, C.sub, "left", w); else if (!n) T("たからは ぜんぶ 取った", x, y, 8.6, C.green, "left", w, true); else { T("のこりの たから", x, y, 8.6, C.sub, "left", w - 18); num(n, x + w, y, 1.333, C.red); }
      B.rule(x, y + 12, w); wild(G.mob(m.m.z[e]), x, y + 15, w, 58); foot(x, w, here, at.a);
    });
  }
  // 階段の行き先の印：A，B，C…（その場所の中の，階の通し番号）
  function mark(a, f) { var i = floors(a).indexOf(f), n = D.maps[a + "." + f]; if (!n) return ""; return n.d === 0 && area(a)[1] !== "n" ? "入口の階" : String.fromCharCode(65 + i % 26) + "へ"; }
  function letter(a, f) { return "dwn".indexOf(area(a)[1]) >= 0 && floors(a).length > 2 ? String.fromCharCode(65 + floors(a).indexOf(f) % 26) : ""; }
  function doors(w) { if (w.doors) return w.doors; var o = []; w.in.forEach(function (e) { for (var i = 0; i < o.length; i++) if (o[i].a === e[2] && Math.abs(o[i].x - e[0]) + Math.abs(o[i].y - e[1]) < 6) return; o.push({ x: e[0], y: e[1], a: e[2] }); }); return (w.doors = o); }
  function flag(x, y) { var g = DS.g, t = Math.sin(DS.tick * 0.2) * 1.6; g.strokeStyle = "#301808"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 17); g.stroke(); g.fillStyle = "#e83828"; g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y - 18); g.quadraticCurveTo(x + 6, y - 20 + t, x + 13, y - 13 + t); g.lineTo(x, y - 8); g.closePath(); g.fill(); g.stroke(); }
  function goal(V, w) { var n = stepNow(V), s = Q[n]; if (!s || !s.p || s.p[0] !== w || (save.open[n] || 0) < 2) return null; var d = doors(D.world[w]).filter(function (p) { return p.a === s.p[1]; }); return d[0] || null; }
  function drawWorld(V, P, ms, here, w) {
    var g = DS.g, m = grid(-1, 0, w), e = G.era(V), n = D.world[w].n, wx = P.wx, wy = P.wy, on = P.w === w, ds = doors(D.world[w]).filter(function (p) { return area(p.a)[3] <= e || p.a === P.a; }), z, x0, y0, gl = goal(V, w), night = e > 0 && w === 0 && G.night(V); B.frame(MX, MY, MW, MH);
    if (!on) { wx = wy = n >> 1; }
    var hits = [];
    if (near && on) {
      z = 10.6667; var vw = MW / z, vh = MH / z; x0 = wx + 0.5 - vw / 2; y0 = wy + 0.5 - vh / 2; var bx = Math.floor((wx - 4) / 8) * 8 - 12, by = Math.floor((wy - 4) / 8) * 8 - 8, im = keep(m.k + ":" + bx + "," + by, function () { return cells(m, bx, by, 40, 34); });
      B.box(MX, MY, MW, MH, function () {
        if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, MX + (bx - x0) * z, MY + (by - y0) * z, 40 * z, 34 * z); } if (night) { g.fillStyle = "rgba(12,16,90,.42)"; g.fillRect(MX, MY, MW, MH); }
        ds.forEach(function (p) { var x = MX + (p.x + 0.5 - x0) * z, y = MY + (p.y + 0.5 - y0) * z; if (x < MX - 10 || x > MX + MW + 10 || y < MY - 10 || y > MY + MH - 6) return; B.sign(area(p.a)[0], Math.max(MX + 32, Math.min(MX + MW - 32, x)), Math.min(MY + MH - 15, y + z * 0.7), 9.5); hits.push(["go:" + p.a + "." + (floors(p.a)[0] || 0), x, y + 4]); if (gl && gl.a === p.a) flag(x + 4, y); });
        if (gl) { var dx = gl.x - wx, dy = gl.y - wy; if (Math.abs(dx) > vw / 2 - 1 || Math.abs(dy) > vh / 2 - 1) { var a = Math.atan2(dy, dx), r = 62 + K.pulse(16) * 3, ax = MX + MW / 2 + Math.cos(a) * r * 1.4, ay = MY + MH / 2 + Math.sin(a) * r; g.save(); g.translate(ax, ay); g.rotate(a); g.fillStyle = "#e83828"; g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(11, 0); g.lineTo(-5, -7.5); g.lineTo(-1.5, 0); g.lineTo(-5, 7.5); g.closePath(); g.stroke(); g.fill(); g.restore(); } }
        B.hero(MX + (wx + 0.5 - x0) * z, MY + (wy + 1.05 - y0) * z, 1, ms[0] && ms[0].spr);
      });
    } else {
      z = MW / n; var hh = n * z, oy = Math.max(0, Math.min(hh - MH, (wy + 0.5) * z - MH / 2)); oy = Math.round(oy * 3) / 3; var wi = DS.img["world" + w], L = [];
      B.box(MX, MY, MW, MH, function () {
        if (wi && wi.width) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(wi, MX, MY - oy, hh, hh); g.imageSmoothingEnabled = false; } if (night) { g.fillStyle = "rgba(12,16,90,.42)"; g.fillRect(MX, MY, MW, MH); }
        ds.forEach(function (p) { var x = MX + (p.x + 0.5) * z, y = MY - oy + (p.y + 0.5) * z, k = area(p.a); if (y < MY || y > MY + MH) return; g.fillStyle = "#201008"; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); g.fillStyle = k[1] === "c" ? "#ffe060" : "tv".indexOf(k[1]) >= 0 ? "#fff" : k[1] === "w" ? "#ff9ce8" : k[1] === "h" ? "#a0f0ff" : "#ff9850"; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); L.push({ x: x, y: y, s: k[0], r: 3.4, z: 8.4, must: gl && gl.a === p.a }); hits.push(["go:" + p.a + "." + (floors(p.a)[0] || 0), x, y]); });
        B.labels(L, MX, MY, MW, MH); if (gl) flag(MX + (gl.x + 0.5) * z, MY - oy + (gl.y + 0.5) * z); if (on) B.hero(MX + (wx + 0.5) * z, MY - oy + (wy + 0.5) * z, 0.9, ms[0] && ms[0].spr);
      });
    }
    DS.hit("zoom", MX, MY, MW, MH); hits.forEach(function (h) { DS.hit(h[0], h[1] - 9, h[2] - 9, 18, 18); });
    side([["せかいちず", "ようせいの国", "暗黒の 世界"][w], w === 0 && e ? night ? "よる" : "ひる" : ""], function (x, y, w0) {
      var best = null, bd = 1e9; ds.forEach(function (p) { var d = Math.abs(p.x - wx) + Math.abs(p.y - wy); if (d < bd) { bd = d; best = p; } }); T("いちばん 近い所", x, y, 8, C.sub, "left", w0);
      if (best && on) { B.serif(area(best.a)[0], x + w0 / 2, y + 10, 10, C.ink, "center", w0); var dx = best.x - wx, dy = best.y - wy, t = []; if (dy) t.push((dy < 0 ? "北" : "南") + Math.abs(dy)); if (dx) t.push((dx < 0 ? "西" : "東") + Math.abs(dx)); T(t.length ? t.join("　") : "すぐ ここ", x + w0 / 2, y + 22, 10, C.red, "center", w0, true); }
      B.rule(x, y + 35, w0); wild(on ? G.mob(G.zone(e, w, wx, wy, V.ride === 3)) : [], x, y + 38, w0, 38); foot(x, w0, here, -1);
    });
  }
  function cover(V, ms) { B.cover(); B.strip(ms, tab === 2 ? who : undefined); if (ms.length < 3) spare(V, ms); }
  // 仲間が少ないとき：帯のあいた所に，ゴールドと時代
  function spare(V, ms) {
    var n = ms.length, w = n === 1 ? 100 : 50, L = n === 1 ? [[4], [216]] : [[4], [266]]; L.forEach(function (p, i) { K.card(p[0], 4, w, 34, { kind: "paper", key: "so" + C.key + w, seed: 9 + i, r: 4, c: C.paper, c2: C.paper2, stain: C.stain }); });
    T("ゴールド", L[0][0] + 5, 7.4, 9, C.sub, "left", w - 10); num(G.gold(V), L[0][0] + w - 5, 20, n === 1 ? 1.667 : 1, "#8a6000"); T("いまは", L[1][0] + 5, 7.4, 9, C.sub, "left", w - 10); B.serif(["幼年時代", "青年 前半", "青年 後半"][G.era(V)], L[1][0] + w / 2, 19, n === 1 ? 15 : 10, C.red, "center", w - 8);
  }

  // ---- つぎは（道しるべ） ----
  var view = null, sealT = 0;
  function facts(V) {
    var ms = G.party(V), have = {}, F = { era: G.era(V), w: G.pos(V).w, a: G.pos(V).a, cnt: ms.length }; ms.forEach(function (m) { m.items.forEach(function (t) { have[t[0]] = 1; }); }); if (V.bag) V.bag.forEach(function (n, i) { if (n) have[i] = 1; });
    F.it = function (i) { return !!have[i]; }; F.who = function (i) { return ms.some(function (m) { return m.id === i || m.n === (i & 63) && !m.mon === !(i & 128); }); }; F.mon = function (i) { return ms.some(function (m) { return m.mon === i; }) || !!save.own[i]; }; F.anyMon = ms.some(function (m) { return m.mon; }); F.know = function (s) { return ms.some(function (m) { return m.know.indexOf(s) >= 0; }); };
    var r = V.head[0x30] | V.head[0x31] << 8; F.ru = function (a) { var i = D.rura.indexOf(a); return F.era > 0 && r !== 0xFFFF && i >= 0 && !!(r >> i & 1); }; F.got = function (i) { return G.got(V, i); }; return F;
  }
  function stepNow(V) {
    var F = facts(V), n = 0, i, me = G.party(V).filter(function (m) { return !m.mon && m.n === 0; })[0]; for (i = 0; i < Q.length; i++) if (Q[i].e < F.era || Q[i].e === F.era && Q[i].ok && Q[i].ok(F)) n = i + 1; while (n < Q.length - 1 && Q[n].e < F.era) n++; n = Math.min(n, Q.length - 1);
    if (Q[n].e > F.era) { for (i = n; i > 0 && Q[i].e > F.era; i--); n = i; }
    if (me) { var r = save.reach; if (r && r.nm === me.nm && me.exp >= r.x && r.e === F.era) { if (n > r.i) save.reach = { nm: me.nm, x: me.exp, i: n, e: F.era }; else n = r.i; } else save.reach = { nm: me.nm, x: me.exp, i: n, e: F.era }; } return n;
  }
  function drawGuide(V) {
    var g = DS.g, now = stepNow(V), n = view === null ? now : view, s = Q[n], op = save.open[n] || 0, e = G.era(V), i; cover(V, G.front(V)); B.page(3, 44, 314, 168, "gd", 41);
    B.plate("gprev", 9, 48, 24, 20, "◀"); B.plate("gnext", 287, 48, 24, 20, "▶"); T(n === now ? "いま めざす所" : n < now ? "すぎた 道" : "まだ 先の 道", 160, 46.6, 9, n === now ? C.red : C.sub, "center", 200, true); B.serif(n > now + 1 ? "‥‥‥" : s.n, 160, 57, 16, C.ink, "center", 236); B.rule(9, 77, 302);
    if (n > now + 1) { K.sticker("p0a", 160, 120, 2.6667, { edge: 1.4, color: "#fff", flat: true }); T("ここから先は，その時が 来てからの お楽しみ", 160, 160, 12, C.ink, "center", 280, true); if (view !== null) B.plate("gnow", 110, 184, 100, 20, "いまへ もどる"); return; }
    var y = 81, hs = [31, 31, 44], NM = ["ヒント 1", "ヒント 2", "ヒント 3"], TT = ["そっと ひとこと", "行き先を 知る", "くわしく 知る"];
    for (i = 0; i < 3; i++) {
      var h = hs[i], o = i < op; if (o) { K.well(9, y, 302, h, C.well, 5); K.tag(NM[i], 13, y + 3, { z: 8.4, w: 42, bg: C.btn, c: C.btnInk }); para(s.h[i], 61, y + (i < 2 ? 4 : 3.4), 247, 11, C.ink, 13, i < 2 ? 2 : 3); } else { var nx = i === op; K.btn(nx ? "open" : "", 9, y, 302, h, nx ? "" : "", false, { c: nx ? C.btn : "#b8ac98", c2: nx ? C.btn2 : "#968a78", line: nx ? C.btnLine : "#7c705e", ink: C.btnInk }); T(NM[i] + "：" + TT[i], 160, y + h / 2 - 7, 12.5, nx ? C.btnInk : "#5c5244", "center", 280, true); if (nx) K.glint(290, y + h / 2, 5 + K.pulse(20) * 2, "#fff8c0"); } y += h + 3;
    }
    if (s.lv) { T("レベルの めやす", 12, 198, 9, C.sub, "left", 62); num(s.lv, 99, 196, 1.333, C.red); }
    if (s.s && op >= 1) { var so = save.open["s" + n]; B.plate("seal", 206, 194, 105, 16, so ? "ひみつを 読む" : sealT > 0 ? "ほんとうに 開く？" : "物語の ひみつ（封）", sealT > 0, 9.4); } if (view !== null && view !== now) B.plate("gnow", 104, 194, 96, 16, "いまへ もどる", false, 9.4); else if (op >= 2 && s.p) B.plate("gmap", 104, 194, 96, 16, "地図の 旗を 見る", false, 9.4); if (sealT > 0) sealT--;
    if (sel === "secret" && s.s) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(0, 42, W, 172); B.page(24, 62, 272, 124, "sc", 17); B.serif("物語の ひみつ", 160, 68, 14, C.red, "center", 240); para(s.s, 36, 90, 248, 12, C.ink, 15.4, 6); DS.hit("dclose", 0, 42, W, 172); }
  }

  // ---- なかま ----
  function drawParty(V) {
    var g = DS.g, all = G.party(V), m, i; if (who >= all.length && sub !== 2) who = 0; m = all[who]; B.cover(); B.strip(G.front(V)); if (all.length < 3) spare(V, G.front(V)); if (!m) return;
    B.page(3, 44, 82, 168, "pl", 5); T(all.length > 4 ? "一行と 馬車" : "一行", 8, 46.4, 8.6, C.sub, "left", 70); var rh = all.length > 4 ? 16.4 : 24;
    all.forEach(function (p, i) { var y = 57 + i * rh, on = i === who && sub !== 2; if (on) { K.rr(g, 6, y, 76, rh - 1, 4); g.fillStyle = "rgba(255,220,90,.75)"; g.fill(); } small(p.spr, 15, y + rh / 2, 16, rh - 0.5, p.alive ? null : { sil: "#8a7a70" }); T(DS.tr(p.nm), 25, y + rh / 2 - 5.4, 10, C.ink, "left", 36, on); num(p.lv, 80, y + rh / 2 - 4, 1, C.red); DS.hit("who:" + i, 4, y, 80, rh); });
    B.plate("sub:2", 7, 192, 74, 17, "あずけた 仲間", sub === 2, 9.2); if (sub === 2) return drawRanch(V);
    B.page(88, 44, 229, 168, "pr", 12); var z = K.size(m.spr), s = Math.min(3, 30 / z[0], 34 / z[1]); s = s >= 1 ? Math.floor(s * 3) / 3 : s; K.sticker(m.spr, 108, 64, s, { edge: 1.4, color: "#fff", flat: true }); B.serif(DS.tr(m.nm), 128, 47, 15, C.ink, "left", 92); T(m.mon ? m.kind : m.n === 0 ? "旅の 主人公" : "", 129, 65, 9.4, C.sub, "left", 90); T("レベル", 226, 50, 8.5, C.sub, "left", 26); num(m.lv, 286, 46.6, 2, C.red); if (m.bad || !m.alive) T(m.alive ? m.bad : "しに", 311, 50, 10, C.red, "right", 26, true);
    B.plate("sub:0", 222, 64, 43, 15, "つよさ", sub === 0, 9.4); B.plate("sub:1", 268, 64, 43, 15, "おぼえる", sub === 1, 9.4); B.rule(93, 82, 219); (sub === 1 ? drawLearn : drawStat)(V, m);
  }
  function drawStat(V, m) {
    [["HP", m.hp, m.mhp, B.hpGauge, C.green], ["MP", m.mp, m.mmp, B.mpGauge, C.blue]].forEach(function (r, i) { var x = 94 + i * 110; T(r[0], x, 85, 9.5, C.sub, "left", 16, true); r[3](x + 16, 86.4, 32, 8, r[1], r[2]); num(r[1] + "/" + r[2], x + 105, 86.2, 1, r[4]); }); B.rule(93, 98, 219);
    [["こうげき", m.atk, 1], ["しゅび", m.df, 1], ["すばやさ", m.agi], ["かしこさ", m.wis], ["うんのよさ", m.luk]].forEach(function (r, i) { var x = 94 + (i % 3) * 74, y = 101 + (i / 3 | 0) * 14; T(r[0], x, y, 9.4, r[2] ? C.ink : C.sub, "left", 36, !!r[2]); num(r[1], x + 70, y, 1.333, r[2] ? C.red : C.ink); });
    var nx = m.next > m.exp ? m.next - m.exp : -1; T("つぎまで", 242, 115, 9.4, C.sub, "left", 30); num(nx < 0 ? "‥" : nx, 311, 115.6, nx > 999 ? 1 : 1.333, "#8a6000"); B.rule(93, 129, 219);
    T("そうび と もちもの", 94, 131, 9, C.sub, "left", 90); T("E＝そうび", 310, 131.4, 8.4, C.red, "right", 60); var it = m.items.slice().sort(function (a, b) { return b[1] - a[1]; }), rh = Math.min(13.4, 68 / Math.max(1, Math.ceil(it.length / 2))); if (!it.length) T("なにも 持っていない", 96, 146, 11, C.sub, "left", 150);
    it.forEach(function (t, i) { var x = 94 + (i & 1) * 110, y = 142.6 + (i >> 1) * rh; if (t[1]) { K.rr(DS.g, x - 0.5, y + 0.6, 9.4, 10, 2); DS.g.fillStyle = C.red; DS.g.fill(); K.num("E", x + 0.4, y + 1.6, 1, "#fff"); } T(D.items[t[0]], x + 11, y, 10.4, C.ink, "left", 95, t[1]); });
  }
  function actName(s) { return S[s] || "？"; }
  function drawLearn(V, m) {
    var L = D.learn[m.key], g = DS.g; if (!L || !L[2].length && !L[0].length && !L[1].length) { T("技は おぼえません．武器で たたかう 仲間です", 202, 130, 11.4, C.sub, "center", 210, true); return; }
    var rows = L[2].map(function (e) { return [e[0], e[1], m.know.indexOf(e[1]) >= 0]; }), extra = m.know.filter(function (s) { return !L[2].some(function (e) { return e[1] === s; }); }); extra.forEach(function (s) { rows.unshift([0, s, true]); }); rows.sort(function (a, b) { return a[0] - b[0]; });
    var next = rows.filter(function (r) { return !r[2] && r[0] > m.lv; })[0]; if (next) { T("つぎは", 94, 85, 9.4, C.sub, "left", 30); B.serif(actName(next[1]), 124, 83.4, 13, C.blue, "left", 92); T("レベル" + next[0] + " で", 220, 85, 10.4, C.red, "left", 60, true); T("あと" + (next[0] - m.lv), 310, 85, 10.4, C.ink, "right", 34, true); } else T("ぜんぶ おぼえました！", 202, 85, 11, C.green, "center", 200, true); B.rule(93, 99, 219);
    var n = rows.length, cols = n > 14 ? 3 : 2, rn = Math.ceil(n / cols), rh = Math.min(15, 108 / rn), cw = 219 / cols; rows.forEach(function (r, i) { var x = 94 + (i / rn | 0) * cw, y = 102 + (i % rn) * rh, ok = r[2]; num(r[0] || "★", x + 13, y + 1, 1, ok ? C.sub : C.red); if (ok) { g.strokeStyle = C.green; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + 16, y + 5); g.lineTo(x + 18.4, y + 8); g.lineTo(x + 22.6, y + 1.6); g.stroke(); } T(actName(r[1]), x + 25, y, Math.min(10.8, rh - 1), ok ? C.sub : C.ink, "left", cw - 28, !ok); });
  }
  function drawRanch(V) {
    B.page(88, 44, 229, 168, "pr", 12); B.serif("じいさんに あずけた 仲間", 95, 47, 13, C.red, "left", 160); if (!DS.ext) { T("この環境では 見られません", 202, 120, 11, C.sub, "center", 200); return; }
    if (--ranchT < 0) { ranchT = 45; DS.read(0x7E2332, 1560, function (b) { ranch = b ? G.ranch(b) : []; own(ranch); }); } var L = ranch || [], per = 15, pn = Math.max(1, Math.ceil(L.length / per)); ppage = Math.min(ppage, pn - 1); num(L.length, 288, 49, 1.333, C.ink); T("ひき", 310, 49.6, 9.4, C.sub, "right", 20); B.rule(93, 63, 219);
    if (!L.length) { T("まだ だれも あずけていません", 202, 118, 12, C.sub, "center", 210, true); return; }
    L.slice(ppage * per, ppage * per + per).forEach(function (m, i) { var x = 92 + (i % 3) * 74, y = 66 + (i / 3 | 0) * 25.4, z = K.size(m.spr), s = Math.min(22 / z[0], 23 / z[1], 1); K.well(x, y, 72, 24, C.well, 4); small(m.spr, x + 13, y + 12, 23, 23); T(m.nm, x + 26, y + 2, 10, C.ink, "left", 43, true); T("Lv", x + 27, y + 14, 7.6, C.sub, "left", 9); num(m.lv, x + 52, y + 13.4, 1, C.red); DS.hit("mon!" + D.friend[m.mon], x, y, 72, 24); });
    if (pn > 1) { B.plate("rprev", 240, 194, 32, 16, "◀"); B.plate("rnext", 278, 194, 32, 16, "▶"); }
  }

  // ---- 呪文の効き方 ----
  // ダメージの呪文（はじめの6つ）：0・1＝そのまま，2＝3分の2，3＝効かない（実際に当てて確かめた）．ほかの呪文は，数が大きいほど かかりにくい
  var EL = [["火", "#e84020", "メラ"], ["閃", "#f08020", "ギラ"], ["爆", "#d0a000", "イオ"], ["氷", "#3088e0", "ヒャド"], ["風", "#28a060", "バギ"], ["雷", "#8848d0", "デイン"], ["死", "#404048", "ザキ"], ["眠", "#6070c8", "ラリホー"], ["幻", "#c060a0", "マヌーサ"], ["光", "#d8a828", "ニフラム"], ["弱", "#a86038", "ルカニ"], ["吸", "#508098", "マホトラ"], ["封", "#707070", "マホトーン"], ["乱", "#d05070", "メダパニ"]];
  function chip(i, x, y, r, v) { var g = DS.g, e = EL[i], ok = v === 0 || v === 1 && i < 6; g.globalAlpha = v === 3 ? 0.4 : ok ? 1 : 0.72; g.fillStyle = v === 3 ? "#8c8c8c" : e[1]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (ok) { g.strokeStyle = "#ffe060"; g.lineWidth = 1.8; g.stroke(); } T(e[0], x, y - r * 0.72, r * 1.35, "#fff", "center", r * 2, true); g.globalAlpha = 1; if (v === 3) { g.strokeStyle = "#c02818"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - r * 0.8, y - r * 0.8); g.lineTo(x + r * 0.8, y + r * 0.8); g.stroke(); } }
  function res(id, i) { return +D.mons[id][10].charAt(i); }
  function mate(id) { var m = D.mons[id]; return m[8] && m[9] && D.friend[m[8]] === id ? D.rate[m[9]] : 0; }
  function heart(x, y, s, c) { var g = DS.g; g.fillStyle = c; g.beginPath(); g.moveTo(x, y + 4 * s); g.bezierCurveTo(x - 7 * s, y - 1 * s, x - 4 * s, y - 6 * s, x, y - 2 * s); g.bezierCurveTo(x + 4 * s, y - 6 * s, x + 7 * s, y - 1 * s, x, y + 4 * s); g.fill(); }
  function own(L) { L.forEach(function (m) { if (m.mon && !save.own[m.mon]) { save.own[m.mon] = 1; persist(); } }); }
  function easy(r) { return r <= 4 ? "なりやすい" : r <= 16 ? "ふつう" : r <= 64 ? "なりにくい" : "めったに ない"; }

  // ---- まもの ----
  function here(V) { var P = G.pos(V), e = G.era(V), m = D.maps[P.a + "." + P.f]; return G.mob(P.a < 0 ? G.zone(e, P.w, P.wx, P.wy, V.ride === 3) : m ? m.z[e] : 255); }
  function drawMons(V) {
    cover(V, G.front(V)); if (msub === 2) { B.bestiary({ n: BOOK.length, page: page, sel: Math.max(0, BOOK.indexOf(bsel)), title: "まもの図鑑", name: function (i) { return D.mons[BOOK[i]][0]; }, spr: function (i) { return "m" + BOOK[i]; }, seen: function (i) { return save.seen[BOOK[i]] || 0; }, kills: function (i) { return save.kills[BOOK[i]] || 0; }, rows: function () { return []; } }); var bs = Math.max(0, BOOK.indexOf(bsel)); if (save.seen[BOOK[bs]]) { var bm = D.mons[BOOK[bs]]; [["HP", bm[1]], ["こうげき", bm[2]], ["しゅび", bm[3]], ["けいけん", bm[5]]].forEach(function (r, i) { var x = 166 + i * 42; T(r[0], x, 187, 8.4, C.sub, "center", 38); K.num(r[1], x, 197, r[1] > 999 ? 1 : 1.333, C.ink, { al: "center" }); }); } }
    else {
      B.page(3, 44, 314, 168, "wd", 21); var P = G.pos(V), none = msub === 0 && !here(V).length; if (msub === 0 && !none) {
        var L = here(V), n = L.length, cols = n > 8 ? 5 : n > 6 ? 4 : 3, cw = 306 / cols, rh = 62; B.serif(n ? "このあたりの まもの" : "ここには まものは 出ません", 10, 47.6, 13, C.red, "left", 180);
        L.slice(0, 10).forEach(function (id, i) {
          var x = 7 + (i % cols) * cw, y = 65 + (i / cols | 0) * (rh + 2), m = D.mons[id], sp = "m" + id, z = K.size(sp), s = Math.min((cw - 8) / z[0], 34 / z[1], 1.333), r = mate(id); if (s > 1) s = Math.floor(s * 3) / 3; K.well(x, y, cw - 3, rh, C.well, 5); K.artb(sp, x + (cw - 3) / 2, y + 43, s); T(m[0], x + (cw - 3) / 2, y + 46.6, 9.6, C.ink, "center", cw - 8, true); T("HP", x + 3, y + 2.6, 7.4, C.sub, "left", 10); K.num(m[1], x + 13, y + 3, 1, C.ink); if (r) { heart(x + cw - 11, y + 8, 1.1, save.own[m[8]] ? "#ff5078" : "#c89098"); } DS.hit("mon!" + id, x, y, cw - 3, rh);
        });
        if (n) { heart(214, 202, 1, "#c89098"); T("仲間になる", 222, 197, 9, C.sub, "left", 44); heart(272, 202, 1, "#ff5078"); T("もう 仲間", 280, 197, 9, C.sub, "left", 36); }
      } else {
        var I = Object.keys(D.friend).map(Number).sort(function (a, b) { return a - b; }), got = I.filter(function (k) { return save.own[k]; }).length; B.serif(none ? "ここは 安全です" : "仲間になる まもの", 10, 47.6, 13, C.red, "left", 140); num(got + "/" + I.length, 200, 49, 1.333, C.ink); T(none ? "仲間になる 40 しゅ" : "さわると 割合と 技", 210, 50, 9, C.sub, "left", 100);
        I.forEach(function (k, i) { var id = D.friend[k], x = 7 + (i % 9) * 34, y = 64 + (i / 9 | 0) * 26.4, sp = "m" + id, z = K.size(sp), s = Math.min(28 / z[0], 23 / z[1], 1), o = save.own[k]; K.well(x, y, 32.6, 25, o ? "#ffe9a8" : C.well, 4); small(sp, x + 16, y + 12.5, 29, 24, o || save.seen[id] ? null : { sil: "rgba(70,60,60,.7)" }); if (o) heart(x + 27, y + 6, 0.8, "#ff5078"); DS.hit("mon!" + id, x, y, 32.6, 25); });
      }
    }
    if (sel === null) { ["ここ", "仲間", "図鑑"].forEach(function (t, i) { B.plate("ms:" + i, 7 + i * 44, 196, 42, 14.5, t, msub === i, 9.4); }); }
    if (typeof sel === "number") detail(V, sel);
  }
  var BOOK = [], bsel = 0; D.mons.forEach(function (m, i) { if (m && i < 232) BOOK.push(i); }); B.PER = 10;
  var homes = {};
  function where(id) {
    if (homes[id]) return homes[id]; var o = [], ds = doors(D.world[0]); Object.keys(D.maps).forEach(function (k) { var p = k.split("."), m = D.maps[k]; if (!m.z.some(function (z) { return G.mob(z).indexOf(id) >= 0; })) return; var t = area(+p[0])[0]; if (o.indexOf(t) < 0) o.push(t); });
    [1, 2, 0].forEach(function (e) { D.wz[e].forEach(function (z, i) { if (!z || G.mob(z).indexOf(id) < 0) return; var x = (i % 17) * 16 + 8, y = (i / 17 | 0) * 16 + 8, b = null, bd = 34; ds.forEach(function (p) { var d = Math.abs(p.x - x) + Math.abs(p.y - y); if (d < bd && "tvc".indexOf(area(p.a)[1]) >= 0) { bd = d; b = p; } }); if (b) { var t = area(b.a)[0] + "の近く"; if (o.indexOf(t) < 0) o.push(t); } }); }); if (D.wz[3].some(function (z) { return z && G.mob(z).indexOf(id) >= 0; })) o.push("ようせいの国"); if (D.wz[4].some(function (z) { return z && G.mob(z).indexOf(id) >= 0; })) o.push("暗黒の 世界"); [0x51, 0x52, 0x53, 0x54].forEach(function (z) { if (G.mob(z).indexOf(id) >= 0 && o.indexOf("海の上") < 0) o.push("海の上"); }); return (homes[id] = o);
  }
  function detail(V, id) {
    var g = DS.g, m = D.mons[id], sp = "m" + id, z = K.size(sp), s = Math.min(2.6667, 88 / z[0], 72 / z[1]), r = mate(id), i; s = s >= 1 ? Math.floor(s * 3) / 3 : s; g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 42, W, 172); B.page(6, 45, 308, 166, "dt", 33); K.well(12, 51, 96, 78, C.well, 6); K.sticker(sp, 60, 90, s, { edge: 1.4, color: "#fffdf4", flat: true }); B.serif(m[0], 114, 49, 16, C.ink, "left", 192);
    [["HP", m[1]], ["こうげき", m[2]], ["しゅび", m[3] > 1000 ? "とても かたい" : m[3]], ["けいけん", m[5]], ["ゴールド", m[6]], ["落とす", m[7] >= 0 ? D.items[m[7]] : "なし"]].forEach(function (t, i) { var x = 114 + (i % 3) * 66, y = 69 + (i / 3 | 0) * 14; T(t[0], x, y, 8.6, C.sub, "left", typeof t[1] === "string" ? 22 : 27); if (typeof t[1] === "string") T(t[1], x + 24, y - 0.6, 9.6, C.blue, "left", 39, true); else num(t[1], x + 61, y, t[1] > 9999 ? 1 : 1.333, C.ink); }); B.rule(114, 98, 194);
    T("よく 効く 呪文は 金の ふち，効かない 物は 斜めの 線", 114, 100, 8, C.sub, "left", 194); for (i = 0; i < 6; i++) { chip(i, 124 + i * 32, 118, 8.4, res(id, i)); T(EL[i][2], 124 + i * 32, 127.6, 7.6, C.ink, "center", 31); } for (i = 6; i < 14; i++) { var ex = 120 + (i - 6) % 4 * 49, ey = 142 + (i - 6 >> 2) * 12.4; chip(i, ex, ey, 5.4, res(id, i)); T(EL[i][2], ex + 7.4, ey - 5, 8.4, C.ink, "left", 35); }
    B.rule(12, 161.6, 296); T("使う 技", 12, 163, 8.6, C.sub, "left", 26); T(m[11].filter(function (a) { return a !== 115; }).map(function (a) { return DS.tr(S[a]); }).filter(String).slice(0, 5).join("・") || "ふつうの こうげき だけ", 42, 161.4, 10, C.ink, "left", 150); var L = where(id); T("出る所", 12, 175, 8.6, C.sub, "left", 26); if (!L.length) T("きまった 時だけ", 42, 174.4, 10, C.ink, "left", 150); L.slice(0, 4).forEach(function (t, i) { T(i === 3 && L.length > 4 ? "ほか" : t, 42 + (i & 1) * 76, 174.4 + (i >> 1) * 11.6, 9.4, C.ink, "left", 74); });
    if (r) { K.card(196, 162, 112, 45, { c: "#ffe8ee", c2: "#ffd0dc", line: "#c05070", r: 6, key: "mate" }); heart(206, 172, 1.4, save.own[m[8]] ? "#ff4070" : "#d88898"); T(save.own[m[8]] ? "もう 仲間に いる" : "仲間になる " + easy(r), 215, 165, 9.4, "#8c2040", "left", 90, true); T("1ぴき目 1/" + r, 202, 178, 10.4, "#5c1830", "left", 60, true); var ln = D.learn["m" + m[8]], t3 = ln ? ln[2].filter(function (e) { return e[0] > 0; }).slice(0, 3).map(function (e) { return e[0] + " " + DS.tr(S[e[1]]); }).join("　") : ""; T(t3 || "武器で たたかう", 202, 192.4, 8.8, "#5c1830", "left", 102); }
    else { T("出会った " + (save.seen[id] || 0), 200, 170, 10, C.ink, "left", 100); T("たおした " + (save.kills[id] || 0), 200, 184, 10, C.ink, "left", 100); } T("さわると とじます", 12, 199, 8.6, C.sub, "left", 90); DS.hit("dclose", 0, 42, W, 172);
  }

  // ---- もちもの ----
  var CAT = [["道具", function (i) { return i >= 161 && i < 184 || i >= 187 && i < 198; }], ["ぶき", function (i) { return D.ity[i] === 0 && i < 65; }], ["よろいなど", function (i) { return i >= 65 && i < 161; }], ["だいじな 物", function (i) { return i >= 184 && i < 187 || i >= 198; }]], cat = q("cat");
  function stock(V) { var o = {}; G.party(V).forEach(function (m) { m.items.forEach(function (t) { var e = o[t[0]] = o[t[0]] || { n: 0, w: [] }; e.n++; var f = e.w.filter(function (x) { return x[0] === m; })[0]; if (f) { f[1]++; f[2] = f[2] || t[1]; } else e.w.push([m, 1, t[1]]); }); }); if (V.bag) V.bag.forEach(function (n, i) { if (n && n < 100 && i < 216) { var e = o[i] = o[i] || { n: 0, w: [] }; e.n += n; e.bag = n; } }); return o; }
  function drawItems(V) {
    var g = DS.g, ms = G.front(V); cover(V, ms); if (isub === 1) return drawTreasure(V); B.page(3, 44, 314, 168, "it", 27); var O = stock(V), L = Object.keys(O).map(Number).filter(function (i) { return CAT[cat][1](i); }).sort(function (a, b) { return a - b; }), per = 14, pn = Math.max(1, Math.ceil(L.length / per)); ipage = Math.min(ipage, pn - 1);
    CAT.forEach(function (c, i) { B.plate("cat:" + i, 8 + i * 57, 47, 55, 17, c[0], cat === i, 10); }); K.sticker("p0", 0, 0, 0.001); T("ゴールド", 240, 50, 8.6, C.sub, "left", 28); num(G.gold(V), 311, 49.6, 1, "#8a6000"); B.rule(8, 67, 304);
    if (!L.length) T("この なかまの 物は 持っていません", 160, 118, 12, C.sub, "center", 280, true);
    L.slice(ipage * per, ipage * per + per).forEach(function (id, i) { var x = 8 + (i % 2) * 154, y = 70 + (i >> 1) * 17.4, e = O[id]; B.rule(x, y + 16, 148); T(D.items[id], x + 2, y + 2, 11.4, C.ink, "left", 84, true); if (e.n > 1) K.num("×" + e.n, x + 88, y + 3.4, 1, C.red); var hx = x + 146, w = e.w.slice(0, 3); if (e.bag) { T("ふくろ", hx, y + 3.4, 8.6, C.blue, "right", 26); hx -= 28; } w.forEach(function (p) { small(p[0].spr, hx - 7, y + 8, 14, 15); if (p[2]) { g.fillStyle = C.red; g.beginPath(); g.arc(hx - 1.6, y + 13, 2.6, 0, 7); g.fill(); } hx -= 15; }); DS.hit("item:" + id, x, y, 150, 17); });
    if (pn > 1) { B.plate("iprev", 196, 194, 30, 16, "◀"); K.num(ipage + 1 + "/" + pn, 248, 198, 1, C.ink, { al: "center" }); B.plate("inext", 270, 194, 30, 16, "▶"); } T("ちいさなメダル", 78, 197, 9, C.sub, "left", 58); num(O[181] ? O[181].n : 0, 156, 196.4, 1.333, "#8a6000"); B.plate("is:1", 8, 194, 62, 16, "たから 手帳", false, 9.4);
    if (item !== null && O[item]) { g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 42, W, 172); B.page(40, 66, 240, 120, "ip", 19); B.serif(D.items[item], 160, 72, 15, C.ink, "center", 220); var t = D.ity[item]; if (item < 161) T(t === 0 ? "こうげき力 ＋" + D.pow[item] : "しゅび力 ＋" + D.pow[item], 160, 92, 11, C.red, "center", 200, true); O[item].w.slice(0, 5).forEach(function (p, i) { T(DS.tr(p[0].nm), 62, 110 + i * 14, 11, C.ink, "left", 80); T((p[1] > 1 ? "×" + p[1] + "　" : "") + DS.tr(p[2] ? "そうび中" : "持っている"), 150, 110 + i * 14, 10.4, p[2] ? C.red : C.sub, "left", 90); }); if (O[item].bag) T("ふくろに " + O[item].bag, 218, 110, 11, C.blue, "left", 56, true); DS.hit("dclose", 0, 42, W, 172); }
  }
  function drawTreasure(V) {
    var R = [], all = 0, got = 0, e = G.era(V); B.page(3, 44, 314, 168, "tr", 27);
    Object.keys(D.area).forEach(function (a) { a = +a; if (area(a)[3] > e) return; var t = 0, n = 0, f0 = -1; floors(a).forEach(function (f) { var m = D.maps[a + "." + f], tt = total(m), ll = left(V, m); t += tt; n += ll; if (ll && f0 < 0) f0 = f; }); if (t) { R.push([a, f0 < 0 ? floors(a)[0] : f0, n, t]); all += t; got += t - n; } }); R.sort(function (a, b) { return area(a[0])[3] - area(b[0])[3] || a[0] - b[0]; });
    var per = 18, pages = tpages = Math.max(1, Math.ceil(R.length / per)); tpage = Math.min(tpage, pages - 1); B.serif("たからの 手帳", 10, 47.5, 13, C.red, "left", 100); T("見つけた", 118, 50, 9.5, C.sub, "left", 38); num(got + "/" + all, 214, 49, 1.333, C.ink); if (pages > 1) { B.plate("tprev", 258, 46, 24, 16, "◀"); B.plate("tnext", 288, 46, 24, 16, "▶"); }
    R.slice(tpage * per, tpage * per + per).forEach(function (r, i) { var x = 8 + (i / 9 | 0) * 154, y = 65 + (i % 9) * 14.2; B.rule(x, y + 13, 148); T(area(r[0])[0], x + 2, y + 1, 10.6, r[2] ? C.ink : C.sub, "left", 82, !!r[2]); var dn = Math.min(8, r[3]), dg = Math.round((r[3] - r[2]) / r[3] * dn); for (var k = 0; k < dn; k++) { DS.g.fillStyle = k < dg ? "rgba(90,80,60,.25)" : "#e89820"; DS.g.beginPath(); DS.g.arc(x + 90 + k * 5.4, y + 7, 2.1, 0, 7); DS.g.fill(); } if (r[2]) num(r[2], x + 146, y + 2, 1, C.red); else T("○", x + 146, y + 1, 10, C.green, "right", 12, true); DS.hit("go:" + r[0] + "." + r[1], x, y, 150, 14); });
    B.plate("is:0", 8, 194, 62, 16, "もちものへ", false, 9.4); T("名前に さわると その 地図へ", 78, 197, 9, C.sub, "left", 150);
  }

  // ---- たたかい ----
  function drawBattle(V) {
    var g = DS.g, P = G.pos(V), ms = G.front(V), able = ms.filter(function (p) { return p.alive; }), gs = [], by = {}; Object.keys(battle.slot).sort(function (a, b) { return a - b; }).forEach(function (s) {
      var e = battle.slot[s], u = by[e.id]; if (!u) { u = by[e.id] = { n: D.mons[e.id][0], id: e.id, spr: "m" + e.id, list: [] }; gs.push(u); } var av = 0; able.forEach(function (p) { av += G.hit(p, e.df); }); av = able.length ? av / able.length : 0; u.list.push({ hp: e.hp, max: Math.max(e.max, e.hp), hits: e.hp > 0 && av ? Math.ceil(e.hp / av) : 0 });
    });
    var k = P.a < 0 ? "" : area(P.a)[1]; B.scene(P.a < 0 || k === "o" ? V.ride === 3 ? "sea" : "field" : "cwh".indexOf(k) >= 0 ? "castle" : "cave", G.era(V) && G.night(V) ? "night" : "day", 128); B.foes(gs, 4, 312, 88, 5);
    var n = Math.max(1, gs.length), w = 316 / n; gs.forEach(function (u, i) {
      var x = 2 + i * w, id = u.id, r = mate(id), lf = u.list.filter(function (e) { return e.hp > 0; }).length, sm = w < 100, j; K.card(x + 1, 113, w - 2, 59, { kind: "paper", key: "bt" + C.key + n, seed: 3 + i, r: 5, c: C.paper, c2: C.paper2, stain: C.stain }); B.serif(u.n, x + 6, 115.4, sm ? 10.5 : 12.5, lf ? C.ink : C.sub, "left", w - (u.list.length > 1 ? 32 : 12)); if (u.list.length > 1) K.num("×" + lf, x + 9 + Math.min(w - 32, B.serifW(u.n, sm ? 10.5 : 12.5)), 117.4, 1, C.red); DS.hit("mon!" + id, x, 113, w, 59);
      if (n > 1) { var c = n > 3 ? 6.6 : 8, st = Math.min(23, (w - 10) / 6), s2 = Math.min(17, (w - 10) / 8); for (j = 0; j < 6; j++) chip(j, x + 5 + st * (j + 0.5), 135.4, Math.min(c, st / 2 - 0.6), res(id, j)); for (j = 6; j < 14; j++) chip(j, x + 5 + s2 * (j - 5.5), 151, Math.min(5.6, s2 / 2 - 0.4), res(id, j)); }
      else { for (j = 0; j < 6; j++) { chip(j, x + 18 + j * 31, 138, 9.4, res(id, j)); T(EL[j][2], x + 18 + j * 31, 149, 8, C.ink, "center", 30); } for (j = 6; j < 14; j++) { var qx = x + 210 + (j - 6 >> 2) * 54, qy = 121.4 + (j - 6) % 4 * 13.2; chip(j, qx, qy, 5.6, res(id, j)); T(EL[j][2], qx + 8, qy - 5.4, 9, C.ink, "left", 37); } }
      if (r && G.era(V)) { heart(x + 11, 165, 1.1, save.own[D.mons[id][8]] ? "#ff4070" : "#d08898"); T(n > 2 ? "1/" + r : "仲間 1/" + r, x + 19, 160, 9.6, "#a02048", "left", w * 0.42, true); } var dp = D.mons[id][7]; if (dp >= 0 && n === 1) T(DS.tr("おとす物") + "　" + DS.tr(D.items[dp]), x + 196, 160, 9, C.blue, "right", 110); else if (dp >= 0 && n < 4) T(D.items[dp], x + w - 6, 160, 9, C.blue, "right", w - (r && G.era(V) ? w * 0.42 + 22 : 12));
    });
    g.fillStyle = K.grad(g, 0, 172, 0, 214, [C.cover, C.cover2]); g.fillRect(0, 172, W, 42); g.save(); g.translate(0, 173); var hk = DS.hit; DS.hit = function () {}; B.strip(ms); DS.hit = hk; g.restore();
  }
  function title() {
    var L = ["m0", "p0", "m14", "p4", "m1"]; B.cover(); B.page(24, 30, 272, 156, "tt", 13); B.serif(DS.connected ? "冒険の書を ひらこう" : "ゲームと つながっていません", 160, 44, 18, C.red, "center", 250); L.forEach(function (n, i) { K.sticker(n, 160 + (i - 2) * 46, 98 - Math.abs(Math.sin(DS.tick * 0.1 + i)) * 4, 1.6667, { edge: 1.4, color: "#fff", flat: true }); });
    para("はじめると，地図と 宝，次に行く所の ヒント，仲間の 技，敵の 弱点を ここに 出します．", 44, 134, 232, 12, C.ink, 16, 3);
  }

  // ---- 値が届くたび ----
  var last = null;
  function update(V) {
    if (!G.ok(V)) { if (battle) { battle = null; B.battleEnd(); } return; } useSkin(G.era(V));
    if (G.battle(V)) {
      var L = G.foes(V); if (L.length && !battle) { battle = { slot: {}, ids: {} }; sel = null; } quiet = 0;
      if (battle) { var now = {}; L.forEach(function (e) { var b = battle.slot[e.s]; if (b && b.id !== e.id) b = null; now[e.s] = 1; if (!battle.ids[e.id]) { battle.ids[e.id] = 1; save.seen[e.id] = (save.seen[e.id] || 0) + 1; persist(); } if (b && b.hp > 0 && e.hp === 0) kill(e.id); e.max = b ? Math.max(b.max, e.hp) : Math.max(e.hp, D.mons[e.id][1]); battle.slot[e.s] = e; }); Object.keys(battle.slot).forEach(function (s) { var b = battle.slot[s]; if (!now[s] && b.hp > 0) { b.miss = (b.miss || 0) + 1; if (b.miss > 1) { if (!(V.foe[s * 16 + 2] | V.foe[s * 16 + 3])) kill(b.id); b.hp = 0; } } }); }
    } else if (battle && ++quiet >= 3) { battle = null; peek = false; sel = null; B.battleEnd(); }
    var P = G.pos(V), k = P.a + "." + P.f; if (last !== null && last !== k) { look = null; if (typeof sel === "number" && tab !== 3) sel = null; } if (last !== k) own(G.party(V)); last = k;
  }
  function kill(id) { save.kills[id] = (save.kills[id] || 0) + 1; persist(); }

  DS.start({
    assets: { font: "assets/font.png", cells: "assets/cells.png", world0: "assets/world0.png", world1: "assets/world1.png", world2: "assets/world2.png", art: "assets/art.png" }, font: { rows: D.font, daku: "none", alias: { "　": " " } },
    init: function (V) { ["irq", "area", "floor", "inside", "px", "py", "wx", "wy", "era", "world", "ride", "time"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); ["head", "ch", "got", "bag", "foe"].forEach(function (k) { if (!V[k]) V[k] = new Array(400).fill(0); }); if (DS.q.get("open")) for (var i = 0; i < Q.length; i++) save.open[i] = q("open"); useSkin(0); },
    update: update,
    draw: function (g, V) {
      var ok = G.ok(V), bt = battle && !peek; if (!ok) title(); else { useSkin(G.era(V)); if (bt) { drawBattle(V); if (typeof sel === "number") detail(V, sel); } else [drawMap, drawGuide, drawParty, drawMons, drawItems][tab](V); }
      B.tabs(TABS, bt || !ok ? -1 : tab); B.toast();
    },
    tap: function (id) {
      var V = DS.V, P = G.pos(V), m, n; if (!id) { if (battle && peek) peek = false; return; } if (!G.ok(V)) return;
      if (id.indexOf("tab:") === 0) { var t = +id.slice(4); sel = null; item = null; if (battle && peek && t === tab) peek = false; else { if (t === tab && t === 0) look = null; if (t !== 1) view = null; tab = t; if (battle) peek = true; } return; }
      if (id === "dclose") { sel = null; item = null; return; } if (id.indexOf("mon!") === 0) { sel = +id.slice(4); if (!battle || peek) { if (tab !== 3) { tab = 3; msub = 0; } } return; } if (battle && !peek) return;
      if (id === "zoom") { if (!look) near = !near; else if (look.a < 0) near = !near; } else if (id === "zoomw") look = { a: -1, f: 0 }; else if (id === "here") look = null; else if (id === "hint") { hint = !hint; DS.save("dq5_hint", hint); }
      else if (id === "wild") { tab = 3; msub = 0; } else if (id === "prev" || id === "next") { var a = look || { a: P.a, f: P.f }, fs = floors(a.a); look = { a: a.a, f: fs[(fs.indexOf(a.f) + (id === "next" ? 1 : fs.length - 1)) % fs.length] }; }
      else if (id.indexOf("go:") === 0) { m = id.slice(3).split("."); look = +m[0] === P.a && +m[1] === P.f && P.a >= 0 ? null : { a: +m[0], f: +m[1] }; tab = 0; }
      else if (id.indexOf("ch:") === 0 || id.indexOf("fl:") === 0) { m = look || { a: P.a, f: P.f }; m = D.maps[m.a + "." + m.f]; if (m) { m = m[id.slice(0, 2)][+id.slice(3)]; B.say((id.charAt(0) === "c" ? "宝箱：" : m[2] >= 384 ? "足もと：" : "たんす・つぼ：") + giftName(m[3], m[4])); } }
      else if (id === "gprev" || id === "gnext") { n = view === null ? stepNow(V) : view; view = Math.max(0, Math.min(Q.length - 1, n + (id === "gnext" ? 1 : -1))); sealT = 0; sel = null; } else if (id === "gnow") { view = null; sealT = 0; } else if (id === "open") { n = view === null ? stepNow(V) : view; save.open[n] = Math.min(3, (save.open[n] || 0) + 1); persist(); }
      else if (id === "seal") { n = view === null ? stepNow(V) : view; if (save.open["s" + n] || sealT > 0) { save.open["s" + n] = 1; persist(); sel = "secret"; sealT = 0; } else sealT = 60; } else if (id === "gmap") { tab = 0; near = false; look = { a: -1, f: 0, w: Q[stepNow(V)].p[0] }; }
      else if (id.indexOf("who:") === 0) { who = +id.slice(4); if (sub === 2) sub = 0; } else if (id.indexOf("sub:") === 0) sub = +id.slice(4); else if (id.indexOf("ms:") === 0) { msub = +id.slice(3); sel = null; }
      else if (id.indexOf("cat:") === 0) { cat = +id.slice(4); ipage = 0; } else if (id.indexOf("item:") === 0) item = +id.slice(5); else if (id.indexOf("is:") === 0) isub = +id.slice(3); else if (id === "iprev" || id === "inext") ipage = Math.max(0, ipage + (id === "inext" ? 1 : -1)); else if (id === "rprev" || id === "rnext") ppage = Math.max(0, ppage + (id === "rnext" ? 1 : -1));
      else if (id === "tprev" || id === "tnext") tpage = (tpage + (id === "tnext" ? 1 : tpages - 1)) % tpages;
      else if (id === "pgprev" || id === "pgnext") { n = Math.ceil(BOOK.length / 10); page = (page + (id === "pgnext" ? 1 : n - 1)) % n; } else if (id.indexOf("mon:") === 0) { n = BOOK[+id.slice(4)]; if (bsel === n && save.seen[n]) sel = n; bsel = n; }
    }
  });
})();
