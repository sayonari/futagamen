/* 不思議のダンジョン2 風来のシレン の下画面．風来人の 旅日記
 *  ちず   … 歩いた所だけの地図．落ちている物・見つけた階段とワナ・見えている敵．敵が近いと特技の注意を出す
 *  もちもの … 名前と説明．正体の分からない物は，候補を挙げる
 *  みわけ … 種類ごとの値段の表と，店で見た値段からしぼった候補．見た値段は冒険の間おぼえておく
 *  てき   … この階に出る敵の割合と特技，気をつけること．出会った敵の図鑑
 *  みち   … 30 階の道のりと，ひとこと
 *  見えていない ワナ・敵・道具・正体は，どの画面にも出さない．メモリへは何も書かない */
(function () {
  "use strict";
  var W = 320, K = window.DK, B = window.BK, C = B.C, D = window.SR, G = window.GAME, X = window.STX, Z = G.C, q = function (k, d) { return +(DS.q.get(k) || d || 0); };
  var TABS = ["ちず", "もちもの", "みわけ", "てき", "みち"], tab = q("tab"), near = DS.load("shiren_near", true), M = null, mt = 0, look = null, sel = null, kind = 7, msub = 0, mlv = 0, step = null, skin = "", bgrid = null, ver = 0, lastKey = "";
  var save = DS.load("shiren", { seen: {}, run: null, note: {} });
  function persist() { DS.save("shiren", save); }
  function use(k) { if (skin !== k) { skin = k; B.skin(G.skins[k]); } }
  var T = function (s, x, y, z, c, a, m, b) { K.fitx(s, x, y, z, c, a, m, b); };
  // 数字は，丸みのある字で大きく
  var FN = "px 'Avenir Next Condensed','Roboto Condensed','Helvetica Neue',Arial,sans-serif";
  function num(s, x, y, z, c, a, edge) { var g = DS.g; g.font = "700 " + z + FN; g.textBaseline = "top"; g.textAlign = a || "left"; if (edge) { g.lineJoin = "round"; g.lineWidth = z / 4.5; g.strokeStyle = edge; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); g.textAlign = "left"; }
  function numW(s, z) { DS.g.font = "700 " + z + FN; return DS.g.measureText(s).width; }
  K.num = function (s, x, y, k, c, o) { o = o || {}; num(String(s), x, y, 8 * k, c === "w" ? "#fff" : c || "#fff", o.al, o.edge); return numW(String(s), 8 * k); };
  function para(str, x, y, w, z, c, lh, max) {
    var g = DS.g, F = "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif", tk = DS.tr(str).split(/([ 　]+|(?<=[．，]))/).filter(function (q) { return q; }), L, i;
    function fit() { g.font = z + F; L = [""]; tk.forEach(function (q) { var l = L.length - 1, sp = /^[ 　]+$/.test(q); if (g.measureText(L[l] + q).width > w && L[l]) L.push(sp ? "" : q); else if (L[l] || !sp) L[l] += q; }); } fit(); while (max && L.length > max && z > 7) { z -= 0.4; lh -= 0.4; fit(); }
    g.textAlign = "left"; g.textBaseline = "top"; g.fillStyle = c; for (i = 0; i < L.length; i++) g.fillText(L[i], x, y + i * lh); return L.length;
  }
  function pic(n, cx, cy, w, h, o) { var z = K.size(n); if (!z[0]) return false; var s = Math.min(w / z[0], h / z[1]); if (s >= 1) s = Math.floor(s * 3) / 3; var g = DS.g; g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = "high"; if (o && o.st) K.sticker(n, cx, cy, s, { edge: 1.3, color: "#fff", flat: true }); else K.artc(n, cx, cy, s, o); g.imageSmoothingEnabled = false; return true; }
  function coin(x, y, r) { var g = DS.g; g.fillStyle = "#5a3408"; g.beginPath(); g.arc(x, y, r + 0.8, 0, 7); g.fill(); g.fillStyle = K.rad(g, x - r * 0.3, y - r * 0.4, 0.5, r * 1.4, ["#fff0a0", "#d89a18"]); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#7a4a08"; g.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6); }
  var CATC = { 0: "#3f8a2c", 1: "#b07828", 2: "#c8a878", 3: "#7888a0", 4: "#906840", 5: "#6a7a90", 6: "#c04a78", 7: "#8a5ac0", 8: "#d09818", 9: "#b84830", 10: "#e0b020", 11: "#a06038" };
  function icon(c, x, y, s) { if (c === Z.gold) return coin(x, y, s * 0.36); if (c === 9) return pic("i2", x, y, s, s); if (c === 10) return K.star(x, y, s * 0.45, "#ffd040"); pic("i" + c, x, y, s, s); }
  function mname(t, lv) { return t < 60 ? D.mons[t][0][lv - 1] : D.who[t] || ""; }
  function known(o) { return o.known || !(o.c in { 0: 1, 1: 1, 6: 1, 7: 1, 11: 1 }); }

  // ---- 階の地図（歩いた所だけ） ----
  function readMap() { DS.read(0x7E945F, 0x2A00, function (b) { if (!b) return; var k = 0, i; if (M) { for (i = 0; i < b.length; i += 1) if (b[i] !== M.raw[i]) { k = 1; break; } } else k = 1; if (!k) return; M = { raw: b, c: b.subarray ? b.subarray(0, 2688) : b.slice(0, 2688), b: b.slice(0xA80, 0x1500), a: b.slice(0x1500, 0x1F80), e: b.slice(0x1F80, 0x2A00) }; bgrid = null; }); }
  function floorPic() {
    if (bgrid) return bgrid; var S = 10, c = K.mk(64 * S, 42 * S), g = c.getContext("2d"), x, y, x0 = 64, y0 = 42, x1 = -1, y1 = -1; function on(x, y) { var i = y * 64 + x; return x >= 0 && y >= 0 && x < 64 && y < 42 && (M.e[i] & 1) && M.a[i] < 0x80; } function door(x, y) { return M.a[y * 64 + x] >= 16; }
    for (y = 0; y < 42; y++) for (x = 0; x < 64; x++) if (on(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); var cr = M.a[y * 64 + x]; g.fillStyle = "rgba(60,34,12,.35)"; g.fillRect(x * S - 2, y * S - 1, S + 4, S + 5); }
    for (y = 0; y < 42; y++) for (x = 0; x < 64; x++) if (on(x, y)) { var v = M.a[y * 64 + x], cor = v >= 16 && v < 0x70; g.fillStyle = cor ? "#d9bd84" : (x + y) & 1 ? "#fbf0d0" : "#f5e6bf"; g.fillRect(x * S, y * S, S, S); }
    g.strokeStyle = "#4a2c12"; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath(); for (y = 0; y < 42; y++) for (x = 0; x < 64; x++) if (on(x, y)) [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]].forEach(function (d) { var nx = x + d[0], ny = y + d[1]; if (on(nx, ny)) return; if (door(x, y) && nx >= 0 && ny >= 0 && nx < 64 && ny < 42 && !(M.e[ny * 64 + nx] & 1)) return; g.moveTo((x + d[2]) * S, (y + d[3]) * S); g.lineTo((x + d[4]) * S, (y + d[5]) * S); }); g.stroke();
    return (bgrid = { c: c, S: S, x0: x0, y0: y0, x1: x1, y1: y1 });
  }
  var MX = 5, MY = 47, MW = 228, MH = 162, RX = 239, RW = 78;
  function stairs(x, y, s) { var g = DS.g, p = K.pulse(18); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "rgba(255,220,60," + (0.35 + p * 0.4) + ")"; g.beginPath(); g.arc(0, 0, 9 + p * 2, 0, 7); g.fill(); g.fillStyle = "#24406c"; g.strokeStyle = "#fff"; g.lineWidth = 1.4; K.rr(g, -6, -6, 12, 12, 2); g.fill(); g.stroke(); g.fillStyle = "#ffe080"; for (var i = 0; i < 4; i++) g.fillRect(-4 + i * 2, -4 + i * 2, 8 - i * 2, 1.4); g.restore(); }
  function trap(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#d02818"; g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -6); g.lineTo(6, 5); g.lineTo(-6, 5); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.fillRect(-0.8, -2.6, 1.6, 4); g.fillRect(-0.8, 2.4, 1.6, 1.4); g.restore(); }
  function status(V, P, F) {
    B.cover(); var g = DS.g, w = 100; K.card(4, 4, 98, 35, { kind: "paper", key: "st0" + C.key, seed: 9, r: 4, c: C.paper, c2: C.paper2, stain: C.stain }); K.card(105, 4, 108, 35, { kind: "paper", key: "st1" + C.key, seed: 5, r: 4, c: C.paper, c2: C.paper2, stain: C.stain }); K.card(216, 4, 100, 35, { kind: "paper", key: "st2" + C.key, seed: 3, r: 4, c: C.paper, c2: C.paper2, stain: C.stain });
    if (F.village) { B.serif(F.name, 53, 8, 13, C.ink, "center", 90); T("ひと休み", 53, 24.5, 10, C.green, "center", 90, true); } else { B.serif(F.name, 53, 6.6, 10.5, C.ink, "center", 92); num(F.n, 36, 18.4, 20, C.red, "right"); num("F", 38, 24.6, 12.5, C.red); T("レベル", 56, 25.4, 8.6, C.sub, "left", 24); num(P.lv, 98, 22, 14, C.ink, "right"); }
    T("HP", 109, 7.4, 9, C.sub, "left", 14, true); num(P.hp + "/" + P.mhp, 209, 5.2, 13, B.hpInk(P.hp, P.mhp), "right"); B.hpGauge(109, 19, 100, 8, P.hp, P.mhp); T("力", 109, 28.6, 8.4, C.sub, "left", 16); num(P.str + "/" + P.mstr, 148, 27.4, 9.6, P.str < P.mstr ? C.red : C.ink, "right"); coin(157, 33, 3.6); num(P.gold, 209, 27.4, 9.6, "#8a5a00", "right");
    var pc = P.sat / 10, low = P.sat < 200; T("満腹度", 220, 7.4, 9, C.sub, "left", 34, true); num(Math.floor(pc) + "%", 312, 5.2, 13, low ? C.red : C.ink, "right"); var r = P.sat / P.msat; K.rr(g, 220, 19, 92, 8, 4); g.fillStyle = "#3a2010"; g.fill(); K.rr(g, 221, 20, Math.max(6, 90 * r), 6, 3); g.fillStyle = low ? K.grad(g, 0, 19, 0, 27, ["#ff9a6a", "#b8280c"]) : K.grad(g, 0, 19, 0, 27, ["#ffe0a0", "#d08820"]); g.fill(); T(P.sat ? "あと 約" + P.sat + "歩" : "はらぺこ！ HP が へる", 266, 28.4, 8.8, low ? C.red : C.sub, "center", 92, low); if (low && P.sat) { g.strokeStyle = "rgba(208,40,20," + K.pulse(16) + ")"; g.lineWidth = 2; K.rr(g, 216, 4, 100, 35, 4); g.stroke(); }
  }
  function side(title, sub, fn) { B.page(RX, 44, RW, 168, "side", 11); B.serif(title, RX + RW / 2, 47.4, 10.5, C.ink, "center", RW - 8); if (sub) T(sub, RX + RW / 2, 60, 9, C.sub, "center", RW - 8); B.rule(RX + 5, 72.4, RW - 10); fn(RX + 5, 75, RW - 10); }
  function foot(V) { var P = G.me(V); return M ? M.b[P.y * 64 + P.x] : 128; }
  function drawMap(V) {
    var g = DS.g, P = G.me(V), F = G.floor(V), all = G.wear(V, 159), foes = G.foes(V, M, all), nearFoe = foes.filter(function (e) { return e.mon; }); status(V, P, F); B.frame(MX, MY, MW, MH);
    if (!M) { T("地図を よんでいます", MX + MW / 2, 120, 12, "#fff", "center", 200); return; }
    var hb = nearFoe.length ? 38 : foot(V) < 128 ? 28 : 0, VH = MH - hb; var pc = floorPic(), w = pc.x1 - pc.x0 + 1, h = pc.y1 - pc.y0 + 1, fit = Math.min(14, MW / (w + 2), VH / (h + 2)), z = near ? Math.max(fit, 13) : fit, vw = MW / z, vh = VH / z, cx = P.x + 0.5, cy = P.y + 0.5; function clampC(c, a, n, v) { return n + 2 <= v ? a + n / 2 : Math.max(a - 1 + v / 2, Math.min(a + n + 1 - v / 2, c)); } cx = clampC(cx, pc.x0, w, vw); cy = clampC(cy, pc.y0, h, vh);
    var x0 = Math.round((cx - vw / 2) * z * 3) / z / 3, y0 = Math.round((cy - vh / 2) * z * 3) / z / 3, sx = function (x) { return MX + (x + 0.5 - x0) * z; }, sy = function (y) { return MY + (y + 0.5 - y0) * z; }, big = z >= 9, s = Math.max(0.5, Math.min(1.1, z / 11)), H = [];
    B.box(MX, MY, MW, MH, function () {
      B.layer("mapbg" + C.key, MX, MY, MW, MH, function (g) { g.fillStyle = K.rad(g, MW / 2, MH / 2, 20, 190, ["#b79660", "#6a4a28"]); g.fillRect(0, 0, MW, MH); var r = K.rnd(4); g.globalAlpha = 0.12; for (var i = 0; i < 90; i++) { g.strokeStyle = i & 1 ? "#fff" : "#2a1404"; g.beginPath(); var a = r() * MW, b = r() * MH; g.moveTo(a, b); g.quadraticCurveTo(a + 14, b + r() * 8 - 4, a + 20 + r() * 30, b + r() * 6 - 3); g.stroke(); } g.globalAlpha = 1; });
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(pc.c, MX - x0 * z, MY - y0 * z, 64 * z, 42 * z); g.imageSmoothingEnabled = false;
      for (var i = 0; i < 2688; i++) { if (!(M.e[i] & 1) && !all) continue; var b = M.b[i]; if (b === 128) continue; var x = sx(i & 63), y = sy(i >> 6); if (x < MX - 9 || y < MY - 9 || x > MX + MW + 9 || y > MY + MH + 9) continue;
        if (b < 128) { var o = G.it(V, b); if (!o) continue; if (big) { g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.arc(x, y, z * 0.48, 0, 7); g.fill(); icon(o.c, x, y, z * 1.05); } else { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); g.fillStyle = CATC[o.c]; g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); } H.push(["it:" + b, x, y]); }
        else if (!(M.e[i] & 1)) continue; else if (b === 0x83) { stairs(x, y, s); H.push(["st", x, y]); } else if (b >= 0xE0 && b < 0xF9) { trap(x, y, s); H.push(["tr:" + (b & 31), x, y]); }
      }
      foes.slice().reverse().forEach(function (e) { var x = sx(e.x), y = sy(e.y); if (e.item) { icon(e.s === 53 ? 0 : e.s === 51 ? 1 : e.s === 55 ? 2 : e.s === 47 ? 3 : e.s === 48 ? 4 : e.s === 49 ? 5 : e.s === 50 ? 6 : e.s === 52 ? 7 : 11, x, y, z * 1.05); return; } var n = e.mon ? "m" + e.t + "." + e.lv : "n" + e.t; if (big) { if (e.mon) { g.fillStyle = "rgba(208,40,24,.35)"; g.beginPath(); g.arc(x, y + 1, z * 0.62, 0, 7); g.fill(); } pic(n, x, y - z * 0.2, z * 1.7, z * 1.7); if (e.mon && e.hp < e.mhp) { g.fillStyle = "#301008"; g.fillRect(x - z * 0.6, y + z * 0.55, z * 1.2, 2.4); g.fillStyle = "#58c830"; g.fillRect(x - z * 0.6 + 0.5, y + z * 0.55 + 0.5, (z * 1.2 - 1) * e.hp / e.mhp, 1.4); } } else { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.fillStyle = e.mon ? "#d82818" : "#2878c8"; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); } H.push([e.mon ? "mon:" + e.t + "." + e.lv : "who:" + e.t, x, y]); });
      B.hero(sx(P.x), sy(P.y) + z * 0.36, big ? 0.72 : 0.5, "p0");
    });
    DS.hit("zoom", MX, MY, MW, MH); H.forEach(function (h) { DS.hit(h[0], h[1] - 9, h[2] - 9, 18, 18); });
    var fb = foot(V), here = fb < 128 ? G.it(V, fb) : null;
    side(F.village ? "ひと休み" : "この階の 敵", F.village ? "" : "さわると くわしく", function (x, y, w) {
      var S = G.spawn(F); if (F.village) { var r = roadAt(F); pic("p0", x + w / 2, 100, 40, 44, { st: 1 }); if (r) para(r[4], x, 126, w, 9, C.ink, 12, 5); } else if (!S.length) T("わかりません", x + w / 2, y + 30, 10, C.sub, "center", w); else { S = S.slice().sort(function (a, b) { return b[2] - a[2]; }).slice(0, 9); var c = S.length > 6 ? 3 : 2, rn = Math.ceil(S.length / c), cw = w / c, rh = Math.min(30, 96 / rn); S.forEach(function (e, i) { var X0 = x + (i % c + 0.5) * cw, Y0 = y + ((i / c | 0) + 0.5) * rh; pic("m" + e[0] + "." + e[1], X0, Y0, cw - 2, rh - 2, save.seen[e[0] + "." + e[1]] ? null : { sil: "rgba(60,40,30,.75)" }); DS.hit("mon:" + e[0] + "." + e[1], X0 - cw / 2, Y0 - rh / 2, cw, rh); }); }
      B.plate("zoom", x, 192, w, 17, near ? "ぜんたいを 見る" : "ちかくを 見る", false, 9.6);
    });
    if (nearFoe.length) alertBar(nearFoe); else if (here) footBar(V, here);
  }
  // 敵が見えた：名前・HP・特技の注意
  function alertBar(L) { var g = DS.g, n = Math.min(2, L.length), w = (MW - 4) / n, seen = {}, U = L.filter(function (e) { var k = e.t + "." + e.lv; if (seen[k]) { seen[k]++; return false; } seen[k] = 1; return true; }).slice(0, 2); n = U.length; w = (MW - 4) / n;
    U.forEach(function (e, i) { var x = MX + 2 + i * w, y = MY + MH - 36, t = X.mon[e.t] || ["", ""], c = seen[e.t + "." + e.lv]; K.card(x, y, w - 2, 34, { c: "#fff0d8", c2: "#f8d0a0", line: "#b83018", r: 5, key: "al" }); pic("m" + e.t + "." + e.lv, x + 17, y + 17, 29, 29); B.serif(mname(e.t, e.lv), x + 34, y + 2.4, 11, "#3a1808", "left", w - (n > 1 ? 66 : 110)); if (c > 1) num("×" + c, x + 36 + Math.min(w - (n > 1 ? 66 : 110), B.serifW(mname(e.t, e.lv), 11)), y + 2.4, 10, C.red); num(n > 1 ? e.hp : e.hp + "/" + e.mhp, x + w - 6, y + 2.4, 10, "#5a2810", "right"); B.hpGauge(x + 34, y + 15, w - 42, 4.6, e.hp, e.mhp); T(t[0], x + 34, y + 20.6, 10.4, C.red, "left", w - 42, true); DS.hit("mon:" + e.t + "." + e.lv, x, y, w, 34); });
  }
  function footBar(V, o) { var y = MY + MH - 26; K.card(MX + 2, y, MW - 6, 24, { c: "#fffbe8", c2: "#f0deb0", line: "#8a6a30", r: 5, key: "ft" }); T("足もと", MX + 7, y + 7, 9, C.sub, "left", 28); icon(o.c, MX + 47, y + 12, 17); B.serif(G.name(V, o), MX + 58, y + 5, 12, C.ink, "left", 100); var t = G.tail(V, o); if (t) num(t, MX + 60 + Math.min(100, B.serifW(G.name(V, o), 12)), y + 5.4, 11, C.blue); if (o.shop) { coin(MX + 178, y + 12, 4); num(G.price(o.id, o.n, o.hi, o.seal, 0), MX + MW - 10, y + 5.4, 12, "#8a5a00", "right"); } DS.hit("it:" + o.s, MX + 2, y, MW - 6, 24); }

  // ---- 値段の手帳 ----
  function notes() { return save.note; }
  function inShop(V) { if (!M) return false; var P = G.me(V), r = G.room(M.a[P.y * 64 + P.x]); if (r < 0 || P.thief) return false; for (var i = 0; i < 19; i++) if (V.act[i] === 77 && V.act[80 + i] && G.room(M.a[V.act[40 + i] * 64 + V.act[20 + i]]) === r) return true; return false; }
  function watch(V) {
    var id = "", i; for (i = 124; i < 198; i += 3) id += String.fromCharCode(33 + (V.look[230 + i] & 127) % 90); if (save.run !== id) { save.run = id; save.note = {}; persist(); }
    function put(o, k) { if (known(o)) return; var v = G.price(o.id, o.n, o.hi, o.seal, k), c = save.note[o.id]; if (v > 0 && (!c || c.n !== o.n || c.k !== k)) { if (c && o.c !== Z.staff && c.k === 0 && k === 1) return; save.note[o.id] = { v: v, k: k, n: o.n }; persist(); } }
    var b = foot(V), h = b < 128 ? G.it(V, b) : null; if (h && h.shop) put(h, 0); if (inShop(V)) G.bag(V).forEach(function (o) { if (!save.note[o.id]) put(o, 1); });
  }

  // ---- もちもの ----
  function drawBag(V) {
    var g = DS.g, P = G.me(V), F = G.floor(V), L = G.bag(V), shop = inShop(V); status(V, P, F); B.page(3, 44, 314, 168, "bag", 27); B.serif("持ち物", 10, 47, 13, C.red, "left", 60); num(L.length + "/20", 104, 48, 12, L.length > 18 ? C.red : C.ink, "right"); T(shop ? "店の 中：数字は 売り値" : "さわると くわしく", 308, 49.6, 9, shop ? "#8a5a00" : C.sub, "right", 150, shop); B.rule(8, 63, 304);
    if (!L.length) { T("何も 持っていません", 160, 118, 13, C.sub, "center", 260, true); return; }
    var wide = L.length <= 10 && !shop; L.forEach(function (o, i) { var x = 7 + (i / 10 | 0) * 154, y = 64.6 + (i % 10) * 14.6, un = !known(o), t = G.tail(V, o), nm = G.name(V, o), w = shop ? 78 : 104; if (o.eq) { K.rr(g, x, y, 151, 14, 3); g.fillStyle = "rgba(255,214,90,.6)"; g.fill(); } icon(o.c, x + 9, y + 7, 14); T(nm, x + 19, y + 1.6, 11, un ? "#a05a00" : C.ink, "left", w, o.eq || un); var nw = Math.min(w, K.fitw(DS.tr(nm), 11)); if (t) num(t, x + 21 + nw, y + 1.4, 11, t === "?" ? "#a05a00" : C.blue); if (o.eq) T("装備", x + 148, y + 3, 8, C.red, "right", 20, true); if (shop) num(G.price(o.id, o.n, o.hi, o.seal, 1), x + (o.eq ? 126 : 148), y + 1.6, 10.6, "#8a5a00", "right"); else if (un && !o.eq) { var n = G.guess(V, o, save.note[o.id]).ids.length; T("候補" + n, x + 148, y + 3, 8.4, "#a05a00", "right", 26); } if (wide) T(un ? "店で 値段を 見ると しぼれます" : X.item[o.id] || "", 164, y + 2.8, 9, C.sub, "left", 146); B.rule(x + 2, y + 14.2, wide ? 302 : 148); DS.hit("it:" + o.s, x, y, wide ? 306 : 152, 14.6); });
  }
  // 道具のくわしい紙
  function itemCard(V, s) {
    var o = G.it(V, s), g = DS.g; if (!o) { sel = null; return; } var un = !known(o), nm = G.name(V, o), t = G.tail(V, o), y = 98, note = save.note[o.id]; g.fillStyle = "rgba(20,10,4,.62)"; g.fillRect(0, 42, W, 172); B.page(16, 52, 288, 152, "ic", 19); K.well(24, 60, 40, 34, C.well, 5); if (o.c === 9 && D.mons[o.n]) pic("m" + o.n + "." + Math.max(1, Math.min(3, o.hi)), 44, 77, 36, 32); else icon(o.c, 44, 77, 30); B.serif(nm, 70, 60, 16, un ? "#a05a00" : C.ink, "left", 180); if (t) num(t, 74 + Math.min(180, B.serifW(nm, 16)), 61, 15, C.blue);
    var buy = G.price(o.id, o.n, o.hi, o.seal, 0), sell = G.price(o.id, o.n, o.hi, o.seal, 1); if (o.shop) { T("買い値", 70, 81, 9.4, C.sub, "left", 30); num(buy, 146, 78.6, 13, "#8a5a00", "right"); } else if (inShop(V) || !un && (o.sure || !(o.c in { 3: 1, 5: 1, 7: 1 })) && sell) { T("売り値", 70, 81, 9.4, C.sub, "left", 30); num(sell, 146, 78.6, 13, "#8a5a00", "right"); } if ((o.c === 3 || o.c === 5)) { T(o.c === 3 ? "強さ" : "守り", 160, 81, 9.4, C.sub, "left", 24); num(D.pow[o.id] + (o.sure && o.plus ? o.plus > 0 ? "+" + o.plus : "" + o.plus : ""), 220, 78.6, 13, C.red, "right"); } B.rule(24, 97, 272);
    if (!un) { para(X.item[o.id] || "", 26, 102, 268, 12.5, C.ink, 17, 3); if (o.c === Z.pot) { var L = G.inside(V, o); T("中の 物", 26, 140, 9.4, C.sub, "left", 40); if (!L.length) T("からっぽ", 70, 139, 11, C.sub, "left", 80); L.slice(0, 6).forEach(function (e, i) { var x = 26 + (i % 2) * 136, yy = 152 + (i >> 1) * 14; icon(e.c, x + 7, yy + 6, 13); T(G.name(V, e) + G.tail(V, e), x + 17, yy, 10.6, C.ink, "left", 112); }); } if (!o.sure && o.c in { 3: 1, 5: 1 }) T("「?」は まだ 分からない 強さ．装備すると 分かります", 160, 186, 9.6, C.sub, "center", 270); }
    else {
      var R = G.guess(V, o, note), n = R.ids.length; T(note ? note.k ? "売り値 " + note.v + " から しぼった 候補" : "買い値 " + note.v + " から しぼった 候補" : "まだ 分からない 物．店で 値段を 見ると 候補が へります", 26, 101, 10.4, note ? C.red : C.sub, "left", 268, true);
      var cols = n > 9 ? 3 : n > 4 ? 2 : 1, rn = Math.ceil(n / cols), rh = Math.min(n > 4 ? 16 : 22, (o.c === Z.pot && o.next < 127 ? 70 : 84) / Math.max(1, rn)); R.ids.forEach(function (i, k) { var x = 26 + (k / rn | 0) * (270 / cols), yy = 115 + (k % rn) * rh, z = cols === 1 ? 12.5 : cols === 2 ? 11.4 : 10; T("・", x, yy, z, C.red, "left"); T(D.items[i], x + 10, yy, z, C.ink, "left", 270 / cols - 14 - (cols === 1 ? 160 : 0), n < 4); if (R.left && i in R.left) num("[" + R.left[i] + "]", x + 12 + Math.min(110, K.fitw(DS.tr(D.items[i]), z)), yy, z, C.blue); if (cols === 1) para(X.item[i] || "", 140, yy, 156, 9.4, C.sub, 10.6, 2); }); if (!n) T("ほかの 値段の 物．ひとつずつ ためそう", 160, 130, 11.4, C.sub, "center", 260);
      var IN = o.c === Z.pot ? G.inside(V, o) : []; if (IN.length) { B.rule(24, 188, 272); T("中の 物", 26, 190, 9, C.sub, "left", 36); IN.slice(0, 5).forEach(function (e, i) { var x = 66 + i * 46; icon(e.c, x + 5, 195, 11); T(G.name(V, e), x + 12, 190, 8.6, C.ink, "left", 33); }); }
    }
    DS.hit("dclose", 0, 42, W, 172);
  }

  // ---- みわけ ----
  var KD = [[7, "杖"], [6, "腕輪"], [11, "壺"], [0, "草"], [1, "巻物"]];
  function drawKind(V) {
    var g = DS.g, P = G.me(V), F = G.floor(V); status(V, P, F); B.page(3, 44, 314, 168, "kd", 13); KD.forEach(function (k, i) { B.plate("kd:" + k[0], 7 + i * 47, 47, 45, 17, k[1], kind === k[0], 11); }); T("値段は 買う／売る", 312, 51, 8.6, C.sub, "right", 70);
    var L = G.kinds(kind).filter(function (i) { return D.price[i] && D.price[i][0]; }).sort(function (a, b) { return D.price[a][0] - D.price[b][0] || D.price[a][1] - D.price[b][1]; }), R = [], hot = {}; L.forEach(function (i) { var p = D.price[i], r = R[R.length - 1]; if (r && r.p[0] === p[0] && r.p[1] === p[1] && r.p[2] === p[2] && r.p[3] === p[3]) r.ids.push(i); else R.push({ p: p, ids: [i] }); });
    var un = {}; G.bag(V).forEach(function (o) { if (o.c === kind && !known(o)) un[o.id] = o; }); Object.keys(save.note).forEach(function (i) { if (D.cat[i] === kind && V.know[i] !== 1 && !un[i]) un[i] = { id: +i, c: kind, n: save.note[i].n }; }); var U = Object.keys(un).map(function (k) { return un[k]; });
    var inc = kind === 7 || kind === 11, cols = R.length > 10 ? 2 : 1, uh = U.length ? 40 : 0, y0 = 68, H = 142 - uh, rn = Math.ceil(R.length / cols), rh = Math.min(15, H / rn), cw = 306 / cols, z = Math.min(10.6, rh - 1.4); U.forEach(function (o) { if (save.note[o.id]) G.guess(V, o, save.note[o.id]).ids.forEach(function (i) { hot[i] = 1; }); });
    R.forEach(function (r, i) { var x = 7 + (i / rn | 0) * cw, y = y0 + (i % rn) * rh, h = r.ids.some(function (i) { return hot[i]; }); if (h) { g.fillStyle = "rgba(255,206,70,.65)"; K.rr(g, x, y - 0.5, cw - 3, rh - 0.6, 3); g.fill(); } else if (i % rn & 1) { g.fillStyle = "rgba(120,80,30,.08)"; g.fillRect(x, y - 0.5, cw - 3, rh - 0.6); } num(r.p[0], x + 32, y, z, "#8a5a00", "right"); num(r.p[1], x + 60, y, z, C.sub, "right"); var xx = x + 65; if (inc) { num("+" + r.p[2], x + 88, y, z - 1.4, "#8a5a00", "right"); xx = x + 94; } var room = x + cw - 5 - xx, tw = r.ids.map(function (i) { return K.fitw(DS.tr(D.items[i]), z) + 6; }), sum = tw.reduce(function (a, b) { return a + b; }, 0), sc = Math.min(1, room / sum); r.ids.forEach(function (id, k) { var kn = V.know[id] === 1; T(D.items[id], xx, y + (z - z * sc) / 2, z * sc, kn ? "#a89878" : C.ink, "left", 200, hot[id]); if (kn) { g.strokeStyle = C.green; g.lineWidth = 1.2; g.beginPath(); g.moveTo(xx, y + z * 0.6); g.lineTo(xx + (tw[k] - 6) * sc, y + z * 0.6); g.stroke(); } DS.hit("kn:" + id, xx - 2, y, tw[k] * sc, rh); xx += tw[k] * sc; }); });
    if (inc) T(kind === 7 ? "＋は 残り 1回ごと" : "＋は [ ] の 数 1ごと", 312, 59, 8, C.sub, "right", 74);
    if (U.length) { B.rule(8, 170, 304); T("まだ 分からない 物", 8, 172, 8.6, C.sub, "left", 90); U.slice(0, 6).forEach(function (o, i) { var x = 7 + (i % 3) * 103, y = 182 + (i / 3 | 0) * 14.4, n = save.note[o.id], c = G.guess(V, o, n).ids; K.card(x, y, 101, 13.4, { c: n ? "#ffe6a0" : "#fff8e0", c2: n ? "#f0c860" : "#ecdcb0", line: "#a07830", r: 4, flat: true, key: "un" + (n ? 1 : 0) }); T(G.look(V, o.id).s, x + 4, y + 1.6, 9.8, "#7a4400", "left", 46, true); T(c.length === 1 ? D.items[c[0]] : n ? "候補 " + c.length : "値段 まだ", x + 98, y + 2.2, 9, c.length === 1 ? C.red : C.sub, "right", 48, c.length === 1); DS.hit("un:" + o.id, x, y, 101, 14); }); }
  }
  function kindCard(V, id) { var g = DS.g, p = D.price[id] || [0, 0]; g.fillStyle = "rgba(20,10,4,.62)"; g.fillRect(0, 42, W, 172); B.page(30, 74, 260, 96, "kc", 19); K.well(38, 82, 40, 34, C.well, 5); icon(D.cat[id], 58, 99, 30); B.serif(D.items[id], 86, 82, 16, C.ink, "left", 190); T("買う", 86, 103, 9.4, C.sub, "left", 22); num(p[0], 146, 100.6, 13, "#8a5a00", "right"); T("売る", 160, 103, 9.4, C.sub, "left", 22); num(p[1], 220, 100.6, 13, "#8a5a00", "right"); B.rule(38, 120, 244); para(X.item[id] || "", 40, 126, 240, 12.5, C.ink, 17, 2); DS.hit("dclose", 0, 42, W, 172); }

  // ---- てき ----
  var ALL = []; for (var qi = 1; qi < 47; qi++) ALL.push(qi); ALL.push(56, 57);
  function drawFoes(V) {
    var g = DS.g, P = G.me(V), F = G.floor(V), S = G.spawn(F).slice().sort(function (a, b) { return b[2] - a[2]; }); status(V, P, F); B.page(3, 44, 314, 168, "fo", 21); if (F.village && !msub) msub = 1; B.plate("ms:0", 7, 195, 60, 15, "この階", msub === 0, 10); B.plate("ms:1", 70, 195, 60, 15, "図鑑", msub === 1, 10);
    if (msub === 0) {
      B.serif("この階に 出る 敵", 10, 47, 13, C.red, "left", 130); T("数字は 出やすさ", 308, 50, 9, C.sub, "right", 100); var n = S.length, cols = n > 8 ? 3 : 2, rn = Math.ceil(n / cols), cw = 307 / cols, rh = Math.min(32, 130 / Math.max(1, rn)); if (!n) { T("この階の 表は ありません", 160, 118, 12, C.sub, "center", 260); return; }
      S.forEach(function (e, i) { var x = 7 + (i % cols) * cw, y = 63 + (i / cols | 0) * rh, k = e[0] + "." + e[1], t = X.mon[e[0]] || ["", ""]; K.well(x, y, cw - 3, rh - 2, C.well, 5); pic("m" + k, x + 16, y + rh / 2 - 1, 27, rh - 4); B.serif(mname(e[0], e[1]), x + 32, y + 2, Math.min(11, rh * 0.4), C.ink, "left", cw - 64); T(t[0], x + 32, y + rh * 0.5, Math.min(9.6, rh * 0.38), C.red, "left", cw - 38, true); num(Math.round(e[2] / 2.56) + "%", x + cw - 7, y + 2, Math.min(10.4, rh * 0.4), C.sub, "right"); DS.hit("mon:" + k, x, y, cw - 3, rh - 2); });
    } else {
      B.serif("敵の 図鑑", 10, 47, 13, C.red, "left", 80); var got = ALL.filter(function (t) { return save.seen[t + ".1"] || save.seen[t + ".2"] || save.seen[t + ".3"]; }).length; num(got + "/" + ALL.length, 130, 48, 12, C.ink, "right"); T("出会った 敵を さわると くわしく", 308, 50, 9, C.sub, "right", 160);
      ALL.forEach(function (t, i) { var x = 7 + (i % 12) * 25.6, y = 64 + (i / 12 | 0) * 32, lv = save.seen[t + ".1"] ? 1 : save.seen[t + ".2"] ? 2 : save.seen[t + ".3"] ? 3 : 0; K.well(x, y, 24.4, 30.6, lv ? "#fff2c8" : C.well, 4); pic("m" + t + "." + (lv || 1), x + 12, y + 15.3, 22, 28, lv ? null : { sil: "rgba(70,50,30,.6)" }); if (lv) DS.hit("mon:" + t + "." + lv, x, y, 25, 31); });
    }
  }
  function foeCard(k) {
    var p = k.split("."), t = +p[0], lv = +p[1], g = DS.g, m = D.mons[t], x = X.mon[t] || ["", ""], v = m[1][lv - 1]; g.fillStyle = "rgba(20,10,4,.62)"; g.fillRect(0, 42, W, 172); B.page(12, 48, 296, 160, "fc", 33); K.well(20, 56, 78, 72, C.well, 6); pic("m" + k, 59, 92, 72, 66, { st: 1 }); B.serif(m[0][lv - 1], 106, 54, 17, C.ink, "left", 194); T(x[0], 106, 75, 13, C.red, "left", 194, true);
    [["HP", v[0]], ["攻撃", v[1] >= 200 ? "すごい" : v[1]], ["守り", v[2]], ["経験値", v[4]], ["落とす", Math.round(v[3] / 0.64) + "%"]].forEach(function (r, i) { var X0 = 106 + (i % 3) * 65, Y0 = 94 + (i / 3 | 0) * 16; T(r[0], X0, Y0 + 2.4, 8.8, C.sub, "left", 28); if (typeof r[1] === "string" && !/%/.test(r[1])) T(r[1], X0 + 60, Y0 + 1, 10, C.red, "right", 32, true); else num(r[1], X0 + 60, Y0, 13, C.ink, "right"); }); B.rule(20, 131, 280); para(x[1], 22, 135, 276, 12, C.ink, 15.4, 3);
    var al = [1, 2, 3].filter(function (l) { return !/X$|^$/.test(m[0][l - 1]) || l === lv; }); T("強さ", 22, 189, 9, C.sub, "left", 30); al.forEach(function (l, i) { B.plate("mon:" + t + "." + l, 54 + i * 83, 185, 80, 17, m[0][l - 1], l === lv, 9.4); });
  }

  // ---- みち ----
  function roadAt(F) { if (F.set !== 1) return null; var r = X.road.filter(function (e) { return e[0] === F.p && (F.p !== 14 || F.n >= e[1] && F.n <= e[2]); })[0]; return r || X.road.filter(function (e) { return e[3] === "d" && F.n >= e[1] && F.n <= e[2]; })[0] || null; }
  function drawRoad(V) {
    var g = DS.g, P = G.me(V), F = G.floor(V), cur = X.road.indexOf(roadAt(F)); status(V, P, F); B.page(3, 44, 314, 168, "rd", 31);
    if (F.set !== 1) { B.serif(F.name || "べつの 迷路", 160, 50, 15, C.red, "center", 280); T("この先 5階の 敵", 10, 70, 10, C.sub, "left", 120); for (var f = 0; f < 5; f++) { var S = (D.spawn[F.set] || [])[F.n - 1 + f]; if (!S) break; var y = 84 + f * 25; num(F.n + f + "F", 36, y + 5, 14, f ? C.ink : C.red, "right"); S.slice().sort(function (a, b) { return b[2] - a[2]; }).slice(0, 10).forEach(function (e, i) { pic("m" + e[0] + "." + e[1], 54 + i * 26, y + 12, 24, 23, save.seen[e[0] + "." + e[1]] ? null : { sil: "rgba(60,40,30,.7)" }); DS.hit("mon:" + e[0] + "." + e[1], 42 + i * 26, y, 25, 24); }); B.rule(10, y + 24.4, 300); } return; }
    B.serif("黄金郷への 道のり", 10, 47, 13, C.red, "left", 140); var nv = X.road.filter(function (e, i) { return i > cur && e[3] === "v"; })[0]; if (nv) T("つぎの 村まで", 226, 50, 9, C.sub, "right", 80); if (nv) num(DS.tr("あと") + " " + Math.max(1, nv[1] - F.n) + "F", 230, 47, 13, C.ink);
    // 3 段に折り返す道
    var pt = X.road.map(function (e, i) { var r = i / 7 | 0, c = i % 7; if (r & 1) c = 6 - c; return [26 + c * 44.6, 80 + r * 29]; }); g.strokeStyle = "rgba(120,80,30,.35)"; g.lineWidth = 7; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); pt.forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); if (cur > 0) { g.strokeStyle = "#e8a030"; g.lineWidth = 4; g.beginPath(); pt.slice(0, cur + 1).forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); }
    var pk = step === null ? cur : step; X.road.forEach(function (e, i) { var p = pt[i], v = e[3] === "v", on = i === pk; g.fillStyle = v ? "#3a8a3a" : i <= cur ? "#c86a20" : "#8a7658"; g.strokeStyle = on ? "#fff" : "#4a2c12"; g.lineWidth = on ? 2.4 : 1; if (v) { g.beginPath(); g.moveTo(p[0], p[1] - 11); g.lineTo(p[0] + 11, p[1] - 2); g.lineTo(p[0] + 8, p[1] - 2); g.lineTo(p[0] + 8, p[1] + 8); g.lineTo(p[0] - 8, p[1] + 8); g.lineTo(p[0] - 8, p[1] - 2); g.lineTo(p[0] - 11, p[1] - 2); g.closePath(); } else K.rr(g, p[0] - 16, p[1] - 7.5, 32, 15, 7); g.fill(); g.stroke(); if (v) T("村", p[0], p[1] - 3.4, 9.4, "#fff", "center", 16, true); else num(e[1] === e[2] ? e[1] + "F" : e[1] + "-" + e[2], p[0], p[1] - 5.4, 10.4, "#fff", "center"); DS.hit("rd:" + i, p[0] - 18, p[1] - 12, 36, 24); });
    if (cur >= 0) { var c = pt[cur]; K.sticker("p0", c[0], c[1] - 9 - Math.abs(Math.sin(DS.tick * 0.2)) * 3, 0.72, { edge: 1.4, color: "#fffbe0", flat: true }); }
    var e = X.road[pk]; if (e) { K.well(8, 156, 304, 52, C.well, 6); B.serif(D.places[e[0]], 16, 159, 14, C.ink, "left", 150); T(e[3] === "v" ? "ひと休み" : "", 304, 161, 10, C.green, "right", 60, true); if (e[3] === "d") num(e[1] === e[2] ? e[1] + "F" : e[1] + "-" + e[2] + "F", 304, 159, 13, C.red, "right"); para(e[4], 16, 177, 288, 12, C.ink, 15, 2); }
  }

  function title() { B.cover(); B.page(24, 30, 272, 156, "tt", 13); B.serif(DS.connected ? "旅の したくを しよう" : "ゲームと つながっていません", 160, 42, 18, C.red, "center", 250); ["m1.1", "p0", "koppa", "m4.1", "m56.1"].forEach(function (n, i) { K.sticker(n, 160 + (i - 2) * 46, 96 - Math.abs(Math.sin(DS.tick * 0.1 + i)) * 4, 1.3333, { edge: 1.4, color: "#fff", flat: true }); }); para("冒険に 出ると，歩いた 所の 地図，敵の 特技，正体の 分からない 物の 候補を ここに 出します．", 44, 130, 232, 12.5, C.ink, 17, 3); }

  // ---- 値が届くたび ----
  function update(V) {
    if (!G.ok(V)) { M = null; return; } var F = G.floor(V); use(F.village ? "kaki" : "ai"); if (lastKey !== F.key) { lastKey = F.key; M = null; bgrid = null; sel = null; step = null; if (msub && !F.village) msub = 0; mt = 0; }
    if (mt-- <= 0) { mt = 2; readMap(); } if (M) { G.foes(V, M, false).forEach(function (e) { var k = e.t + "." + e.lv; if (e.mon && !save.seen[k]) { save.seen[k] = 1; persist(); } }); watch(V); }
  }
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) { ["act", "me", "run", "item", "know", "look", "nick"].forEach(function (k) { if (!V[k]) V[k] = new Array(1500).fill(0); }); use("ai"); },
    update: update,
    draw: function (g, V) { var ok = G.ok(V); if (!ok) { title(); B.tabs(TABS, -1); return; } [drawMap, drawBag, drawKind, drawFoes, drawRoad][tab](V); if (sel) { if (sel[0] === "it") itemCard(V, sel[1]); else if (sel[0] === "kn") kindCard(V, sel[1]); else if (sel[0] === "mon") { DS.hit("dclose", 0, 42, W, 172); foeCard(sel[1]); } } B.tabs(TABS, tab); B.toast(); },
    tap: function (id) {
      var V = DS.V, a; if (!id || !G.ok(V)) return; if (id.indexOf("tab:") === 0) { sel = null; step = null; tab = +id.slice(4); return; } if (id === "dclose") { sel = null; return; } a = id.split(":");
      if (id === "zoom") { near = !near; DS.save("shiren_near", near); } else if (a[0] === "it") sel = ["it", +a[1]]; else if (a[0] === "un") { var o = G.bag(V).filter(function (e) { return e.id === +a[1]; })[0]; if (o) sel = ["it", o.s]; } else if (a[0] === "kn") sel = ["kn", +a[1]]; else if (a[0] === "mon") { if (X.mon[a[1].split(".")[0]]) sel = ["mon", a[1]]; } else if (a[0] === "st") B.say("階段"); else if (a[0] === "tr") { var t = X.trap[+a[1]]; if (t) B.say(DS.tr(t[0]) + "：" + DS.tr(t[1])); } else if (a[0] === "who") B.say(D.who[+a[1]] || "？"); else if (a[0] === "kd") kind = +a[1]; else if (a[0] === "ms") msub = +a[1]; else if (a[0] === "rd") step = +a[1];
    }
  });
})();
