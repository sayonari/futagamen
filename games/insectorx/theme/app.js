/* インセクターX 2画面目 ―― 虫たいじの空（読むだけ．書き込みはしない）
 *  出撃 … いまの装備で本当に撃っている小さな空（DS.ext のとき），武器・スピード，この 1 機のがんばり
 *  戦績 … 自己ベスト，最近の出撃，どのラウンドでやられたか
 * 番地と確かめ方は NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), INK = "#2c2038", SUB = "#806848", HOT = "#d82818", BLUE = "#2850d8", over = false, t0 = 0, s0 = 0, now = 0;      // この 1 機の始まり（届いた回数．1 回＝約 0.1 秒）と，そのときの得点
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  var MAIN = ["ひとすじの弾", "ならぶ 2 発", "青い 2 発", "ひろがる弾", "まん中に 波", "大きな波"], SUBW = ["プロペラ爆弾", "リング", "大ミサイル", "子ミサイル"];      // 名前は見た目から（ゲームの正式な名前ではない．NOTES.md）
  var CFG = {
    key: "insectorx_ds", stages: 8, word: "ROUND", finalDeath: true,
    playing: function (V) { return V.mode < 128 && V.lives < 10 && !over; },      // ゲームオーバーは $D7 が 1 減ったことで知る
    lives: function (V) { return V.lives; }, stage: function (V) { return DS.ext ? EXT.stage(V) : 1; }, score: function (V) { return bcd(V.sc0) * 100 + bcd(V.sc1) * 10000 + bcd(V.sc2) * 1000000; },
    equip: function (V) { if (DS.ext) { var s = EXT.debug().state; if (s.eq) return [[MAIN[s.eq[0]] || "ふしぎな弾", true], [SUBW[s.eq[1]], s.sub], ["スピード", String(s.eq[2] + 1)]]; } return [["残機", String(V.lives)], ["この 1 機", ((now - t0) / 10).toFixed(0) + "秒"]]; },
    update: function (V, P, play) {
      now++; if (P && V.cont === P.cont - 1 && V.lives === 0) over = true; if (over && V.lives > 0) over = false; if (!play) { t0 = now; s0 = 0; return; } if (!P || !CFG.playing(P)) { t0 = now; s0 = CFG.score(V); }
      if (P && V.lives !== P.lives) { var sv = LOG.save, sec = Math.round((now - t0) / 10), pt = CFG.score(V) - s0; if (V.lives === P.lives - 1) { if (sec > (sv.x.sec || 0)) sv.x.sec = sec; if (pt > (sv.x.pt || 0)) sv.x.pt = pt; LOG.persist(); } t0 = now; s0 = CFG.score(V); }      // 残機が変わった：この 1 機の記録を締める
    }
  };
  LOG.init(CFG); var ps = 0;
  function update(V, first) { if (first) EXT.reset(); if (DS.ext && EXT.update(V) && !first) { DK.kick("up"); DS.buzz(20); } LOG.update(V, first); var s = CFG.score(V); if (s > ps) DK.kick("hit"); ps = s; }
  // ---- 絵 ----
  function bg() { DK.put("sand", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#c8b428", "#a08410"]); g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(70,50,0,.35)"; g.lineWidth = 1; for (var y = 0; y < 17; y++) { g.beginPath(); g.moveTo(0, y * 15); g.lineTo(w, y * 15); g.stroke(); for (var x = 0; x < 12; x++) { g.beginPath(); g.moveTo(x * 30 + (y & 1) * 15, y * 15); g.lineTo(x * 30 + (y & 1) * 15, y * 15 + 15); g.stroke(); } } }); }
  function card(x, y, w, h) { DK.card(x, y, w, h, { c: "#fff8d8", c2: "#f4e4a0", line: "#5c4808", lw: 1.5, r: 6, key: "c", dull: true }); }
  function sky(V, p) {
    var g = DS.g, S = DS.ext ? EXT.debug().state : {}, eq = p && S.eq || [0, 0, 0], T = DS.tick, hx = 74, hy = 68 + Math.sin(T / 14) * 14, i, t; card(5, 5, 310, 122); g.save(); DK.rr(g, 9, 9, 302, 114, 4); g.clip(); g.imageSmoothingEnabled = false;
    g.fillStyle = "#4040ff"; g.fillRect(9, 9, 302, 114); if (DK.has("sky")) DK.art("sky", 9, -86, 1.2); else { g.fillStyle = "#e4e594"; g.fillRect(9, 80, 302, 20); g.fillStyle = "#6c7000"; g.fillRect(9, 96, 302, 30); }
    for (i = 0; i < 3; i++) { var ph = (T * (1.6 + i * 0.3) + i * 120) % 300, bx = 330 - ph, by = 40 + i * 30 + Math.sin(T / 9 + i * 2) * 7, n = i === 1 ? (T & 4 ? "bee" : "bee2") : "bug", hitx = 210 - i * 18; if (p && ph > 120 + i * 18) { if (ph < 132 + i * 18) DK.artc("boom", hitx, by, 1.4); } else DK.artc(n, bx, by, 1.33); }
    if (p) for (i = 0; i < 4; i++) { var sx = hx + 30 + (T * 7 + i * 62) % 248, k = "m" + Math.min(eq[0], 5), sp = eq[0] === 3 || eq[0] === 4 ? 1 : 0; if (sp) { var o = (sx - hx) * 0.28; DK.artc("ball", sx, hy - o, 1.4); DK.artc("ball", sx, hy + 6 + o, 1.4); DK.artc(eq[0] === 3 ? "m2" : "m5", sx + 10, hy + 6, eq[0] === 3 ? 1.33 : 0.7); } else DK.artc(k, sx, hy + 5, 1.5); }
    if (p && S.sub) { var q = (T * 5) % 260; if (eq[1] === 2) DK.artc("s2", hx + q, hy + 22, 1.33); else DK.artc("s" + eq[1], hx + q, hy + 20 + Math.sin(q / 26) * 18, 1.33); }
    DK.artc((DS.ext && S.girl ? "girl" : "boy") + (p && S.sub ? "m" : ""), hx, hy, 2, { flip: false }); if (DS.ext && p) for (i = 0; i <= eq[2]; i++) { g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(12 + (T * 9 + i * 23) % 40, hy - 14 + i * 9, 16, 1.2); }
    t = DK.t("up", 24); if (t >= 0) { DK.sticker("item", hx, hy - 34 - t * 12, 1.4, {}); DK.txt("パワーアップ！", 176, 54, 20, "#ffe860", "center", HOT); } t = DK.t("dead", 20); if (t >= 0) { DK.artc("boom", hx, hy, 3 + t * 2, { a: 1 - t }); g.fillStyle = "rgba(255,255,255," + 0.6 * (1 - t) + ")"; g.fillRect(9, 9, 302, 114); } g.restore();
    DK.tag(!p ? "虫たいじ 発進！" : DS.ext ? "ROUND " + S.stage : "虫たいじ中", 14, 13, { z: 11, bg: HOT }); if (p) { DK.num(CFG.score(V), 304, 15, 1.67, "#fff", { al: "right", edge: "#201040" }); var r = DS.ext && EXT.row(S.stage), hi = DS.ext ? S.high : 0; if (hi) DK.tag(CFG.score(V) >= hi ? "ハイスコア 更新中！" : "ハイスコアまで " + (hi - CFG.score(V)), 14, 107, { z: 9, bg: "#201040c0" }); }
  }
  function pips(x, y, n, m, c) { for (var i = 0; i < m; i++) { DS.g.fillStyle = i <= n ? c : "#d8c890"; DK.rr(DS.g, x + i * 11, y, 9, 5, 1.5); DS.g.fill(); } }
  function drawFly(V) {
    var g = DS.g, p = LOG.play(V), S = DS.ext ? EXT.debug().state : {}, eq = p && S.eq || [0, 0, 0], x = LOG.save.x, sec = p ? Math.floor((now - t0) / 10) : 0, pt = p ? CFG.score(V) - s0 : 0, i; bg(); sky(V, p);
    if (DS.ext) {
      card(5, 131, 112, 38); DS.sys("ショット", 13, 135, 9, SUB); DK.fitx(MAIN[eq[0]] || "ふしぎな弾", 61, 146, 11, INK, "center", 100, true); pips(28, 160, Math.min(eq[0], 5), 6, HOT);
      card(121, 131, 112, 38); DS.sys("ミサイル", 129, 135, 9, SUB); if (p && S.sub) { DK.artc("s" + eq[1], 143, 156, DK.fit("s" + eq[1], 24, 18, 1.33)); DK.fitx(SUBW[eq[1]], 194, 150, 11, INK, "center", 72, true); } else DS.sys("まだ ない", 177, 149, 11, "#b09860", "center");
      card(237, 131, 78, 38); DS.sys("スピード", 245, 135, 9, SUB); for (i = 0; i < 4; i++) { g.fillStyle = p && i <= eq[2] ? BLUE : "#d8c890"; g.beginPath(); g.moveTo(248 + i * 15, 147); g.lineTo(255 + i * 15, 147); g.lineTo(262 + i * 15, 155); g.lineTo(255 + i * 15, 163); g.lineTo(248 + i * 15, 163); g.lineTo(255 + i * 15, 155); g.fill(); }
    } else { card(5, 131, 310, 38); DS.sys("自己ベスト", 13, 143, 11, SUB); DK.num(LOG.save.best, 180, 143, 2, HOT, { al: "right" }); DS.sys("やられた数 " + LOG.save.total, 305, 143, 11, INK, "right"); }
    card(5, 173, 228, 38); DS.sys("この 1 機で", 13, 177, 9, SUB); DK.bold(sec + " 秒", 100, 187, 15, x.sec && sec > x.sec ? HOT : INK, "right"); DK.bold(pt + " 点", 224, 187, 15, x.pt && pt > x.pt ? HOT : INK, "right"); DS.sys("記録 " + (x.sec || 0) + " 秒・" + (x.pt || 0) + " 点", 224, 177, 9, SUB, "right"); DS.rect(13, 205, 210, 2, "#d8c890"); DS.rect(13, 205, 210 * Math.min(1, pt / Math.max(x.pt || 0, 1000)), 2, HOT);
    card(237, 173, 78, 38); DS.sys("残機", 245, 177, 9, SUB); if (p) for (i = 0; i < Math.min(V.lives, 3); i++) DK.artc(S.girl ? "girl" : "boy", 254 + i * 22, 198, 0.67); if (p && !V.lives) DS.sys("ラスト！", 276, 192, 12, HOT, "center"); if (p && V.lives > 3) DS.sys("+" + (V.lives - 3), 311, 177, 9, INK, "right");
  }
  function drawLog() { bg(); LOG.page({ card: card, ink: INK, sub: SUB, hot: HOT, acc: BLUE, icon: "bug" }); }
  DS.dbg = function () { return { ext: EXT.debug(), log: LOG.dbg ? LOG.dbg() : null, t: now - t0, s0: s0 }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" }, init: function (V) { var o = { mode: 132, lives: 0, cont: 0, sc0: 0, sc1: 0, sc2: 0 }; for (var k in o) if (!(k in V)) V[k] = o[k]; }, update: update,
    draw: function (g, V) { if (tab === 1) drawLog(); else { tab = 0; drawFly(V); } DK.tabs(["出撃", "戦績"], tab, { bg: "#3c3000", on: "#fff8d8", on2: "#f4e4a0", off: "#3848c8", off2: "#202c88", inkOn: HOT, inkOff: "#e0e4ff", line: "#201800", icons: ["boy", "bug"], z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else LOG.tap(id); }
  });
})();
