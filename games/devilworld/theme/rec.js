/* 記録帳（固定画面ゲーム共通の部品．deco.js の飾りに合わせた版：DK.hl＝いまの行の色，DK.idle(x, y)＝記録が無いときの絵）
 *
 *   var save = REC.init({ key: "保存名", stages: [{k: キー, name: "25m"}, …] または null（出てきた順に並べる） });
 *   REC.feed({ on: 本番のプレイ中か, score: 得点, order: 進み具合（大きいほど先．面が変わると変わる数）,
 *              stage: 面べつの表のキー, name: "いまの面の呼び名", lives: 残機（減ったらミス） または dead: やられ中か });
 *      → 値が届くたびに呼ぶ．ゲーム開始・終了，面クリア（order が増えた），ミスを「前回との差」で判定して保存する
 *   init の hiLabel / scoreLabel / gainLabel … 得点が読めないゲームで，記録の見出しを言い換える（例：金塊の数）
 *   init の lastLife: true … 残機 0 でゲームが終わったら，最後のミスとして 1 回足す（残機が 0 より下へ減らないゲーム用）
 *   REC.sess … いまのゲームの集計（無ければ null）．REC.sess.x にゲームごとの数を入れてよい
 *   REC.max(名前, 値) / REC.add(名前, 数) … ゲームごとの記録（save.x）
 *   REC.drawSummary(追加の行 [[見出し, 値], …]) / REC.drawStages() … 記録のページを描く
 *   REC.tap(id) … "rec:" で始まるタッチを処理する
 *   REC.big(文字列, x, y, 倍率, 色) … ゲームのフォントを拡大して描く
 * 時間は実時間（Date.now）．?dt=ミリ秒 を付けると，値が届くたびにその分だけ進む仮の時計になる（確認用）．
 */
window.REC = (function () {
  "use strict";
  var R = { sess: null, last: null }, o, save, offN = 0, dirty = false, saveT = 0, page = 0, fake = 0;
  var DT = +(DS.q.get("dt") || 0);
  function now() { return DT ? fake : Date.now(); }
  function st(k) { var e = save.st[k]; if (!e) e = save.st[k] = { n: 0, c: 0, d: 0, s: 0, t: 0 }; return e; }
  R.init = function (opts) {
    o = opts; save = DS.load(o.key, null) || {};
    var d = { games: 0, hi: 0, best: -1, bestName: "", deaths: 0, time: 0, hist: [], st: {}, x: {}, names: {} };
    for (var k in d) if (!(k in save)) save[k] = d[k];
    R.save = save; return save;
  };
  R.dirty = function () { dirty = true; };
  R.max = function (k, v) { if (!(v <= (save.x[k] || 0))) { save.x[k] = v; dirty = true; return true; } return false; };
  R.add = function (k, n) { save.x[k] = (save.x[k] || 0) + (n === undefined ? 1 : n); dirty = true; };
  R.flush = function () { DS.save(o.key, save); dirty = false; saveT = 0; };
  function finish() {
    var s = R.sess; R.sess = null; if (!s) return;
    var secs = Math.round((s.tl - s.t0) / 1000);
    if (s.score <= 0 && secs < 10) return;
    if (o.lastLife && s.lives === 0) { s.deaths++; save.deaths++; st(s.stage).d++; }   // 残機が 0 のまま終わった＝最後の1人もやられた（残機の減りでは数えられない分）
    save.games++; save.time += secs;
    var h = { s: s.score, n: s.name, d: s.deaths, t: secs }; if (o.histX) h.x = o.histX(s);
    save.hist.unshift(h); save.hist = save.hist.slice(0, 7);
    R.last = s; if (o.onEnd) o.onEnd(s);
    R.flush();
  }
  R.finish = finish;
  R.feed = function (f) {
    if (DT) fake += DT;
    var t = now(), s = R.sess;
    if (!f.on) { if (s && ++offN >= (o.offWait || 15)) finish(); if (dirty && ++saveT >= 20) R.flush(); return; }
    offN = 0;
    if (s && f.score < s.score && !f.keep) { finish(); s = null; }          // 得点が減った＝別のゲームが始まった
    if (!s) {
      s = R.sess = { t0: t, tl: t, score: f.score, deaths: 0, order: f.order, top: f.order, name: f.name, stage: f.stage, st0: t, ss0: f.score, lives: f.lives, dead: !!f.dead, x: {}, cleared: 0 };
      st(f.stage).n++; dirty = true; if (o.onStart) o.onStart(s);
    }
    s.tl = t;
    if (f.order !== s.order) {
      if (f.order > s.order) {                                              // 面クリア
        var e = st(s.stage), dt = Math.max(1, Math.round((t - s.st0) / 100));
        e.c++; if (!e.t || dt < e.t) e.t = dt; s.cleared++;
        s.lastClear = { stage: s.stage, t: dt, s: s.score - s.ss0 };
        if (o.onClear) o.onClear(s, s.lastClear);
      }
      s.order = f.order; s.stage = f.stage; s.st0 = t; s.ss0 = s.score; st(f.stage).n++; dirty = true;
    }
    if (f.name && save.names[f.stage] !== f.name && !o.stages) { save.names[f.stage] = f.name; dirty = true; }
    if (f.order >= s.top) { s.top = f.order; s.name = f.name; }
    var died = (f.lives != null && s.lives != null && f.lives < s.lives) || (!!f.dead && !s.dead);
    s.lives = f.lives; s.dead = !!f.dead;
    if (died) { s.deaths++; save.deaths++; st(s.stage).d++; dirty = true; if (o.onDeath) o.onDeath(s); }
    s.score = f.score;
    var gain = f.score - s.ss0, e2 = st(s.stage);
    if (gain > e2.s) { e2.s = gain; dirty = true; }
    if (f.score > save.hi) { save.hi = f.score; dirty = true; }
    if (f.order > save.best) { save.best = f.order; save.bestName = f.name; dirty = true; }
    if (dirty && ++saveT >= 20) R.flush();
  };
  R.stageTime = function () { var s = R.sess; return s ? Math.round((s.tl - s.st0) / 100) : 0; };
  R.stageGain = function () { var s = R.sess; return s ? s.score - s.ss0 : 0; };
  R.stageRec = function (k) { return save.st[k] || { n: 0, c: 0, d: 0, s: 0, t: 0 }; };

  // ---- 表示 ----
  R.bcd = function (b) { return (b >> 4) * 10 + (b & 15); };
  R.time = function (t) {                    // 0.1 秒単位 → 1:23.4
    if (!t) return "-";
    var m = Math.floor(t / 600), s = Math.floor(t / 10) % 60, d = t % 10;
    return (m ? m + ":" + DS.pad(s, 2, "0") : String(s)) + "." + d;
  };
  R.secs = function (s) { var m = Math.floor(s / 60); return m + ":" + DS.pad(s % 60, 2, "0"); };
  R.big = function (str, x, y, k, c) {
    var g = DS.g; g.save(); g.translate(x, y); g.scale(k, k); DS.text(str, 0, 0, c); g.restore();
  };
  R.rbig = function (str, rx, y, k, c) { R.big(str, rx - DS.textW(str) * k, y, k, c); };
  R.cbig = function (str, cx, y, k, c) { R.big(str, Math.round(cx - DS.textW(str) * k / 2), y, k, c); };
  R.box = function (x, y, w, h, title, c) { DS.frame(x, y, w, h, c || "w"); if (title) DS.sys(title, x + 8, y + 5, 10, "y"); };
  // 見出しと値を1行（値は右寄せ，ゲームのフォント）
  R.row = function (label, val, x, y, w, c) { DS.sys(label, x, y, 10, "w"); DS.rtext(String(val), x + w, y + 2, c || "w"); };

  R.drawSummary = function (extra) {
    var i, rows = [[o.hiLabel || "ハイスコア", save.hi, "y"], ["最高到達", save.bestName || "-", "c"], ["プレイ回数", save.games], ["やられた回数", save.deaths], ["遊んだ時間", R.secs(save.time)]];
    (extra || []).forEach(function (r) { rows.push(r); });
    var n = Math.ceil(rows.length / 2), h = 25 + n * 14;
    R.box(4, 4, 312, h, "記録帳");
    for (i = 0; i < rows.length; i++) {
      var x = i < n ? 12 : 164, y = 23 + (i < n ? i : i - n) * 14, v = String(rows[i][1]);
      DS.sys(rows[i][0], x, y, 10, "w");
      if (/^[\x20-\x7e]*$/.test(v)) DS.rtext(v, x + 140, y + 2, rows[i][2] || "w"); else DS.sys(v, x + 140, y, 10, rows[i][2] || "w", "right");
    }
    var y0 = 4 + h + 2, hh = 212 - y0;
    R.box(4, y0, 312, hh, "最近のゲーム");
    DS.sys(o.scoreLabel || "得点", 150, y0 + 5, 9, "g", "right"); DS.sys("到達", 162, y0 + 5, 9, "g"); DS.sys("ミス", 258, y0 + 5, 9, "g", "right"); DS.sys("時間", 308, y0 + 5, 9, "g", "right");
    if (!save.hist.length) { DS.sys("まだ記録がありません", 160, y0 + hh / 2 + 24, 10, "g", "center"); if (window.DK && DK.idle) DK.idle(160, y0 + hh / 2 + 16); }
    var max = Math.floor((hh - 24) / 13);
    for (i = 0; i < save.hist.length && i < max; i++) {
      var e = save.hist[i], yy = y0 + 20 + i * 13, best = e.s === save.hi && e.s > 0;
      DS.text(String(i + 1), 12, yy + 2, "g"); DS.rtext(String(e.s), 150, yy + 2, best ? "y" : "w");
      if (/^[\x20-\x7e]*$/.test(e.n || "")) DS.text(e.n || "", 162, yy + 2, "c"); else DS.sys(e.n, 162, yy, 10, "c");
      DS.rtext(String(e.d), 258, yy + 2, e.d ? "r" : "n"); DS.rtext(R.secs(e.t), 308, yy + 2, "w");
    }
  };
  function stageList() {
    if (o.stages) return o.stages;
    var ks = Object.keys(save.st); ks.sort(function (a, b) { return (+a) - (+b); });
    return ks.map(function (k) { return { k: k, name: save.names[k] || String(k) }; });
  }
  R.drawStages = function (title, cur) {
    var L = stageList(), per = 10, pages = Math.max(1, Math.ceil(L.length / per)), i;
    if (page >= pages) page = 0;
    R.box(4, 4, 312, 208, title || "面べつの記録");
    var X = [96, 136, 176, 244, 308], Hd = ["挑戦", "クリア", "ミス", o.gainLabel || "最高得点", "最速クリア"];
    for (i = 0; i < 5; i++) DS.sys(Hd[i], X[i], 22, 9, "g", "right");
    if (!L.length) DS.sys("まだ記録がありません", 160, 100, 10, "g", "center");
    for (i = 0; i < per && page * per + i < L.length; i++) {
      var s = L[page * per + i], e = save.st[s.k] || { n: 0, c: 0, d: 0, s: 0, t: 0 }, y = 36 + i * 15, on = cur !== undefined && String(cur) === String(s.k);
      if (on) DS.rect(8, y - 2, 304, 14, (window.DK && DK.hl) || "#202040");
      if (/^[\x20-\x7e]*$/.test(s.name)) DS.text(s.name, 12, y + 2, on ? "y" : "c"); else DS.sys(s.name, 12, y, 10, on ? "y" : "c");
      DS.rtext(String(e.n), X[0], y + 2, "w"); DS.rtext(String(e.c), X[1], y + 2, e.c ? "n" : "g"); DS.rtext(String(e.d), X[2], y + 2, e.d ? "r" : "g");
      DS.rtext(String(e.s), X[3], y + 2, "w"); DS.rtext(R.time(e.t), X[4], y + 2, e.t ? "y" : "g");
    }
    if (pages > 1) {
      DS.button("rec:prev", 200, 190, 34, 18, "<"); DS.button("rec:next", 274, 190, 34, 18, ">");
      DS.ctext((page + 1) + "/" + pages, 254, 195, "w");
    }
  };
  R.tap = function (id) {
    if (id === "rec:next") { page++; return true; }
    if (id === "rec:prev") { page = Math.max(0, page - 1); return true; }
    return false;
  };
  return R;
})();
