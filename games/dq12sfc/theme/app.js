/* ドラゴンクエストI・II（スーパーファミコン）2画面目．I と II は G.no で見分け，表紙の色（I＝赤，II＝青）も中身も替わる
 *  ちず   … 世界地図と，町・洞くつ・塔の全体図．階段の行き先，宝箱と足もとの物（取ると印が消える），落とし穴，道すじ
 *  つぎは … 次に行く所のヒント（弱い順に 3 段．押すごとに開く）と，あつめた物
 *  なかま … 強さ，そうび，覚える呪文とレベル，次のレベルまで
 *  まもの … いまいる所に出る敵／図鑑
 *  たから … 場所ごとに残っている宝の数．さわるとその地図へ
 *  戦いの間は，自動で敵 1 体ずつの HP と，呪文の効きやすさの画面になる */
(function () {
  "use strict";
  var W = 320, K = window.DK, B = window.BK, C = B.C, D = window.DQ, G = window.GAME, Q = window.GUIDE;
  var TABS = ["ちず", "つぎは", "なかま", "まもの", "たから"], q = function (k, d) { return +(DS.q.get(k) || d || 0); };
  var tab = q("tab"), near = DS.q.get("near") !== "0", who = q("who"), book = q("book"), page = 0, sel = 0, mon = null, look = DS.q.get("look") ? parseInt(DS.q.get("look"), 16) : null, way = !!q("way"), big = !!q("big"), far = null, marks = DS.load(G.key + "_marks", true), battle = null, peek = false, quiet = 0, skin = -1, step = null;
  var save = DS.load(G.key, { seen: {}, kills: {}, open: {}, been: {}, at: [null, null] }), A2 = {};
  Object.keys(D.area).forEach(function (a) { D.area[a][3].forEach(function (m, i) { A2[m] = [+a, i]; }); });
  function persist() { DS.save(G.key, save); }
  function useSkin(g) { if (skin !== g) { skin = g; B.skin(G.skins[g]); } }
  function T(s, x, y, z, c, al, mx, b) { K.fitx(s, x, y, z, c, al, mx, b); }
  var W0 = 0x22, W1 = 0x21, isW = function (m) { return m === W0 || m === W1; }, wno = function (m) { return m === W1 ? 1 : 0; };
  function area(m) { return A2[m] ? D.area[A2[m][0]] : null; }
  function aname(m) { var a = area(m); return isW(m) ? "せかいちず" : a ? A2[m][0] === 57 && !save.been[57] ? "城" : a[0] : ""; }
  function fname(m) { return A2[m] ? D.area[A2[m][0]][4][A2[m][1]] : ""; }

  // ---- 地図の絵 ----
  var grids = {}, maps = {}, order = [];
  function grid(m) {
    var r = isW(m) ? D.world[wno(m)] : D.maps[m]; if (!r) return null; if (!grids[m]) { var b = atob(r.g), n = b.length >> 1, o = new Uint16Array(n); for (var i = 0; i < n; i++) o[i] = b.charCodeAt(i * 2) | b.charCodeAt(i * 2 + 1) << 8; grids[m] = o; } return { m: r, w: r.w, h: r.h, g: grids[m], wrap: m === W1 };
  }
  function cells(m, x0, y0, w, h) {
    var im = DS.img.cells; if (!im || !im.width) return null; var c = K.mk(w * 16, h * 16), g = c.getContext("2d"); g.imageSmoothingEnabled = false;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var X = x0 + x, Y = y0 + y; if (m.wrap) { X = X + m.w & m.w - 1; Y = Y + m.h & m.h - 1; } else if (X < 0 || Y < 0 || X >= m.w || Y >= m.h) { if (m.w !== 128) continue; X = Y = 0; } var v = m.g[Y * m.w + X]; g.drawImage(im, (v & 127) * 16, (v >> 7) * 16, 16, 16, x * 16, y * 16, 16, 16); }
    return c;
  }
  function keep(k, fn) { if (maps[k]) return maps[k]; var c = fn(); if (!c) return null; maps[k] = c; order.push(k); if (order.length > 4) delete maps[order.shift()]; return c; }
  // 外側の同じマスばかりの所を除いた枠（表の枠とも重ねる）
  function bounds(r) {
    var m = r.m; if (m.bx) return m.bx; var L = m.box, n = {}, bg = 0, k, i, a = 999, b = 999, c = -1, d = -1; for (i = 0; i < r.g.length; i++) { k = r.g[i]; n[k] = (n[k] || 0) + 1; }
    var bgs = [r.g[0], r.g[r.w - 1], r.g[r.g.length - 1], r.g[(r.h - 1) * r.w]].filter(function (v) { return n[v] > r.g.length * 0.08; });
    for (i = 0; i < r.g.length; i++) if (bgs.indexOf(r.g[i]) < 0) { var x = i % r.w, y = i / r.w | 0; if (x < L[0] || x > L[2] || y < L[1] || y > L[3]) continue; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    if (c < 0) { a = L[0]; b = L[1]; c = L[2]; d = L[3]; } a = Math.max(0, a - 1); b = Math.max(0, b - 1); c = Math.min(r.w - 1, c + 1); d = Math.min(r.h - 1, d + 1); return (m.bx = [a, b, c - a + 1, d - b + 1]);
  }
  function giftName(k, v) { return k === "g" ? DS.tr(v + " ゴールド") : k === "c" ? DS.tr(G.CREST[+v] + "の もんしょう") : k === "i" ? DS.tr(D.items[v] || "？") : DS.tr("からっぽ"); }
  function taken(V, e) { return e[2] === -1 ? G.left0(V, e) : e[2] !== null && G.flag(V, e[2]); }
  function real(e) { return e[3] !== "n"; }
  function left(V, m) { return m.ch.concat(m.fl).filter(function (e) { return real(e) && e[2] !== null && !taken(V, e); }).length; }
  function total(m) { return m.ch.concat(m.fl).filter(function (e) { return real(e) && e[2] !== null; }).length; }
  function chest(x, y, s) { var g = DS.g, p = K.pulse(18); g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "rgba(255,240,120," + (0.5 + p * 0.5) + ")"; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 7.6 + p, 0, 7); g.stroke(); g.fillStyle = "#e89820"; g.strokeStyle = "#30140a"; g.lineWidth = 1; K.rr(g, -5, -4, 10, 8, 1.6); g.fill(); g.stroke(); g.fillStyle = "#b04818"; g.fillRect(-4.4, -0.8, 8.8, 4.2); g.fillStyle = "#fff0a0"; g.fillRect(-1, -1.6, 2, 2.8); g.restore(); }
  function spark(x, y, s) { K.glint(x, y, (5 + K.pulse(14) * 2) * s, "#fff"); K.glint(x, y, (3 + K.pulse(14) * 1.4) * s, "#50c8ff"); }
  function pit(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "rgba(20,6,10,.82)"; g.beginPath(); g.arc(0, 0, 5.6, 0, 7); g.fill(); g.strokeStyle = "#ff5040"; g.lineWidth = 1.9; g.beginPath(); g.moveTo(-3, -3); g.lineTo(3, 3); g.moveTo(3, -3); g.lineTo(-3, 3); g.stroke(); g.restore(); }
  function ship(x, y, s) { var g = DS.g; g.save(); g.translate(x, y + Math.sin(DS.tick * 0.12) * 0.7); g.scale(s, s); g.lineJoin = "round"; g.strokeStyle = "#1c1008"; g.lineWidth = 1.6; g.fillStyle = "#a86030"; g.beginPath(); g.moveTo(-7, 1); g.lineTo(7, 1); g.lineTo(4.6, 5.6); g.lineTo(-4.6, 5.6); g.closePath(); g.stroke(); g.fill(); g.fillStyle = "#fffdf0"; g.beginPath(); g.moveTo(-0.4, -8); g.quadraticCurveTo(6.6, -4, 5.6, 0); g.lineTo(-0.4, 0); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  function goalFlag(x, y) { var g = DS.g, b = Math.sin(DS.tick * 0.15) * 1.2; g.strokeStyle = "#301008"; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 15 + b); g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke(); g.fillStyle = "#e83020"; g.strokeStyle = "#301008"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 0.6, y - 15 + b); g.lineTo(x + 11, y - 11.4 + b); g.lineTo(x + 0.6, y - 7.6 + b); g.closePath(); g.fill(); g.stroke(); }

  function knob(id, x, y, s) { var g = DS.g; g.fillStyle = "rgba(20,10,8,.72)"; g.strokeStyle = C.gold; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); g.stroke(); DS.sys(s, x, y - 6.4, 12, "#fff4d0", "center"); DS.hit(id, x - 13, y - 13, 26, 26); }

  // ---- ちず ----
  var foy = 0, MX = 5, MY = 47, MW = 228, MH = 162, RX = 239, RW = 78;
  function side(title, fn) { B.page(RX, 44, RW, 168, "side", 11); B.serif(title[0], RX + RW / 2, 47.4, 10.5, C.ink, "center", RW - 8); if (title[1]) T(title[1], RX + RW / 2, 60, 9.6, C.red, "center", RW - 8, true); B.rule(RX + 5, 73, RW - 10); fn(RX + 5, 76, RW - 10); }
  function zoneBox(L, x, y, w, h) {
    T("出る まもの", x, y, 8.6, C.sub, "left", w); DS.hit("wild", x, y, w, h); if (!L.length) { T("出ません", x + w / 2, y + 14, 10, C.sub, "center", w); return; }
    var n = Math.min(6, L.length), c = n > 4 ? 3 : 2, r = Math.ceil(n / c), cw = w / c, rh = (h - 11) / r;
    L.slice(0, 6).forEach(function (id, i) { var cx = x + (i % c + 0.5) * cw, cy = y + 11 + ((i / c | 0) + 0.5) * rh, z = K.size("m" + id), s = Math.min((cw - 2) / z[0], (rh - 2) / z[1], 1); K.artc("m" + id, cx, cy, s, save.seen[id] ? null : { sil: "rgba(70,50,40,.75)" }); });
  }
  function foot(m, x, w, here) {
    var y = 153, n = isW(m) || !A2[m] ? 1 : D.area[A2[m][0]][3].length; if (n > 1) { B.plate("prev", x, y, 21, 17, "◀"); T("階", x + w / 2, y + 3.4, 9.5, C.sub, "center", 17); B.plate("next", x + w - 21, y, 21, 17, "▶"); }
    if (D.route[m]) B.plate("way", x, y + 20, w, 16, way ? "道すじ：出す" : "道すじ：かくす", way); else B.plate("marks", x, y + 20, w, 16, marks ? "しるし：出す" : "しるし：かくす", marks);
    if (!here) B.plate("here", x, y + 39, w, 17, "いまの 場所へ"); else B.plate(isW(m) ? "zoom" : "world", x, y + 39, w, 17, !isW(m) ? "せかいちず" : near ? "ぜんたいを 見る" : "ちかくを 見る");
  }
  function drawMap(V) {
    var g = DS.g, P = G.pos(V), m = look === null ? P.m : look, here = m === P.m, r = grid(m), ms = G.party(V); cover(V, ms); if (!r) return; if (isW(m)) return drawWorld(V, m, r, P, ms, here);
    var b = bounds(r), im = keep(m, function () { return cells(r, b[0], b[1], b[2], b[3]); }), fit = Math.min(MW / b[2], MH / b[3], 16), z = big && here ? Math.max(fit, 13.33333) : fit, vw = MW / z, vh = MH / z, clampv = function (a, n, v, c) { return n <= v ? a - (v - n) / 2 : Math.max(a, Math.min(a + n - v, c - v / 2)); }, x0 = clampv(b[0], b[2], vw, P.x + 0.5), y0 = clampv(b[1], b[3], vh, P.y + 0.5), M = r.m, e = Math.max(0.5, Math.min(1.1, z / 11));
    var sx = function (x) { return MX + (x + 0.5 - x0) * z; }, sy = function (y) { return MY + (y + 0.5 - y0) * z; }; B.frame(MX, MY, MW, MH);
    B.box(MX, MY, MW, MH, function () {
      g.fillStyle = "#100a08"; g.fillRect(MX, MY, MW, MH); if (im) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(im, sx(b[0] - 0.5), sy(b[1] - 0.5), b[2] * z, b[3] * z); g.imageSmoothingEnabled = false; }
      if (way && D.route[m]) D.route[m].forEach(function (L, i) { [["rgba(40,10,0,.75)", 4.4], ["#ffe840", 2.2]].forEach(function (c) { g.strokeStyle = c[0]; g.lineWidth = c[1]; g.lineJoin = g.lineCap = "round"; g.setLineDash(c[1] < 3 ? [5, 4] : []); g.lineDashOffset = -DS.tick * 0.5; g.beginPath(); L.forEach(function (p, j) { g[j ? "lineTo" : "moveTo"](sx(p[0]), sy(p[1])); }); g.stroke(); g.setLineDash([]); }); });
      if (marks || D.route[m]) {
        var L = [], done = []; M.st.forEach(function (s) {
          var x = sx(s[0]), y = sy(s[1]); if (x < MX - 4 || x > MX + MW + 4 || y < MY - 4 || y > MY + MH + 4) return; if (s[3]) { pit(x, y, Math.max(0.62, e * 0.8)); return; } var t = isW(s[2]) ? "そとへ" : area(s[2]) && A2[s[2]][0] === A2[m][0] ? fname(s[2]) : aname(s[2]); if (!t) return;
          for (var i = 0; i < done.length; i++) if (done[i][0] === t && Math.abs(done[i][1] - s[0]) + Math.abs(done[i][2] - s[1]) < 4) return; done.push([t, s[0], s[1]]); L.push({ x: x, y: y, s: t, r: z * 0.5, dup: true, z: z >= 9 ? 9 : 7.8, must: true }); DS.hit("to:" + s[2], x - 8, y - 8, 16, 16);
        });
        B.labels(L, MX, MY, MW, MH);
        M.ch.forEach(function (c, i) { if (!real(c) || taken(V, c)) return; chest(sx(c[0]), sy(c[1]), e); DS.hit("ch:" + i, sx(c[0]) - 7, sy(c[1]) - 7, 14, 14); });
        M.fl.forEach(function (c, i) { if (!real(c) || taken(V, c)) return; spark(sx(c[0]), sy(c[1]), Math.max(0.7, e)); DS.hit("fl:" + i, sx(c[0]) - 7, sy(c[1]) - 7, 14, 14); });
      }
      if (here) B.hero(sx(P.x), sy(P.y) + Math.min(7, z * 0.5), z >= 9 ? 1 : 0.8, ms[0] && ms[0].spr);
      if (here && fit < 11) knob("big", MX + MW - 13, MY + MH - 13, big ? "－" : "＋");
    });
    side([aname(m), fname(m)], function (x, y, w) {
      var n = left(V, M), t = total(M); if (!t) T("たからは ありません", x, y, 8.6, C.sub, "left", w); else if (!n) T("たからは ぜんぶ 取った", x, y, 8.6, C.green, "left", w, true); else { T("のこりの たから", x, y, 8.6, C.sub, "left", w - 18); K.num(n, x + w, y, 1.333, C.red, { al: "right" }); }
      B.rule(x, y + 12, w); zoneBox(G.mob(D.area[A2[m][0]][2], here ? G.zone(m, P.x, P.y) : M.z), x, y + 15, w, 56); foot(m, x, w, here);
    });
  }
  function doors(w) { if (w.doors) return w.doors; var o = []; w.in.forEach(function (e) { for (var i = 0; i < o.length; i++) if (o[i].a === e[2] && Math.abs(o[i].x - e[0]) + Math.abs(o[i].y - e[1]) < 3) { o[i].x = (o[i].x + e[0]) / 2; return; } o.push({ x: e[0], y: e[1], a: e[2], m: D.area[e[2]][3][e[3]] }); }); return (w.doors = o); }
  function worldAt(V, P, m) { if (P.m === m) return [P.x, P.y]; if (G.no(V) !== wno(m)) return null; return save.at[wno(m)]; }
  function goalArea(V) { var i = now(V), L = Q[G.no(V)][i]; return L && (save.open[G.no(V) + "." + i] || 0) > 1 ? L.m : 0; }
  function drawWorld(V, m, r, P, ms, here) {
    var g = DS.g, w = r.m, n = r.w, no = wno(m), at = worldAt(V, P, m) || [n / 2, n / 2], sh = no ? G.ship(V) : null, ds = doors(w), z, x0, y0, L = [], ga = goalArea(V), fl = w.fl.filter(function (c) { return !(c[2] !== null && G.flag(V, c[2])) && !(c[2] === null && G.has(V, c[4])); }); B.frame(MX, MY, MW, MH);
    if (near) {
      z = 10.66667; x0 = at[0] + 0.5 - MW / z / 2; y0 = at[1] + 0.5 - MH / z / 2; var bx = Math.floor((at[0] - 4) / 8) * 8 - 12, by = Math.floor((at[1] - 4) / 8) * 8 - 8, im = keep(m + ":" + bx + "," + by, function () { return cells(r, bx, by, 40, 34); }), px = function (x) { x -= x0; if (no) { if (x < -40) x += 256; else if (x > 216) x -= 256; } return MX + (x + 0.5) * z; }, py = function (y) { y -= y0; if (no) { if (y < -40) y += 256; else if (y > 216) y -= 256; } return MY + (y + 0.5) * z; };
      B.box(MX, MY, MW, MH, function () {
        g.fillStyle = "#0820a8"; g.fillRect(MX, MY, MW, MH); if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, MX + (bx - x0) * z, MY + (by - y0) * z, 40 * z, 34 * z); }
        ds.forEach(function (p) { var x = px(p.x), y = py(p.y); if (x < MX - 10 || x > MX + MW + 10 || y < MY - 10 || y > MY + MH - 6) return; var hw = Math.min(110, K.fitw(DS.tr(D.area[p.a][0]), 9)) / 2 + 7; B.sign(D.area[p.a][0], Math.max(MX + hw, Math.min(MX + MW - hw, x)), Math.min(MY + MH - 15, y + z * 0.7), 9); DS.hit("to:" + p.m, x - 10, y - 10, 20, 26); if (p.a === ga) goalFlag(x + 6, y - 2); });
        if (marks) fl.forEach(function (c, i) { spark(px(c[0]), py(c[1]), 1); DS.hit("fl:" + w.fl.indexOf(c), px(c[0]) - 8, py(c[1]) - 8, 16, 16); });
        if (sh) ship(px(sh[0]), py(sh[1]), 1.2); if (here) B.hero(px(P.x), py(P.y) + 5.5, 0.8, ms[0] && ms[0].spr);
      });
    } else {
      z = MW / n; var hh = n * z, oy = Math.round(Math.max(0, Math.min(hh - MH, far === null ? (at[1] + 0.5) * z - MH / 2 : far)) * 3) / 3, wi = DS.img["world" + no], X = function (x) { return MX + (x + 0.5) * z; }, Y = function (y) { return MY - oy + (y + 0.5) * z; };
      B.box(MX, MY, MW, MH, function () {
        if (wi && wi.width) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(wi, MX, MY - oy, hh, hh); g.imageSmoothingEnabled = false; }
        ds.forEach(function (p) { var x = X(p.x), y = Y(p.y), k = D.area[p.a]; if (y < MY || y > MY + MH) return; var c = k[1] === "c" ? "#ffe060" : k[1] === "t" || k[1] === "v" ? "#fff" : k[1] === "w" ? "#ff9ce8" : k[1] === "h" ? "#a0f0ff" : "#ff9850"; g.fillStyle = "#201008"; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); L.push({ x: x, y: y, s: k[1] === "h" && no ? "" : k[0], r: 3, must: "ct".indexOf(k[1]) >= 0, z: 7.8, mx: 66 }); DS.hit("to:" + p.m, x - 6, y - 6, 12, 12); });
        B.labels(L, MX, MY, MW, MH); if (marks) fl.forEach(function (c) { spark(X(c[0]), Y(c[1]), 0.8); DS.hit("fl:" + w.fl.indexOf(c), X(c[0]) - 7, Y(c[1]) - 7, 14, 14); });
        ds.forEach(function (p) { if (p.a === ga) goalFlag(X(p.x) + 3, Y(p.y) - 2); }); if (sh) ship(X(sh[0]), Y(sh[1]), 0.9); if (worldAt(V, P, m)) B.hero(X(at[0]), Y(at[1]) + 5, 0.8, ms[0] && ms[0].spr);
        if (oy > 1) knob("wup", MX + MW - 13, MY + 13, "▲"); if (oy < hh - MH - 1) knob("wdn", MX + MW - 13, MY + MH - 13, "▼"); foy = oy;
      });
    }
    side(["せかいちず", no ? "" : "アレフガルド"], function (x, y, w2) {
      var best = null, bd = 1e9; ds.forEach(function (p) { var dx = Math.abs(p.x - at[0]), dy = Math.abs(p.y - at[1]); if (no) { dx = Math.min(dx, 256 - dx); dy = Math.min(dy, 256 - dy); } if (dx + dy < bd) { bd = dx + dy; best = p; } }); T("いちばん 近い所", x, y, 8.4, C.sub, "left", w2);
      if (best) { B.serif(D.area[best.a][0], x + w2 / 2, y + 11, 10, C.ink, "center", w2); var wr = function (d) { return no ? (d + 384 & 255) - 128 : d; }, dx = wr(Math.round(best.x) - at[0]), dy = wr(Math.round(best.y) - at[1]), t = []; if (dy) t.push(DS.tr(dy < 0 ? "北" : "南") + Math.abs(dy)); if (dx) t.push(DS.tr(dx < 0 ? "西" : "東") + Math.abs(dx)); T(t.length ? t.join("　") : "すぐ ここ", x + w2 / 2, y + 24, 9.6, C.red, "center", w2, true); }
      B.rule(x, y + 37, w2); var gr = grid(m); zoneBox(G.mob(no, G.zone(m, at[0], at[1], false)), x, y + 40, w2, 36); foot(m, x, w2, here);
    });
  }
  function cover(V, ms) { B.cover(); B.strip(ms, tab === 2 ? who : undefined); if (ms.length === 1) solo(V, ms[0]); }
  // 1 人旅のとき：帯の左右に，次のレベルまでとゴールド
  function solo(V, m) {
    [[4, 100], [216, 100]].forEach(function (p, i) { K.card(p[0], 4, p[1], 34, { kind: "paper", key: "so" + C.key, seed: 9 + i, r: 4, c: C.paper, c2: C.paper2, stain: C.stain }); });
    T(m.next < 0 ? "さいごの レベル" : "つぎの レベルまで", 9, 7.4, 9, C.sub, "left", 90); K.num(m.next < 0 ? "-" : m.next, 99, 17.4, 1.333, "#8a6000", { al: "right" }); B.gauge(9, 29.6, 90, 6, m.exp - m.lo, Math.max(1, (m.hi || m.exp) - m.lo), "#c88400", "#ffe070"); T("ゴールド", 221, 7.4, 9, C.sub, "left", 60); K.num(G.gold(V), 311, 20, 1.667, "#8a6000", { al: "right" });
  }

  // ---- つぎは ----
  function facts(V) {
    var ms = G.party(V), no = G.no(V); return { it: function (i) { return G.has(V, i); }, fl: function (f) { return G.flag(V, f); }, lv: ms[0] ? ms[0].lv : 1, n: ms.length, cr: G.crests(V).filter(Boolean).length, ship: !!G.ship(V), keys: G.key_(V), z: function (a) { return !!save.been[a]; }, far: [0x1E, 0x1D, 0x1C, 0x1F, 0x20, 0x18].some(function (i) { return G.has(V, i); }) };
  }
  function now(V) { var F = facts(V), L = Q[G.no(V)]; for (var i = 0; i < L.length; i++) if (!L[i].ok || !L[i].ok(F)) return i; return L.length - 1; }
  function para(s, x, y, w, z, c, lh, max) { var g = DS.g; if (DS.lang === "ja") return K.wrap(s, x, y, w, z, c, lh); for (var t = z; t > 7; t -= 0.5) { var n = count(DS.tr(s), w, t); if (n <= max) break; } return K.wrap(s, x, y, w, t, c, Math.min(lh, lh * max / Math.max(max, n))); }
  function count(s, w, z) { var g = DS.g, n = 1, l = 0; g.font = z + "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP',sans-serif"; s.split(" ").forEach(function (t) { var u = g.measureText(t + " ").width; if (l + u > w) { n++; l = 0; } l += u; }); return n; }
  function drawGuide(V) {
    var g = DS.g, no = G.no(V), L = Q[no], cur = now(V), i = step === null || step > cur ? cur : step, t = L[i], k = no + "." + i, op = Math.max(save.open[k] || 0, q("open")), F = facts(V), ms = G.party(V); cover(V, ms); B.page(3, 44, 222, 168, "gd", 17); B.page(227, 44, 90, 168, "gs", 21);
    T(DS.tr("道しるべ") + " " + (i + 1) + "/" + L.length, 10, 47.6, 9, C.sub, "left", 90); if (i > 0) B.plate("gprev", 170, 46, 23, 15, "◀"); if (i < cur) B.plate("gnext", 197, 46, 23, 15, "▶"); B.serif(t.n, 10, 59, 16, i < cur ? C.sub : C.red, "left", 204); B.rule(9, 79, 210);
    if (i < cur) { K.stamp(DS.tr("すみ"), 196, 74, 13, "#b8281c", -0.2, 10); op = 3; }
    for (var j = 0; j < 3; j++) { var y = 83 + j * 41; if (j < op) { K.card(9, y, 210, 38, { c: "#fffaec", c2: "#f4e8cc", r: 4, key: "h" + C.key, line: C.line }); para(t.h[j], 15, y + (j === 2 ? 3 : 5), 198, 9.6, C.ink, j === 2 ? 11 : 13, j === 2 ? 3 : 2); } else B.plate(j === op ? "hint" : "none", 9, y + 5, 210, 26, j === op ? ["ヒントを 見る", "もう 少し くわしく", "こたえに 近い ヒント"][j] : "‥‥‥", false, 11); }
    T("めやすは レベル " + t.lv, 272, 48, 9.4, F.lv >= t.lv ? C.green : C.red, "center", 82, true); if (t.m && op > 1) B.plate("goal", 232, 61, 80, 17, "地図で 見る"); B.rule(232, 82, 80); T("あつめた 物", 272, 85, 9.4, C.sub, "center", 80);
    if (no) { var cr = G.crests(V); cr.forEach(function (on, c) { var x = 240 + c * 16, yy = 105; K.star(x, yy, 7.4, on ? "#f0a818" : "rgba(70,80,110,.28)"); if (on && (DS.tick + c * 9) % 60 < 6) K.glint(x + 3, yy - 4, 4, "#fff"); T(DS.tr(G.CREST[c]).charAt(0), x, yy + 9, 8, on ? C.ink : C.sub, "center", 15); }); got(V, [[0x54, 0x14C], [0x55, 0xBB], [0x56, 0], [0x57, 0], [0x4F, 0xBC], [0x50, 0x152], [0x52, 0x15D], [0x53, 0x15C], [0x51, 0]], 127, 9.2); }
    else got(V, [[0x1A, 0x50], [0x1E, 0], [0x1D, 0x3D], [0x1B, 0x47], [0x1C, 0x4A], [0x1F, 0x4E], [0x20, 0x45], [0x0E, 0x44], [0x07, 0x7B]], 98, 12.4);
  }
  function got(V, L, y, dh) { L.forEach(function (e, i) { var on = G.has(V, e[0]) || e[1] && G.flag(V, e[1]), yy = y + i * dh; T(on ? "●" : "○", 232, yy, 8, on ? C.red : C.sub, "left", 9); T(on ? D.items[e[0]] : "‥‥‥", 242, yy, Math.min(9.6, dh - 0.4), on ? C.ink : C.sub, "left", 70, on); }); }

  // ---- なかま ----
  function drawParty(V) {
    var ms = G.party(V), m = ms.filter(function (p) { return p.k === who; })[0] || ms[0], g = DS.g; if (m) who = m.k; cover(V, ms); if (!m) return; B.page(3, 44, 150, 168, "pl", 5); B.page(155, 44, 162, 168, "pr", 12);
    K.sticker(m.spr, 21, 62, 1.667, { edge: 1.4, color: "#fff", flat: true }); m.name(38, 49, 1.333, C.ink); T(m.cls, 40, 64, 9.5, C.sub, "left", 78); T("レベル", 116, 48, 8.5, C.sub, "left", 30); K.num(m.lv, 147, 57, 1.667, C.red, { al: "right" }); B.rule(9, 77, 138);
    [["HP", m.hp, m.mhp, B.hpGauge, C.green], ["MP", m.mp, m.mmp, B.mpGauge, C.blue]].forEach(function (r, i) { var y = 80 + i * 14; T(r[0], 9, y + 1, 9.5, C.sub, "left", 16, true); r[3](26, y + 2, 61, 9, r[1], r[2]); K.num(r[1] + "/" + r[2], 147, y + 2, 1, r[4], { al: "right" }); }); B.rule(9, 109, 138);
    [["こうげき力", m.atk, 1], ["しゅび力", m.df, 1], ["ちから", m.str], ["すばやさ", m.agi], ["みのまもり", m.vit]].forEach(function (r, i) { var x = 9 + (i & 1) * 71, y = 112 + (i >> 1) * 13.4; T(r[0], x, y, 9.6, r[2] ? C.ink : C.sub, "left", r[1] > 99 ? 34 : 42, !!r[2]); K.num(r[1], x + 66, y + 1, 1.333, r[2] ? C.red : C.ink, { al: "right" }); });
    T("G", 80, 139, 9.6, C.sub, "left", 12); K.num(G.gold(V), 147, 140, 1, "#8a6000", { al: "right" }); B.rule(9, 153, 138);
    T(m.next < 0 ? "さいごの レベル" : "つぎの レベルまで", 9, 156, 9.5, C.sub, "left", 80); K.num(m.next < 0 ? "-" : m.next, 147, 155.6, 1.333, "#8a6000", { al: "right" }); B.gauge(9, 169, 138, 7, m.exp - m.lo, Math.max(1, (m.hi || m.exp) - m.lo), "#c88400", "#ffe070");
    if (m.coming) { K.card(9, 180, 138, 28, { c: "#fffaec", c2: "#f0e2c0", r: 4, key: "cm" + C.key, line: C.line }); T("つぎに 覚える 呪文", 14, 182.4, 8.6, C.sub, "left", 84); T("レベル " + m.coming[0], 142, 182.4, 8.6, C.red, "right", 42, true); B.serif(D.sname[m.coming[1]], 78, 192, 13, C.blue, "center", 124); } else T(m.learn.length ? "呪文は ぜんぶ 覚えました" : "呪文は 覚えません", 78, 188, 9.6, C.sub, "center", 132);
    // 右：持ち物と呪文
    var it = m.items.slice().sort(function (a, b) { return b[1] - a[1]; }), rows = Math.max(1, Math.ceil(it.length / 2)), h2 = Math.min(13.4, 62 / rows); T("もちもの", 161, 47, 9.5, C.sub, "left", 50); T("E＝そうび", 311, 47.6, 8.5, C.red, "right", 60); B.rule(160, 58, 151); if (!it.length) T("なし", 162, 62, 11, C.sub, "left", 60);
    it.forEach(function (t, i) { var x = 161 + (i & 1) * 76, y = 60.5 + (i >> 1) * h2, ex = !G.no(V) && (t[0] === 0x12 ? " " + G.herb(V) : t[0] === 0x16 ? " " + G.key_(V) : ""); if (t[1]) { K.rr(g, x - 1, y + 1, 9, 10, 2); g.fillStyle = C.red; g.fill(); K.num("E", x - 0.5, y + 2, 1, "#fff"); } T(DS.tr(D.items[t[0]] || "？") + (ex || ""), x + 9.5, y + 0.5, 10, C.ink, "left", 64, t[1]); });
    var S = m.learn, y1 = 128; B.rule(160, y1, 151); T("じゅもんと 覚える レベル", 161, y1 + 2, 9.5, C.sub, "left", 140); if (!S.length) T("まほうは 使えません", 162, y1 + 16, 10.5, C.sub, "left", 140);
    var rh = Math.min(14, 68 / Math.max(1, Math.ceil(S.length / 2))); S.forEach(function (s, i) { var n = Math.ceil(S.length / 2), x = 161 + (i / n | 0) * 76, y = y1 + 14 + (i % n) * rh, on = i < m.know; K.num(s[0], x + 15, y + 1.4, 1, on ? C.red : C.sub, { al: "right" }); T(D.sname[s[1]], x + 19, y, Math.min(10.4, rh - 0.6), on ? C.blue : "#9a9484", "left", 54, on); });
  }

  // ---- まもの ----
  function drawMons(V) {
    var no = G.no(V), ms = G.party(V); cover(V, ms); if (book) drawBook(V, no); else drawWild(V, no, ms); if (mon) detail(V, mon);
  }
  function drawWild(V, no, ms) {
    var P = G.pos(V), sea = false, L = G.mob(no, G.zone(P.m, P.x, P.y, sea)), S = P.m === W1 ? G.mob(1, G.zone(P.m, P.x, P.y, true)).filter(function (i) { return L.indexOf(i) < 0; }) : [], all = L.concat(S); B.page(3, 44, 314, 168, "wd", 21); B.serif(all.length ? "このあたりに 出る まもの" : "ここには まものは 出ません", 10, 47.6, 13, C.red, "left", 170); B.plate("book", 236, 46, 76, 16, "図鑑を 見る");
    var n = Math.min(12, all.length), cols = n > 8 ? 4 : n > 6 ? 4 : 3, cw = 304 / cols, rn = Math.max(2, Math.ceil(n / cols)), rh = 142 / rn, tight = rn > 2; all.slice(0, 12).forEach(function (id, i) {
      var x = 8 + (i % cols) * cw, y = 65 + (i / cols | 0) * rh, m = D.mons[id], sp = "m" + id, zz = K.size(sp), sw = cols > 3 ? 31 : 40, s = Math.min(sw / zz[0], (rh - 19) / zz[1], 1.333), lx = x + sw + 5, best = 0; if (s > 1) s = Math.floor(s * 3) / 3; K.well(x, y, cw - 4, rh - 3, C.well, 4); K.artb(sp, x + sw / 2 + 2, y + rh - 16, s); T(B.kn(m[0]), x + (cw - 4) / 2, y + rh - 14, 9.4, C.ink, "center", cw - 8, true);
      ms.forEach(function (p) { if (p.alive) best = Math.max(best, G.hit(p, m[3])); }); var rows = [["HP", m[1], C.ink], ["攻", m[2], C.red], ["あと", (best ? Math.min(99, Math.ceil(m[1] / best)) : "？") + "回", C.blue]], dh = tight ? 9.4 : 14; rows.forEach(function (r, j) { T(r[0], lx, y + 3 + j * dh, 8, C.sub, "left", 14); if (j < 2) K.num(r[1], x + cw - 8, y + 3 + j * dh, 1, r[2], { al: "right" }); else T(r[1], x + cw - 8, y + 2 + j * dh, 9.4, r[2], "right", 26, true); });
      if (S.indexOf(id) >= 0) { K.tag("海", x + 2, y + 2, { z: 7, w: 12, bg: "#1c5cb0" }); } DS.hit("mon:" + id, x, y, cw - 4, rh - 3);
    });
  }
  function drawBook(V, no) {
    var r = G.monList(no), n = r.length, pages = Math.ceil(n / B.PER); page = Math.max(0, Math.min(pages - 1, page)); sel = Math.max(0, Math.min(n - 1, sel));
    B.bestiary({ n: n, page: page, sel: sel, name: function (i) { return D.mons[r[i]][0]; }, spr: function (i) { return "m" + r[i]; }, seen: function (i) { return save.seen[r[i]] || 0; }, kills: function (i) { return save.kills[r[i]] || 0; }, rows: function (i) { var m = D.mons[r[i]]; return [["HP", m[1]], ["こうげき", m[2]], ["しゅび", m[3]], ["すばやさ", m[4]], ["けいけん", m[5]], ["ゴールド", m[6]]]; } });
  }
  // 呪文の種類：表の番号，呼び名，その種類の呪文
  var KIND = [[0, "こうげき", [1, 2, 11, 12, 13, 14]], [1, "ラリホー", [3, 16]], [2, "マホトーン", [4, 17]], [4, "マヌーサ", [18]], [5, "ルカナン", [19]], [3, "ザラキ", [15]]];
  function rateInk(r) { return r > 80 ? "#2f8a1c" : r > 40 ? "#b87800" : r > 0 ? "#b83c1c" : "#8a8a8a"; }
  var SHORT = ["攻撃", "眠り", "封じ", "まぼろし", "守り↓", "即死"];
  // big＝名前を大きく．狭い札では，名前を短くして 2 段に並べる
  function rates(id, x, y, w, own, big) {
    var g = DS.g, L = KIND.slice(0, id > 40 ? 6 : 3), c = w > 150 ? L.length : 3, cw = w / c, rh = 20, sm = w <= 150;
    L.forEach(function (k, i) {
      var r = G.rate(id, k[0]), X = x + (i % c + 0.5) * cw, Y = y + (i / c | 0) * rh, has = !own || k[2].some(function (s) { return own[s]; }), ink = rateInk(r); g.globalAlpha = has ? 1 : 0.4;
      T(sm ? SHORT[i] : k[1], X, Y, big ? 9.4 : sm ? 7.8 : 8, C.ink, "center", cw - 2, has); T(r ? r + "%" : cw > 30 ? "効かない" : "×", X, Y + (big ? 11 : sm ? 8.6 : 9.6), big ? 11 : sm ? 9.4 : 10.4, ink, "center", cw - 2, true); g.globalAlpha = 1;
    });
  }
  var homes = {};
  function where(no, id) {
    if (homes[id]) return homes[id]; var o = [], c = [], ds = doors(D.world[no]), f = function (z, k, sea) { if (G.mob(no, z).indexOf(id) < 0) return; if (sea) { if (o.indexOf("海の上") < 0) o.push("海の上"); return; } var n = no ? 16 : 8, x = k % n * 16 + 8, y = (k / n | 0) * 16 + 8, b = null, bd = 30; ds.forEach(function (p) { var d = Math.abs(p.x - x) + Math.abs(p.y - y); if (d < bd) { bd = d; b = p; } }); if (b) { var t = DS.lang === "ja" ? D.area[b.a][0] + "の近く" : DS.tr("近く") + " " + DS.tr(D.area[b.a][0]); if (o.indexOf(t) < 0) o.push(t); } };
    if (no) { D.wz[1].forEach(function (z, k) { f(z, k, false); }); D.wz[2].forEach(function (z, k) { f(z, k, true); }); if (D.rz.some(function (z) { return G.mob(1, z).indexOf(id) >= 0; })) c.push("ロンダルキア"); } else D.wz[0].forEach(function (z, k) { f(z, k, false); });
    Object.keys(D.maps).forEach(function (m) { var a = area(m); if (!a || a[2] !== no || G.mob(no, D.maps[m].z).indexOf(id) < 0) return; if (c.indexOf(a[0]) < 0) c.push(a[0]); }); return (homes[id] = c.concat(o));
  }
  function detail(V, id) {
    var g = DS.g, m = D.mons[id], no = id > 40 ? 1 : 0, sp = "m" + id, z = K.size(sp), s = Math.min(2.667, Math.floor(Math.min(106 / z[0], 84 / z[1]) * 3) / 3), seen = save.seen[id]; g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 42, W, 172); B.page(10, 46, 300, 164, "dt", 33); K.well(17, 53, 112, 90, C.well, 6); if (seen || battle) K.sticker(sp, 73, 98, s, { edge: 1.4, color: "#fffdf4", flat: true }); else K.artc(sp, 73, 98, s, { sil: "rgba(70,50,40,.7)" }); B.serif(B.kn(m[0]), 136, 52, 16, C.ink, "left", 166);
    [["HP", m[1]], ["こうげき", m[2]], ["しゅび", m[3]], ["すばやさ", m[4]], ["けいけん", m[5]], ["ゴールド", m[6]]].forEach(function (r, i) { var x = 136 + (i & 1) * 84, y = 73 + (i >> 1) * 13.6; T(r[0], x, y, 9.5, C.sub, "left", 36); K.num(r[1], x + 78, y + 0.6, r[1] > 9999 ? 1 : 1.333, C.ink, { al: "right" }); }); B.rule(136, 115, 166);
    if (m[7] > 0 && D.items[m[7]]) { T("おとす物", 136, 118, 9.5, C.sub, "left", 36); T(D.items[m[7]], 176, 117.4, 11, C.blue, "left", 90, true); T("1/" + m[8], 302, 118, 9.5, C.sub, "right", 32); } T("出会った " + (seen || 0) + "　たおした " + (save.kills[id] || 0), 136, 132, 9, C.ink, "left", 166);
    B.rule(17, 146, 286); T("呪文の 効きやすさ", 17, 148.6, 8.6, C.sub, "left", 60); rates(id, 80, 148.6, 222, null, false); B.rule(17, 172, 286); var L = where(no, id); T("出る所", 17, 175, 9.5, C.sub, "left", 32); if (!L.length) T("きまった 所だけ", 54, 174.4, 10, C.ink, "left", 200); else L.slice(0, 4).forEach(function (t, i) { T(i === 3 && L.length > 4 ? "ほか" : t, 54 + (i % 2) * 126, 174.4 + (i >> 1) * 14, 10, C.ink, "left", 120, true); }); DS.hit("dclose", 0, 42, W, 172);
  }

  // ---- たから ----
  var tpage = 0, tpages = 1;
  function drawTreasure(V) {
    var no = G.no(V), ms = G.party(V), R = [], all = 0, have = 0, cur = A2[G.pos(V).m]; cover(V, ms); B.page(3, 44, 314, 168, "tr", 27);
    Object.keys(D.area).forEach(function (a) { var A = D.area[a]; if (A[2] !== no || +a === 57 && !(cur && cur[0] === 57)) return; var t = 0, n = 0, m0 = A[3][0]; A[3].forEach(function (m) { var M = D.maps[m]; if (m === 0x24 || !M) return; var l = left(V, M); if (l && !n) m0 = m; t += total(M); n += l; }); if (t) { R.push([A[0], m0, n, t]); all += t; have += t - n; } });
    var f = D.world[no].fl.filter(function (e) { return e[2] !== null; }), fn = f.filter(function (e) { return !G.flag(V, e[2]); }).length; if (f.length) { R.push(["地上", no ? W1 : W0, fn, f.length]); all += f.length; have += f.length - fn; }
    var per = 24; tpages = Math.max(1, Math.ceil(R.length / per)); tpage = Math.min(tpage, tpages - 1); B.serif("たからの 手帳", 10, 47.5, 13, C.red, "left", 100); T("見つけた", 128, 50, 9.5, C.sub, "left", 40); K.num(have + "/" + all, 226, 49, have > 99 ? 1 : 1.333, C.ink, { al: "right" }); if (tpages > 1) { B.plate("tprev", 258, 46, 24, 16, "◀"); B.plate("tnext", 288, 46, 24, 16, "▶"); }
    R.slice(tpage * per, tpage * per + per).forEach(function (r, i) { var x = 8 + (i / 12 | 0) * 154, y = 64.6 + (i % 12) * 12.1; B.rule(x, y + 11.4, 148); T(r[0], x + 2, y + 0.4, 9.8, r[2] ? C.ink : C.sub, "left", 84, !!r[2]); var dn = Math.min(8, r[3]), dg = r[3] > 8 ? Math.round((r[3] - r[2]) / r[3] * dn) : r[3] - r[2]; for (var k = 0; k < dn; k++) { DS.g.fillStyle = k < dg ? "rgba(90,80,60,.25)" : "#e8a020"; DS.g.beginPath(); DS.g.arc(x + 90 + k * 5.2, y + 5.8, 2.1, 0, 7); DS.g.fill(); } if (r[2]) K.num(r[2], x + 148, y + 1.6, 1, C.red, { al: "right" }); else T("ぜんぶ", x + 148, y + 0.8, 8.4, C.green, "right", 24, true); DS.hit("to:" + r[1], x, y, 150, 12); });
  }

  // ---- たたかい ----
  function drawBattle(V) {
    var g = DS.g, P = G.pos(V), ms = G.party(V), able = ms.filter(function (p) { return p.alive; }), gs = [], by = {}, own = {}; able.forEach(function (p) { p.spells.forEach(function (s) { own[s] = 1; }); });
    Object.keys(battle.slot).sort(function (a, b) { return a - b; }).forEach(function (s) { var e = battle.slot[s], k = e.id + ":" + e.g, u = by[k]; if (!u) { u = by[k] = { n: D.mons[e.id][0], id: e.id, spr: "m" + e.id, list: [] }; gs.push(u); } var av = 0; able.forEach(function (p) { av += G.hit(p, e.df); }); av = able.length ? av / able.length : 0; u.list.push({ hp: e.hp, max: Math.max(e.max, e.hp), hits: e.hp > 0 && av ? Math.ceil(e.hp / av) : 0 }); });
    var a = area(P.m), k = a ? a[1] : ""; B.scene(isW(P.m) || k === "o" ? "field" : "cwh".indexOf(k) >= 0 ? "castle" : "cave", "day", 128); B.foes(gs, 4, 312, 88, 5);
    var n = Math.max(1, gs.length), w = 316 / n; gs.forEach(function (u, i) {
      var x = 2 + i * w, lf = u.list.filter(function (e) { return e.hp > 0; }).length, sm = w < 100, dp = D.mons[u.id][7]; K.card(x + 1, 113, w - 2, 59, { kind: "paper", key: "bt" + C.key + n, seed: 3 + i, r: 5, c: C.paper, c2: C.paper2, stain: C.stain }); B.serif(B.kn(u.n), x + 6, 115.4, sm ? 10 : 12.5, lf ? C.ink : C.sub, "left", w - (u.list.length > 1 ? 32 : 12)); if (u.list.length > 1) K.num("×" + lf, x + 9 + Math.min(w - 32, B.serifW(B.kn(u.n), sm ? 10 : 12.5)), 117.4, 1, C.red); DS.hit("mon:" + u.id, x, 113, w, 59);
      if (n === 1) { T("呪文の 効きやすさ", x + 7, 131, 8.4, C.sub, "left", 90); rates(u.id, x + 6, 141, u.id > 40 ? 304 : 180, own, u.id <= 40); if (dp > 0) T(DS.tr("おとす物") + "　" + DS.tr(D.items[dp]) + "　1/" + D.mons[u.id][8], x + 308, 117, 9, C.blue, "right", 150); } else rates(u.id, x + 6, w > 150 ? 132 : 130, w - 12, own, false);
    });
    g.fillStyle = K.grad(g, 0, 172, 0, 214, [C.cover, C.cover2]); g.fillRect(0, 172, W, 42); g.save(); g.translate(0, 173); var hk = DS.hit; DS.hit = function () {}; B.strip(ms); DS.hit = hk; g.restore();
  }
  function title() {
    var L = ["m1", "h0", "m40", "p0", "p1", "p2", "m41"]; B.cover(); B.page(20, 28, 280, 158, "tt", 13); B.serif(DS.connected ? "冒険の書を ひらこう" : "ゲームと つながっていません", 160, 42, 18, C.red, "center", 250); L.forEach(function (n, i) { var z = K.size(n), s = z[1] > 40 ? 0.667 : 2; K.sticker(n, 160 + (i - 3) * 38, 100 - Math.abs(Math.sin(DS.tick * 0.1 + i)) * 4, s, { edge: 1.4, color: "#fff", flat: true }); });
    para("I と II の どちらで 始めても，地図と 宝，敵の HP と 効く 呪文，次の 行き先の ヒントを ここに 出します．", 40, 138, 240, 11.4, C.ink, 15, 3);
  }

  // ---- 値が届くたび ----
  var last = null;
  function kill(id) { save.kills[id] = (save.kills[id] || 0) + 1; persist(); }
  function update(V) {
    if (!G.ok(V)) { if (battle) { battle = null; B.battleEnd(); } look = null; last = null; mon = null; return; } var no = G.no(V); useSkin(no);
    if (G.battle(V)) {
      var L = G.foes(V); if (L.length && !battle) { battle = { slot: {}, ids: {} }; mon = null; peek = false; } quiet = 0;
      if (battle) L.forEach(function (e) { var b = battle.slot[e.s]; if (b && b.id === e.id && b.hp > 0 && e.hp === 0) kill(e.id); if (!battle.ids[e.id]) { battle.ids[e.id] = 1; save.seen[e.id] = (save.seen[e.id] || 0) + 1; persist(); } battle.slot[e.s] = e; });
    } else if (battle && ++quiet >= 3) { battle = null; peek = false; mon = null; B.battleEnd(); }
    var P = G.pos(V); if (last !== null && last !== P.m) { look = null; step = null; } if (last !== P.m) { var a = A2[P.m]; if (a && !save.been[a[0]]) { save.been[a[0]] = 1; persist(); } if (a) D.world[no].in.forEach(function (e) { if (e[2] === a[0]) { save.at[no] = [e[0], e[1]]; } }); persist(); } last = P.m;
    if (isW(P.m)) save.at[no] = [P.x, P.y];
  }

  DS.start({
    assets: { font: "assets/font.png", cells: "assets/cells.png", world0: "assets/world0.png", world1: "assets/world1.png", art: "assets/art.png" }, font: { rows: D.font, daku: "none", alias: { "　": " " } },
    init: function (V) { ["map", "sub", "cx", "cy", "mode", "txt", "pc", "shipx", "shipy", "fn"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); ["st", "inv", "flag", "nm", "fid", "fgr", "fdf", "fhp", "fmx"].forEach(function (k) { if (!V[k]) V[k] = new Array(160).fill(0); }); ["seen", "kills", "open", "been"].forEach(function (k) { save[k] = save[k] || {}; }); save.at = save.at || [null, null]; if (DS.q.get("demo")) { for (var i = 1; i < D.mons.length; i++) if (i % 7) save.seen[i] = i % 5 + 1, save.kills[i] = i % 4; persist = function () {}; } if (DS.q.get("mon")) mon = q("mon"); useSkin(0); },
    update: update,
    draw: function (g, V) {
      var bt = battle && !peek; if (!G.ok(V)) title(); else { useSkin(G.no(V)); if (bt) { drawBattle(V); if (mon) detail(V, mon); } else [drawMap, drawGuide, drawParty, drawMons, drawTreasure][tab](V); } B.tabs(TABS, bt ? -1 : tab); B.toast();
    },
    tap: function (id) {
      var V = DS.V, P, m, a, n; if (!G.ok(V)) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); return; } P = G.pos(V); if (!id) { if (battle && peek) peek = false; return; }
      if (id.indexOf("tab:") === 0) { var t = +id.slice(4); if (battle && peek && t === tab) peek = false; else { tab = t; mon = null; step = null; if (battle) peek = true; } return; }
      if (id === "dclose") { mon = null; return; } if (id.indexOf("mon:") === 0) { n = +id.slice(4); if (tab === 3 && book && !(battle && !peek)) { var r = G.monList(G.no(V)); if (sel === n && save.seen[r[n]]) mon = r[n]; sel = n; } else mon = n; return; }
      if (battle && !peek) return; if (id === "zoom") { near = !near; far = null; } else if (id === "big") big = !big; else if (id === "wup" || id === "wdn") far = Math.max(0, foy + (id === "wup" ? -70 : 70)); else if (id === "world") look = G.no(V) ? W1 : W0; else if (id === "here") look = null; else if (id === "marks") { marks = !marks; DS.save(G.key + "_marks", marks); } else if (id === "way") way = !way;
      else if (id === "prev" || id === "next") { m = look === null ? P.m : look; a = D.area[A2[m][0]][3]; n = a.length; look = a[(A2[m][1] + (id === "next" ? 1 : n - 1)) % n]; }
      else if (id.indexOf("to:") === 0) { look = +id.slice(3); if (look === P.m) look = null; tab = 0; }
      else if (id.indexOf("ch:") === 0 || id.indexOf("fl:") === 0) { m = look === null ? P.m : look; m = isW(m) ? D.world[wno(m)] : D.maps[m]; if (m) { m = m[id.slice(0, 2)][+id.slice(3)]; B.say(DS.tr(id.charAt(0) === "c" ? "宝箱：" : "しらべると：") + giftName(m[3], m[4])); } }
      else if (id.indexOf("who:") === 0) { who = +id.slice(4); tab = 2; }
      else if (id === "tprev" || id === "tnext") tpage = (tpage + (id === "tnext" ? 1 : tpages - 1)) % tpages;
      else if (id === "pgprev" || id === "pgnext") { var pn = Math.ceil(G.monList(G.no(V)).length / B.PER); page = (page + (id === "pgnext" ? 1 : pn - 1)) % pn; }
      else if (id === "wild") { tab = 3; book = 0; } else if (id === "book") book = 1; else if (id === "nobook") book = 0;
      else if (id === "gprev" || id === "gnext") { n = now(V); step = (step === null ? n : step) + (id === "gnext" ? 1 : -1); if (step >= n) step = null; }
      else if (id === "hint") { n = G.no(V) + "." + now(V); save.open[n] = Math.min(3, (save.open[n] || 0) + 1); persist(); }
      else if (id === "goal") { m = Q[G.no(V)][step === null ? now(V) : step].m; if (m) { look = G.no(V) ? W1 : W0; near = false; tab = 0; far = null; D.world[G.no(V)].in.forEach(function (e) { if (e[2] === m) far = (e[1] + 0.5) * MW / D.world[G.no(V)].w - MH / 2; }); far = far === null ? null : Math.max(0, far); } }
    }
  });
})();
