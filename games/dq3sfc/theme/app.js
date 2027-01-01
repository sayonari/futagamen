/* ドラゴンクエストIII そして伝説へ…（スーパーファミコン版）の下画面．昼と夜で表紙の色が変わる冒険の書
 *  ちず     … 世界地図（船・ふしちょうの場所も）と，町・洞くつ・塔の全体図．階段の行き先，宝箱・タンス・つぼの中身（取ると印が消える），どのカギの扉か
 *  つぎは   … 次に行く所のヒントを，弱い順に 3 段．物語のひみつは，封をして分ける
 *  なかま   … 強さ，性格と育ち方，次に覚える呪文，転職の助け（覚え残しと，転職で増える呪文）
 *  まもの   … このあたりに出る敵（夜だけの敵も），図鑑，効く呪文
 *  たから   … 場所ごとの宝の残り，ちいさなメダルの取り忘れ，オーブ，もちもの
 *  戦いの間は，敵 1 体ずつの HP と，効く呪文の画面になる．メモリへは何も書かない */
(function () {
  "use strict";
  var W = 320, K = window.DK, B = window.BK, C = B.C, D = window.DQ, G = window.GAME, Q = window.GUIDE, MEDAL = 208; B.tallFace = true;
  var TABS = ["ちず", "つぎは", "なかま", "まもの", "たから"], q = function (k, d) { return +(DS.q.get(k) || d || 0); };
  var tab = q("tab"), near = DS.q.get("near") !== "0", who = q("who"), sub = q("sub"), msub = q("ms"), tsub = q("ts"), page = q("page"), ipage = 0, tpage = 0, tpages = 1, sel = null, look = null, hint = DS.load("dq3s_hint", true), battle = null, peek = false, quiet = 0, skin = -1, item = null, cat = q("cat"), jobv = null;
  if (DS.q.get("look")) { var lk = DS.q.get("look").split("."); look = { a: +lk[0], f: +lk[1] }; }
  var save = DS.load("dq3s", { seen: {}, kills: {}, open: {}, low: 0, bonus: 0, me: "" });
  function persist() { DS.save("dq3s", save); }
  function useSkin(e) { if (skin !== e) { skin = e; B.skin(G.skins[e]); } }
  var T = function (s, x, y, z, c, a, m, b) { K.fitx(s, x, y, z, c, a, m, b); };
  var num = function (n, x, y, z, c, a) { K.num(n, x, y, z, c, { al: a || "right" }); };
  // 文を，分かち書きの空きの所で折り返す（句読点が行の頭に来ない）．max 行に入らなければ字を小さくする
  function para(str, x, y, w, z, c, lh, max) {
    var t = DS.tr(str), g = DS.g, tk = t.split(/([ 　]+|(?<=[．，]))/).filter(function (q) { return q; }), L, i, FN = "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; function wd(a) { g.font = z + FN; return g.measureText(a).width; }
    function fit() { L = [""]; tk.forEach(function (q) { var l = L.length - 1; if (wd(L[l] + q) > w && L[l]) L.push(/^[ 　]+$/.test(q) ? "" : q); else L[l] += L[l] || !/^[ 　]+$/.test(q) ? q : ""; }); }
    fit(); while (max && L.length > max && z > 7) { z -= 0.4; lh -= 0.4; fit(); } g.font = z + FN; g.textAlign = "left"; g.textBaseline = "top"; g.fillStyle = c; for (i = 0; i < L.length; i++) g.fillText(L[i], x, y + i * lh); return L.length;
  }
  function small(sp, cx, cy, w, h, o) { var z = K.size(sp), s = Math.min(w / z[0], h / z[1], 1), g = DS.g; g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = "high"; K.artc(sp, cx, cy, s, o); g.imageSmoothingEnabled = false; }
  var face0 = B.face; B.face = function (m, x, y, s, sil) { if (!K.has(m.spr)) return face0(m, x, y, s, sil); var z = K.size(m.spr), k = Math.min(17 / z[0], 16 / z[1], 1) * s, g = DS.g; g.imageSmoothingEnabled = k < 1; g.imageSmoothingQuality = "high"; K.artc(m.spr, x - 1, y - 2.4, k, sil ? { sil: sil } : null); g.imageSmoothingEnabled = false; };

  // ---- 場所の名前 ----
  function area(a) { return D.area[a] || ["", "h", 1, 0]; }
  var altar = false;      // ふしちょうのさいだん（62番）の名前は，オーブを 1 つ手に入れるまで出さない
  function known(a) { if (a === 62 && !altar) return false; var s = area(a)[3]; return s === 0 || s === 1 && save.low || s === 2 && save.bonus; }
  var FL = {}; Object.keys(D.maps).forEach(function (k) { var p = k.split("."); (FL[p[0]] = FL[p[0]] || []).push(+p[1]); }); for (var fk in FL) FL[fk].sort(function (x, y) { return x - y; });
  function floors(a) { return FL[a] || []; }
  function floorName(a, f) { var k = area(a), m = D.maps[a + "." + f]; if (!m || k[2] < 2) return ""; var d = m.d; if (k[1] === "w") return d ? "中 " + d + "層" : "外から"; if (k[1] === "d") return d ? "奥へ " + d + "層" : "入口"; if (k[1] === "n" || k[1] === "s" || k[1] === "o") return "その" + (f + 1); return d || f ? "その" + (f + 1) : ""; }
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
  function key(x, y, s, k) { var g = DS.g, c = ["", "", "#c87830", "#48a0f0", "#e84858"][k]; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "rgba(20,12,8,.75)"; g.beginPath(); g.arc(0, 0, 6.6, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = 1.9; g.beginPath(); g.arc(-2.4, 0, 2, 0, 7); g.moveTo(-0.4, 0); g.lineTo(4.4, 0); g.lineTo(4.4, 2.4); g.moveTo(2.2, 0); g.lineTo(2.2, 2); g.stroke(); g.restore(); }
  var KEYS = ["", "", "とうぞくのカギ", "まほうのカギ", "さいごのカギ"];
  function has(c) { return c[3] !== "n"; }
  function isBox(c) { return c[5] === 1 || c[5] === 50; }
  function left(V, m) { return m.tr.filter(function (c) { return has(c) && !G.got(V, c[2]); }).length; }
  function total(m) { return m.tr.filter(has).length; }
  function kindName(c) { return c[5] === 50 ? "宝の マス" : isBox(c) ? "宝箱" : c[5] === 0 ? "足もと" : c[5] === 27 ? "しかけの 奥" : "タンス・つぼなど"; }

  // ---- ちず ----
  var MX = 5, MY = 47, MW = 228, MH = 162, RX = 239, RW = 78;
  function side(title, fn) { B.page(RX, 44, RW, 168, "side", 11); B.serif(title[0], RX + RW / 2, 47.4, 10.5, C.ink, "center", RW - 8); if (title[1]) T(title[1], RX + RW / 2, 60, 9.6, C.red, "center", RW - 8, true); B.rule(RX + 5, 73, RW - 10); fn(RX + 5, 76, RW - 10); }
  function wild(L, x, y, w, h) {
    T("出る まもの", x, y, 8.6, C.sub, "left", w); DS.hit("wild", x, y, w, h); if (!L.length) { T("出ません", x + w / 2, y + 16, 10.5, C.sub, "center", w); return; }
    var n = Math.min(6, L.length), c = n > 4 ? 3 : 2, r = Math.ceil(n / c), cw = w / c, rh = (h - 11) / r; L.slice(0, 6).forEach(function (id, i) { small("m" + id, x + (i % c + 0.5) * cw, y + 11 + ((i / c | 0) + 0.5) * rh, cw - 1, rh - 1, save.seen[id] ? null : { sil: "rgba(60,50,50,.7)" }); });
  }
  function foot(x, w, here, a) {
    var y = 153; if (a >= 0 && floors(a).length > 1) { B.plate("prev", x, y, 22, 17, "◀"); T("ほかの階", x + w / 2, y + 4, 8, C.sub, "center", 23); B.plate("next", x + w - 22, y, 22, 17, "▶"); } else if (a < 0 && save.low) B.plate("other", x, y, w, 17, "もうひとつの 世界", false, 8.8);
    B.plate("hint", x, y + 20, w, 16, hint ? "しるし：出す" : "しるし：かくす", hint, 9.6); if (!here) B.plate("here", x, y + 39, w, 17, "いまの 場所へ", false, 9.6); else B.plate(a >= 0 ? "zoomw" : "zoom", x, y + 39, w, 17, a >= 0 ? "せかいちず" : near ? "ぜんたいを 見る" : "ちかくを 見る", false, 9.6);
  }
  function drawMap(V) {
    var g = DS.g, P = G.pos(V), at = look || { a: P.a, f: P.f }, ms = G.front(V); cover(V, ms);
    if (at.a === -2) { B.page(30, 74, 260, 84, "nomap", 5); B.serif("物語の 場面", 160, 86, 16, C.red, "center", 220); T("お話が すすむのを 見とどけましょう", 160, 114, 12, C.ink, "center", 236); B.plate("zoomw", 112, 134, 96, 18, "せかいちず", false, 10); return; }
    if (at.a < 0) return drawWorld(V, P, ms, P.a === -1 && (at.w === undefined || at.w === P.w), at.w === undefined ? P.w : at.w);
    var here = at.a === P.a && at.f === P.f, m = grid(at.a, at.f); if (!m) { look = null; return; }
    var b = [0, 0, m.w, m.h], im = keep(m.k, function () { return cells(m, 0, 0, m.w, m.h); }), fit = Math.min(MW / b[2], MH / b[3], 16), z = near && here ? Math.max(fit, 10.6667) : fit, vw = MW / z, vh = MH / z, ck = here ? [P.x + 0.5, P.y + 0.5] : [b[2] / 2, b[3] / 2], x0, y0;
    x0 = b[2] <= vw ? -(vw - b[2]) / 2 : Math.max(0, Math.min(b[2] - vw, ck[0] - vw / 2)); y0 = b[3] <= vh ? -(vh - b[3]) / 2 : Math.max(0, Math.min(b[3] - vh, ck[1] - vh / 2)); x0 = Math.round(x0 * z * 3) / z / 3; y0 = Math.round(y0 * z * 3) / z / 3;
    B.frame(MX, MY, MW, MH); var sx = function (x) { return MX + (x + 0.5 - x0) * z; }, sy = function (y) { return MY + (y + 0.5 - y0) * z; }, inn = function (x, y) { return x >= MX - 4 && x <= MX + MW + 4 && y >= MY - 4 && y <= MY + MH + 4; }, big = z >= 8, s = Math.max(0.5, Math.min(1, z / 11)), H = [];
    B.box(MX, MY, MW, MH, function () {
      g.fillStyle = "#100c14"; g.fillRect(MX, MY, MW, MH); if (im) { g.imageSmoothingEnabled = z < 5.3 || Math.abs(z % 5.33333) > 0.01 && z < 10; g.imageSmoothingQuality = "high"; g.drawImage(im, MX - x0 * z, MY - y0 * z, b[2] * z, b[3] * z); g.imageSmoothingEnabled = false; }
      if (G.night(V) && "tvch".indexOf(area(at.a)[1]) >= 0) { g.fillStyle = "rgba(20,10,130,.42)"; g.fillRect(MX, MY, MW, MH); }
      if (hint) {
        m.m.dr.forEach(function (d, i) { var x = sx(d[0]), y = sy(d[1]); if (!inn(x, y)) return; key(x, y, s, d[2]); H.push(["dr:" + i, x, y]); });
        var L = [], done = {}; m.m.st.forEach(function (t) {
          var x = sx(t[0]), y = sy(t[1]); if (!inn(x, y)) return; var d = t[2] < 0 ? "そとへ" : t[2] !== at.a ? known(t[2]) || t[2] === P.a ? area(t[2])[0] : "？？？" : "dwnso".indexOf(area(at.a)[1]) >= 0 ? mark(at.a, t[3]) : ""; if (!d) return; var u = d + Math.round(t[0] / 3) + "," + Math.round(t[1] / 3); if (done[u]) return; done[u] = 1; L.push({ x: x, y: y, s: d, r: z * 0.5, dup: true, z: big ? 9.5 : 8, must: big }); if (t[2] < 0 || known(t[2])) H.push(["go:" + (t[2] < 0 ? -1 : t[2]) + "." + t[3], x, y]);
        }); B.labels(L, MX, MY, MW, MH);
        m.m.tr.forEach(function (c, i) { if (!has(c)) return; var x = sx(c[0]), y = sy(c[1]); if (G.got(V, c[2])) return; if (!inn(x, y)) return; if (c[3] === "i" && c[4] === MEDAL) medal(x, y, s); else if (isBox(c)) chest(x, y, s); else spark(x, y, s); H.push(["tr:" + i, x, y]); });
      }
      if (here) B.hero(sx(P.x), sy(P.y) + z * 0.4, big ? 1 : 0.7, ms[0] && ms[0].spr);
    });
    DS.hit("zoom", MX, MY, MW, MH); H.forEach(function (h) { DS.hit(h[0], h[1] - 9, h[2] - 9, 18, 18); });
    side([area(at.a)[0], floorName(at.a, at.f)], function (x, y, w) {
      var n = left(V, m.m), t = total(m.m); if (!t) T("たからは ありません", x, y, 8.6, C.sub, "left", w); else if (!n) T("たからは ぜんぶ 取った", x, y, 8.6, C.green, "left", w, true); else { T("のこりの たから", x, y, 8.6, C.sub, "left", w - 18); num(n, x + w, y, 1.333, C.red); }
      B.rule(x, y + 12, w); wild(G.mob(here && V.grp < 211 ? V.grp : m.m.z, G.night(V) || "dwn".indexOf(area(at.a)[1]) >= 0), x, y + 15, w, 58); foot(x, w, here, at.a);
    });
  }
  function medal(x, y, s) { var g = DS.g, p = K.pulse(16); K.glint(x, y, (7 + p * 2) * s, "#fff8c0"); g.fillStyle = "#f0b820"; g.strokeStyle = "#704008"; g.lineWidth = 1.1; g.beginPath(); g.arc(x, y, 3.6 * s, 0, 7); g.fill(); g.stroke(); K.star(x, y, 2.3 * s, "#fff6b0", 0); }
  // 階段の行き先の印：A，B，C…（その場所の中の，階の通し番号）
  function mark(a, f) { var i = floors(a).indexOf(f), n = D.maps[a + "." + f]; if (!n) return ""; return n.d === 0 && "dw".indexOf(area(a)[1]) >= 0 ? "入口の階" : "その" + (i + 1); }
  function doors(w) { if (w.doors) return w.doors; var o = []; w.in.forEach(function (e) { for (var i = 0; i < o.length; i++) if (o[i].a === e[2] && Math.abs(o[i].x - e[0]) + Math.abs(o[i].y - e[1]) < 7) return; o.push({ x: e[0], y: e[1], a: e[2], f: e[3] }); }); return (w.doors = o); }
  function flag(x, y) { var g = DS.g, t = Math.sin(DS.tick * 0.2) * 1.6; g.strokeStyle = "#301808"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 17); g.stroke(); g.fillStyle = "#e83828"; g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y - 18); g.quadraticCurveTo(x + 6, y - 20 + t, x + 13, y - 13 + t); g.lineTo(x, y - 8); g.closePath(); g.fill(); g.stroke(); }
  function goal(V, w) { var n = stepNow(V), s = Q[n]; if (!s || !s.p || s.p[0] !== w || (save.open[n] || 0) < 2) return null; var d = doors(D.world[w]).filter(function (p) { return p.a === s.p[1]; }); return d[0] || null; }
  function rides(V, w) { var o = [], s = G.ship(V), b = G.bird(V), on = V.ride; if (s && on !== 2 && inW(s, w)) o.push(["ship", s, "船"]); if (b && on !== 8 && w === 0) o.push(["bird", b, "ふしちょう"]); return o; }
  var wpan = 0, wlim = [1, 1];
  function inW(s, w) { return w === (save.low && G.flag(DS.V, 0x3545, 4) && G.pos(DS.V).w ? 1 : 0); }
  function drawWorld(V, P, ms, here, w) {
    var g = DS.g, m = grid(-1, 0, w), R = D.world[w], n = R.n, on = P.a === -1 && P.w === w, wx = P.wx, wy = P.wy, ds = doors(R).filter(function (p) { return known(p.a); }), z, x0, y0, gl = goal(V, w), tint = w === 0 ? G.time(V)[2] : ""; B.frame(MX, MY, MW, MH); if (!on) { wx = wy = 128; }
    var hits = [], rd = rides(V, w);
    if (near && on) {
      z = 10.6667; var vw = MW / z, vh = MH / z; x0 = wx + 0.5 - vw / 2; y0 = wy + 0.5 - vh / 2; var bx = Math.floor((wx - 4) / 8) * 8 - 12, by = Math.floor((wy - 4) / 8) * 8 - 8, im = keep(m.k + ":" + bx + "," + by, function () { return cells(m, bx, by, 40, 34); });
      B.box(MX, MY, MW, MH, function () {
        if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, MX + (bx - x0) * z, MY + (by - y0) * z, 40 * z, 34 * z); } if (tint) { g.globalCompositeOperation = "multiply"; g.fillStyle = tint; g.fillRect(MX, MY, MW, MH); g.globalCompositeOperation = "source-over"; }
        rd.forEach(function (r) { var x = MX + (r[1][0] + 0.5 - x0) * z, y = MY + (r[1][1] + 0.5 - y0) * z; if (x > MX - 12 && x < MX + MW + 12 && y > MY - 12 && y < MY + MH + 12) K.artc(r[0], x, y, 0.6667); });
        ds.forEach(function (p) { var x = MX + (p.x + 0.5 - x0) * z, y = MY + (p.y + 0.5 - y0) * z; if (x < MX - 10 || x > MX + MW + 10 || y < MY - 10 || y > MY + MH - 6) return; B.sign(area(p.a)[0], Math.max(MX + 32, Math.min(MX + MW - 32, x)), Math.min(MY + MH - 15, y + z * 0.9), 9.5); hits.push(["go:" + p.a + "." + p.f, x, y + 4]); if (gl && gl.a === p.a) flag(x + 4, y); });
        if (gl) { var dx = gl.x - wx, dy = gl.y - wy; if (Math.abs(dx) > vw / 2 - 1 || Math.abs(dy) > vh / 2 - 1) { var a = Math.atan2(dy, dx), r = 62 + K.pulse(16) * 3, ax = MX + MW / 2 + Math.cos(a) * r * 1.4, ay = MY + MH / 2 + Math.sin(a) * r; g.save(); g.translate(ax, ay); g.rotate(a); g.fillStyle = "#e83828"; g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(11, 0); g.lineTo(-5, -7.5); g.lineTo(-1.5, 0); g.lineTo(-5, 7.5); g.closePath(); g.stroke(); g.fill(); g.restore(); } }
        B.hero(MX + (wx + 0.5 - x0) * z, MY + (wy + 1.05 - y0) * z, 1, V.ride === 2 ? "ship" : V.ride === 8 ? "bird" : ms[0] && ms[0].spr);
      });
    } else {
      z = MW / n; var oo = R.o, hh = n * z, oy = Math.max(0, Math.min(hh - MH, (wy - oo + 0.5) * z - MH / 2 + wpan * 40)); oy = Math.round(oy * 3) / 3; var wi = DS.img["world" + w], L = [], sx = function (x) { return MX + (x - oo + 0.5) * z; }, sy = function (y) { return MY - oy + (y - oo + 0.5) * z; };
      B.box(MX, MY, MW, MH, function () {
        if (wi && wi.width) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(wi, MX, MY - oy, hh, hh); g.imageSmoothingEnabled = false; } if (tint) { g.globalCompositeOperation = "multiply"; g.fillStyle = tint; g.fillRect(MX, MY, MW, MH); g.globalCompositeOperation = "source-over"; }
        ds.forEach(function (p) { var x = sx(p.x), y = sy(p.y), k = area(p.a); if (y < MY || y > MY + MH) return; g.fillStyle = "#201008"; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); g.fillStyle = k[1] === "c" ? "#ffe060" : "tv".indexOf(k[1]) >= 0 ? "#fff" : k[1] === "w" ? "#ff9ce8" : k[1] === "h" ? "#a0f0ff" : "#ff9850"; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); L.push({ x: x, y: y, s: k[0], r: 3.4, z: 8.4, must: gl && gl.a === p.a }); hits.push(["go:" + p.a + "." + p.f, x, y]); });
        B.labels(L, MX, MY, MW - 26, MH); rd.forEach(function (r) { K.artc(r[0], sx(r[1][0]), sy(r[1][1]), 0.5); }); if (gl) flag(sx(gl.x), sy(gl.y)); if (on) B.hero(sx(wx), sy(wy), 0.8, V.ride === 2 ? "ship" : V.ride === 8 ? "bird" : ms[0] && ms[0].spr);
      });
    }
    DS.hit(on ? "zoom" : "", MX, MY, MW, MH); if (!(near && on)) { if (oy > 0) B.plate("wup", MX + MW - 25, MY + 3, 22, 17, "▲", false, 9); if (oy < hh - MH - 0.5) B.plate("wdn", MX + MW - 25, MY + MH - 20, 22, 17, "▼", false, 9); wlim = [oy > 0, oy < hh - MH - 0.5]; } hits.forEach(function (h) { DS.hit(h[0], h[1] - 9, h[2] - 9, 18, 18); });
    side([w ? "闇の 国" : "せかいちず", w ? "" : G.time(V)[1]], function (x, y, w0) {
      var best = null, bd = 1e9; ds.forEach(function (p) { var d = Math.abs(p.x - wx) + Math.abs(p.y - wy); if (d < bd) { bd = d; best = p; } }); if (on) { T("いちばん 近い所", x, y, 8, C.sub, "left", w0);
        if (best) { B.serif(area(best.a)[0], x + w0 / 2, y + 10, 10, C.ink, "center", w0); var dx = Math.round(best.x - wx), dy = Math.round(best.y - wy), t = []; if (dy) t.push((dy < 0 ? "北" : "南") + Math.abs(dy)); if (dx) t.push((dx < 0 ? "西" : "東") + Math.abs(dx)); T(t.length ? t.join("　") : "すぐ ここ", x + w0 / 2, y + 22, 10, C.red, "center", w0, true); } }
      else { T("名前に さわると", x, y + 2, 9, C.sub, "left", w0); T("その 地図を 出します", x, y + 14, 9, C.sub, "left", w0); } B.rule(x, y + 35, w0); wild(on ? G.mob(G.zone(w, Math.round(wx), Math.round(wy), V.ride), G.night(V) || w === 1) : [], x, y + 38, w0, 38); foot(x, w0, here, -1);
    });
  }
  function cover(V, ms) { B.cover(); B.strip(ms, tab === 2 ? who : undefined); if (ms.length < 3) spare(V, ms); }
  // 仲間が少ないとき：帯のあいた所に，ゴールドと時刻
  function spare(V, ms) {
    var n = ms.length, w = n === 1 ? 100 : 50, L = n === 1 ? [[4], [216]] : [[4], [266]]; L.forEach(function (p, i) { K.card(p[0], 4, w, 34, { kind: "paper", key: "so" + C.key + w, seed: 9 + i, r: 4, c: C.paper, c2: C.paper2, stain: C.stain }); });
    T("ゴールド", L[0][0] + 5, 7.4, 9, C.sub, "left", w - 10); num(G.gold(V), L[0][0] + w - 5, 20, n === 1 ? 1.667 : 1, "#8a6000"); T("ちいさなメダル", L[1][0] + 5, 7.4, 9, C.sub, "left", w - 10); num(stock(V)[MEDAL] ? stock(V)[MEDAL].n : 0, L[1][0] + w - 5, 20, n === 1 ? 1.667 : 1, "#8a6000");
  }

  // ---- つぎは（道しるべ） ----
  var view = null, sealT = 0;
  function facts(V) {
    var O = stock(V), al = G.altar(V); return { flag: function (a, m) { return G.flag(V, a, m); }, cnt: Math.max(G.cnt(V), G.flag(V, 0x3540, 0x40) ? 2 : 0), it: function (i) { return !!O[i]; }, low: !!save.low, orb: function (k) { return !!O[G.ORB[k][0]] || !!al[k + 1] || G.flag(V, 0x353E, 8); } };
  }
  function stepNow(V) { var F = facts(V), hi = -1, i; for (i = 0; i < Q.length; i++) if (!Q[i].g && Q[i].ok(F)) hi = i; for (i = hi + 1; i < Q.length - 1; i++) if (!Q[i].ok(F)) return i; return Q.length - 1; }
  function drawGuide(V) {
    var g = DS.g, F = facts(V), now = stepNow(V), n = view === null ? now : view, s = Q[n], op = save.open[n] || 0, i, ok = s.ok(F), free = s.g && (Q[now].g || n < now), hide = n > now && !free && n > now + 1 || n > now && s.x && !save.low; cover(V, G.front(V)); B.page(3, 44, 314, 168, "gd", 41);
    B.plate("gprev", 9, 48, 24, 20, "◀"); B.plate("gnext", 287, 48, 24, 20, "▶"); T(n === now ? "いま めざす所" : hide ? "まだ 先の 道" : n < now ? "すぎた 道" : ok ? "おわった 道" : free ? "いま 行ける 道（順番は 自由）" : "まだ 先の 道", 160, 46.6, 9, n === now ? C.red : C.sub, "center", 200, true); B.serif(hide ? "‥‥‥" : s.n, 160, 57, 16, C.ink, "center", 236); B.rule(9, 77, 302);
    if (hide) { K.sticker("c8", 160, 122, 2.6667, { edge: 1.4, color: "#fff", flat: true }); T("ここから先は，その時が 来てからの お楽しみ", 160, 162, 12, C.ink, "center", 280, true); if (view !== null) B.plate("gnow", 110, 184, 100, 20, "いまへ もどる"); return; }
    var y = 81, hs = [31, 31, 44], NM = ["ヒント 1", "ヒント 2", "ヒント 3"], TT = ["そっと ひとこと", "行き先を 知る", "くわしく 知る"];
    for (i = 0; i < 3; i++) {
      var h = hs[i], o = i < op; if (o) { K.well(9, y, 302, h, C.well, 5); K.tag(NM[i], 13, y + 3, { z: 8.4, w: 42, bg: C.btn, c: C.btnInk }); para(s.h[i], 61, y + (i < 2 ? 4 : 3.4), 247, 11, C.ink, 13, i < 2 ? 2 : 3); } else { var nx = i === op; K.btn(nx ? "open" : "", 9, y, 302, h, "", false, { c: nx ? C.btn : "#b8ac98", c2: nx ? C.btn2 : "#968a78", line: nx ? C.btnLine : "#7c705e", ink: C.btnInk }); T(NM[i] + "：" + TT[i], 160, y + h / 2 - 7, 12.5, nx ? C.btnInk : "#5c5244", "center", 280, true); if (nx) K.glint(290, y + h / 2, 5 + K.pulse(20) * 2, "#fff8c0"); } y += h + 3;
    }
    if (s.lv) { T("レベルの めやす", 12, 198, 9, C.sub, "left", 62); num(s.lv, 99, 196, 1.333, C.red); }
    if (s.s && op >= 1) { var so = save.open["s" + n]; B.plate("seal", 206, 194, 105, 16, so ? "ひみつを 読む" : sealT > 0 ? "ほんとうに 開く？" : "物語の ひみつ（封）", sealT > 0, 9.4); } if (view !== null && view !== now) B.plate("gnow", 104, 194, 96, 16, "いまへ もどる", false, 9.4); else if (op >= 2 && s.p) B.plate("gmap", 104, 194, 96, 16, "地図の 旗を 見る", false, 9.4); if (sealT > 0) sealT--;
    if (sel === "secret" && s.s) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(0, 42, W, 172); B.page(24, 62, 272, 124, "sc", 17); B.serif("物語の ひみつ", 160, 68, 14, C.red, "center", 240); para(s.s, 36, 90, 248, 12, C.ink, 15.4, 6); DS.hit("dclose", 0, 42, W, 172); }
  }

  // ---- なかま ----
  function people(V) { return sub === 3 ? G.tavern(V) : G.party(V); }
  function drawParty(V) {
    var g = DS.g, all = people(V), m; if (who >= all.length) who = 0; m = all[who]; B.cover(); B.strip(G.front(V), sub === 3 ? undefined : who); if (G.cnt(V) < 3) spare(V, G.front(V));
    B.page(3, 44, 82, 168, "pl", 5); T(sub === 3 ? "酒場で 待つ人" : "一行", 8, 46.4, 8.6, C.sub, "left", 70); var rh = all.length > 5 ? 130 / Math.min(all.length, 12) : 25;
    all.slice(0, 12).forEach(function (p, i) { var y = 57 + i * rh, on = i === who; if (on) { K.rr(g, 6, y, 76, rh - 1, 4); g.fillStyle = "rgba(255,220,90,.75)"; g.fill(); } small(p.spr, 15, y + rh / 2, 16, rh - 0.5, p.alive ? null : { sil: "#8a7a70" }); T(DS.tr(p.nm), 25, y + rh / 2 - 5.4, 10, C.ink, "left", 36, on); num(p.lv, 80, y + rh / 2 - 4, 1, C.red); DS.hit("who:" + i, 4, y, 80, rh); });
    B.plate(sub === 3 ? "sub:0" : "sub:3", 7, 192, 74, 17, sub === 3 ? "一行へ もどる" : "酒場の 仲間", sub === 3, 9.2); B.page(88, 44, 229, 168, "pr", 12);
    if (!m) { T("酒場には だれも いません", 202, 120, 12, C.sub, "center", 210, true); return; } var z = K.size(m.spr), v = sub === 3 ? psub : sub; K.sticker(m.spr, 106, 64, Math.min(1.3333, 34 / z[1]), { edge: 1.4, color: "#fff", flat: true }); B.serif(DS.tr(m.nm), 124, 47, 15, C.ink, "left", 74); T(DS.tr(D.cls[m.job]) + "　" + DS.tr(D.nature[m.nat] || ""), 124, 65, 9.4, C.sub, "left", 96); T("レベル", 220, 50, 8.5, C.sub, "left", 26); num(m.lv, 282, 46.6, 2, C.red); if (!m.alive) T("しに", 311, 50, 10, C.red, "right", 26, true);
    ["つよさ", "じゅもん", "転職"].forEach(function (t, i) { B.plate("ps:" + i, 222 + i * 30.4, 64, 29, 15, t, v === i, 8.6); }); B.rule(93, 82, 219); [drawStat, drawLearn, drawJob][v](V, m);
  }
  var psub = 0;
  function drawStat(V, m) {
    [["HP", m.hp, m.mhp, B.hpGauge, C.green], ["MP", m.mp, m.mmp, B.mpGauge, C.blue]].forEach(function (r, i) { var x = 94 + i * 110; T(r[0], x, 85, 9.5, C.sub, "left", 16, true); r[3](x + 16, 86.4, 32, 8, r[1], r[2]); num(r[1] + "/" + r[2], x + 105, 86.2, 1, r[4]); });
    T("こうげき", 94, 98, 9.4, C.ink, "left", 36, true); num(m.atk, 166, 98, 1.333, C.red); T("しゅび", 172, 98, 9.4, C.ink, "left", 30, true); num(m.df, 236, 98, 1.333, C.red); var nx = m.next > m.exp ? m.next - m.exp : -1; T("つぎまで", 242, 98, 9.4, C.sub, "left", 30); num(nx < 0 ? "‥" : nx, 311, 98.6, nx > 999 ? 1 : 1.333, "#8a6000"); B.rule(93, 111, 219);
    // 性格ごとの育ち方：まん中が 100%．右へ のびるほど 育ちやすい
    var g = DS.g, gr = D.grow[m.nat] || [100, 100, 100, 100, 100]; T("性格の 育ち方（100が ふつう）", 94, 112.4, 8.4, C.sub, "left", 130);
    [["ちから", m.str], ["すばやさ", m.agi], ["たいりょく", m.vit], ["かしこさ", m.wis], ["うんのよさ", m.luk]].forEach(function (r, i) { var x = 94 + i * 44, p = gr[i], c = p > 104 ? "#d84020" : p < 96 ? "#4878b0" : "#8c8060"; T(r[0], x, 123, 8.4, C.ink, "left", 40); num(r[1], x + 24, 133, 1, C.ink); num(p + "", x + 40, 145, 1, c); g.fillStyle = "rgba(80,60,30,.2)"; g.fillRect(x, 142, 40, 1.6); g.fillStyle = c; var bw = Math.max(-20, Math.min(20, (p - 100) / 80 * 20)); g.fillRect(x + 20 + Math.min(0, bw), 141, Math.abs(bw) || 0.8, 3.4); });
    B.rule(93, 155, 219); var it = m.items, rh = Math.min(13, 54 / Math.max(1, Math.ceil(it.length / 2))); if (!it.length) T("なにも 持っていない", 96, 162, 11, C.sub, "left", 150);
    it.forEach(function (t, i) { var x = 94 + (i & 1) * 110, y = 156.6 + (i >> 1) * rh, zz = Math.min(10, rh - 0.4); if (t[1]) { K.rr(g, x - 0.5, y + 0.6, 9.4, Math.min(10, rh - 0.6), 2); g.fillStyle = C.red; g.fill(); K.num("E", x + 0.6, y + (rh < 10 ? 0.8 : 1.6), 1, "#fff"); } T(D.items[t[0]], x + 11, y, zz, C.ink, "left", 95, t[1]); });
  }
  function actName(s) { return s === 62 ? "もっと思い出す" : s === 63 ? "ふかく思い出す" : s === 61 ? "思い出す" : D.sp[s] || "？"; }
  function tick(x, y) { var g = DS.g; g.strokeStyle = C.green; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x + 2.4, y + 7); g.lineTo(x + 6.6, y + 0.6); g.stroke(); }
  function rowsOf(m) { var L = D.learn[m.job], r = L.map(function (e) { return [e[0], e[1], m.know.indexOf(e[1]) >= 0]; }); return r.sort(function (a, b) { return a[0] - b[0]; }); }
  function drawLearn(V, m) {
    var rows = rowsOf(m), old = m.know.filter(function (s) { return !D.learn[m.job].some(function (e) { return e[1] === s; }); }); if (!rows.length && !old.length) { T("この 職業は 呪文を おぼえません", 202, 130, 11.4, C.sub, "center", 210, true); return; }
    var next = rows.filter(function (r) { return !r[2]; })[0]; if (next) { T("つぎは", 94, 85, 9.4, C.sub, "left", 30); B.serif(actName(next[1]), 124, 83.4, 13, C.blue, "left", 92); T("レベル" + next[0] + " ごろ", 216, 85, 10.2, C.red, "left", 58, true); if (next[0] > m.lv) T("あと" + (next[0] - m.lv), 310, 85, 10.4, C.ink, "right", 30, true); else T("もうすぐ", 310, 85, 10.4, C.ink, "right", 30, true); } else T(rows.length ? "この 職業の 呪文は ぜんぶ おぼえました！" : "前の 職業で おぼえた 呪文", 202, 85, 11, C.green, "center", 210, true); B.rule(93, 99, 219);
    old.forEach(function (s) { rows.push([0, s, true]); }); var n = rows.length, cols = n > 48 ? 5 : n > 33 ? 4 : n > 14 ? 3 : 2, rn = Math.ceil(n / cols), rh = Math.min(15, 108 / rn), cw = 219 / cols; rows.forEach(function (r, i) { var x = 94 + (i / rn | 0) * cw, y = 102 + (i % rn) * rh, ok = r[2], nar = cols > 3; if (!r[0]) T("前", x + 12, y, Math.min(8.6, rh - 1), C.sub, "right", 12); else if (nar) T(r[0], x + 10, y, Math.min(8.4, rh - 1), ok ? C.sub : C.red, "right", 10); else num(r[0], x + 13, y + 1, 1, ok ? C.sub : C.red); if (ok && !nar) tick(x + 16, y + 1); T(actName(r[1]), x + (nar ? 11.5 : 25), y, Math.min(10.8, rh - 0.6), ok ? C.sub : C.ink, "left", cw - (nar ? 12 : 28), !ok); });
  }
  // 転職の助け：今の職業の覚え残しと，転職すると新しく覚えられる呪文の数
  function drawJob(V, m) {
    var g = DS.g, rows = rowsOf(m).filter(function (r) { return !r[2]; }); if (m.hero) { B.serif("ゆうしゃは 転職できません", 202, 100, 14, C.red, "center", 210); T("ほかの 仲間を えらんで ください", 202, 124, 11, C.sub, "center", 210); return; }
    if (m.lv >= 20) T("転職できる！", 94, 84.6, 11, C.green, "left", 88, true); else T("レベル20から．あと " + (20 - m.lv), 94, 84.6, 10.4, C.ink, "left", 90, true); T("レベル1から．強さは 半分，呪文は 残る", 311, 85.4, 8.6, C.sub, "right", 124); B.rule(93, 98, 219);
    T("いまの 職業の 覚え残し", 94, 99.6, 8.6, C.sub, "left", 90); num(rows.length, 200, 100, 1, rows.length ? C.red : C.green); var last = rows[rows.length - 1]; if (rows.length) T("ぜんぶ 覚えるのは レベル" + last[0], 311, 99.6, 9, C.red, "right", 106, true); else if (D.learn[m.job].length) T("いまが 転職の 好機！", 311, 99.6, 9, C.green, "right", 106, true);
    if (rows.length) T(rows.slice(0, 5).map(function (r) { return DS.tr(actName(r[1])) + r[0]; }).join("　") + (rows.length > 5 ? " ‥" : ""), 94, 110, 9.6, C.ink, "left", 217); else T(D.learn[m.job].length ? "のこさず 覚えた" : "呪文の ない 職業", 94, 110, 9.6, C.sub, "left", 200); B.rule(93, 122, 219);
    T("転職すると 新しく 覚えられる 呪文・特技", 94, 123.2, 8.4, C.sub, "left", 216); var book = stock(V)[136] || m.job === 5;
    [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (j, i) { var x = 93 + (i % 4) * 55.4, y = 134 + (i >> 2) * 38, me = j === m.job, L = D.learn[j].filter(function (e) { return m.know.indexOf(e[1]) < 0; }), sp = "c" + (m.fem * 100 + j), no = me || j === 7 && !book; K.well(x, y, 53.4, 36, me ? "#ffe9a8" : C.well, 4); small(sp, x + 10, y + 13, 16, 24, no && !me ? { sil: "rgba(80,70,70,.55)" } : null); T(D.cls[j], x + 20, y + 2, 8.6, C.ink, "left", 32, true); if (me) T("いま", x + 21, y + 14, 9.4, C.red, "left", 30, true); else if (j === 7 && !book) T("さとりのしょ", x + 20, y + 13, 7.6, C.sub, "left", 32); else if (L.length) { num("+" + L.length, x + 50, y + 13, 1.333, C.blue); } else T("なし", x + 50, y + 14, 9, C.sub, "right", 28); if (!me && L.length) { var n1 = DS.tr(actName(L[0][1])), n2 = L.length > 1 ? DS.tr(actName(L[1][1])) : ""; T(n2 && (n1 + n2).length < 7 ? n1 + "・" + n2 : n1 + (n2 ? " ほか" : ""), x + 3, y + 25.4, 8.4, C.sub, "left", 48); } });
  }

  // ---- 呪文の効き方（$C20000 の 2 ビットずつ．0＝かならず，1＝4回に3回，2＝10回に3回，3＝効かない） ----
  var EL = [["熱", "#e04820", "メラ・ギラ・イオ"], ["氷", "#3088e0", "ヒャド"], ["風", "#28a060", "バギ"], ["雷", "#8848d0", "デイン"], ["死", "#404048", "ザキ"], ["光", "#d8a828", "ニフラム"], ["眠", "#6070c8", "ラリホー"], ["封", "#707070", "マホトーン"], ["幻", "#c060a0", "マヌーサ"], ["弱", "#a86038", "ルカニ"], ["乱", "#d05070", "メダパニ"], ["吸", "#508098", "マホトラ"], ["飛", "#609848", "バシルーラ"]];
  function chip(i, x, y, r, v) { var g = DS.g, e = EL[i]; g.globalAlpha = v === 3 ? 0.4 : v === 2 ? 0.62 : 1; g.fillStyle = v === 3 ? "#8c8c8c" : e[1]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (v === 0) { g.strokeStyle = "#ffe060"; g.lineWidth = 1.8; g.stroke(); } T(e[0], x, y - r * 0.72, r * 1.35, "#fff", "center", r * 2, true); g.globalAlpha = 1; if (v === 3) { g.strokeStyle = "#c02818"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - r * 0.8, y - r * 0.8); g.lineTo(x + r * 0.8, y + r * 0.8); g.stroke(); } }
  function res(id, i) { return +D.mons[id][9].charAt(i); }
  var DROP = [1, 8, 16, 32, 64, 128, 256, 1024];

  // ---- まもの ----
  function outside(a) { for (var w = 0; w < 2; w++) { var d = doors(D.world[w]).filter(function (p) { return p.a === a; })[0]; if (d) return [w, d.x, d.y]; } return null; }
  function here(V) { var P = G.pos(V); if (P.a === -2) return []; return P.a < 0 ? G.mob(G.zone(P.w, Math.round(P.wx), Math.round(P.wy), V.ride), true) : G.mob(V.grp < 211 ? V.grp : 0, true); }
  function drawMons(V) {
    cover(V, G.front(V)); if (msub === 1) { B.bestiary({ n: BOOK.length, page: page, sel: Math.max(0, BOOK.indexOf(bsel)), title: "まもの図鑑", name: function (i) { return D.mons[BOOK[i]][0]; }, spr: function (i) { return "m" + BOOK[i]; }, seen: function (i) { return save.seen[BOOK[i]] || 0; }, kills: function (i) { return save.kills[BOOK[i]] || 0; }, rows: function () { return []; } }); var bs = Math.max(0, BOOK.indexOf(bsel)); if (save.seen[BOOK[bs]]) { var bm = D.mons[BOOK[bs]]; [["HP", bm[1]], ["こうげき", bm[2]], ["しゅび", bm[3]], ["けいけん", bm[5]]].forEach(function (r, i) { var x = 166 + i * 42; T(r[0], x, 187, 8.4, C.sub, "center", 38); K.num(r[1], x, 197, r[1] > 999 ? 1 : 1.333, C.ink, { al: "center" }); }); } }
    else {
      B.page(3, 44, 314, 168, "wd", 21); var P = G.pos(V), L = here(V), far = false, z = P.a < 0 ? G.zone(P.w, Math.round(P.wx), Math.round(P.wy), V.ride) : V.grp; if (!L.length && P.a >= 0) { var o = outside(P.a); if (o) { z = G.zone(o[0], Math.round(o[1]), Math.round(o[2]), 0); L = G.mob(z, true); far = L.length > 0; } }
      var n = L.length, cols = n > 8 ? 5 : n > 6 ? 4 : 3, cw = 306 / cols, rh = 62, no = D.zone[z] ? D.zone[z][1] : []; B.serif(far ? "ここは 安全．外に 出る まもの" : n ? "このあたりの まもの" : "ここには まものは 出ません", 10, 47.6, 13, C.red, "left", 230); if (n) T("さわると くわしく", 311, 50, 9, C.sub, "right", 70);
      if (!n) { K.sticker("m1", 160, 122, 2, { edge: 1.4, color: "#fff", flat: true }); T("ゆっくり 休めます", 160, 156, 12, C.sub, "center", 200); }
      L.slice(0, 10).forEach(function (id, i) { var x = 7 + (i % cols) * cw, y = 65 + (i / cols | 0) * (rh + 2), m = D.mons[id], sp = "m" + id, zz = K.size(sp), s = Math.min((cw - 8) / zz[0], 31 / zz[1], 1.333); if (s > 1) s = Math.floor(s * 3) / 3; K.well(x, y, cw - 3, rh, C.well, 5); K.artb(sp, x + (cw - 3) / 2, y + 43, s); T(m[0], x + (cw - 3) / 2, y + 46.6, 9.6, C.ink, "center", cw - 8, true); T("HP", x + 3, y + 2.6, 7.4, C.sub, "left", 10); K.num(m[1], x + 13, y + 3, 1, C.ink); if (no.indexOf(id) >= 0) K.tag("夜", x + cw - 19, y + 2, { z: 7.4, w: 13, bg: "#28306c", c: "#ffe89a" }); DS.hit("mon!" + id, x, y, cw - 3, rh); });
    }
    if (sel === null) ["ここ", "図鑑"].forEach(function (t, i) { B.plate("ms:" + i, 7 + i * 44, 196, 42, 14.5, t, msub === i, 9.4); }); if (typeof sel === "number") detail(V, sel);
  }
  var BOOK = [], bsel = 0; D.mons.forEach(function (m, i) { if (m) BOOK.push(i); }); bsel = BOOK[0]; B.PER = 10;
  var homes = {};
  function where(id) {
    if (homes[id]) return homes[id]; var o = [], add = function (t) { if (o.indexOf(t) < 0) o.push(t); }, inz = function (z) { return G.mob(z, true).indexOf(id) >= 0; }; Object.keys(D.maps).forEach(function (k) { var a = +k.split(".")[0]; if (inz(D.maps[k].z)) o.indexOf(a) < 0 && o.push(a); }); o = o.filter(function (a) { return typeof a === "string" || known(a); }).map(function (a) { return area(a)[0]; });
    [0, 1].forEach(function (w) { if (w && !save.low) return; for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { var zz = D.wz[w * 16 + y][x]; if (!zz || !inz(zz)) continue; var b = null, bd = 30; doors(D.world[w]).forEach(function (p) { var d = Math.abs(p.x - x * 16 - 8) + Math.abs(p.y - y * 16 - 8); if (d < bd && "tvc".indexOf(area(p.a)[1]) >= 0) { bd = d; b = p; } }); if (b) add(area(b.a)[0] + "の近く"); } }); for (var r = 64; r < 80; r++) if (D.wz[r] && D.wz[r].some(function (z) { return z && inz(z); })) { add("海の上"); break; } return (homes[id] = o);
  }
  function detail(V, id) {
    var g = DS.g, m = D.mons[id], sp = "m" + id, z = K.size(sp), s = Math.min(2.6667, 88 / z[0], 72 / z[1]), i; s = s >= 1 ? Math.floor(s * 3) / 3 : s; g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 42, W, 172); B.page(6, 45, 308, 166, "dt", 33); K.well(12, 51, 96, 78, C.well, 6); K.sticker(sp, 60, 90, s, { edge: 1.4, color: "#fffdf4", flat: true }); B.serif(m[0], 114, 49, 16, C.ink, "left", 192);
    [["HP", m[1]], ["こうげき", m[2]], ["しゅび", m[3] > 900 ? "とても かたい" : m[3]], ["けいけん", m[5]], ["ゴールド", m[6]], ["すばやさ", m[4]]].forEach(function (t, i) { var x = 114 + (i % 3) * 66, y = 69 + (i / 3 | 0) * 14; T(t[0], x, y, 8.6, C.sub, "left", typeof t[1] === "string" ? 22 : 27); if (typeof t[1] === "string") T(t[1], x + 24, y - 0.6, 9.6, C.blue, "left", 39, true); else num(t[1], x + 61, y, t[1] > 9999 ? 1 : 1.333, C.ink); }); B.rule(114, 98, 194);
    T("金の ふち＝かならず 効く　うすい＝たまに　斜線＝効かない", 114, 100, 8, C.sub, "left", 194); for (i = 0; i < 4; i++) { chip(i, 130 + i * 50, 118, 8.4, res(id, i)); T(EL[i][2], 130 + i * 50, 127.6, 7.6, C.ink, "center", 48); } for (i = 4; i < 13; i++) { var ex = 20 + (i - 4) % 5 * 60, ey = 142 + ((i - 4) / 5 | 0) * 12.4; chip(i, ex, ey, 5.4, res(id, i)); T(EL[i][2], ex + 7.4, ey - 5, 9, C.ink, "left", 46); }
    B.rule(12, 162, 296); T("使う 呪文", 12, 164, 8.6, C.sub, "left", 34); T(m[10].map(function (a) { return DS.tr(a); }).slice(0, 5).join("・") || "なし", 50, 163, 10, C.ink, "left", 144); var L = where(id); T("出る所", 12, 176, 8.6, C.sub, "left", 34); if (!L.length) T("きまった 時だけ", 50, 175.4, 10, C.ink, "left", 144); L.slice(0, 4).forEach(function (t, i) { T(i === 3 && L.length > 4 ? "ほか" : t, 50 + (i & 1) * 74, 175.4 + (i >> 1) * 11.6, 9.4, C.ink, "left", 72); });
    T("おとす物", 200, 164, 8.6, C.sub, "left", 34); if (m[7]) { T(D.items[m[7]], 236, 163, 10, C.blue, "left", 72, true); T("1/" + DROP[m[8]], 308, 175, 9, C.sub, "right", 60); } else T("なし", 236, 163, 10, C.ink, "left", 70); T("出会った " + (save.seen[id] || 0) + "　たおした " + (save.kills[id] || 0), 308, 187, 9, C.ink, "right", 106); T("さわると とじます", 12, 200, 8.6, C.sub, "left", 90); DS.hit("dclose", 0, 42, W, 172);
  }

  // ---- たから ----
  var CAT = [["道具", function (i) { return i >= 165 && i < 200 && !KEY[i] || i === 208 || i > 211; }], ["ぶき", function (i) { return D.ity[i] === 1 && i < 61; }], ["よろいなど", function (i) { return i >= 61 && i < 165; }], ["だいじな 物", function (i) { return KEY[i]; }]], KEY = {};
  [166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 190, 192, 193, 194, 195, 196, 197, 199, 200, 201, 202, 203, 204, 205, 206, 207, 209, 210, 211].forEach(function (i) { KEY[i] = 1; });
  function stock(V) { var o = {}, i; G.party(V).forEach(function (m) { m.items.forEach(function (t) { var e = o[t[0]] = o[t[0]] || { n: 0, w: [] }; e.n++; var f = e.w.filter(function (x) { return x[0].k === m.k; })[0]; if (f) { f[1]++; f[2] = f[2] || t[1]; } else e.w.push([m, 1, t[1]]); }); }); if (V.bag) for (i = 0; i < 256; i++) { var t = V.bag[i], n = V.bag[256 + i]; if (t && n && n < 100 && t < 229) { var e = o[t] = o[t] || { n: 0, w: [] }; e.n += n; e.bag = n; } } return o; }
  var SUBS = ["手帳", "メダル", "オーブ", "もちもの"];
  function drawBox(V) { cover(V, G.front(V)); B.page(3, 44, 314, 168, "tr" + tsub, 27); [drawTreasure, drawMedal, drawOrb, drawItems][tsub](V); if (item === null) SUBS.forEach(function (s, i) { B.plate("ts:" + i, 8 + i * 52, 194, 50, 16, s, tsub === i, 9.6); }); }
  // 手帳に並べる場所の順（物語で訪れる順に，手で並べた物．数は場所の番号）
  var ORDER = [33, 12, 77, 63, 65, 34, 57, 86, 24, 80, 15, 25, 66, 16, 46, 36, 85, 13, 44, 43, 67, 17, 69, 87, 39, 78, 56, 64, 27, 35, 18, 71, 26, 28, 70, 90, 23, 30, 79, 14, 29, 49, 50, 51].concat([40, 72, 31, 58, 83, 61, 45, 88, 68, 48, 59, 60, 62, 38, 37, 84, 47, 41, 52, 53, 32, 89, 81, 75, 73, 21, 19, 54, 20, 74, 55, 42, 10, 82]);
  function tally(V, f) { var R = [], all = 0, got = 0; ORDER.forEach(function (a) { if (!D.area[a] || !known(a)) return; var t = 0, n = 0, f0 = -1; floors(a).forEach(function (k) { var L = D.maps[a + "." + k].tr.filter(f), r = L.filter(function (c) { return !G.got(V, c[2]); }).length; t += L.length; n += r; if (r && f0 < 0) f0 = k; }); if (t) { R.push([a, f0 < 0 ? 0 : f0, n, t]); all += t; got += t - n; } }); return { R: R, all: all, got: got }; }
  function pages(R, per) { tpages = Math.max(1, Math.ceil(R.length / per)); tpage = Math.min(tpage, tpages - 1); if (tpages > 1) { B.plate("tprev", 258, 46, 24, 16, "◀"); B.plate("tnext", 288, 46, 24, 16, "▶"); } return R.slice(tpage * per, tpage * per + per); }
  function drawTreasure(V) {
    var Z = tally(V, has); B.serif("たからの 手帳", 10, 47.5, 13, C.red, "left", 100); T("見つけた", 118, 50, 9.5, C.sub, "left", 38); num(Z.got + "/" + Z.all, 214, 49, 1.333, C.ink);
    pages(Z.R, 18).forEach(function (r, i) { var x = 8 + (i / 9 | 0) * 154, y = 65 + (i % 9) * 14.2; B.rule(x, y + 13, 148); T(area(r[0])[0], x + 2, y + 1, 10.6, r[2] ? C.ink : C.sub, "left", 82, !!r[2]); var dn = Math.min(7, r[3]), dg = Math.round((r[3] - r[2]) / r[3] * dn); for (var k = 0; k < dn; k++) { DS.g.fillStyle = k < dg ? "rgba(90,80,60,.25)" : "#e89820"; DS.g.beginPath(); DS.g.arc(x + 90 + k * 5.4, y + 7, 2.1, 0, 7); DS.g.fill(); } if (r[2]) num(r[2], x + 146, y + 2, 1, C.red); else T("○", x + 146, y + 1, 10, C.green, "right", 12, true); DS.hit("go:" + r[0] + "." + r[1], x, y, 150, 14); }); T("さわると 地図へ", 312, 197, 9, C.sub, "right", 90);
  }
  function drawMedal(V) {
    var Z = tally(V, function (c) { return c[3] === "i" && c[4] === MEDAL; }), R = Z.R.filter(function (r) { return r[2]; }), O = stock(V); B.serif("メダルの 取り忘れ", 10, 47.5, 13, C.red, "left", 104); T("拾った", 118, 50, 9.5, C.sub, "left", 28); num(Z.got + "/" + Z.all, 192, 49, 1.333, C.ink); T("手持ち", 198, 50, 9.5, C.sub, "left", 28); num(O[MEDAL] ? O[MEDAL].n : 0, 250, 49, 1.333, "#8a6000");
    if (!R.length) { medal(160, 110, 4); T("知っている 場所の メダルは ぜんぶ 拾いました！", 160, 140, 12, C.green, "center", 280, true); return; }
    pages(R, 16).forEach(function (r, i) { var x = 8 + (i / 8 | 0) * 154, y = 66 + (i % 8) * 15.8; B.rule(x, y + 14.6, 148); T(area(r[0])[0], x + 2, y + 1.4, 11, C.ink, "left", 86, true); for (var k = 0; k < Math.min(6, r[2]); k++) medal(x + 96 + k * 9, y + 7, 0.9); DS.hit("go:" + r[0] + "." + r[1], x, y, 150, 15.5); }); T("さわると 地図へ", 312, 197, 9, C.sub, "right", 90);
  }
  var OH = ["人の いなくなった 村の 牢屋．夜に 行く", "ひとりで 入る どうくつの 奥", "海の 荒くれたちの 家の 地下", "生けにえを もとめる 大蛇と 戦う", "商人が 育てた 町の 屋敷", "火の山の 奥の ほこらの 人"];
  function drawOrb(V) {
    var g = DS.g, O = stock(V), al = G.altar(V), up = G.flag(V, 0x353E, 8), n = 0; B.serif("6つの オーブ", 10, 47.5, 13, C.red, "left", 120); G.ORB.forEach(function (o, i) {
      var x = 56 + (i % 3) * 104, y = 92 + (i / 3 | 0) * 66, put = al[i + 1] || up, own = !!O[o[0]], on = put || own; if (on) n++; K.well(x - 48, y - 27, 96, 62, C.well, 6); g.save(); g.globalAlpha = on ? 1 : 0.25; g.fillStyle = K.rad(g, x - 5, y - 6, 1, 17, ["#fff", on ? o[2] : "#98948c", on ? "#101020" : "#605c54"]); g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.restore(); if (on) K.glint(x - 5, y - 6, 4 + K.pulse(22 + i) * 3, "#fff");
      T(o[1], x, y + 16, 9.6, C.ink, "center", 90, on); T(put ? "祭壇に のせた" : own ? "持っている" : "さわると ヒント", x, y + 26, 7.8, on ? C.green : C.sub, "center", 90); DS.hit("orb:" + i, x - 48, y - 27, 96, 62);
    }); num(n + "/6", 160, 49, 1.333, C.ink); T(up ? "ふしちょうが よみがえった！" : n === 6 ? "南の 果ての 祭壇へ！" : "", 311, 50, 10, C.green, "right", 130, true);
  }
  function drawItems(V) {
    var g = DS.g, O = stock(V), L = Object.keys(O).map(Number).filter(function (i) { return CAT[cat][1](i); }).sort(function (a, b) { return a - b; }), per = 14, pn = Math.max(1, Math.ceil(L.length / per)); ipage = Math.min(ipage, pn - 1);
    CAT.forEach(function (c, i) { B.plate("cat:" + i, 8 + i * 57, 47, 55, 17, c[0], cat === i, 10); }); T("ゴールド", 240, 50, 8.6, C.sub, "left", 28); num(G.gold(V), 311, 49.6, 1, "#8a6000"); B.rule(8, 67, 304); if (!L.length) T("この なかまの 物は 持っていません", 160, 118, 12, C.sub, "center", 280, true);
    L.slice(ipage * per, ipage * per + per).forEach(function (id, i) { var x = 8 + (i % 2) * 154, y = 70 + (i >> 1) * 17.4, e = O[id]; B.rule(x, y + 16, 148); T(D.items[id], x + 2, y + 2, 11.4, C.ink, "left", 75, true); if (e.n > 1) K.num("×" + e.n, x + 79, y + 3.4, 1, C.red); var hx = x + 146, w = e.w.slice(0, e.bag ? 1 : 3); if (e.bag) { T("ふくろ", hx, y + 3.4, 8.6, C.blue, "right", 26); hx -= 28; } w.forEach(function (p) { small(p[0].spr, hx - 7, y + 8, 14, 15); if (p[2]) { g.fillStyle = C.red; g.beginPath(); g.arc(hx - 1.6, y + 13, 2.6, 0, 7); g.fill(); } hx -= 15; }); DS.hit("item:" + id, x, y, 150, 17); });
    if (pn > 1 && item === null) { B.plate("iprev", 224, 194, 26, 16, "◀"); K.num(ipage + 1 + "/" + pn, 268, 198, 1, C.ink, { al: "center" }); B.plate("inext", 285, 194, 26, 16, "▶"); }
    if (item !== null && O[item]) {
      g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 42, W, 172); B.page(40, 60, 240, 130, "ip", 19); B.serif(D.items[item], 160, 66, 15, C.ink, "center", 220); var t = D.ity[item], gear = item < 165 && D.pow[item]; if (gear) T((t === 1 ? "こうげき力 ＋" : t === 3 ? "しゅび力 ＋" : "強さ ＋") + D.pow[item], 160, 85, 11, C.red, "center", 200, true); O[item].w.slice(0, 4).forEach(function (p, i) { T(DS.tr(p[0].nm), 62, 101 + i * 13, 11, C.ink, "left", 60); T((p[1] > 1 ? "×" + p[1] + "　" : "") + DS.tr(p[2] ? "そうび中" : "持っている"), 126, 101 + i * 13, 10.4, p[2] ? C.red : C.sub, "left", 80); }); if (O[item].bag) T("ふくろに " + O[item].bag, 214, 101, 11, C.blue, "left", 60, true);
      if (gear) { T("そうびできる 職業", 62, 156, 8.6, C.sub, "left", 80); var k = 0; for (var j = 0; j < 9; j++) if (D.eq[item] >> EQ[j] & 1) { small("c" + j, 70 + k * 21, 177, 18, 22); k++; } } DS.hit("dclose", 0, 42, W, 172);
    }
  }
  var EQ = [1, 4, 2, 3, 6, 7, 8, 5, 0];      // そうびできる職業のビット（勇者・戦士・魔法・僧侶・武闘・賢者・商人・遊び人・盗賊の順）

  // ---- たたかい ----
  function drawBattle(V) {
    var g = DS.g, P = G.pos(V), ms = G.front(V), able = ms.filter(function (p) { return p.alive; }), gs = [], by = {}; Object.keys(battle.slot).sort(function (a, b) { return a - b; }).forEach(function (s) {
      var e = battle.slot[s], u = by[e.id]; if (!u) { u = by[e.id] = { n: D.mons[e.id][0], id: e.id, spr: "m" + e.id, list: [] }; gs.push(u); } var av = 0; able.forEach(function (p) { av += G.hit(p, e.df); }); av = able.length ? av / able.length : 0; u.list.push({ hp: e.hp, max: Math.max(e.max, e.hp), hits: e.hp > 0 && av ? Math.ceil(e.hp / av) : 0 });
    });
    var k = P.a < 0 ? "" : area(P.a)[1]; B.scene(P.a < 0 || k === "o" ? V.ride === 2 || P.a === 83 ? "sea" : "field" : "cwh".indexOf(k) >= 0 ? "castle" : "cave", G.night(V) || P.w ? "night" : "day", 128); B.foes(gs, 4, 312, 79, 5);
    var n = Math.max(1, gs.length), w = 316 / n; gs.forEach(function (u, i) {
      var x = 2 + i * w, id = u.id, lf = u.list.filter(function (e) { return e.hp > 0; }).length, sm = w < 100, j; K.card(x + 1, 113, w - 2, 59, { kind: "paper", key: "bt" + C.key + n, seed: 3 + i, r: 5, c: C.paper, c2: C.paper2, stain: C.stain }); B.serif(u.n, x + 6, 115.4, sm ? 10.5 : 12.5, lf ? C.ink : C.sub, "left", w - (u.list.length > 1 ? 32 : 12)); if (u.list.length > 1) K.num("×" + lf, x + 9 + Math.min(w - 32, B.serifW(u.n, sm ? 10.5 : 12.5)), 117.4, 1, C.red); DS.hit("mon!" + id, x, 113, w, 59);
      if (n > 1) { var c = 8, st = Math.min(26, (w - 10) / 4), s2 = Math.min(17, (w - 10) / 9); for (j = 0; j < 4; j++) chip(j, x + 5 + st * (j + 0.5), 135.4, Math.min(c, st / 2 - 0.6), res(id, j)); for (j = 4; j < 13; j++) chip(j, x + 5 + s2 * (j - 3.5), 151, Math.min(5.6, s2 / 2 - 0.2), res(id, j)); }
      else { for (j = 0; j < 4; j++) { chip(j, x + 24 + j * 36, 138, 9.4, res(id, j)); T(j ? EL[j][2] : "メラ・イオ", x + 24 + j * 36, 149, 7.8, C.ink, "center", 36); } for (j = 4; j < 13; j++) { var qx = x + 166 + ((j - 4) / 4 | 0) * 50, qy = 121.4 + (j - 4) % 4 * 11.6; chip(j, qx, qy, 5.2, res(id, j)); T(EL[j][2], qx + 7.4, qy - 5.2, 8.8, C.ink, "left", 41); } }
      var dp = D.mons[id][7]; if (dp) T((n < 3 ? DS.tr("おとす物") + "　" : "") + DS.tr(D.items[dp]), x + 6, 160, 9, C.blue, "left", n === 1 ? 150 : w - 12);
    });
    g.fillStyle = K.grad(g, 0, 172, 0, 214, [C.cover, C.cover2]); g.fillRect(0, 172, W, 42); g.save(); g.translate(0, 173); var hk = DS.hit; DS.hit = function () {}; B.strip(ms); DS.hit = hk; g.restore();
  }
  function title() {
    var L = ["c0", "c3", "c8", "c102", "m1"]; B.cover(); B.page(24, 30, 272, 156, "tt", 13); B.serif(DS.connected ? "冒険の書を ひらこう" : "ゲームと つながっていません", 160, 44, 18, C.red, "center", 250); L.forEach(function (n, i) { K.sticker(n, 160 + (i - 2) * 46, 98 - Math.abs(Math.sin(DS.tick * 0.1 + i)) * 4, 1.6667, { edge: 1.4, color: "#fff", flat: true }); });
    para("はじめると，地図と 宝，次に行く所の ヒント，仲間の 呪文と 転職，敵の 弱点を ここに 出します．", 44, 134, 232, 12, C.ink, 16, 3);
  }

  // ---- 値が届くたび ----
  var last = null;
  function look2(V) { return G.pos(V).w ? 2 : G.night(V) ? 1 : 0; }
  function update(V) {
    if (!G.ok(V)) { if (battle) { battle = null; B.battleEnd(); } return; } var P = G.pos(V); useSkin(look2(V));
    altar = P.a === 62 || (function (F) { return [0, 1, 2, 3, 4, 5].some(function (i) { return F.orb(i); }); })(facts(V));
    if (!save.low && (G.flag(V, 0x3544, 0x20) || P.w === 1 && P.a !== -2)) { save.low = 1; homes = {}; persist(); } else if (save.low && !P.w && !G.flag(V, 0x3545, 4)) { save.low = 0; homes = {}; persist(); } if (!save.bonus && P.a >= 0 && area(P.a)[3] === 2) { save.bonus = 1; persist(); }
    if (G.battle(V)) {
      var L = G.foes(V); if (L.length && !battle) { battle = { slot: {}, ids: {} }; sel = null; } quiet = 0;
      if (battle) { var now = {}; L.forEach(function (e) { var b = battle.slot[e.s]; if (b && b.id !== e.id) b = null; if (!b && e.hp === 0) return; now[e.s] = 1; if (!battle.ids[e.id]) { battle.ids[e.id] = 1; save.seen[e.id] = (save.seen[e.id] || 0) + 1; persist(); } if (b && b.hp > 0 && e.hp === 0) kill(e.id); e.max = b ? Math.max(b.max, e.hp) : e.hp; battle.slot[e.s] = e; }); Object.keys(battle.slot).forEach(function (s) { var b = battle.slot[s]; if (!now[s] && b.hp > 0) { b.miss = (b.miss || 0) + 1; if (b.miss > 1) b.hp = 0; } }); }
    } else if (battle && ++quiet >= 3) { battle = null; peek = false; sel = null; B.battleEnd(); }
    var k = P.a + "." + P.f + "." + P.w; if (last !== null && last !== k) { look = null; if (typeof sel === "number" && tab !== 3) sel = null; } last = k;
  }
  function kill(id) { save.kills[id] = (save.kills[id] || 0) + 1; persist(); }

  DS.start({
    assets: { font: "assets/font.png", cells: "assets/cells.png", world0: "assets/world0.png", world1: "assets/world1.png", art: "assets/art.png" }, font: { rows: D.font, daku: "none", alias: { "　": " " } },
    init: function (V) { ["map", "grp", "x", "y", "lay", "ride", "scene"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); [["off", 40], ["sv", 512], ["bag", 512], ["ch", 1200], ["bt", 936]].forEach(function (k) { if (!V[k[0]]) V[k[0]] = new Array(k[1]).fill(0); }); if (DS.q.get("open")) for (var i = 0; i < Q.length; i++) save.open[i] = q("open"); if (DS.q.get("low")) save.low = q("low"); useSkin(0); },
    update: update,
    draw: function (g, V) {
      var ok = G.ok(V), bt = battle && !peek; if (!ok) title(); else { useSkin(look2(V)); if (bt) { drawBattle(V); if (typeof sel === "number") detail(V, sel); } else [drawMap, drawGuide, drawParty, drawMons, drawBox][tab](V); }
      B.tabs(TABS, bt || !ok ? -1 : tab); B.toast();
    },
    tap: function (id) {
      var V = DS.V, P, m, n, L; if (!id) { if (battle && peek) peek = false; return; } if (!G.ok(V)) return; P = G.pos(V);
      if (id.indexOf("tab:") === 0) { var t = +id.slice(4); sel = null; item = null; if (battle && peek && t === tab) peek = false; else { if (t === tab && t === 0) look = null; if (t !== 1) view = null; tab = t; if (battle) peek = true; } return; }
      if (id === "dclose") { sel = null; item = null; return; } if (id.indexOf("mon!") === 0) { sel = +id.slice(4); if ((!battle || peek) && tab !== 3) { tab = 3; msub = 0; } return; } if (battle && !peek) return;
      if (id === "zoom") { near = !near; wpan = 0; } else if (id === "wup" || id === "wdn") { if (wlim[id === "wup" ? 0 : 1]) wpan += id === "wup" ? -1 : 1; } else if (id === "zoomw") { look = { a: -1, f: 0 }; wpan = 0; } else if (id === "other") { n = look && look.a < 0 && look.w !== undefined ? look.w : P.w; look = { a: -1, f: 0, w: 1 - n }; near = false; } else if (id === "here") { look = null; near = true; wpan = 0; } else if (id === "hint") { hint = !hint; DS.save("dq3s_hint", hint); }
      else if (id === "wild") { tab = 3; msub = 0; } else if (id === "prev" || id === "next") { var a = look || { a: P.a, f: P.f }, fs = floors(a.a); look = { a: a.a, f: fs[(fs.indexOf(a.f) + (id === "next" ? 1 : fs.length - 1)) % fs.length] }; }
      else if (id.indexOf("go:") === 0) { m = id.slice(3).split("."); look = +m[0] < 0 ? { a: -1, f: 0, w: +m[1] } : +m[0] === P.a && +m[1] === P.f ? null : { a: +m[0], f: +m[1] }; tab = 0; }
      else if (id.indexOf("tr:") === 0 || id.indexOf("dr:") === 0) { m = look || { a: P.a, f: P.f }; m = D.maps[m.a + "." + m.f]; if (m) { if (id.charAt(0) === "d") B.say(DS.tr(KEYS[m.dr[+id.slice(3)][2]]) + DS.tr("で 開く とびら")); else { m = m.tr[+id.slice(3)]; B.say(DS.tr(kindName(m)) + "：" + DS.tr(giftName(m[3], m[4])) + (m[6] ? DS.tr("（物語が 進んでから）") : "")); } } }
      else if (id === "gprev" || id === "gnext") { n = view === null ? stepNow(V) : view; view = Math.max(0, Math.min(Q.length - 1, n + (id === "gnext" ? 1 : -1))); sealT = 0; sel = null; } else if (id === "gnow") { view = null; sealT = 0; } else if (id === "open") { n = view === null ? stepNow(V) : view; save.open[n] = Math.min(3, (save.open[n] || 0) + 1); persist(); }
      else if (id === "seal") { n = view === null ? stepNow(V) : view; if (save.open["s" + n] || sealT > 0) { save.open["s" + n] = 1; persist(); sel = "secret"; sealT = 0; } else sealT = 60; } else if (id === "gmap") { tab = 0; near = false; look = { a: -1, f: 0, w: Q[stepNow(V)].p[0] }; }
      else if (id.indexOf("who:") === 0) who = +id.slice(4); else if (id.indexOf("sub:") === 0) { sub = +id.slice(4); who = 0; } else if (id.indexOf("ps:") === 0) { if (sub === 3) psub = +id.slice(3); else sub = psub = +id.slice(3); } else if (id.indexOf("ms:") === 0) { msub = +id.slice(3); sel = null; }
      else if (id.indexOf("ts:") === 0) { tsub = +id.slice(3); tpage = 0; } else if (id.indexOf("orb:") === 0) { n = +id.slice(4); B.say(OH[n]); }
      else if (id.indexOf("cat:") === 0) { cat = +id.slice(4); ipage = 0; } else if (id.indexOf("item:") === 0) item = +id.slice(5); else if (id === "iprev" || id === "inext") ipage = Math.max(0, ipage + (id === "inext" ? 1 : -1));
      else if (id === "tprev" || id === "tnext") tpage = (tpage + (id === "tnext" ? 1 : tpages - 1)) % tpages;
      else if (id === "pgprev" || id === "pgnext") { n = Math.ceil(BOOK.length / 10); page = (page + (id === "pgnext" ? 1 : n - 1)) % n; } else if (id.indexOf("mon:") === 0) { n = BOOK[+id.slice(4)]; if (bsel === n && save.seen[n]) sel = n; bsel = n; }
    }
  });
})();
