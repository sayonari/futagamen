/* ゲームボーイの ドラゴンクエスト 2画面目（I・II と III で同じ物を使う．作品ごとの読み方は game.js の GAME）
 *  ちず   … 世界地図と，町・洞くつの全体図．階段の行き先，宝箱と足もとの物（取った物は印が消える）．ほかの場所もめくれる
 *  なかま … 1 人ずつの強さ，そうび，もちもの，じゅもん，つぎのレベルまで
 *  でる   … いまいる所に出る敵
 *  たから … 場所ごとに残っている宝の数．さわるとその地図へ
 *  ずかん … 出会った敵．強さ，落とす物，出る場所
 *  戦いの間は，自動で敵の HP の画面になる */
(function () {
  "use strict";
  var W = 320, K = window.DK, B = window.BK, C = B.C, D = window.DQ, G = window.GAME;
  var TABS = ["ちず", "なかま", "でる", "たから", "ずかん"], q = function (k, d) { return +(DS.q.get(k) || d || 0); };
  var tab = q("tab"), near = DS.q.get("near") !== "0", who = q("who"), page = q("page"), sel = q("sel"), look = null, tpage = 0, hint = DS.load(G.key + "_hint", true), ward = false, peek = false, battle = null, quiet = 0, tpages = 1, mapSel = null;
  if (DS.q.get("look")) { var lk = DS.q.get("look").split("."); look = { a: +lk[0], f: +lk[1] }; }
  var save = DS.load(G.key, { seen: {}, kills: {} }), skin = -1;
  var party0 = G.party; G.party = function (V) { var o = party0(V); o.forEach(function (m) { m.name = function (x, y, z, c) { K.num(m.nm, x, y, z, c); }; }); return o; };
  function persist() { DS.save(G.key, save); }
  function useSkin(g) { if (skin === g) return; skin = g; B.skin(G.skins[g]); }

  // ---- 場所の名前 ----
  var KIND = {};
  function area(a) { return D.area[a] || ["", "h", 1]; }
  function floorName(a, f) {
    var k = area(a), m = D.maps[a + "." + f]; if (!m || k[2] < 2) return ""; var d = m.d;
    if (m.bd) return "すごろくの盤"; if (k[1] === "w") return (d + 1) + "階"; if (k[1] === "x") return d ? "地下" + d + "階" : "1階"; if (k[1] === "d") return "地下" + (d + 1) + "階"; if (k[1] === "n") return "第" + (d + 1) + "層"; return f ? "建物の中" : "";
  }
  function fullName(a, f) { if (!a) return "せかいちず"; var s = area(a)[0], t = floorName(a, f); return t ? DS.tr(s) + " " + DS.tr(t) : s; }

  // ---- 地図の絵 ----
  var grids = {}, maps = {}, order = [];
  function words(s) { var b = atob(s), n = b.length >> 1, o = new Uint16Array(n); for (var i = 0; i < n; i++) o[i] = b.charCodeAt(i * 2) | b.charCodeAt(i * 2 + 1) << 8; return o; }
  function grid(a, f, g) { var k = a ? a + "." + f : "w" + g, m = a ? D.maps[k] : D.world[g]; if (!m) return null; if (!grids[k]) grids[k] = words(m.g); return { k: k, m: m, w: m.w, h: m.h, g: grids[k], out: a ? 0 : 1 }; }
  function cells(m, x0, y0, w, h) {
    var c = K.mk(w * 16, h * 16), g = c.getContext("2d"), im = DS.img.cells; g.imageSmoothingEnabled = false; if (!im || !im.width) return null;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var X = x0 + x, Y = y0 + y; if (m.out) { X = (X + m.w) % m.w; Y = (Y + m.h) % m.h; } else if (X < 0 || Y < 0 || X >= m.w || Y >= m.h) { X = Y = 0; } var v = m.g[Y * m.w + X]; g.drawImage(im, (v & 63) * 16, (v >> 6) * 16, 16, 16, x * 16, y * 16, 16, 16); }
    return c;
  }
  function keep(k, fn) { if (maps[k]) return maps[k]; var c = fn(); if (!c) return null; maps[k] = c; order.push(k); if (order.length > 4) delete maps[order.shift()]; return c; }
  // 外側の同じマスばかりの所を除いた枠
  function bounds(m) {
    if (m.box) return m.box; var bg = m.g[0], a = m.w, b = m.h, c = 0, d = 0, i, lm = m.m.lim || [0, 0, m.w, m.h]; for (i = 0; i < m.g.length; i++) if (m.g[i] !== bg) { var x = i % m.w, y = i / m.w | 0; if (x < lm[0] || y < lm[1] || x > lm[2] || y > lm[3]) continue; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    if (a > c) { a = b = 0; c = m.w - 1; d = m.h - 1; } a = Math.max(0, a - 1); b = Math.max(0, b - 1); c = Math.min(m.w - 1, lm[2], c + 1); d = Math.min(m.h - 1, lm[3], d + 1); return (m.m.box = [a, b, c - a + 1, d - b + 1]);
  }
  function giftName(k, v) { return k === "g" ? v + " ゴールド" : k === "c" ? "もんしょう" : k === "t" ? "わな！" : k === "m" ? "まものの箱！" : k === "i" ? D.items[v] || "？" : "からっぽ"; }
  function chest(x, y, s) { var g = DS.g, p = K.pulse(18); g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "rgba(255,240,120," + (0.5 + p * 0.5) + ")"; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 7.6 + p, 0, 7); g.stroke(); g.fillStyle = "#e89820"; g.strokeStyle = "#30140a"; g.lineWidth = 1; K.rr(g, -5, -4, 10, 8, 1.6); g.fill(); g.stroke(); g.fillStyle = "#b04818"; g.fillRect(-4.4, -0.8, 8.8, 4.2); g.fillStyle = "#fff0a0"; g.fillRect(-1, -1.6, 2, 2.8); g.restore(); }
  function spark(x, y, s) { K.glint(x, y, (5 + K.pulse(14) * 2) * s, "#fff"); K.glint(x, y, (3 + K.pulse(14) * 1.4) * s, "#50c8ff"); }
  function ship(x, y, s) { var g = DS.g; g.save(); g.translate(x, y + Math.sin(DS.tick * 0.12) * 0.7); g.scale(s, s); g.lineJoin = "round"; g.strokeStyle = "#1c1008"; g.lineWidth = 1.6; g.fillStyle = "#a86030"; g.beginPath(); g.moveTo(-7, 1); g.lineTo(7, 1); g.lineTo(4.6, 5.6); g.lineTo(-4.6, 5.6); g.closePath(); g.stroke(); g.fill(); g.fillStyle = "#fffdf0"; g.beginPath(); g.moveTo(-0.4, -8); g.quadraticCurveTo(6.6, -4, 5.6, 0); g.lineTo(-0.4, 0); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  function left(V, m) { return m.ch.concat(m.fl).filter(function (e) { return e[3] !== "n" && !(e[2] !== null && G.flag(V, e[2])) && e[2] !== null; }).length; }
  function total(m) { return m.ch.concat(m.fl).filter(function (e) { return e[3] !== "n" && e[2] !== null; }).length; }

  // ---- ちず ----
  var MX = 5, MY = 47, MW = 228, MH = 162, RX = 239, RW = 78;
  function side(V, title, fn) { B.page(RX, 44, RW, 168, "side", 11); B.serif(title[0], RX + RW / 2, 47.4, 10.5, C.ink, "center", RW - 8); if (title[1]) K.fitx(title[1], RX + RW / 2, 60, 10, C.red, "center", RW - 8, true); B.rule(RX + 5, 73, RW - 10); fn(RX + 5, 76, RW - 10); }
  function zoneBox(L, x, y, w, h) {
    K.fitx("出る まもの", x, y, 8.6, C.sub, "left", w); DS.hit("tab:2", x, y, w, h); if (!L.length) { K.fitx("出ません", x + w / 2, y + 14, 10, C.sub, "center", w); return; }
    L.slice(0, 6).forEach(function (id, i) { var n = Math.min(6, L.length), c = n > 4 ? 3 : 2, r = Math.ceil(n / c), cw = w / c, rh = (h - 11) / r, cx = x + (i % c + 0.5) * cw, cy = y + 11 + ((i / c | 0) + 0.5) * rh, z = K.size("m" + id), s = Math.min((cw - 2) / z[0], (rh - 2) / z[1], 1); K.artc("m" + id, cx, cy, s, save.seen[id] ? null : { sil: "rgba(70,50,40,.75)" }); });
  }
  function drawMap(V) {
    var g = DS.g, P = G.pos(V), no = G.no(V), at = look || { a: P.a, f: P.f }, here = !look || look.a === P.a && look.f === P.f, m = grid(at.a, at.f, no), ms = G.party(V); cover(V, ms); if (!m) return;
    if (at.a === 0) return drawWorld(V, m, P, ms, here);
    var b = bounds(m), im = keep(m.k, function () { return cells(m, b[0], b[1], b[2], b[3]); }), fit = Math.min(MW / b[2], MH / b[3], 16), z = near && here && !m.m.bd ? Math.max(fit, 13.3333) : fit, vw = MW / z, vh = MH / z, x0, y0, ck = here ? [P.x + 0.5, P.y + 0.5] : [b[0] + b[2] / 2, b[1] + b[3] / 2];
    x0 = b[2] <= vw ? b[0] - (vw - b[2]) / 2 : Math.max(b[0], Math.min(b[0] + b[2] - vw, ck[0] - vw / 2)); y0 = b[3] <= vh ? b[1] - (vh - b[3]) / 2 : Math.max(b[1], Math.min(b[1] + b[3] - vh, ck[1] - vh / 2)); x0 = Math.round(x0 * z * 3) / z / 3; y0 = Math.round(y0 * z * 3) / z / 3;
    B.frame(MX, MY, MW, MH); var sx = function (x) { return MX + (x + 0.5 - x0) * z; }, sy = function (y) { return MY + (y + 0.5 - y0) * z; }, big = z >= 10, e = Math.max(0.52, Math.min(1.1, z / 11));
    B.box(MX, MY, MW, MH, function () {
      g.fillStyle = "#181008"; g.fillRect(MX, MY, MW, MH); if (im) { g.imageSmoothingEnabled = z < 5.3 || z % 5.33333 > 0.01; g.imageSmoothingQuality = "high"; g.drawImage(im, MX + (b[0] - x0) * z, MY + (b[1] - y0) * z, b[2] * z, b[3] * z); g.imageSmoothingEnabled = false; }
      if (hint) {
        var L = [], done = {}, outs = []; m.m.st.concat(m.m.ex.map(function (q) { return [q[0], q[1], 0, 0]; }), m.m.ho.map(function (q) { return [q[0], q[1], at.a, q[2], 1]; })).forEach(function (q) {
          var x = sx(q[0]), y = sy(q[1]); if (x < MX - 4 || x > MX + MW + 4 || y < MY - 4 || y > MY + MH + 4) return; var t = q[2] === 0 ? "そとへ" : q[2] !== at.a ? area(q[2])[0] : q[4] ? "おとし穴" : area(at.a)[2] > 1 && "dwxn".indexOf(area(at.a)[1]) >= 0 ? floorName(q[2], q[3]).replace("地下", "B").replace("階", "F") : ""; if (!t) return; var u = t + Math.round(q[0] / 3) + "," + Math.round(q[1] / 3); if (done[u]) return; done[u] = 1; if (t === "そとへ") { for (var oi = 0; oi < outs.length; oi++) if (Math.abs(outs[oi][0] - q[0]) + Math.abs(outs[oi][1] - q[1]) < 14) return; outs.push(q); }
          L.push({ x: x, y: y, s: t, r: z * 0.5, dup: true, z: big ? 9.5 : 7.6, must: big });
        }); B.labels(L, MX, MY, MW, MH);
        m.m.ch.forEach(function (c, i) { if (c[3] === "n" || G.flag(V, c[2])) { g.fillStyle = "rgba(20,12,8,.5)"; g.fillRect(sx(c[0]) - z / 2, sy(c[1]) - z / 2, z, z); return; } chest(sx(c[0]), sy(c[1]), e); DS.hit("ch:" + i, sx(c[0]) - 8, sy(c[1]) - 8, 16, 16); });
        m.m.fl.forEach(function (c, i) { if (c[3] === "n" || c[2] !== null && G.flag(V, c[2])) return; spark(sx(c[0]), sy(c[1]), e); DS.hit("fl:" + i, sx(c[0]) - 8, sy(c[1]) - 8, 16, 16); });
      }
      if (here) B.hero(sx(P.x), sy(P.y) + z * 0.4, big ? 1.333 : 0.8, ms[0] && ms[0].spr);
    });
    DS.hit("zoom", MX, MY, MW, MH); hitsOver(V, m, sx, sy);
    side(V, [area(at.a)[0], floorName(at.a, at.f)], function (x, y, w) {
      var n = left(V, m.m), t = total(m.m); if (!t) K.fitx("たからは ありません", x, y, 8.6, C.sub, "left", w); else if (!n) K.fitx("たからは ぜんぶ 取った", x, y, 8.6, C.green, "left", w, true); else { K.fitx("のこりの たから", x, y, 8.6, C.sub, "left", w - 18); K.num(n, x + w, y, 1.333, C.red, { al: "right" }); }
      B.rule(x, y + 12, w); zoneBox(G.mob(no, G.zone(no, at.a, at.f, P.x, P.y)), x, y + 15, w, 56); foot(V, x, w, here, at);
    });
  }
  function hitsOver(V, m, sx, sy) { if (!hint) return; m.m.ch.forEach(function (c, i) { if (c[3] !== "n" && !G.flag(V, c[2])) DS.hit("ch:" + i, sx(c[0]) - 7, sy(c[1]) - 7, 14, 14); }); m.m.fl.forEach(function (c, i) { if (c[3] !== "n" && !(c[2] !== null && G.flag(V, c[2]))) DS.hit("fl:" + i, sx(c[0]) - 7, sy(c[1]) - 7, 14, 14); }); }
  function foot(V, x, w, here, at) {
    var y = 153, n = at.a ? area(at.a)[2] : 1; if (at.a && n > 1) { B.plate("prev", x, y, 21, 17, "◀"); K.fitx("ほかの階", x + w / 2, y + 4, 8.4, C.sub, "center", 26); B.plate("next", x + w - 21, y, 21, 17, "▶"); }
    B.plate("hint", x, y + 20, w, 16, hint ? "しるし：出す" : "しるし：かくす", hint); if (!here) B.plate("here", x, y + 39, w, 17, "いまの 場所へ"); else B.plate(at.a ? "world" : "zoom", x, y + 39, w, 17, at.a ? "せかいちず" : near ? "ぜんたいを 見る" : "ちかくを 見る");
  }
  function doors(w) { if (w.doors) return w.doors; var o = []; w.in.forEach(function (e) { for (var i = 0; i < o.length; i++) if (o[i].a === e[2] && Math.abs(o[i].x - e[0]) + Math.abs(o[i].y - e[1]) < 3) return; o.push({ x: e[0], y: e[1], a: e[2], f: e[3] }); }); return (w.doors = o); }
  function drawWorld(V, m, P, ms, here) {
    var g = DS.g, w = m.m, n = m.w, wx = P.a ? P.wx : P.x, wy = P.a ? P.wy : P.y, sh = G.ship(V), z, x0, y0, L = [], ds = doors(w); B.frame(MX, MY, MW, MH);
    if (near) {
      z = 10.66667; var vw = MW / z, vh = MH / z; x0 = wx + 0.5 - vw / 2; y0 = wy + 0.5 - vh / 2; var bx = Math.floor((wx - 4) / 8) * 8 - 12, by = Math.floor((wy - 4) / 8) * 8 - 8, im = keep(m.k + ":" + bx + "," + by, function () { return cells(m, bx, by, 40, 34); });
      B.box(MX, MY, MW, MH, function () {
        if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, MX + (bx - x0) * z, MY + (by - y0) * z, 40 * z, 34 * z); }
        ds.forEach(function (p) { var x = MX + (p.x + 0.5 - x0) * z, y = MY + (p.y + 0.5 - y0) * z; if (x < MX - 10 || x > MX + MW + 10 || y < MY - 10 || y > MY + MH - 6) return; B.sign(area(p.a)[0], Math.max(MX + 30, Math.min(MX + MW - 30, x)), Math.min(MY + MH - 15, y + z * 0.7), 9); DS.hit("go:" + p.a, x - 10, y - 10, 20, 26); });
        if (hint) w.fl.forEach(function (c) { if (c[2] !== "n") spark(MX + (c[0] + 0.5 - x0) * z, MY + (c[1] + 0.5 - y0) * z, 1); });
        if (sh) ship(MX + (sh[0] + 0.5 - x0) * z, MY + (sh[1] + 0.5 - y0) * z, 1.2); if (!G.sea(V)) B.hero(MX + (wx + 0.5 - x0) * z, MY + (wy + 1.05 - y0) * z, 0.8, ms[0] && ms[0].spr); else ship(MX + (wx + 0.5 - x0) * z, MY + (wy + 0.5 - y0) * z, 1.4);
      });
    } else {
      var cr = w.crop || [0, 0, n]; z = MW / cr[2]; var hh = cr[2] * z, oy = Math.max(0, Math.min(hh - MH, (wy - cr[1] + 0.5) * z - MH / 2)), ox = cr[0] * z; oy = Math.round(oy * 3) / 3 + cr[1] * z; hh = n * z; var wi = DS.img["world" + (G.no(V) + 1)];
      B.box(MX, MY, MW, MH, function () {
        if (wi && wi.width) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(wi, MX - ox, MY - oy, hh, hh); g.imageSmoothingEnabled = false; }
        ds.forEach(function (p) { var x = MX - ox + (p.x + 0.5) * z, y = MY - oy + (p.y + 0.5) * z, k = area(p.a); if (y < MY || y > MY + MH) return; var c = k[1] === "c" || k[1] === "x" ? "#ffe060" : k[1] === "t" || k[1] === "v" ? "#fff" : k[1] === "w" ? "#ff9ce8" : k[1] === "h" ? "#a0f0ff" : "#ff9850"; g.fillStyle = "#201008"; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); L.push({ x: x, y: y, s: k[0] === "ほこら" ? "" : k[0], r: 3, must: "ctx".indexOf(k[1]) >= 0, z: 7.8, mx: 60 }); DS.hit("go:" + p.a, x - 6, y - 6, 12, 12); });
        B.labels(L, MX, MY, MW, MH); if (hint) w.fl.forEach(function (c) { if (c[2] !== "n") spark(MX - ox + (c[0] + 0.5) * z, MY - oy + (c[1] + 0.5) * z, 0.8); });
        if (sh) ship(MX - ox + (sh[0] + 0.5) * z, MY - oy + (sh[1] + 0.5) * z, 0.9); B.hero(MX - ox + (wx + 0.5) * z, MY - oy + (wy + 0.5) * z, 0.9, ms[0] && ms[0].spr);
      });
    }
    side(V, [G.worldName ? G.worldName(V) : "せかいちず"], function (x, y, w) {
      var best = null, bd = 1e9; ds.forEach(function (p) { var d = Math.abs(p.x - wx) + Math.abs(p.y - wy); if (d < bd && area(p.a)[0] !== "ほこら") { bd = d; best = p; } }); K.fitx("いちばん 近い所", x, y - 14, 8, C.sub, "left", w);
      if (best) { B.serif(area(best.a)[0], x + w / 2, y - 3, 10, C.ink, "center", w); var dx = best.x - wx, dy = best.y - wy, t = []; if (dy) t.push((dy < 0 ? "北" : "南") + Math.abs(dy)); if (dx) t.push((dx < 0 ? "西" : "東") + Math.abs(dx)); K.fitx(t.length ? t.join("　") : "すぐ ここ", x + w / 2, y + 10, 10, C.red, "center", w, true); }
      B.rule(x, y + 23, w); zoneBox(G.mob(G.no(V), G.zone(G.no(V), 0, 0, wx, wy, G.sea(V))), x, y + 26, w, 48); foot(V, x, w, here, { a: 0 });
    });
  }
  function cover(V, ms) { B.cover(); B.strip(ms, tab === 1 ? who : undefined); if (ms.length === 1) solo(V, ms[0]); }
  // 1人旅のとき：帯の左右に，次のレベルまでとゴールド
  function solo(V, m) {
    m.lv > 0 && [[4, 100], [216, 100]].forEach(function (p, i) { K.card(p[0], 4, p[1], 34, { kind: "paper", key: "so" + C.key, seed: 9 + i, r: 4, c: C.paper, c2: C.paper2, stain: C.stain }); });
    K.fitx("つぎのレベルまで", 9, 7.4, 9, C.sub, "left", 90); K.num(m.next < 0 ? "‥" : m.next, 99, 16.6, 1.333, "#8a6000", { al: "right" }); B.gauge(9, 29, 90, 6.4, m.exp - m.lo, Math.max(1, m.hi - m.lo), "#c88400", "#ffe070"); K.fitx("ゴールド", 221, 7.4, 9, C.sub, "left", 60); K.num(V.gold | (V.gold2 || 0) << 16, 311, 20, 1.667, "#8a6000", { al: "right" });
  }

  // ---- なかま ----
  function drawParty(V) {
    var g = DS.g, ms = G.party(V), m = ms.filter(function (p) { return p.k === who; })[0] || ms[0]; if (m) who = m.k; cover(V, ms); if (!m) return; B.page(3, 44, 156, 168, "pl", 5); B.page(161, 44, 156, 168, "pr", 12);
    K.sticker(m.spr, 22, 63, 1.667, { edge: 1.4, color: "#fff", flat: true }); m.name(38, 49, 1.333, C.ink); K.fitx(m.nature ? m.cls + "　" + m.nature : m.cls, 40, 64, 9.5, C.sub, "left", 84); K.fitx("レベル", 122, 48, 8.5, C.sub, "left", 30); K.num(m.lv, 153, 57, 1.667, C.red, { al: "right" }); B.rule(9, 77, 144);
    [["HP", m.hp, m.mhp, B.hpGauge, C.green], ["MP", m.mp, m.mmp, B.mpGauge, C.blue]].forEach(function (r, i) { var y = 80 + i * 15; K.fitx(r[0], 9, y + 1, 9.5, C.sub, "left", 16, true); r[3](26, y + 2, 67, 9, r[1], r[2]); K.num(r[1] + "/" + r[2], 153, y + 2, 1, r[4], { al: "right" }); }); B.rule(9, 111, 144);
    [["こうげき力", m.atk, 1], ["しゅび力", m.df, 1], ["ちから", m.str], ["みのまもり", m.vit], ["すばやさ", m.agi], ["かしこさ", m.wis], ["うんのよさ", m.luk]].filter(function (r) { return r[1] !== undefined; }).forEach(function (r, i, a) { var x = 9 + (i & 1) * 74, y = 114 + (i >> 1) * (a.length > 6 ? 13.5 : 16); K.fitx(r[0], x, y, 10, r[2] ? C.ink : C.sub, "left", r[1] > 99 ? 35 : 44, !!r[2]); K.num(r[1], x + 69, y + 1, 1.333, r[2] ? C.red : C.ink, { al: "right" }); });
    B.rule(9, 170, 144); K.fitx("つぎのレベルまで", 9, 173, 9.5, C.sub, "left", 84); K.num(m.next < 0 ? "‥" : m.next, 153, 172.6, 1.333, "#8a6000", { al: "right" }); B.gauge(9, 187, 144, 7, m.exp - m.lo, Math.max(1, m.hi - m.lo), "#c88400", "#ffe070"); if (ms.length > 1) { K.num("G", 9, 199, 1, C.sub); var gold = V.gold | (V.gold2 || 0) << 16; K.num(gold, 60, gold > 9999 ? 199 : 198, gold > 99999 ? 0.85 : gold > 9999 ? 1 : 1.333, "#8a6000", { al: "right" }); }
    var cr = G.crest(V); if (cr !== null) for (var c = 0; c < 5; c++) { var on = cr >> c & 1; K.star(80 + c * 16, 203, 6.4, on ? "#f0b020" : "rgba(70,80,110,.3)"); if (on && (DS.tick + c * 9) % 60 < 6) K.glint(83 + c * 16, 199, 4, "#fff"); }
    var it = m.items.slice().sort(function (a, b) { return b[1] - a[1]; }), nm = it.length, h2 = Math.max(12, Math.min(15, 74 / Math.max(1, Math.ceil(nm / 2)))); K.fitx("もちもの", 167, 47, 9.5, C.sub, "left", 50); K.fitx("E＝そうび", 311, 47.6, 8.5, C.red, "right", 60); B.rule(166, 58, 145); if (!nm) K.fitx("なし", 168, 62, 11, C.sub, "left", 60);
    it.forEach(function (t, i) { var x = 167 + (i & 1) * 73, y = 60.5 + (i >> 1) * h2; if (t[1]) { K.rr(g, x - 1, y + 1, 9, 10, 2); g.fillStyle = C.red; g.fill(); K.num("E", x - 0.5, y + 2, 1, "#fff"); } K.fitx(D.items[t[0]] || "？", x + 9.5, y + 0.5, 10.4, C.ink, "left", 61, t[1]); });
    var y1 = 62 + Math.max(1, Math.ceil(nm / 2)) * h2 + 2; B.rule(166, y1, 145); K.fitx("じゅもん", 167, y1 + 2, 9.5, C.sub, "left", 50); if (!m.spells.length) K.fitx("まだ ありません", 168, y1 + 15, 10.5, C.sub, "left", 120);
    var cols = m.spells.length > 14 ? 3 : 2, sp = m.spells, rows = Math.max(1, Math.floor((208 - y1 - 14) / 10.5)), pn = Math.ceil(sp.length / (cols * rows)); if (pn > 1) { var pi = Math.floor(DS.tick / 40) % pn; sp = sp.slice(pi * cols * rows, (pi + 1) * cols * rows); K.fitx((pi + 1) + "/" + pn, 311, y1 + 2, 9, C.sub, "right", 40); }      // 入りきらない数（賢者など）は，3 秒ごとにめくる
    var rh = Math.min(13, (208 - y1 - 14) / Math.max(1, Math.ceil(sp.length / cols))); sp.forEach(function (s, i) { K.fitx(s, 168 + (i % cols) * (146 / cols), y1 + 14 + (i / cols | 0) * rh, Math.min(10.4, rh - 1.5), C.blue, "left", 146 / cols - 4, true); });
  }

  // ---- でる ----
  function drawWild(V) {
    var g = DS.g, P = G.pos(V), no = G.no(V), z = G.zone(no, P.a, P.f, P.a ? P.x : P.x, P.y, G.sea(V)), L = G.mob(no, z), ms = G.party(V); cover(V, ms); B.page(3, 44, 314, 168, "wd", 21); B.serif(L.length ? "このあたりに 出る まもの" : "ここには まものは 出ません", 10, 48, 13, C.red, "left", 200); K.fitx(P.a ? fullName(P.a, P.f) : "せかいちず", 311, 50, 9.5, C.sub, "right", 100);
    if (G.repel && G.canRepel(V)) B.plate("ward", 196, 190, 117, 18, ward ? "まものよけ：つづける" : "まものよけ：しない", ward, 10.5);
    var n = L.length, cols = n > 6 ? 4 : 3, cw = 304 / cols, rh = 62; L.slice(0, 8).forEach(function (id, i) {
      var x = 8 + (i % cols) * cw, y = 65 + (i / cols | 0) * rh, m = D.mons[id], sp = "m" + id, zz = K.size(sp), nw = cols > 3, sw = nw ? 27 : 34, lx = nw ? x + 31 : x + 42, s = Math.min(sw / zz[0], 36 / zz[1], 1.333), best = 0; if (s > 1) s = Math.floor(s * 3) / 3; K.well(x, y, cw - 4, rh - 3, C.well, 4); K.artb(sp, x + (nw ? 16 : 21), y + 41, s); K.fitx(B.kn(m[0]), x + (cw - 4) / 2, y + 45, 9.6, C.ink, "center", cw - 8, true);
      ms.forEach(function (p) { if (p.alive) best = Math.max(best, G.hit(p, m[3])); }); K.fitx("HP", lx, y + 4, 8, C.sub, "left", 12); K.num(m[1], x + cw - 8, y + 4, 1, C.ink, { al: "right" }); K.fitx("攻", lx, y + 15, 8, C.sub, "left", 12); K.num(m[2], x + cw - 8, y + 15, 1, C.red, { al: "right" }); K.fitx("あと", lx, y + 27, 8, C.sub, "left", 14); K.fitx((best ? Math.min(99, Math.ceil(m[1] / best)) : "？") + "回", x + cw - 8, y + 26, 10, C.blue, "right", 30, true); DS.hit("mon!" + id, x, y, cw - 4, rh - 3);
    });
    var wl = G.wardLv ? G.wardLv(no, z) : 0; K.fitx(ward && wl && ms[0] && ms[0].lv < wl ? "まものよけは ここでは レベル" + wl + " から 効きます" : L.length ? "さわると ずかんで くわしく見られます" : "", 10, 195, 9, C.sub, "left", 180);
  }

  // ---- たから ----
  function drawTreasure(V) {
    var no = G.no(V), ms = G.party(V), R = [], all = 0, got = 0; cover(V, ms); B.page(3, 44, 314, 168, "tr", 27);
    Object.keys(D.area).forEach(function (a) { if (!G.mine(no, +a)) return; var t = 0, n = 0, f0 = -1; for (var f = 0; f < D.area[a][2]; f++) { var m = D.maps[a + "." + f]; if (!m) continue; var tt = total(m), ll = left(V, m); t += tt; n += ll; if (ll && f0 < 0) f0 = f; } if (t) { R.push([+a, Math.max(0, f0), n, t]); all += t; got += t - n; } });
    var per = 20, pages = Math.max(1, Math.ceil(R.length / per)); tpages = pages; tpage = Math.min(tpage, pages - 1); B.serif("たからの 手帳", 10, 47.5, 13, C.red, "left", 100); K.fitx("見つけた", 128, 50, 9.5, C.sub, "left", 40); K.num(got + "/" + all, 226, got > 99 ? 51 : 49, got > 99 ? 1 : 1.333, C.ink, { al: "right" }); if (pages > 1) { B.plate("tprev", 258, 46, 24, 16, "◀"); B.plate("tnext", 288, 46, 24, 16, "▶"); }
    R.slice(tpage * per, tpage * per + per).forEach(function (r, i) { var x = 8 + (i / 10 | 0) * 154, y = 65 + (i % 10) * 14.4; B.rule(x, y + 13, 148); K.fitx(D.area[r[0]][0], x + 2, y + 1, 10.6, r[2] ? C.ink : C.sub, "left", 84, !!r[2]); var dn = Math.min(8, r[3]), dg = r[3] > 8 ? Math.round((r[3] - r[2]) / r[3] * dn) : r[3] - r[2]; for (var k = 0; k < dn; k++) { DS.g.fillStyle = k < dg ? "rgba(90,80,60,.25)" : "#e8a020"; DS.g.beginPath(); DS.g.arc(x + 90 + k * 5.2, y + 6.6, 2.1, 0, 7); DS.g.fill(); } if (r[2]) K.num(r[2], x + 148, y + 2.6, 1, C.red, { al: "right" }); else K.fitx("ぜんぶ", x + 148, y + 1.6, 8.6, C.green, "right", 26, true); DS.hit("go:" + r[0] + "." + r[1], x, y, 150, 14); });
  }

  // ---- ずかん ----
  var homes = {};
  function where(no, id) {
    if (homes[id]) return homes[id]; var o = [], g = no, i; for (i = 0; i < D.wz.length; i++) if (g ? i > 0 : i === 0) D.wz[i].forEach(function (z, k) { if (G.mob(g, z).indexOf(id) < 0) return; var n = g ? 16 : 8, x = (k % n) * 16 + 8, y = (k / n | 0) * 16 + 8, b = null, bd = 1e9; if (i === 2) { if (o.indexOf("海の上") < 0) o.push("海の上"); return; } doors(D.world[g]).forEach(function (p) { var d = Math.abs(p.x - x) + Math.abs(p.y - y); if (d < bd && area(p.a)[0] !== "ほこら") { bd = d; b = p; } }); if (b && bd < 40) { var t = area(b.a)[0] + "の近く"; if (o.indexOf(t) < 0) o.push(t); } });
    var c = []; Object.keys(D.maps).forEach(function (k) { var p = k.split("."); if (!G.mine(g, +p[0]) || G.mob(g, D.maps[k].z).indexOf(id) < 0) return; var t = area(+p[0])[0]; if (t && c.indexOf(t) < 0) c.push(t); }); return (homes[id] = c.concat(o));
  }
  function drawBook(V) {
    var no = G.no(V), r = G.monList(no), n = r.length, pages = Math.ceil(n / B.PER); page = Math.max(0, Math.min(pages - 1, page)); var ms = G.party(V); cover(V, ms); sel = Math.max(0, Math.min(n - 1, sel));
    B.bestiary({ n: n, page: page, sel: sel, name: function (i) { return D.mons[r[i]][0]; }, spr: function (i) { return "m" + r[i]; }, seen: function (i) { return save.seen[r[i]] || 0; }, kills: function (i) { return save.kills[r[i]] || 0; }, rows: function (i) { var m = D.mons[r[i]]; return [["HP", m[1]], ["こうげき", m[2]], ["しゅび", m[3]], ["すばやさ", m[4]], ["けいけん", m[5]], ["ゴールド", m[6]]]; } });
    if (mapSel !== null) detail(V, mapSel);
  }
  function detail(V, id) {
    var g = DS.g, m = D.mons[id], no = G.no(V), sp = "m" + id, z = K.size(sp), s = Math.min(3, Math.floor(Math.min(110 / z[0], 96 / z[1]) * 3) / 3), seen = save.seen[id]; g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 42, W, 172); B.page(12, 48, 296, 160, "dt", 33); K.well(20, 56, 118, 104, C.well, 6); if (seen) K.sticker(sp, 79, 108, s, { edge: 1.4, color: "#fffdf4", flat: true }); else K.artc(sp, 79, 108, s, { sil: "rgba(70,50,40,.7)" }); B.serif(B.kn(m[0]), 146, 55, 17, C.ink, "left", 152);
    [["HP", m[1]], ["こうげき", m[2]], ["しゅび", m[3]], ["すばやさ", m[4]], ["けいけん", m[5]], ["ゴールド", m[6]]].forEach(function (r, i) { var x = 146 + (i & 1) * 78, y = 77 + (i >> 1) * 15; K.fitx(r[0], x, y, 9.5, C.sub, "left", 36); K.num(r[1], x + 72, y + 0.6, 1.333, C.ink, { al: "right" }); }); B.rule(146, 123, 152);
    if (m[7] && D.items[m[7]]) { K.fitx("おとす物", 146, 126, 9.5, C.sub, "left", 40); K.fitx(D.items[m[7]], 190, 125.4, 11, C.blue, "left", 74, true); if (m[8]) K.fitx("1/" + m[8], 298, 126, 9.5, C.sub, "right", 32); }
    K.fitx("出会った " + (seen || 0) + "　たおした " + (save.kills[id] || 0), 146, 143, 9.5, C.ink, "left", 152); B.rule(20, 163, 280); var L = where(no, id); K.fitx("出る所", 20, 166, 9.5, C.sub, "left", 32); if (!L.length) K.fitx("きまった所だけ", 56, 165.4, 10.5, C.ink, "left", 200); else L.slice(0, 6).forEach(function (t, i) { K.fitx((i === 5 && L.length > 6 ? "ほか" : t), 56 + (i % 2) * 124, 165.4 + (i >> 1) * 13.4, 10.2, C.ink, "left", 120, true); }); DS.hit("dclose", 0, 42, W, 172);
  }

  // ---- たたかい ----
  function drawBattle(V) {
    var P = G.pos(V), ms = G.party(V), able = ms.filter(function (p) { return p.alive; }), gs = [], by = {}, big = 0; Object.keys(battle.slot).sort(function (a, b) { return a - b; }).forEach(function (s) {
      var e = battle.slot[s], q = by[e.id + ":" + e.g]; if (!q) { q = by[e.id + ":" + e.g] = { n: D.mons[e.id][0], spr: "m" + e.id, list: [] }; gs.push(q); } var av = 0; able.forEach(function (p) { av += G.hit(p, e.df); }); av = able.length ? av / able.length : 0; var h = e.hp > 0 && av ? Math.ceil(e.hp / av) : 0; big += h; q.list.push({ hp: e.hp, max: Math.max(e.max, e.hp), hits: h });
    });
    var k = P.a ? area(P.a)[1] : ""; B.battle({ groups: gs, members: ms, kind: !P.a || k === "o" ? G.sea(V) ? "sea" : "field" : "ctxhw".indexOf(k) >= 0 ? "castle" : "cave", time: G.time ? G.time(V) : "day", big: big, note: "ふつうの こうげき" });
  }
  function title() {
    var g = DS.g; B.cover(); B.page(24, 30, 272, 150, "tt", 13); B.serif(DS.connected ? "冒険の書を ひらこう" : "ゲームと つながっていません", 160, 48, 18, C.red, "center", 250); var L = G.titleArt || ["p0", "p1", "p2", "h0"]; L.forEach(function (n, i) { K.sticker(n, 160 + (i - (L.length - 1) / 2) * 36, 98 - Math.abs(Math.sin(DS.tick * 0.1 + i)) * 4, 2, { edge: 1.4, color: "#fff", flat: true }); });
    K.wrap(G.intro || "はじめると，地図・宝箱・出る まもの・仲間の様子を この画面に 出します．", 44, 128, 232, 11.5, C.ink, 16);
  }

  // ---- 値が届くたび ----
  var last = null, pend = 0;
  function update(V) {
    var md = G.mode(V); useSkin(G.no(V));
    if (md === "battle") {
      var L = G.foes(V), full = L.filter(function (e) { return e.max > 0; }); if (full.length && !battle) { battle = { slot: {}, ids: {} }; mapSel = null; } quiet = 0;
      if (battle) { var now = {}; full.forEach(function (e) { var b = battle.slot[e.s]; if (b && b.id !== e.id && b.hp > 0) return; now[e.s] = 1; if (!battle.ids[e.id]) { battle.ids[e.id] = 1; save.seen[e.id] = (save.seen[e.id] || 0) + 1; persist(); } if (b && b.id === e.id && b.hp > 0 && e.hp === 0) kill(e.id); battle.slot[e.s] = e; }); Object.keys(battle.slot).forEach(function (s) { var b = battle.slot[s]; if (!now[s] && b.hp > 0) { if (b.miss = (b.miss || 0) + 1, b.miss > 2) { kill(b.id); b.hp = 0; } } }); }
    } else if (battle && ++quiet >= 3) { battle = null; peek = false; B.battleEnd(); }
    if (md === "walk") { var P = G.pos(V), k = P.a + "." + P.f; if (last !== null && last !== k) { look = null; } last = k; if (ward && G.repel && G.canRepel(V) && V.reph !== undefined && DS.ext && --pend < 0) { var w = G.repel(V); if (w.length) { DS.writes(w); pend = 8; } } }
  }
  function kill(id) { save.kills[id] = (save.kills[id] || 0) + 1; persist(); }

  DS.start({
    assets: { font: "assets/font.png", cells: "assets/cells.png", world1: "assets/world1.png", world2: "assets/world2.png", art: "assets/art.png" }, font: { rows: D.font, daku: "none", alias: { "　": " ", "：": ":" } },
    init: function (V) { ["mode", "gm", "area", "floor", "hx", "hy", "wx", "wy", "pc", "gold", "shipf", "shipx", "shipy", "repel", "crest"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); ["ch", "flag", "foe"].forEach(function (k) { if (!V[k]) V[k] = new Array(200).fill(0); }); if (DS.q.get("demo")) { save = { seen: {}, kills: {} }; for (var i = 1; i < D.mons.length; i++) if (i % 7 && D.mons[i]) save.seen[i] = i % 5 + 1, save.kills[i] = i % 4; persist = function () {}; } useSkin(0); },
    update: update,
    draw: function (g, V) {
      useSkin(G.no(V)); var md = G.mode(V), bt = battle && !peek; if (!md && !battle) title(); else if (bt) drawBattle(V); else [drawMap, drawParty, drawWild, drawTreasure, drawBook][tab](V);
      B.tabs(TABS, bt ? -1 : tab); B.toast();
    },
    tap: function (id) {
      var V = DS.V, P = G.pos(V), m; if (!id) { if (battle && peek) peek = false; return; }
      if (id.indexOf("tab:") === 0) { var t = +id.slice(4); if (battle && peek && t === tab) peek = false; else { tab = t; mapSel = null; if (battle) peek = true; } return; }
      if (battle && !peek) return; if (!G.mode(V)) return;
      if (id === "zoom") { if (!look || look.a === 0) near = !near; }
      else if (id === "world") look = { a: 0, f: 0 }; else if (id === "here") look = null; else if (id === "hint") { hint = !hint; DS.save(G.key + "_hint", hint); }
      else if (id === "prev" || id === "next") { var a = look ? look : { a: P.a, f: P.f }, n = area(a.a)[2]; look = { a: a.a, f: (a.f + (id === "next" ? 1 : n - 1)) % n }; }
      else if (id.indexOf("go:") === 0) { m = id.slice(3).split("."); look = { a: +m[0], f: +(m[1] || 0) }; tab = 0; }
      else if (id.indexOf("ch:") === 0 || id.indexOf("fl:") === 0) { m = look || { a: P.a, f: P.f }; m = D.maps[m.a + "." + m.f]; if (m) { m = m[id.slice(0, 2)][+id.slice(3)]; B.say((id.charAt(0) === "c" ? "宝箱：" : "足もと：") + giftName(m[3], m[4])); } }
      else if (id.indexOf("who:") === 0) { who = +id.slice(4); tab = 1; }
      else if (id === "tprev" || id === "tnext") { tpage = (tpage + (id === "tnext" ? 1 : tpages - 1)) % tpages; }
      else if (id === "pgprev" || id === "pgnext") { var pn = Math.ceil(G.monList(G.no(V)).length / B.PER); page = (page + (id === "pgnext" ? 1 : pn - 1)) % pn; }
      else if (id.indexOf("mon:") === 0) { var i = +id.slice(4), idd = G.monList(G.no(V))[i]; if (sel === i && save.seen[idd]) mapSel = idd; sel = i; } else if (id.indexOf("mon!") === 0) { var z = +id.slice(4); tab = 4; sel = Math.max(0, G.monList(G.no(V)).indexOf(z)); page = Math.floor(sel / B.PER); mapSel = z; }
      else if (id === "dclose") mapSel = null;
      else if (id === "ward") { ward = !ward; if (!DS.ext) { ward = false; B.say("この環境では 使えません"); } else { if (!ward) DS.writes(G.stop(V)); B.say(ward ? "弱い まものが よってきません" : "まものよけを やめました"); } }
    }
  });
})();
