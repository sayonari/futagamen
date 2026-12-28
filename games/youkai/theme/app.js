/* 妖怪道中記（ファミコン） 2画面目
 *  ようす   … ピオス（信仰心）・お金・体力・ステージ．ピオスは大きなグラフと，ゲームの中で調べられている境目（8000／10000／20000）つき．
 *             これから足される分（まだ画面に出ていない分）も出す
 *  もちもの … 持ち物 11 種と おふだ の数（絵はゲームの HUD と同じ）
 *  きろく   … ピオスとお金が「いつ・どのステージで・いくつ」増減したかの記録（自分で考えた工夫）．ステージごとの合計
 * ファミコン版ではピオスは上画面にも出ている（隠し値ではなかった）．結末（天界〜地獄）の見込みは，分かれ目を確かめられなかったので出していない．
 */
(function () {
  "use strict";
  var W = 320, H = 240, TOP = 0, BOT = H - DS.TAB_H;
  var TABS = ["ようす", "もちもの", "きろく"], tab = +(DS.q.get("tab") || 0);
  var store = DS.load("youkai_ds", null) || { v: 1, log: [], sum: {} };
  var prev = null, stable = 0, dirty = false, confirmReset = 0, last = null;
  var MARKS = [8000, 10000, 20000];

  function digits(V, p) {           // 文字コードの桁（下から 百の位）→ 数．正しい形でなければ null
    var n = 0, m = 1;
    for (var i = 0; i < 5; i++) { var c = V[p + i]; if (c === undefined) return null; if (c === 0) c = 0x30; if (c < 0x30 || c > 0x39) return null; n += (c - 0x30) * m; m *= 10; }
    return n * 100;
  }
  function read(V) {
    var pi = digits(V, "pi"), mo = digits(V, "mo");
    if (pi === null || mo === null || V.power > 16 || V.stage < 1 || V.stage > 5) return null;
    var pending = (V.pend < 128 ? V.pend : 0) + (V.pend2 < 128 ? V.pend2 : 0);
    if (DS.ext && Array.isArray(V.piQueue) && V.piQueue.length === 7) {
      pending = (V.piQueue[0] + V.piQueue[6]) & 255; if (pending >= 128) pending -= 256;
    }
    return { pi: pi, mo: mo, power: V.power, stage: V.stage, pend: pending };
  }
  function persist() { DS.save("youkai_ds", store); dirty = false; }
  function add(kind, d, s) {
    var L = store.log, e = L[L.length - 1], now = Date.now();
    if (e && e.k === kind && e.s === s.stage && (d > 0) === (e.d > 0) && now - e.t < 4000) { e.d += d; e.t = now; e.v = kind === "p" ? s.pi : s.mo; }   // 続けて増えた分は 1 行にまとめる
    else L.push({ k: kind, d: d, s: s.stage, t: now, v: kind === "p" ? s.pi : s.mo });
    if (L.length > 60) L.shift();
    var S = store.sum[s.stage] || (store.sum[s.stage] = { pu: 0, pd: 0, mu: 0, md: 0 });
    if (kind === "p") { if (d > 0) S.pu += d; else S.pd -= d; } else { if (d > 0) S.mu += d; else S.md -= d; }
    dirty = true;
  }
  function update(V, first) {
    var s = read(V);
    if (!s) { prev = null; return; }
    last = s;
    if (prev) {
      // はじめから（ピオスもお金も 0 に戻った）ときは増減として数えない
      var reset = s.pi === 0 && s.mo === 0 && (prev.pi > 0 || prev.mo > 0);
      if (!reset) {
        if (s.pi !== prev.pi) add("p", s.pi - prev.pi, s);
        if (s.mo !== prev.mo) add("m", s.mo - prev.mo, s);
      }
    }
    prev = s;
  }

  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function drawMain(g, V) {
    var s = last;
    if (!s) { DS.sys("妖怪道中記", W / 2, 60, 16, "y", "center"); DS.sys("ゲームを はじめると ここに でます", W / 2, 100, 11, "g", "center"); return; }
    DS.sys("ステージ " + s.stage, 6, 4, 12, "y");
    DS.sys("POWER", 110, 6, 10, "w"); DS.bar(152, 6, 130, 10, s.power, 16, s.power <= 4 ? "r" : "c"); DS.sys(s.power + "/16", 316, 6, 10, "w", "right");
    DS.rect(0, 22, W, 1, "#606060");
    // ピオス
    DS.sys("PIOUS（ピオス）", 6, 28, 11, "p"); DS.sys(comma(s.pi), 314, 24, 20, "w", "right");
    var bx = 10, bw = 300, by = 52, max = 20000;
    DS.bar(bx, by, bw, 14, s.pi, max, "p");
    if (s.pend > 0) { var x0 = bx + 2 + Math.round((bw - 4) * Math.min(1, s.pi / max)), x1 = bx + 2 + Math.round((bw - 4) * Math.min(1, (s.pi + s.pend * 100) / max)); g.fillStyle = "#f8d878"; g.fillRect(x0, by + 2, Math.max(1, x1 - x0), 10); }
    for (var i = 0; i < MARKS.length; i++) {
      var mx = bx + 2 + Math.round((bw - 4) * MARKS[i] / max), ok = s.pi >= MARKS[i];
      g.fillStyle = ok ? "#58d854" : "#fff"; g.fillRect(mx - 1, by - 3, 1, 20);
      DS.sys(comma(MARKS[i]), i === 2 ? bx + bw : mx + (i === 0 ? -2 : 2), by + 18, 9, ok ? "n" : "w", i === 1 ? "left" : "right");
    }
    DS.sys("0", bx, by + 18, 9, "g");
    if (s.pend !== 0) DS.sys("反映待ち " + (s.pend > 0 ? "＋" : "−") + comma(Math.abs(s.pend * 100)) + " → " + comma(Math.max(0, Math.min(20000, s.pi + s.pend * 100))), 314, by + 30, 9, s.pend > 0 ? "y" : "r", "right");
    var nx = null; for (i = 0; i < MARKS.length; i++) if (s.pi < MARKS[i]) { nx = MARKS[i]; break; }
    if (!s.pend) DS.sys(nx ? "つぎの さかいめ " + comma(nx) + " まで あと " + comma(nx - s.pi) : "いちばん うえ（20,000）に とどいた", 10, by + 30, 9, nx ? "w" : "n");
    DS.sysWrap("さかいめ＝ゲームの プログラムが ピオスを しらべている あたい（8,000 みまん／10,000 いじょう／ちょうど 20,000）。どの けつまつに なるかは たしかめられて いません。", 10, by + 44, 300, 8, "g", 10);
    DS.rect(0, 130, W, 1, "#606060");
    // お金
    DS.sys("MONEY（おかね）", 6, 138, 11, "y"); DS.sys(comma(s.mo), 314, 134, 20, "w", "right");
    var S = store.sum[s.stage] || { pu: 0, pd: 0, mu: 0, md: 0 };
    DS.sys("この ステージで", 6, 164, 9, "c");
    DS.sys("ピオス ＋" + comma(S.pu) + " / −" + comma(S.pd), 84, 164, 9, "w"); DS.sys("おかね ＋" + comma(S.mu) + " / −" + comma(S.md), 84, 176, 9, "w");
    var L = store.log, e = L[L.length - 1];
    if (e) { DS.sys("さいごの うごき", 6, 194, 9, "c"); DS.sys((e.k === "p" ? "ピオス " : "おかね ") + (e.d > 0 ? "＋" : "−") + comma(Math.abs(e.d)), 84, 193, 10, e.d > 0 ? "n" : "r"); }
  }
  function drawItems(g, V) {
    var s = last;
    DS.sys("もちもの", 6, 4, 12, "y");
    if (!s) { DS.sys("ゲームを はじめると ここに でます", 10, 40, 11, "g"); return; }
    var im = DS.img.icons, okImg = im && im.naturalWidth;
    for (var i = 0; i < 12; i++) {
      var x = 14 + (i % 4) * 76, y = 28 + Math.floor(i / 4) * 58, n = V["it" + i] | 0;
      DS.rect(x, y, 68, 50, n ? "#202840" : "#141414"); 
      if (okImg) { g.globalAlpha = n ? 1 : 0.25; g.drawImage(im, i * 16, 0, 16, 16, x + 6, y + 9, 32, 32); g.globalAlpha = 1; }
      else DS.sys(String(i + 1), x + 22, y + 14, 14, n ? "w" : "g", "center");
      DS.sys(n ? (i === 11 || n > 1 ? "×" + n : "あり") : "なし", x + 64, y + 18, 10, n ? "w" : "g", "right");
    }
    DS.sys("えは ゲームの がめんと おなじ ならび。さいごは おふだ の かず。", 6, 202, 8, "g");
  }
  function ago(t) { var s = Math.max(0, (Date.now() - t) / 1000 | 0); return s < 60 ? s + "びょうまえ" : s < 3600 ? (s / 60 | 0) + "ふんまえ" : (s / 3600 | 0) + "じかんまえ"; }
  function drawLog(g, V) {
    DS.sys("ピオスと おかねの きろく", 6, 4, 12, "y");
    var L = store.log, n = Math.min(L.length, 10), i;
    if (!L.length) DS.sysWrap("ピオスや おかねが ふえたり へったり すると、いつ・どの ステージで・いくつ かわったかを ここに のこします。\nなにを すると ピオスが かわるのかを たしかめるのに つかえます。", 10, 30, 300, 10, "g", 14);
    for (i = 0; i < n; i++) {
      var e = L[L.length - 1 - i], y = 22 + i * 13;
      if (i & 1) DS.rect(0, y - 1, W, 13, "#141414");
      DS.sys("St." + e.s, 6, y, 9, "g"); DS.sys(e.k === "p" ? "ピオス" : "おかね", 36, y, 10, e.k === "p" ? "p" : "y");
      DS.sys((e.d > 0 ? "＋" : "−") + comma(Math.abs(e.d)), 150, y, 10, e.d > 0 ? "n" : "r", "right"); DS.sys("→ " + comma(e.v), 160, y, 9, "w"); DS.sys(ago(e.t), 314, y, 8, "g", "right");
    }
    var y2 = 156; DS.rect(0, y2 - 3, W, 1, "#606060");
    DS.sys("ステージごと", 6, y2, 9, "c"); DS.sys("ピオス ＋ / −", 150, y2, 8, "p", "right"); DS.sys("おかね ＋ / −", 300, y2, 8, "y", "right");
    for (i = 1; i <= 5; i++) { var S = store.sum[i]; if (!S) continue; var yy = y2 + 2 + i * 9; DS.sys("St." + i, 10, yy, 8, "w"); DS.sys(comma(S.pu) + " / " + comma(S.pd), 150, yy, 8, "w", "right"); DS.sys(comma(S.mu) + " / " + comma(S.md), 300, yy, 8, "w", "right"); }
    DS.rect(W - 70, 2, 68, 14, "#282828"); DS.sys(confirmReset > 0 ? "もういちど" : "きろくを けす", W - 36, 4, 9, confirmReset > 0 ? "r" : "g", "center"); DS.hit("reset", W - 72, 0, 72, 18);
  }
  function draw(g, V) {
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    [drawMain, drawItems, drawLog][tab](g, V);
    DS.tabs(TABS, tab);
    if (confirmReset > 0) confirmReset--;
    if (dirty && (DS.tick % 30) === 0) persist();
  }
  function tap(id) {
    if (!id) return;
    if (id.indexOf("tab:") === 0) { tab = +id.substr(4); return; }
    if (id === "reset") { if (confirmReset > 0) { store = { v: 1, log: [], sum: {} }; persist(); confirmReset = 0; } else confirmReset = 45; }
  }
  DS.start({ assets: { icons: "assets/icons.png" }, update: update, draw: draw, tap: tap });
})();
