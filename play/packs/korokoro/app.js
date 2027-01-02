/* コロコロカービィ 2画面目：木の台の上の迷路．地面の並びは本体 RAM（1 面を縦 8 部屋ずつ），置いてある物は RAM の別の表，絵と色は VRAM から．マスの組み立て表だけは build.py が ROM から取り出す（assets/meta.js）
 *  ちず   … 左に いまの場所の全体図，まんなかに 画面の 5 倍ほど広い まわりの図，右に 傾きの水平器と，いま転がっている向き・速さ
 *  もちもの… この場所に のこっている物の数と，近い物の方向
 *  きろく … 面ごとの いちばん短い時間と ★
 * 地面 本体 RAM $1000〜（2 枚め）：部屋（16×16 マス）が 横 2×縦 8．縦は部屋の番号を 8 で割った余り．置いてある物 $3000〜（部屋 0〜7），$4000〜（部屋 8〜15）も同じ並び */
(function () {
  "use strict";
  var K = window.DK, TABS = ["ちず", "のこり", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#402008";
  var save = Object.assign({ best: {}, icon: {}, zoom: 0, far: 0, rolls: 0 }, DS.load("korokoro_ds", {})), icons = {};
  function persist() { DS.save("korokoro_ds", save); }
  var age = 0, W = null, asking = false, art = null, META = [], sess = null, msg = "", msgT = 0, trail = [], maxV = 0;
  function say(s) { msg = s; msgT = 40; }
  function b64(t) { var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function be(b, i) { return b[i] << 8 | b[i + 1]; } function sb(b, i) { var v = be(b, i); return v > 32767 ? v - 65536 : v; }
  function on(V) { return V.scene === 1 && V.dim && V.dim.length === 8 && V.dim[0] > 0 && V.dim[0] <= 2 && V.dim[2] > V.dim[6] && V.dim[2] <= 32 && V.pos && V.pos.length === 6 && V.hud && V.hud[8] === 0xD3; }      // 下の帯に 体力の絵がある時だけ
  function area(V) { var x0 = V.dim[4], y0 = V.dim[6], x1 = V.dim[0] + (V.dim[1] ? 1 : 0), y1 = V.dim[2] + (V.dim[3] ? 1 : 0); return { x: x0, y: y0, w: Math.min(2, x1 - x0), h: Math.min(8, y1 - y0) }; }
  function where(V) { return { x: be(V.pos, 0) + 12, y: be(V.pos, 3) + 14 }; }
  // 画面の下の帯（窓の 1 行め）から，数字を読む．0〜9 は $C0〜$C9
  function digits(h, a, b) { var s = 0, any = false; for (var i = a; i <= b; i++) if (h[i] >= 0xC0 && h[i] <= 0xC9) { s = s * 10 + h[i] - 0xC0; any = true; } return any ? s : null; }

  // ---- 地面を組み立てる ----
  function load() {
    if (asking || !on(DS.V)) return; asking = true; var a = area(DS.V), set = DS.V.set & 7; VR.many([[0x05001000, 0x1000], [0x05003000, 0x2000], [VR.VRAM, 0x4000], [VR.PAL, 128], [VR.OAM, 160], [0xFFDC, 4], [0xFF40, 1]], function (r) {
      asking = false; if (!r || !on(DS.V)) return; var b = area(DS.V); if (b.x !== a.x || b.y !== a.y || b.w !== a.w || b.h !== a.h) return; if (!META[set] && window.META) META[set] = b64(window.META[set]); if (!META[set]) return;
      var pal = VR.rgb(r[3]), bright = 0, i; for (i = 0; i < 32; i++) bright += (pal[i] & 255) + (pal[i] >> 8 & 255) + (pal[i] >> 16 & 255); if (W && (bright > 32 * 765 * 0.93 || bright < 1500)) return;      // 白や黒に変わっていく途中は使わない
      var key = [a.x, a.y, a.w, a.h, set].join(), map = r[0], sig = 7; for (i = 0; i < 4096; i += 3) sig = (sig * 31 + map[i]) | 0; for (i = 0; i < 64; i++) sig = (sig * 31 + pal[i]) | 0; art = { v: r[2], pal: pal, oam: r[4], cam: r[5], lc: r[6][0] };
      var obj = []; for (var ry = 0; ry < a.h; ry++) for (var rx = 0; rx < a.w; rx++) { var y = a.y + ry, base = (y < 8 ? 0 : 0x1000) + ((y & 7) * 2 + a.x + rx) * 256; if (y > 15) continue; for (i = 0; i < 256; i++) { var id = r[1][base + i] & 127; if (id) obj.push([rx * 16 + (i & 15), ry * 16 + (i >> 4), id]); } }
      if (!W || W.key !== key || W.sig !== sig) { var p = VR.pic(a.w * 256, a.h * 256), M = META[set]; for (ry = 0; ry < a.h; ry++) for (rx = 0; rx < a.w; rx++) for (i = 0; i < 256; i++) { var m = map[((a.y + ry & 7) * 2 + a.x + rx) * 256 + i] * 8; for (var q = 0; q < 4; q++) { var at = M[m + q * 2], t = M[m + q * 2 + 1]; VR.gb(p, art.v, (t < 128 ? t + 256 : t) * 16 + (at & 8 ? 0x2000 : 0), pal.subarray((at & 7) * 4, (at & 7) * 4 + 4), rx * 256 + (i & 15) * 16 + (q & 1) * 8, ry * 256 + (i >> 4) * 16 + (q >> 1) * 8, at & 32, at & 64); } } W = { key: key, sig: sig, a: a, c: p.done(), set: set }; if (sess) sess.areas[key] = 1; }
      W.obj = obj; learn();
    });
  }
  // 画面に出ている物の絵を写して，地図の絵にする（物の番号ごと）
  function learn() { var cx = be(art.cam, 0), cy = be(art.cam, 2), tall = art.lc & 4 ? 2 : 1, got = 0, me = where(DS.V); W.obj.forEach(function (o) { if (save.icon[o[2]] || got) return; var wx = (W.a.x * 16 + o[0]) * 16, wy = (W.a.y * 16 + o[1]) * 16, sx = wx - cx, sy = wy - cy; if (sx < 2 || sx > 140 || sy < 2 || sy > 110 || Math.abs(wx + 8 - me.x) < 26 && Math.abs(wy + 8 - me.y) < 34) return; var p = VR.pic(16, 16), n = 0; for (var i = 39; i >= 0; i--) { var oy = art.oam[i * 4] - 16 - sy, ox = art.oam[i * 4 + 1] - 8 - sx, t = art.oam[i * 4 + 2], at = art.oam[i * 4 + 3], pal = art.pal.subarray(32 + (at & 7) * 4, 36 + (at & 7) * 4); if (ox < -3 || ox > 11 || oy < -3 || oy > 11 - (tall > 1 ? 8 : 0) + 3) continue; n++; for (var j = 0; j < tall; j++) VR.gb(p, art.v, ((tall > 1 ? t & 254 : t) + (at & 64 ? tall - 1 - j : j)) * 16 + (at & 8 ? 0x2000 : 0), pal, ox, oy + j * 8, at & 32, at & 64, true); } var ink = 0; for (i = 0; i < 256; i++) if (p.px[i]) ink++; if (n < tall || ink < 60) return; var c = p.done(); if (!c.toDataURL) return; save.icon[o[2]] = c.toDataURL(); icons[o[2]] = c; got = 1; persist(); }); }
  function icon(id) { if (icons[id]) return icons[id]; if (!save.icon[id]) return null; var im = new Image(); im.src = save.icon[id]; return (icons[id] = im); }

  // ---- 値が届くたび ----
  function update(V, first) {
    age++; if (first) { W = null; sess = null; } if (!on(V)) { if (sess && V.scene !== 1 && !sess.off) { sess.off = age; persist(); } if (V.scene === 0) W = null; return; }
    var a = area(V), key = [a.x, a.y, a.w, a.h, V.set & 7].join(); if (W && W.key !== key) W = null; if (!W && age % 3 === 0 || age % 10 === 0) load();
    if (!sess) sess = { areas: {}, star: 0 }; sess.off = 0; var v = Math.sqrt(Math.pow(sb(V.vel, 0), 2) + Math.pow(sb(V.vel, 2), 2)) / 256 * 60; sess.v = v; if (v < 700 && v > save.far) save.far = Math.round(v); save.rolls += v < 700 ? v / 160 : 0;      // 1 画面の幅＝160 点
    if (V.hud && V.hud.length === 20) { sess.time = digits(V.hud, 17, 19); sess.star = digits(V.hud, 13, 15); sess.score = digits(V.hud, 0, 7); } if (age % 200 === 0) persist();
  }

  // ---- 絵 ----
  function wood() { K.put("wood", 0, 0, 320, 240, function (g, w, h) { K.paint.wood(g, w, h, { n: 6, c: ["#d8a058", "#cc9048", "#e0ac68"], line: "#8a5420", seed: 6 }); g.fillStyle = K.rad(g, 160, 100, 70, 240, ["rgba(255,240,200,.28)", "rgba(90,40,0,.35)"]); g.fillRect(0, 0, w, h); }); }
  function tray(x, y, w, h) { var g = DS.g; K.rr(g, x - 5, y - 5, w + 10, h + 10, 5); g.fillStyle = K.grad(g, x, y, x + w, y + h, ["#f0c888", "#8a5020"]); g.fill(); g.strokeStyle = "#5c3010"; g.lineWidth = 1; g.stroke(); DS.rect(x - 1.5, y - 1.5, w + 3, h + 3, "#3c1c08"); DS.rect(x, y, w, h, "#58c8f0"); }
  function label(s, x, y, w, c) { K.tag(s, x, y, { bg: c || "#8a4818", z: 9.5, r: 6, w: w }); }
  function card(x, y, w, h, s) { K.card(x, y, w, h, { c: "#fff8e4", c2: "#f4dcae", line: "#8a5020", lw: 1.4, r: 8, key: "c" }); if (s) label(s, x + 7, y - 5, Math.min(w - 14, K.fitw(s, 9.5) + 14)); }
  function kirby(x, y, r) { var g = DS.g; g.fillStyle = "#901030"; g.beginPath(); g.arc(x, y, r + 1.1, 0, 7); g.fill(); g.fillStyle = "#ff6880"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (r > 3.4) { g.fillStyle = INK; g.fillRect(x - r * 0.38, y - r * 0.42, r * 0.24, r * 0.5); g.fillRect(x + r * 0.14, y - r * 0.42, r * 0.24, r * 0.5); } }
  function thing(o, x, y, s) { var im = icon(o[2]), g = DS.g; if (im && im.width) { g.imageSmoothingEnabled = false; g.drawImage(im, x, y, s, s); } else { g.fillStyle = "#fff"; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.36, 0, 7); g.fill(); g.fillStyle = "#e040a0"; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.26, 0, 7); g.fill(); } }
  function waiting(V) { var g = DS.g; kirby(160 + Math.sin(DS.tick / 12) * 70, 120, 20); K.fitx(V.scene === 4 ? "もういちど がんばろう" : "コースで ちずが ひらきます", 160, 160, 14, INK, "center", 260, true); }

  // ---- 1．ちず ----
  function drawMap(V) {
    wood(); var g = DS.g; if (!on(V) || !W) return waiting(V); var a = W.a, p = where(V), wx = p.x - a.x * 256, wy = p.y - a.y * 256, i, cw = a.w * 256, ch = a.h * 256;
    // 全体
    var s = Math.min(52 / cw, 200 / ch), sw = cw * s, sh = ch * s, sx = 10 + (52 - sw) / 2, sy = 7 + (200 - sh) / 2; tray(sx, sy, sw, sh); g.imageSmoothingEnabled = true; g.drawImage(W.c, sx, sy, sw, sh); W.obj.forEach(function (o) { g.fillStyle = "#fff"; g.fillRect(sx + (o[0] * 16 + 8) * s - 1.3, sy + (o[1] * 16 + 8) * s - 1.3, 2.6, 2.6); });
    // まわり
    var z = save.zoom ? 1 : 0.5, VW = 158, VH = 200, X = 76, Y = 7, vx = Math.max(0, Math.min(Math.max(0, cw - VW / z), wx - VW / z / 2)), vy = Math.max(0, Math.min(Math.max(0, ch - VH / z), wy - VH / z / 2)); if (cw < VW / z) vx = (cw - VW / z) / 2; if (ch < VH / z) vy = (ch - VH / z) / 2; tray(X, Y, VW, VH); g.save(); g.beginPath(); g.rect(X, Y, VW, VH); g.clip(); g.imageSmoothingEnabled = z < 1; g.drawImage(W.c, X - vx * z, Y - vy * z, cw * z, ch * z);
    W.obj.forEach(function (o) { var x = X + (o[0] * 16 - vx) * z, y = Y + (o[1] * 16 - vy) * z; if (x > X - 20 && x < X + VW && y > Y - 20 && y < Y + VH) thing(o, x, y, 16 * z); });
    var cx = X + (be(V.cam, 0) - a.x * 256 - vx) * z, cy = Y + (be(V.cam, 2) - a.y * 256 - vy) * z; g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.strokeRect(cx, cy, 160 * z, 134 * z); g.setLineDash([]);
    var bx = X + (wx - vx) * z, by = Y + (wy - vy) * z, vX = sb(V.vel, 0) / 256 * 60 * z, vY = sb(V.vel, 2) / 256 * 60 * z, len = Math.sqrt(vX * vX + vY * vY); if (len > 4 && len < 400) { var k = Math.min(1, 60 / len); g.strokeStyle = "#fff"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + vX * k, by + vY * k); g.stroke(); g.strokeStyle = "#f02050"; g.lineWidth = 2.6; g.stroke(); g.lineCap = "butt"; K.star(bx + vX * k, by + vY * k, 5, "#f02050"); } kirby(bx, by, 9 * z + 1); g.restore();
    g.strokeStyle = "#f02050"; g.lineWidth = 1.2; g.strokeRect(sx + Math.max(0, vx) * s, sy + Math.max(0, vy) * s, Math.min(sw, VW / z * s), Math.min(sh, VH / z * s)); kirby(sx + wx * s, sy + wy * s, 3.2);
    K.btn("zoom", X + VW - 40, Y + VH - 22, 37, 19, save.zoom ? "ひろく" : "大きく", false, { c: "#8a4818", c2: "#5c2c08", ink: "#fff0d0", line: "#fff0d0", z: 9.5 });
    // 傾き（水平器）
    card(246, 13, 68, 84, "かたむき"); var R = 26, tx = 280, ty = 60, dx = sb(V.tilt, 0), dy = sb(V.tilt, 3); g.fillStyle = "#5c3010"; g.beginPath(); g.arc(tx, ty, R + 3, 0, 7); g.fill(); g.fillStyle = K.rad(g, tx - 8, ty - 8, 2, R + 6, ["#f4ffb0", "#a8d830", "#5c9810"]); g.beginPath(); g.arc(tx, ty, R, 0, 7); g.fill(); g.strokeStyle = "rgba(40,70,0,.55)"; g.lineWidth = 0.9; [9, 18].forEach(function (r) { g.beginPath(); g.arc(tx, ty, r, 0, 7); g.stroke(); }); g.beginPath(); g.moveTo(tx - R, ty); g.lineTo(tx + R, ty); g.moveTo(tx, ty - R); g.lineTo(tx, ty + R); g.stroke(); var ux = Math.max(-1, Math.min(1, dx / 14)), uy = Math.max(-1, Math.min(1, dy / 14)); kirby(tx + ux * 18, ty + uy * 18, 7);
    card(246, 108, 68, 46, "はやさ"); var sp = Math.min(999, Math.round(sess && sess.v || 0)); K.fitx(String(sp), 306, 119, 18, INK, "right", 54, true); DS.rect(252, 142, 56, 6, "#d8b078"); DS.rect(252, 142, 56 * Math.min(1, sp / 240), 6, sp > 160 ? "#f02050" : "#58a820");
    card(246, 165, 68, 42, (V.stage < 32 ? (V.stage >> 2) + 1 + "-" + ((V.stage & 3) + 1) + "　" : "") + "のこり"); K.fitx(sess && sess.time !== null && sess.time !== undefined ? String(sess.time) : "―", 280, 177, 20, sess && sess.time < 40 ? "#d01838" : INK, "center", 54, true);
  }

  // ---- 2．のこり ----
  function drawLeft(V) {
    wood(); var g = DS.g; if (!on(V) || !W) return waiting(V); var a = W.a, p = where(V), wx = p.x - a.x * 256, wy = p.y - a.y * 256, by = {}; W.obj.forEach(function (o) { var d = Math.sqrt(Math.pow(o[0] * 16 + 8 - wx, 2) + Math.pow(o[1] * 16 + 8 - wy, 2)), q = by[o[2]] || (by[o[2]] = { id: o[2], n: 0, d: 1e9 }); q.n++; if (d < q.d) { q.d = d; q.o = o; } }); var L = Object.keys(by).map(function (k) { return by[k]; }).sort(function (x, y) { return (save.icon[y.id] ? 1 : 0) - (save.icon[x.id] ? 1 : 0) || x.d - y.d; });
    card(8, 13, 304, 196, "この場所の 物や しかけ　" + W.obj.length + "こ"); L.slice(0, 15).forEach(function (q, i) { var x = 15 + i % 3 * 98, y = 25 + (i / 3 | 0) * 30, t = Math.atan2(q.o[1] * 16 + 8 - wy, q.o[0] * 16 + 8 - wx); K.rr(g, x, y, 94, 27, 5); g.fillStyle = "rgba(138,80,32,.14)"; g.fill(); thing(q.o, x + 3, y + 3, 64 / 3); K.fitx("×" + q.n, x + 29, y + 6, 13, INK, "left", 26, true); g.save(); g.translate(x + 66, y + 13.5); g.rotate(t); g.fillStyle = "#d01850"; g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -6); g.lineTo(-2, 0); g.lineTo(-5, 6); g.fill(); g.restore(); K.fitx(String(Math.max(1, Math.round(q.d / 16))), x + 91, y + 8, 10, "#8a5020", "right", 14, true); }); if (!L.length) K.fitx("ぜんぶ なくなりました", 160, 104, 14, INK, "center", 260, true);
    K.fitx("絵は，見つけた時に うつります．数字は 近い物までの マス数", 160, 197, 8.5, "#8a5020", "center", 290, true);
  }

  // ---- 3．きろく ----
  function drawRec(V) {
    wood(); var g = DS.g; card(8, 13, 148, 196, "ころころ きろく"); kirby(82, 62 + Math.abs(Math.sin(DS.tick / 7)) * -14, 22); [["いちばん はやく", save.far, "点／秒"], ["ころがった きょり", Math.round(save.rolls / 10), "画面ぶん"]].forEach(function (q, i) { K.fitx(q[0], 82, 98 + i * 50, 11, "#8a5020", "center", 130, true); K.fitx(String(q[1]), 82, 111 + i * 50, 21, INK, "center", 130, true); K.fitx(q[2], 82, 134 + i * 50, 8.5, "#a87848", "center", 130, true); });
    var ids = Object.keys(save.icon); card(166, 13, 146, 196, "見つけた物　" + ids.length + "しゅるい"); ids.slice(0, 42).forEach(function (id, i) { thing([0, 0, id], 174 + i % 6 * 22.5, 26 + (i / 6 | 0) * 25, 64 / 3); }); if (!ids.length) K.fitx("まだ ありません", 239, 104, 12, "#a87848", "center", 120, true);
  }
  DS.dbg = function () { var V = DS.V; return { on: on(V), W: W && { key: W.key, obj: W.obj.length, a: W.a }, p: on(V) ? where(V) : null, sess: sess, icons: Object.keys(save.icon) }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["scene", "set", "left", "stage"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update, closed: persist,
    draw: function (g, V) { [drawMap, drawLeft, drawRec][tab](V); K.tabs(TABS, tab, { bg: "#5c2c08", on: "#fff8e4", on2: "#f4dcae", off: "#b06828", off2: "#7c4010", inkOn: INK, inkOff: "#fff0d0", line: "#3c1c08", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "zoom") { save.zoom = save.zoom ? 0 : 1; persist(); } }
  });
})();
