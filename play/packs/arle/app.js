/* アルルの冒険 まほうのジュエル：場所の全体図と出入り口の行き先，なかま，たたかいの相手の体力と弱点，もんすたあ図鑑
 *  たたかう者の表は カートリッジの RAM の $1200 から 128 バイトずつ：アルル，相手の頭，なかまのカード 6，相手のもんすたあ 6
 *  +0 名前（16） +$10 レベル +$11 最大HP +$13 最大MP +$15 能力 4 +$1D 属性の強さ 8（火 氷 雷 地 風 光 闇 無．大きいほど強い） +$25 とくぎ 6 +$40 いまのHP +$42 いまのMP */
(function () {
  "use strict";
  var K = window.DK, A = window.AR, TABS = ["ちず", "なかま", "たたかい", "ずかん"], tab = +(DS.q.get("tab") || 0), INK = "#5a2008", BLUE = "#2850c8", PINK = "#e8386c", PAPER = "#fffaf0";
  var EL = ["火", "氷", "雷", "地", "風", "光", "闇", "無"], EC = ["#f04818", "#38b0f0", "#e8b800", "#a86828", "#28b070", "#f0a8c8", "#7038a8", "#98a0a8"], EIX = [0, 1, 2, 4, 3, 5, 6, 7];      // とくぎの属性の番号 → 上の並び
  var TINT = ["#58b858", "#58b858", "#c86830", "#c86830", "#e068a0", "#48a048", "#c87030", "#8878b8", "#d84848", "#5890e0", "#b07838"];
  var save = Object.assign({ seen: {}, met: {}, own: {} }, DS.load("arle_ds", {})), dirty = 0; function persist() { dirty = 20; }
  var msg = "", msgT = 0, wide = false, peek = null, U = null, uT = -99, pick = 0, page = 0, sel = -1, who = 0, auto = false, ids = {}; function say(s) { msg = s; msgT = 45; }
  A.mons.forEach(function (m, i) { if (m && !(m[0] in ids)) ids[m[0]] = i; });
  // ---- 字 ----
  var S = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんぁぃぅぇぉゃゅょっアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィゥェォャュョッABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!?・0123456789", CH = {}; Array.from(S).forEach(function (c, i) { CH[6 + i] = c; }); CH[0xC2] = "ー"; CH[0xC6] = " "; CH[0xFE] = "゙"; CH[0xFF] = "゚";
  function dec(b, o) { var s = ""; for (var i = 0; i < 16; i++) s += CH[b[o + i]] || ""; return s.normalize("NFC").trim(); }
  // 英語のときの名前は，ローマ字で出す
  var RO = "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n a i u e o ya yu yo *".split(" "), DA = { ga: "か", gi: "き", gu: "く", ge: "け", go: "こ", za: "さ", ji: "し", zu: "す", ze: "せ", zo: "そ", da: "た", de: "て", "do": "と", ba: "は", bi: "ひ", bu: "ふ", be: "へ", bo: "ほ" }, PA = { pa: "は", pi: "ひ", pu: "ふ", pe: "へ", po: "ほ" }, RM = {};
  Array.from(S).slice(0, 55).forEach(function (c, i) { RM[c] = RO[i]; RM[S[i + 55]] = RO[i]; });
  function kat(c) { return S[S.indexOf(c) + 55]; } Object.keys(DA).forEach(function (k) { var c = DA[k]; RM[(c + "゙").normalize("NFC")] = k; RM[(kat(c) + "゙").normalize("NFC")] = k; }); Object.keys(PA).forEach(function (k) { var c = PA[k]; RM[(c + "゚").normalize("NFC")] = k; RM[(kat(c) + "゚").normalize("NFC")] = k; });
  function name(s) {
    if (DS.lang === "ja" || !s) return s || ""; var t = DS.tr(s); if (t !== s) return t; var o = "", dbl = false; Array.from(s).forEach(function (c) { var r = RM[c]; if (c === "ー") { var v = o.slice(-1); if (/[aeiou]/.test(v)) o += v === "i" || v === "e" ? "" : ""; return; } if (r === "*") { dbl = true; return; } if (r === undefined) { o += c; return; } if ("ゃゅょャュョ".indexOf(c) >= 0) { o = o.replace(/i$/, "") + (/(sh|ch|j)$/.test(o.replace(/i$/, "")) ? r.slice(1) : r); return; } if ("ぁぃぅぇぉァィゥェォ".indexOf(c) >= 0) { o = o.replace(/[aiueo]$/, "") + r; return; } if (dbl) { o += r[0]; dbl = false; } o += r; });
    return o.replace(/(^|[ ・])([a-z])/g, function (_, a, b) { return a + b.toUpperCase(); });
  }
  // ---- 状態 ----
  function field(V) { return V.mp < 20 && V.rx < 8 && V.ry < 8 && V.tx < 10 && V.ty < 8 && !battle(V) && A.room[V.mp][V.ry * 8 + V.rx] > 0; }
  function battle(V) { return V.b0 === 0x9C && V.b1 === 0x4D && V.mp < 20; }
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  function unit(b, k) { var o = k * 128, n = dec(b, o); if (!n || !b[o + 16] || b[o + 16] > 99) return null; var sk = []; for (var i = 0; i < 6; i++) { var q = u16(b, o + 37 + i * 2); if (q < 0xAC) sk.push(q); } return { k: k, n: n, lv: b[o + 16], mhp: u16(b, o + 17), mmp: u16(b, o + 19), st: [b[o + 21], b[o + 22], b[o + 23], b[o + 24]], el: Array.prototype.slice.call(b, o + 29, o + 37), sk: sk, hp: u16(b, o + 64), mp: u16(b, o + 66) }; }
  function readUnits(V, gap) {
    if (DS.tick - uT < gap) return; uT = DS.tick; DS.read(0x4001200, 0x700, function (b) { if (!b) return; var o = []; for (var k = 0; k < 14; k++) o.push(unit(b, k)); if (!o[0] || o[0].mhp < 1 || o[0].mhp > 9999) { U = null; return; } U = o; var ch = false; o.forEach(function (u, i) { if (!u) return; var id = ids[u.n]; if (id === undefined || id > 255) return; if (i >= 2 && i < 8 && !save.own[id]) { save.own[id] = ch = 1; } if (i >= 8 && battle(DS.V) && !save.met[id]) { save.met[id] = ch = 1; } }); if (ch) persist(); });
  }
  function foes() { return U ? U.filter(function (u, i) { return u && (i === 1 || i >= 8) && u.hp > 0 && u.hp <= u.mhp; }) : []; }
  function mine() { return U ? U.filter(function (u, i) { return u && (i === 0 || i >= 2 && i < 8); }) : []; }

  function update(V, first) {
    if (battle(V)) { if (!auto) { auto = true; if (tab !== 2) { auto = tab + 10; tab = 2; } uT = -99; } readUnits(V, 4); }
    else { if (auto) { if (auto >= 10 && tab === 2) tab = auto - 10; auto = false; } readUnits(V, 25); if (field(V)) { var k = V.mp * 64 + V.ry * 8 + V.rx; if (!save.seen[k]) { save.seen[k] = 1; persist(); } if (peek && peek.from !== k) peek = null; } }
  }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function back(c1, c2) { K.put("bk" + c1, 0, 0, 320, 240, function (g, w, h) { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2; for (var y = 0; y < 20; y++) for (var x = 0; x < 27; x++) if ((x + y) & 1) { g.beginPath(); g.moveTo(x * 12 + 6, y * 12); g.lineTo(x * 12 + 12, y * 12 + 6); g.lineTo(x * 12 + 6, y * 12 + 12); g.lineTo(x * 12, y * 12 + 6); g.fill(); } }); }
  function pane(x, y, w, h, c, line) { var g = DS.g; g.fillStyle = "#401008"; K.rr(g, x + 2, y + 2, w, h, 3); g.fill(); g.fillStyle = c || PAPER; K.rr(g, x, y, w, h, 3); g.fill(); g.strokeStyle = line || "#e890a8"; g.lineWidth = 1.6; K.rr(g, x + 1.4, y + 1.4, w - 2.8, h - 2.8, 2); g.stroke(); }
  function pic(id, x, y, s, dark) { var im = DS.img.mons, g = DS.g; if (!im || !im.width || id === undefined || id > 310) return false; g.imageSmoothingEnabled = false; if (dark) { var q = DK.tex("sil" + id, 14, 14, function (h) { h.setTransform(1, 0, 0, 1, 0, 0); h.drawImage(im, id % 16 * 40, (id >> 4) * 40, 40, 40, 0, 0, 40, 40); h.globalCompositeOperation = "source-in"; h.fillStyle = "#c8a878"; h.fillRect(0, 0, 42, 42); }); g.drawImage(q, 0, 0, 40, 40, x, y, 40 * s, 40 * s); return true; } g.drawImage(im, id % 16 * 40, (id >> 4) * 40, 40, 40, x, y, 40 * s, 40 * s); return true; }
  function chip(e, x, y, r) { var g = DS.g; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.fill(); g.fillStyle = EC[e]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); txt(EL[e], x, y - r * 0.72, r * 1.35, "#fff", "center", r * 2); }
  function bar(x, y, w, v, m, c) { var g = DS.g, r = m > 0 ? Math.min(1, v / m) : 0; g.fillStyle = "#401008"; K.rr(g, x, y, w, 6, 2); g.fill(); g.fillStyle = "#e8d8c0"; g.fillRect(x + 1, y + 1, w - 2, 4); g.fillStyle = c || (r > 0.5 ? "#38b048" : r > 0.2 ? "#f0a818" : "#e83828"); g.fillRect(x + 1, y + 1, (w - 2) * r, 4); }
  function face(u, x, y, s) { var id = A.face[u.n]; if (id === undefined) id = ids[u.n] < 256 ? ids[u.n] : undefined; if (pic(id, x, y, s)) return; var g = DS.g, r = 20 * s; g.fillStyle = u.k === 0 ? "#c83018" : "#8878c0"; g.beginPath(); g.arc(x + r, y + r, r * 0.8, 0, 7); g.fill(); txt(name(u.n).slice(0, 1), x + r, y + r * 0.45, r * 1.05, "#fff", "center", r * 1.4); }
  function weak(el) { var o = []; for (var i = 0; i < 8; i++) if (el[i] <= 30) o.push(i); return o.sort(function (a, b) { return el[a] - el[b]; }); } function hard(el) { var o = []; for (var i = 0; i < 8; i++) if (el[i] >= 80) o.push(i); return o.sort(function (a, b) { return el[b] - el[a]; }); }

  // ---- 1．ちず ----
  function place(m, r) { return name(A.names[A.room[m][r]] || ""); }
  function drawMap(V) {
    var g = DS.g, ok = field(V); back("#f8d050", "#fce088"); if (!ok && !peek && !battle(V)) return title(V); var m = V.mp, r = V.ry * 8 + V.rx, at = [V.rx * 160 + V.px, V.ry * 128 + V.py - 8]; if (m > 19) return title(V); if (peek) { m = peek.m; r = peek.r; at = [(r & 7) * 160 + peek.tx * 16 + 8, (r >> 3) * 128 + peek.ty * 16 + 8]; }
    var sh = A.sheet[m], im = DS.img["m" + sh], X = 4, Y = 4, W = 222, H = 206, z = wide ? Math.min(W / 1280, H / 1024) : 0.52, vw = W / z, vh = H / z, ox = wide ? (1280 - vw) / 2 : Math.max(0, Math.min(1280 - vw, at[0] - vw / 2)), oy = wide ? (1024 - vh) / 2 : Math.max(0, Math.min(1024 - vh, at[1] - vh / 2)), P = function (x, y) { return [X + (x - ox) * z, Y + (y - oy) * z]; };
    g.fillStyle = "#401008"; g.fillRect(X - 1.5, Y - 1.5, W + 3, H + 3); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.fillStyle = "#180c14"; g.fillRect(X, Y, W, H); if (im && im.width) { g.imageSmoothingEnabled = true; var a = P(0, 0); g.drawImage(im, a[0], a[1], 1280 * z, 1024 * z); }
    var b = P((r & 7) * 160, (r >> 3) * 128); g.strokeStyle = "#fff8c0"; g.lineWidth = wide ? 1.4 : 2; g.strokeRect(b[0], b[1], 160 * z, 128 * z);
    A.warp.forEach(function (w) { if (A.sheet[w[0]] !== sh || A.who[sh][w[1]] !== w[0]) return; var q = P((w[1] & 7) * 160 + w[2] * 16 + 8, (w[1] >> 3) * 128 + w[3] * 16 + 8); if (q[0] < X - 8 || q[1] < Y - 8 || q[0] > X + W + 8 || q[1] > Y + H + 8) return; var s = wide ? 2.2 : 5, on = w[1] === r && w[0] === m; g.fillStyle = "#fff"; g.beginPath(); g.arc(q[0], q[1], s + 1.2, 0, 7); g.fill(); g.fillStyle = on ? PINK : BLUE; g.beginPath(); g.arc(q[0], q[1], s, 0, 7); g.fill(); if (!wide) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(q[0], q[1] - 3); g.lineTo(q[0] - 2.8, q[1] + 2); g.lineTo(q[0] + 2.8, q[1] + 2); g.fill(); } });
    if (!peek || peek.m === V.mp) { var me = P(V.rx * 160 + V.px, V.ry * 128 + V.py - 8), up = Math.sin(DS.tick / 3) * 1.5, k = wide ? 0.75 : 1; g.fillStyle = "#fff"; g.beginPath(); g.arc(me[0], me[1], 6.4 * k, 0, 7); g.fill(); g.fillStyle = "#c83018"; g.beginPath(); g.arc(me[0], me[1], 5 * k, 0, 7); g.fill(); g.fillStyle = "#ffd8b0"; g.beginPath(); g.arc(me[0], me[1] + 1, 3 * k, 0, 7); g.fill(); g.fillStyle = PINK; g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(me[0], me[1] - 9 * k + up); g.lineTo(me[0] - 5 * k, me[1] - 17 * k + up); g.lineTo(me[0] + 5 * k, me[1] - 17 * k + up); g.closePath(); g.fill(); g.stroke(); }
    g.restore(); DS.hit("wide", X, Y, W, H); K.tag(peek ? "行き先を 見ています" : wide ? "ぜんたい" : "ちかく", X + 3, Y + 3, { z: 8.5, bg: peek ? "#e8386cd0" : "#401008c0", c: "#fff" }); side(V, m, r, at);
  }
  function exits(m, r) { var o = [], d = {}; A.warp.forEach(function (w) { if (w[0] !== m || w[1] !== r) return; var k = w[4] * 64 + w[5]; if (!(k in d)) { d[k] = o.length; o.push(w); } }); return o; }
  function side(V, m, r, at) {
    var x = 230, w = 86, g = DS.g, L = exits(m, r), i; pane(x, 3, w, 40, "#fff0f4"); txt("いま いる 所", x + w / 2, 7, 8.5, "#b06878", "center", w - 8); if (peek) { pane(x, 3, w, 40, "#ffe0ea"); txt("行き先", x + w / 2, 7, 8.5, "#b06878", "center", w - 8); } txt(place(m, r), x + w / 2, 20, 12, INK, "center", w - 8);
    pane(x, 47, w, 137); txt("ここの 出入り口", x + w / 2, 51, 9, BLUE, "center", w - 8); if (!L.length) { K.wrap("この 画面には ありません．青い 丸を さがそう", x + 6, 68, w - 12, 9.5, "#806050", 12); near(V, m, r, x, w); } L.slice(0, 5).forEach(function (e, i) { var y = 64 + i * 23.5; K.rr(g, x + 4, y, w - 8, 21, 3); g.fillStyle = "#e8f0ff"; g.fill(); var dx = (r & 7) * 160 + e[2] * 16 + 8 - at[0], dy = (r >> 3) * 128 + e[3] * 16 + 8 - at[1]; if (!peek) arrow(x + 12, y + 10.5, Math.atan2(dy, dx), 5.5, PINK); else { g.fillStyle = PINK; g.beginPath(); g.arc(x + 12, y + 10.5, 3.4, 0, 7); g.fill(); } txt(place(e[4], e[5]), x + 20, y + 5, 9.5, INK, "left", w - 27); DS.hit("to:" + i, x + 2, y, w - 4, 23); });
    if (peek) K.btn("home", x, 188, w, 22, "もどる", true, { z: 11, on: "#ff80a0", on2: "#e03868", inkOn: "#fff" }); else { pane(x, 188, w, 22, "#fff"); txt(L.length ? "さわると 行き先へ" : "地図を さわると 大小", x + w / 2, 194, 8.5, "#806050", "center", w - 8); }
  }
  function near(V, m, r, x, w) { var b = null, bd = 1e9, sh = A.sheet[m], me = [V.rx * 160 + V.px, V.ry * 128 + V.py]; if (peek) return; A.warp.forEach(function (e) { if (e[0] !== m || A.who[sh][e[1]] !== m) return; var dx = (e[1] & 7) * 160 + e[2] * 16 + 8 - me[0], dy = (e[1] >> 3) * 128 + e[3] * 16 + 8 - me[1], d = Math.hypot(dx, dy); if (d < bd) { bd = d; b = [dx, dy, e]; } }); if (!b) return; txt("いちばん 近いのは", x + w / 2, 112, 8.5, "#b06878", "center", w - 8); arrow(x + w / 2, 138, Math.atan2(b[1], b[0]), 13, PINK); txt(place(b[2][4], b[2][5]), x + w / 2, 160, 9.5, INK, "center", w - 10); }
  function arrow(x, y, a, r, c) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.6, -r * 0.75); g.lineTo(-r * 0.2, 0); g.lineTo(-r * 0.6, r * 0.75); g.closePath(); g.fill(); g.restore(); }
  function title(V) { pane(16, 18, 288, 180); txt("アルルの冒険", 160, 32, 27, PINK, "center", 260); txt("まほうのジュエル", 160, 66, 14, BLUE, "center", 260); [256, 0, 9, 18, 27, 61, 81].forEach(function (id, i) { pic(id, 34 + i * 36, 88 - Math.abs(Math.sin(DS.tick / 9 + i)) * 5, 0.9); }); txt("旅が はじまると，全体の 地図と 出入り口の 行き先が 出ます", 160, 142, 11, INK, "center", 264); txt("たたかいでは，相手の 体力と 弱い 属性が 分かります", 160, 161, 11, INK, "center", 264); }

  // ---- 2．なかま ----
  function drawTeam(V) {
    back("#78d8e0", "#a8ecec"); var L = mine(), g = DS.g; if (!L.length) { pane(30, 70, 260, 70); txt("カードを 手に入れると ここに ならびます", 160, 98, 12, INK, "center", 240); return; } if (who >= L.length) who = 0;
    L.slice(0, 7).forEach(function (u, i) { var y = 3 + i * 30, on = i === who; pane(4, y, 128, 28, on ? "#ffe8f0" : PAPER, on ? PINK : "#58a8c8"); face(u, 7, y + 1, 0.63); txt(name(u.n), 34, y + 3.5, 10, INK, "left", 70); txt("Lv" + u.lv, 128, y + 3.5, 9, BLUE, "right", 26); bar(35, y + 17, 62, u.hp || (battle(V) ? 0 : u.mhp), u.mhp); txt(u.hp || (battle(V) ? 0 : u.mhp), 128, y + 15.5, 8.5, INK, "right", 28); DS.hit("who:" + i, 4, y, 128, 30); });
    card(L[who], 138, 3, 178, 207);
  }
  function card(u, x, y, w, h) {      // 1体のくわしい札
    var g = DS.g, i, full = u.hp || (battle(DS.V) ? 0 : u.mhp); pane(x, y, w, h); g.fillStyle = "#e8f4ff"; K.rr(g, x + 6, y + 6, 54, 54, 4); g.fill(); face(u, x + 9, y + 9, 1.2); txt(name(u.n), x + 66, y + 7, 13, INK, "left", w - 72); txt("レベル " + u.lv, x + 66, y + 24, 10, BLUE); txt("体力 " + full + " / " + u.mhp, x + 66, y + 37, 9.5, INK, "left", w - 72); bar(x + 66, y + 49, w - 74, full, u.mhp);
    txt("属性の 強さ", x + 8, y + 65, 9, "#b06878"); elems(u.el, x + 8, y + 77, w - 16); txt("とくぎ", x + 8, y + 116, 9, "#b06878"); u.sk.slice(0, 6).forEach(function (s, i) { var k = A.skill[s], xx = x + 8 + (i & 1) * (w / 2 - 5), yy = y + 129 + (i >> 1) * 24; skill(k, xx, yy, w / 2 - 10); });
  }
  function skill(k, x, y, w, mark) { var g = DS.g, e = k[2] & 15; K.rr(g, x, y, w, 21, 3); g.fillStyle = "#fff0dc"; g.fill(); if (e < 8) chip(EIX[e], x + 9, y + 10.5, 6); else { g.fillStyle = "#58b8a0"; g.beginPath(); g.arc(x + 9, y + 10.5, 5, 0, 7); g.fill(); txt("＋", x + 9, y + 5.5, 9, "#fff", "center"); } txt(name(k[0]), x + 18, y + 2.5, 9, INK, "left", w - 20); txt("MP " + k[1], x + 18, y + 12, 7.5, "#806050", "left", w - 32); if (mark) txt(mark[0], x + w - 9, y + 9, 10, mark[1], "center"); }
  function elems(el, x, y, w) { var g = DS.g, q = w / 8; for (var i = 0; i < 8; i++) { var xx = x + i * q + q / 2, v = Math.min(100, el[i]); chip(i, xx, y + 7, 6.2); g.fillStyle = "#e8d8c0"; g.fillRect(xx - 5, y + 16, 10, 16); g.fillStyle = v <= 30 ? "#38b048" : v >= 80 ? "#e83828" : "#f0b840"; g.fillRect(xx - 5, y + 32 - 16 * v / 100, 10, 16 * v / 100); } }

  // ---- 3．たたかい ----
  function drawFight(V) {
    var g = DS.g, F = battle(V) ? foes() : [], M = mine(), i; back("#f898b0", "#fcb8c8"); if (!battle(V) || !F.length) { pane(24, 40, 272, 120); txt("たたかいが はじまると ひらきます", 160, 58, 13, PINK, "center", 250); txt("相手の のこり体力・弱い 属性と，", 160, 88, 11, INK, "center", 250); txt("いちばん 効く とくぎを しらせます", 160, 105, 11, INK, "center", 250); for (i = 0; i < 8; i++) chip(i, 62 + i * 28, 138, 9); return; } if (pick >= F.length) pick = 0;
    var n = Math.min(4, F.length), w = (316 - (n - 1) * 4) / n; F.slice(0, 4).forEach(function (u, i) { var x = 2 + i * (w + 4), on = i === pick, s = Math.min(1.5, (w - 10) / 40), c = x + w / 2; pane(x, 3, w, 112, on ? "#fff" : "#ffeef0", on ? PINK : "#d8a0b0"); face(u, c - 20 * s, 7, Math.min(s, 1.25) === s ? s : 1.25); txt(name(u.n), c, 60, 10.5, INK, "center", w - 6); bar(x + 6, 74, w - 12, u.hp, u.mhp); txt(u.hp + "/" + u.mhp, c, 82, 9.5, INK, "center", w - 6); var W = weak(u.el).slice(0, Math.max(1, Math.floor((w - 8) / 15))); if (W.length) W.forEach(function (e, j) { chip(e, c + (j - (W.length - 1) / 2) * 15, 103, 6.4); }); else txt("弱点なし", c, 98, 8.5, "#806050", "center", w - 6); DS.hit("foe:" + i, x, 3, w, 112); });
    var t = F[pick], T = []; pane(2, 119, 214, 92); txt(DS.lang === "ja" ? t.n + "に 効く とくぎ" : "Best against " + name(t.n), 9, 123, 9.5, PINK, "left", 200); M.forEach(function (u) { if (u.hp < 1) return; u.sk.forEach(function (s) { var k = A.skill[s], e = k[2] & 15; if (e < 8) T.push([u, k, t.el[EIX[e]]]); }); }); T.sort(function (a, b) { return a[2] - b[2] || a[1][1] - b[1][1]; }); T.slice(0, 6).forEach(function (q, i) { var x = 7 + (i & 1) * 103, y = 136 + (i >> 1) * 24.5, u = q[0]; K.rr(g, x, y, 101, 22.5, 3); g.fillStyle = q[2] <= 30 ? "#d8f8d0" : "#fff0dc"; g.fill(); face(u, x + 1, y + 1, 0.5); chip(EIX[q[1][2] & 15], x + 28, y + 11, 5.6); txt(name(q[1][0]), x + 36, y + 2.5, 9, u.mp >= q[1][1] ? INK : "#b0a098", "left", 62); txt("MP " + q[1][1], x + 36, y + 12.5, 7.5, "#806050"); var mk = q[2] <= 20 ? "◎" : q[2] <= 40 ? "○" : q[2] < 70 ? "△" : "×"; txt(mk, x + 93, y + 11, 9.5, q[2] <= 40 ? "#18a030" : "#c08030", "center"); });
    pane(220, 119, 98, 56); M.slice(0, 7).forEach(function (u, i) { var x = 224 + (i % 4) * 23, y = 122 + (i >> 2) * 25; face(u, x, y, 0.5); bar(x, y + 20, 20, u.hp, u.mhp); }); var hurt = M.some(function (u) { return u.hp < u.mhp || u.mp < u.mmp; }); K.btn("heal", 220, 180, 98, 30, msgT > 0 ? msg : "みんな 元気に！", hurt, { z: 12, on: "#58d0a0", on2: "#28a070", inkOn: "#fff", c: "#d8b8b8", c2: "#c8a0a0", ink: "#fff" });
  }
  // 動いている者は，表の頭の 2 枠（$1000，$1100）に写しがあり，あとで写しから書きもどされる．写しも同じ値にする
  function heal() {
    if (!battle(DS.V) || !U || !U[0]) return; DS.read(0x4001000, 0x900, function (b) {
      if (!b || !battle(DS.V) || !u16(b, 0x240)) return; var w = [], same = function (a, c) { for (var i = 0; i < 0x44; i++) if (b[a + i] !== b[c + i]) return false; return true; }; [0, 2, 3, 4, 5, 6, 7].forEach(function (k) { var o = 0x200 + k * 128, u = unit(b, o / 128); if (!u || k && u.hp < 1 || u.hp >= u.mhp && u.mp >= u.mmp) return; [o, 0, 0x100].forEach(function (a) { if (a !== o && !same(a, o)) return; var p = 0x4001000 + a; w.push([p + 64, u.mhp & 255], [p + 65, u.mhp >> 8], [p + 66, u.mmp & 255], [p + 67, u.mmp >> 8]); }); });
      if (!w.length) return say("みんな 元気です"); DS.writes(w); DS.buzz(20); say("ばよえ～ん！"); uT = -99;
    });
  }

  // ---- 4．ずかん ----
  function drawBook(V) {
    var g = DS.g, i; back("#a8d870", "#c0e890"); if (sel >= 0) { var m = A.mons[sel]; card({ k: 9, n: m[0], lv: m[1], hp: m[2], mhp: m[2], st: m[4], el: m[5], sk: m[6] }, 138, 3, 178, 207); pane(4, 3, 128, 150, "#fff"); pic(sel, 18, 12, 2.5); txt("No." + (sel + 1), 68, 118, 11, BLUE, "center", 110); txt(save.own[sel] ? "カードを 持っていた" : "たたかった", 68, 134, 9.5, "#806050", "center", 116); K.btn("close", 4, 160, 128, 24, "一覧へ", true, { z: 12, on: "#ffd050", on2: "#f0a020" }); K.btn("prev", 4, 188, 62, 22, "◀", true, { z: 11, on: "#fff0c0", on2: "#f0d080" }); K.btn("next", 70, 188, 62, 22, "▶", true, { z: 11, on: "#fff0c0", on2: "#f0d080" }); return; }
    var n = 0; for (i = 0; i < 256; i++) if (known(i)) n++; pane(4, 3, 226, 22); txt("もんすたあ " + n + " / 256", 14, 7, 12, INK, "left", 130); txt("出会った ものが のります", 224, 8.5, 9, "#806050", "right", 100); K.btn("pg:-1", 234, 3, 26, 22, "◀", true, { z: 10, on: "#fff0c0", on2: "#f0d080" }); txt(page + 1 + "/7", 276, 8, 10.5, INK, "center"); K.btn("pg:1", 291, 3, 26, 22, "▶", true, { z: 10, on: "#fff0c0", on2: "#f0d080" });
    for (i = 0; i < 40; i++) { var id = page * 40 + i; if (id > 255) break; var x = 4 + (i % 8) * 39.3, y = 29 + (i >> 3) * 36.6, k = known(id); K.rr(g, x, y, 37, 34.5, 3); g.fillStyle = k ? "#fff" : "#e8dcb8"; g.fill(); pic(id, x + 3, y + 1, 0.8, !k); if (save.own[id]) { g.fillStyle = PINK; g.beginPath(); g.arc(x + 32, y + 5, 2.6, 0, 7); g.fill(); } if (k) DS.hit("mon:" + id, x, y, 37, 34.5); }
  }
  function known(i) { return save.met[i] || save.own[i]; }
  function step(d) { for (var k = 1; k <= 256; k++) { var i = (sel + d * k + 512) % 256; if (known(i)) { sel = i; page = i / 40 | 0; return; } } }
  DS.dbg = function () { var V = DS.V; return { field: field(V), battle: battle(V), at: [V.mp, V.rx, V.ry, V.tx, V.ty, V.px, V.py], units: U && U.map(function (u) { return u && [u.n, u.hp, u.mhp]; }), met: Object.keys(save.met).length }; };
  if (DS.q.get("wide")) wide = true; if (DS.q.get("sel")) sel = +DS.q.get("sel");
  var AS = { mons: "assets/mons.png" }; for (var q = 0; q < 11; q++) AS["m" + q] = "assets/map" + q + ".png";
  DS.start({
    assets: AS, font: { rows: [], daku: "none" }, init: function (V) { ["b0", "b1", "mp", "rx", "ry", "tx", "ty", "px", "py", "wy"].forEach(function (k) { if (!(k in V)) V[k] = 255; }); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (dirty && !--dirty) DS.save("arle_ds", save); [drawMap, drawTeam, drawFight, drawBook][tab](V); K.tabs(TABS, tab, { bg: "#902040", on: "#fff4c8", on2: "#ffe080", off: "#e85080", off2: "#c02858", inkOn: "#902040", inkOff: "#fff", line: "#601028", z: 12.5 }); },
    tap: function (id) {
      if (!id) return; var V = DS.V; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (auto >= 10) auto = true; peek = null; } else if (id === "wide") wide = !wide; else if (id === "home") peek = null; else if (id.indexOf("to:") === 0) { var m = peek ? peek.m : V.mp, r = peek ? peek.r : V.ry * 8 + V.rx, e = exits(m, r)[+id.slice(3)]; if (e) { peek = { m: e[4], r: e[5], tx: e[6], ty: e[7], from: V.mp * 64 + V.ry * 8 + V.rx }; wide = false; } }
      else if (id.indexOf("who:") === 0) who = +id.slice(4); else if (id.indexOf("foe:") === 0) pick = +id.slice(4); else if (id === "heal") heal(); else if (id.indexOf("pg:") === 0) page = (page + +id.slice(3) + 7) % 7; else if (id.indexOf("mon:") === 0) sel = +id.slice(4); else if (id === "close") sel = -1; else if (id === "prev") step(-1); else if (id === "next") step(1);
    }
  });
})();
