/* スペースインベーダー：UFO の点は「撃った弾の数」で決まる．15 発で ひと回りする点の帯・出る時間と向き・のこりの敵・記録．見た目はセロハンを貼ったモニターとブラウン管 */
(function () {
  "use strict";
  var TBL = [0, 50, 50, 100, 150, 100, 100, 50, 300, 100, 100, 100, 50, 150, 100, 50], TABS = ["UFO", "せんきょう", "きろく", "おたすけ"], CY = "#40e0f8", GR = "#48f850", YE = "#f8f040", PU = "#d868f8", RD = "#ff4858", WH = "#f4f4ff";
  var tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, old = null, G = null, pop = null;
  var save = Object.assign({ best: 0, n300: 0, ufo: 0, shots: 0, hits: 0, last: [] }, DS.load("invadersfc_ds", {}));
  function persist() { DS.save("invadersfc_ds", save); } function say(s, t) { msg = s; msgT = t || 45; }
  if (save.font) { var im = new Image(); im.onload = function () { if (!IV.fontC) DS.font(im, { rows: IV.rows, daku: "none" }); }; im.src = save.font; } if (save.pic) Object.keys(save.pic).forEach(function (k) { var m = new Image(); m.onload = function () { if (!IV.pic[k]) IV.pic[k] = m; }; m.src = save.pic[k]; });
  IV.got = function () { try { save.font = IV.fontC.toDataURL(); save.pic = {}; Object.keys(IV.pic).forEach(function (k) { save.pic[k] = IV.pic[k].toDataURL(); }); persist(); } catch (e) {} };
  function sc(V) { var s = V.score; return ((s >> 12) * 1000 + (s >> 8 & 15) * 100 + (s >> 4 & 15) * 10 + (s & 15)); }
  function nextIdx(c) { c = c + 1 & 15; return c || 1; } function to300(c) { return ((8 - c) % 15 + 15) % 15 || 15; }      // いまの数 c から，300 点になる弾まで あと何発

  function update(V, first) {
    IV.tick(V); var on = V.on === 1; if (!on) { if (G && old && old.on) { if (!G.used && G.shots > 0) { save.best = Math.max(save.best, G.sc); save.last.unshift([G.sc, G.stage, G.shots, G.hits, G.n300]); save.last = save.last.slice(0, 7); persist(); } G.over = true; } old = { on: false }; return; }
    var s = sc(V); if (!G || !old || !old.on && (s === 0 || G.over) || old.on && s < old.s) G = { sc: s, stage: 1, shots: 0, hits: 0, n300: 0, ufo: 0, used: false };
    if (old && old.on && !first) { if (V.cnt !== old.cnt) { var d = ((V.cnt - old.cnt) % 15 + 15) % 15; if (d < 4) { G.shots += d; if (!G.used) save.shots += d; } } if (V.al < old.al && old.al - V.al < 6) { G.hits += old.al - V.al; if (!G.used) save.hits += old.al - V.al; } if (V.al === 55 && old.al < 12) G.stage++;
      if (V.hit && !old.hit) { var p = TBL[V.cnt] || 0; G.ufo++; G.hits++; pop = { p: p, t: DS.tick }; if (!G.used) { save.ufo++; save.hits++; if (p === 300) save.n300++; } if (p === 300) { G.n300++; DS.buzz(60); } persist(); } }
    G.sc = s; old = { on: true, s: s, cnt: V.cnt, al: V.al, hit: V.hit };
  }
  // ---- おたすけ（使ったゲームは記録に入れない） ----
  function call() { var V = DS.V; if (V.on !== 1) return say("ゲームが はじまってから さわってね"); if (V.ufo || V.ready) return say("UFOは もう きています"); if (V.al < 8) return say("敵が 8匹より 少ないと UFOは 出ません"); if (G) G.used = true; DS.writes([[0x7E0450, 1], [0x7E1A9E, 0], [0x7E1A9D, 2]]); say("UFOを よびました！"); DS.buzz(20); }
  function ship() { var V = DS.V; if (V.on !== 1 || V.ships < 1) return say("ゲームが はじまってから さわってね"); if (V.ships >= 6) return say("これいじょうは ふやせません"); if (G) G.used = true; DS.write(0x7E0395, V.ships + 1); say("砲台を ひとつ ふやしました"); DS.buzz(20); }

  // ---- 部品：ブラウン管 ----
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || WH, a || "left", max || 300, true); }
  function big(s, x, y, k, c, a) { var g = DS.g; s = String(s); g.save(); g.shadowColor = c; g.shadowBlur = 5 * k; DK.num(s, x, y, k, c, { al: a || "center" }); g.restore(); }
  function back() { DK.put("bk", 0, 0, 320, 240, function (g, w, h) { var R = DK.rnd(12), i; g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#04060c", "#0a0c1a", "#04050a"]); g.fillRect(0, 0, w, h); for (i = 0; i < 130; i++) { g.globalAlpha = 0.2 + R() * 0.6; g.fillStyle = "#fff"; var z = R() < 0.12 ? 1.2 : 0.6; g.fillRect(R() * w, R() * h, z, z); } g.globalAlpha = 1; }); }
  function scan() { DK.put("sc", 0, 0, 320, 214, function (g, w, h) { g.fillStyle = "rgba(0,0,0,.16)"; for (var y = 0; y < h; y += 2) g.fillRect(0, y, w, 0.9); g.fillStyle = DK.rad(g, w / 2, h / 2, 110, 210, ["rgba(0,0,0,0)", "rgba(0,0,0,.45)"]); g.fillRect(0, 0, w, h); }); }
  function film(x, y, w, h, c) { var g = DS.g; g.globalAlpha = 0.2; g.fillStyle = c; g.fillRect(x, y, w, h); g.globalAlpha = 0.5; g.fillRect(x, y, w, 0.7); g.fillRect(x, y + h - 0.7, w, 0.7); g.globalAlpha = 1; }
  var dye = {};
  function pic(n, x, y, z, c) { var im = IV.pic[n], g = DS.g; if (!im || !im.width) { g.fillStyle = c; (n === "ship" ? [[7, 0, 2], [6, 1, 4], [1, 3, 14], [0, 4, 16], [0, 5, 16], [0, 6, 16]] : [[4, 0, 8], [2, 1, 12], [1, 2, 14], [1, 3, 3], [6, 3, 4], [12, 3, 3], [0, 4, 16], [3, 5, 3], [10, 5, 3], [1, 6, 2], [13, 6, 2]]).forEach(function (r) { g.fillRect(x + (r[0] - 8) * z, y + (r[1] + 1) * z, r[2] * z, z + 0.3); }); return; } var k = n + c, t = dye[k]; if (!t || t.src !== im) { t = dye[k] = { src: im, c: DK.mk(im.width, im.height) }; var q = t.c.getContext("2d"); q.drawImage(im, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, im.width, im.height); } g.imageSmoothingEnabled = false; g.drawImage(t.c, x - im.width * z / 2, y, im.width * z, im.height * z); }
  function head(V) { DS.rect(0, 0, 320, 21, "#0a0e20"); DS.rect(0, 20, 320, 1, CY); if (msgT > 0) return txt(msg, 160, 5, 11, YE, "center", 300); if (V.on !== 1) return big("SPACE INVADERS", 160, 6, 1, CY); DS.text("SCORE", 8, 7, "#8fa8d8"); DS.text(DS.pad(sc(V), 4, "0"), 54, 7, WH); DS.text("STAGE", 112, 7, "#8fa8d8"); DS.text(String(G ? G.stage : 1), 158, 7, WH); for (var i = 0; i < Math.min(5, V.ships); i++) pic("ship", 194 + i * 16, 6, 0.8, GR); txt(G && G.used ? "おたすけ中" : "", 314, 6, 8.5, RD, "right", 46); }

  // ---- 1．UFO ----
  function drawUfo(V) {
    var g = DS.g, i, on = V.on === 1, c = on ? V.cnt : 0, nx = nextIdx(c), left = to300(c); back(); film(0, 22, 320, 44, CY); film(0, 66, 320, 76, RD); film(0, 142, 320, 71, GR); head(V);
    // レーダー
    DS.rect(14, 53, 292, 0.8, "#2a6a80"); if (!on) txt("ゲームが はじまると，UFOの 点と 時間が 出ます", 160, 36, 11, WH, "center", 296); else if (V.ufo) { var x = 14 + (V.ux - 24) / 184 * 292, r = V.dir ? -1 : 1; pic("ufo", x, 27 + Math.sin(DS.tick / 3) * 1, 1.35, V.hit ? YE : RD); for (i = 1; i < 4; i++) { g.globalAlpha = 0.7 - i * 0.18; g.fillStyle = CY; g.beginPath(); g.moveTo(x + r * (18 + i * 9), 38); g.lineTo(x + r * (13 + i * 9), 34); g.lineTo(x + r * (13 + i * 9), 42); g.fill(); } g.globalAlpha = 1; txt("UFOが とんでいる！", 160, 54, 9.5, YE, "center"); }
    else if (V.ready && V.al >= 8) txt("UFOが くるぞ！", 160, 34, 14, DS.tick & 4 ? RD : YE, "center"); else if (V.al < 8) txt("敵が 8匹より 少ない 間は，UFOは 出ません", 160, 36, 11, WH, "center", 296); else if (!V.low) txt("敵が 1段 下がると，UFOの 時計が 動きはじめます", 160, 36, 11, WH, "center", 296);
    else { var s = Math.ceil(V.ut / 60), side = V.dir; txt("つぎの UFOまで", 30, 34, 11, WH); big(DS.pad(s, 2, "0"), 146, 28, 2.4, s < 6 && DS.tick & 4 ? RD : CY); txt("びょう", 170, 38, 10, WH); arrow(side ? 296 : 212, 34, side ? -1 : 1); txt(side ? "右から くる" : "左から くる", side ? 282 : 226, 28, 11, YE, side ? "right" : "left", 66); txt("うつたびに 入れかわる", 254, 44, 7.6, "#8fc8d8", "center", 100); }
    // つぎの1発
    var p = TBL[nx], hot = left === 1; if (hot && DS.tick & 4) { g.globalAlpha = 0.28; DS.rect(0, 66, 320, 76, YE); g.globalAlpha = 1; } txt("つぎの 1発が UFOに 当たると", 14, 71, 11, WH, "left", 180); if (pop && DS.tick - pop.t < 30) big(pop.p + "!", 92, 88 - (DS.tick - pop.t) * 0.3, 4, pop.p === 300 ? YE : WH); else big(on ? String(p) : "---", 92, 87, 4, p === 300 ? YE : p >= 150 ? OR : WH); txt("てん", 148, 104, 11, WH); DS.rect(184, 72, 0.8, 62, "#60303c"); txt("300てんまで", 250, 71, 11, YE, "center", 120); if (on) { big(String(left), 236, 87, 4, hot ? YE : WH); txt("発め", 266, 104, 11, WH); } else big("--", 246, 87, 4, "#806070"); txt(hot ? "いまだ！ つぎの 1発！" : left <= 4 && on ? "あと すこし！ むだうちで 合わせよう" : "弾を 数えて ねらおう", 160, 127, 10.5, hot ? YE : "#ffb0b8", "center", 300);
    // 点の帯：つぎの弾から先の 9 発
    txt("これから うつ 弾の 点（15発で ひとまわり）", 14, 146, 10, "#b8ffc0"); for (i = 0; i < 9; i++) { var k = (nx - 1 + i) % 15 + 1, q = TBL[k], X = 9 + i * 34, w = 31, sp = q === 300; g.fillStyle = i === 0 ? "#173a20" : "#0a1a10"; DK.rr(g, X, 161, w, 46, 4); g.fill(); g.strokeStyle = sp ? YE : i === 0 ? GR : "#2c7038"; g.lineWidth = i === 0 || sp ? 2 : 1; g.stroke(); DS.rect(X + w / 2 - 0.8, 166, 1.6, 8, sp ? YE : "#80f890"); if (sp) pic("ufo", X + w / 2, 176, 0.9, YE); big(String(q), X + w / 2, sp ? 193 : 184, sp ? 1.15 : 1.05, sp ? YE : q === 150 ? OR : q === 100 ? WH : "#6fae78"); if (!on) { g.globalAlpha = 0.5; DS.rect(X, 161, w, 46, "#04060c"); g.globalAlpha = 1; } }
    scan();
  }
  var OR = "#ffa838";
  function arrow(x, y, d) { var g = DS.g; g.fillStyle = YE; g.beginPath(); g.moveTo(x + 8 * d, y); g.lineTo(x - 2 * d, y - 7); g.lineTo(x - 2 * d, y + 7); g.fill(); g.fillRect(x - (d > 0 ? 8 : -2), y - 2.6, 6, 5.2); }

  // ---- 2．せんきょう ----
  function drawMap(V) {
    var g = DS.g, i, on = V.on === 1, N = IV.grid, C = [YE, GR, CY], pts = [10, 20, 30], left = 0, low = 0; back(); film(0, 22, 218, 60, CY); film(0, 82, 218, 50, GR); film(0, 132, 218, 50, YE); film(0, 182, 218, 31, RD); head(V); if (!on || !N.length) { pic("inv2", 109, 60, 2.4, CY); pic("inv1", 109, 100, 2.4, GR); pic("inv0", 109, 140, 2.4, YE); txt("ゲームが はじまると のこりの 敵が 出ます", 109, 190, 10, WH, "center", 206); }
    else { var z = 218 / 224, y0 = 28; for (i = 0; i < N.length; i++) { var e = N[i]; if (!e.a) continue; left += pts[e.k]; if (e.y > low) low = e.y; } for (i = 0; i < N.length; i++) { e = N[i]; if (e.a) pic("inv" + e.k, (e.x - 16 + 8) * z, y0 + (e.y - 30) * 0.98, 0.98, C[e.k]); } if (V.ufo) pic("ufo", (V.ux - 16 + 12) * z, 26, 0.98, RD); pic("ship", (V.px - 16 + 16) * z, 192, 0.98, "#60f8f0"); DS.rect(4, 209, 210, 1.2, "#a02840"); }
    DS.rect(218, 22, 1, 191, "#405080"); var x = 270; txt("のこり", x, 27, 10.5, "#8fa8d8", "center"); big(on ? String(V.al) : "--", x, 41, 3, V.al <= 5 && on ? RD : WH); txt("ひき", 306, 54, 9, "#8fa8d8", "center"); txt("この面で とれる 点", x, 74, 9.6, "#8fa8d8", "center", 96); big(on ? String(left) : "--", x, 87, 2, YE); txt("侵略まで", x, 113, 10.5, "#8fa8d8", "center"); var d = on ? Math.max(0, Math.ceil((192 - low) / 8)) : 0; big(on && low ? String(d) : "--", x - 8, 127, 3, d <= 3 && on && DS.tick & 4 ? RD : d <= 6 ? OR : GR); txt("段", x + 26, 140, 11, WH); txt("命中率", x, 164, 10.5, "#8fa8d8", "center"); big(G && G.shots && on ? Math.min(100, Math.round(G.hits / G.shots * 100)) + "%" : "--", x, 178, 2, CY); txt(G && on ? G.shots + "発 うって " + G.hits + "発 命中" : "", x, 199, 8.6, WH, "center", 96); scan();
  }
  // ---- 3．きろく ----
  function drawLog(V) {
    var i, L = save.last, g = DS.g; back(); film(0, 22, 320, 62, CY); film(0, 84, 320, 129, GR); head(V); txt("いちばん 高い 点", 80, 27, 11, WH, "center"); big(DS.pad(save.best, 4, "0"), 80, 44, 3, YE); txt("300てんの UFO", 188, 27, 10, WH, "center", 92); pic("ufo", 172, 46, 1, YE); big(String(save.n300), 210, 47, 2, YE); txt("おとした UFO " + save.ufo, 188, 69, 9.5, "#b8e8f8", "center", 92); txt("ぜんぶの 命中率", 276, 27, 9.5, WH, "center", 80); big(save.shots ? Math.min(100, Math.round(save.hits / save.shots * 100)) + "%" : "--", 276, 47, 2, CY);
    txt("さいきん", 10, 88, 10.5, "#b8ffc0", "left", 46); ["点", "面", "うった 弾", "命中率", "300"].forEach(function (s, i) { txt(s, [84, 130, 184, 246, 296][i], 88.6, 9.5, "#80c890", "center", 50); }); if (!L.length) txt("1ゲーム おわると ここに のこります", 160, 142, 11.5, WH, "center", 280); L.forEach(function (r, i) { var y = 103 + i * 15.4; if (i % 2 === 0) { g.globalAlpha = 0.14; DS.rect(8, y - 2, 304, 15, GR); g.globalAlpha = 1; } DS.text(String(i + 1), 14, y + 2, "#80c890"); DS.ctext(DS.pad(r[0], 4, "0"), 84, y + 2, r[0] === save.best ? YE : WH); DS.ctext(String(r[1]), 130, y + 2, WH); DS.ctext(String(r[2]), 184, y + 2, WH); DS.ctext((r[2] ? Math.min(100, Math.round(r[3] / r[2] * 100)) : 0) + "%", 246, y + 2, CY); DS.ctext(String(r[4]), 296, y + 2, r[4] ? YE : "#5a7a60"); }); scan();
  }
  // ---- 4．おたすけ ----
  function drawHelp(V) {
    var g = DS.g, on = V.on === 1; back(); film(0, 22, 320, 191, PU); head(V); [["call", "ufo", "UFOを いま よぶ", "300てんの 練習に．敵が 8匹 いるときだけ", RD], ["ship", "ship", "砲台を ひとつ ふやす", "のこりが 6つに なるまで", GR]].forEach(function (q, i) { var y = 30 + i * 62; DK.card(12, y, 296, 54, { c: on ? "#2c1848" : "#181420", c2: on ? "#180c30" : "#100e18", line: on ? q[4] : "#443c54", lw: 2, r: 6, key: q[0] + on }); pic(q[1], 48, y + 13, i ? 1.7 : 1.5, on ? q[4] : "#5a5468"); txt(q[2], 86, y + 10, 14.5, on ? WH : "#807890", "left", 214); txt(q[3], 86, y + 32, 9.8, on ? "#c8b8e8" : "#605870", "left", 214); DS.hit(q[0], 8, y - 3, 304, 60); });
    txt("おたすけを 使った ゲームは，きろくに 入りません", 160, 158, 10.5, YE, "center", 300); txt("UFOの 点は，UFOが いなくても「うった 弾の 数」で すすみます．", 160, 178, 9.5, WH, "center", 304); txt("敵の いない すきまに うって，数を 合わせましょう．", 160, 193, 9.5, WH, "center", 304); scan();
  }

  DS.dbg = function () { var V = DS.V; return { on: V.on, al: V.al, cnt: V.cnt, dir: V.dir, ufo: [V.ready, V.ufo, V.hit, V.ux, V.ut, V.low], sc: sc(V), ships: V.ships, G: G, grid: IV.grid.length, font: !!IV.fontC, pics: Object.keys(IV.pic), best: save.best, n300: save.n300, last: save.last }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {}, init: function (V) { ["on", "al", "cnt", "dir", "ready", "ufo", "hit", "ux", "ut", "low", "ay", "score", "ships", "px", "who"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawUfo, drawMap, drawLog, drawHelp][tab](V); DK.tabs(TABS, tab, { bg: "#020308", on: "#48f850", on2: "#189828", off: "#16203c", off2: "#0a1020", inkOn: "#02140a", inkOff: "#a8c8ff", line: "#305088", z: 12.5 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "call") call(); else if (id === "ship") ship(); }
  });
})();
