/* ゼビウス 2画面目（読むだけ．書き込みはしない）
 *  AREA   … 16 エリアを縦長の帯で表示（下が 1）．今のエリアと位置，やられた場所，隠れキャラの印（「見せる」のときだけ）
 *  HINT   … 隠れキャラ（スペシャルフラッグ・ソル）の場所の一覧．場所は ROM の出現表から（assets/romdata.js．build.py が作る）
 *  KILLS  … 倒した敵の種類ごとの数（敵の置き場所の移り変わりを下画面が数える）
 *  RECORD … 自己ベスト，ハイスコア，最高到達エリア，エリアごとのミス，最近のゲーム
 */
(function () {
  "use strict";
  var W = 320, H = 240, KEY = "xevious_ds";
  var HID = (window.XV_ROM && XV_ROM.hidden) || [];          // [エリア(0〜15), 行, "S"/"F", 横位置（F は -1＝毎回変わる）]
  var BORDER = 0x43;                                         // 実測：この行以下でやられると次のエリアから再開（test_restart.py）
  // 空の敵：置き場所の「処理番地」が $E2B4（爆発）に変わったら撃墜．直前の処理番地で種類が分かる（probe4.py の実測．名前は得点からの対応づけ）
  var AIR = [["toroid", "トーロイド", 30], ["giddo", "ギドスパリオ", 10], ["torkan", "タルケン", 50], ["zoshi", "ゾシー", 70], ["p100", "ザカート", 100], ["jara", "ジアラ", 150],
             ["b150", "黒い球", 150], ["kapi", "カピ", 300], ["b300", "黒い球", 300], ["b600", "ブラグザカート", 600], ["terrazi", "テラジ", 700], ["b1500", "大きい黒い球", 1500]];
  var GND = [["barra", "バーラ", 100], ["zolbak", "ゾルバク", 200], ["logram", "ログラム", 300], ["boza", "ボザログラムの砲台", 300], ["derota", "デロータ", 1000], ["sol", "ソル（破壊）", 2000], ["gother", "その他の地上物", 0]];
  var EXTRA = [["solup", "ソルを出した", 2000], ["flagup", "旗を出した", 1000], ["flagget", "旗を取った（1UP）", 0]];
  function airKind(p, k) {
    if (p >= 0xE000 && p < 0xE0F9) return k === 0x1C ? "jara" : "toroid";
    if (p >= 0xE0F9 && p < 0xE1DE) return "torkan";
    if (p >= 0xE1DE && p < 0xE241) return "zoshi";
    if (p >= 0xE241 && p < 0xE2B4) return "p100";
    if (p >= 0xE2EE && p < 0xE38D) return "kapi";
    if (p >= 0xE38D && p < 0xE495) return "terrazi";
    if (p >= 0xE495 && p < 0xE530) return "giddo";
    if ((p >= 0xE530 && p < 0xE56C) || (p >= 0xE5A4 && p < 0xE5CF)) return "b150";
    if ((p >= 0xE56C && p < 0xE5A4) || (p >= 0xE5CF && p < 0xE5FB)) return "b300";
    if (p >= 0xE5FB && p < 0xE640) return "b600";
    if (p >= 0xE640 && p < 0xE685) return "b1500";
    return null;
  }
  var GK = { 0x02: "logram", 0x34: "logram", 0x04: "derota", 0x06: "barra", 0x08: "zolbak", 0x2A: "boza", 0x2C: "boza", 0x2E: "boza", 0x30: "boza", 0x40: "boza", 0x42: "boza", 0x44: "boza", 0x46: "boza",
             0x3C: "sol", 0x0A: "gother", 0x0C: "gother", 0x0E: "gother", 0x32: "gother" };
  function boom(t) { return t === 0x10 || (t >= 0x1A && t <= 0x24); }

  var TABS = ["AREA", "HINT", "KILLS", "RECORD"], tab = +(DS.q.get("tab") || 0);
  function blank() { return { deaths: {}, total: 0, best: 0, bestArea: 0, games: [], show: false, kills: {} }; }
  var save = DS.load(KEY, blank()), prev = null, sess = null, last = null, radar = null, dirty = false;
  if (DS.q.get("show")) save.show = true;
  function persist() { DS.save(KEY, save); }
  function playing(V) { return V.lives >= 1 && V.lives < 10; }      // エリアの番地は，やられたあとの読み込み中に一時 255 になる
  var areaNow = 0;
  function A(V) { if (V.area < 16) areaNow = V.area; return areaNow; }
  function digits(V, p) { var s = 0; for (var i = 0; i < 7; i++) s = s * 10 + (V[p + i] & 15); return s * 10; }
  function score(V) { return digits(V, "d"); }
  function prog(V) { return (255 - V.row) / 256; }
  function pct(row) { return Math.round((255 - row) / 2.56); }
  function num(str, x, y, size, c, align) {
    var g = DS.g; g.font = "bold " + size + "px 'Menlo','Courier New',monospace"; g.textBaseline = "top"; g.textAlign = align || "left";
    g.fillStyle = DS.COLORS[c] || c; g.fillText(str, x, y); g.textAlign = "left";
  }
  function count(k) { if (!k) return; if (sess) sess.kills[k] = (sess.kills[k] || 0) + 1; save.kills[k] = (save.kills[k] || 0) + 1; dirty = true; }

  function update(V) {
    var play = playing(V), sc = score(V), i;
    if (prev) {
      if (play && !prev.play) sess = { score: 0, area: 0, deaths: 0, kills: {} };
      // やられた：残機が 1 減った（場所は 1 つ前に届いた値）
      if (prev.play && V.lives === prev.lives - 1 && last) {
        var k = String(last.area);
        (save.deaths[k] = save.deaths[k] || []).push(Math.round(last.p * 100)); if (save.deaths[k].length > 30) save.deaths[k].shift();
        save.total++; if (sess) sess.deaths++; dirty = true;
      }
      if (play && prev.play) {
        // 空の敵 8 個：処理番地が爆発（$E2B4）に変わった
        for (i = 0; i < 8; i++) if (V["a" + i] === 0xE2B4 && prev.a[i] !== 0xE2B4) count(airKind(prev.a[i], prev.ak[i]));
        // 地上物 16 個：種類が爆発の絵に変わった／隠れキャラが出た・取った
        for (i = 0; i < 16; i++) {
          var t0 = prev.g[i], t1 = V["g" + i];
          if (t0 === t1) continue;
          if (boom(t1) && GK[t0]) count(GK[t0]);
          else if (t0 === 0x36 && (t1 === 0x3A || t1 === 0x3C)) count("solup");
          else if (t0 === 0x38 && t1 === 0x3E) count("flagup");
          else if (t0 === 0x3E && t1 === 0 && V.lives === prev.lives + 1) count("flagget");
        }
      }
      if (prev.play && !play && sess) { save.games.unshift(sess); save.games.length = Math.min(save.games.length, 6); sess = null; dirty = true; }
    }
    radar = null;
    if (play) {
      if (!sess) sess = { score: 0, area: 0, deaths: 0, kills: {} };
      sess.score = sc; sess.area = A(V);
      if (sc > save.best || A(V) + 1 > save.bestArea) { save.best = Math.max(save.best, sc); save.bestArea = Math.max(save.bestArea, A(V) + 1); dirty = true; }
      if (V.dying === 0 && V.area < 16) last = { area: V.area, p: prog(V) };
      for (i = 0; i < 16; i++) { var t = V["g" + i]; if (t === 0x36 || t === 0x38 || t === 0x3A || t === 0x3C || t === 0x3E) radar = { t: t, x: V["gx" + i] }; }
    }
    if (dirty) { persist(); dirty = false; }
    var pa = [], pk = [], pg = [];
    for (i = 0; i < 8; i++) { pa.push(V["a" + i]); pk.push(V["ak" + i]); }
    for (i = 0; i < 16; i++) pg.push(V["g" + i]);
    prev = { play: play, lives: V.lives, a: pa, ak: pk, g: pg };
  }
  DS.dbg = function () { return { total: save.total, deaths: save.deaths, games: save.games, best: save.best, bestArea: save.bestArea, sess: sess, kills: save.kills, radar: radar }; };

  function header(V) {
    var play = playing(V);
    DS.rect(0, 0, W, 24, "#000");
    DS.sys("SCORE", 4, 2, 8, "r"); num(DS.pad(score(V), 7, " "), 36, 2, 16, "w");
    DS.sys("残機", 122, 2, 10, "c"); num(play ? String(V.lives - 1) : "-", 146, 2, 18, "w");
    DS.sys("AREA", 176, 2, 8, "c"); num(play ? String(A(V) + 1) : "-", 204, 2, 18, "y");
    DS.sys("ミス", 250, 2, 10, "c"); num(String(save.total), 314, 2, 12, "w", "right");
    DS.rect(0, 24, W, 1, "#404040");
  }
  function hintsOf(a) { return HID.filter(function (h) { return h[0] === a; }); }
  function mark(kind) { return kind === "F" ? "旗" : "ソ"; }
  function drawArea(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var play = playing(V), top = 30, sh = 11, bx = 34, bw = 44, i, k;
    for (i = 0; i < 16; i++) {
      var y = top + (15 - i) * sh, here = play && A(V) === i, d = save.deaths[i] || [];
      DS.rect(bx, y, bw, sh - 1, here ? "#fff" : i < save.bestArea ? "#7c7c7c" : "#404040"); DS.rect(bx + 1, y + 1, bw - 2, sh - 3, i % 2 ? "#003800" : "#005000");
      num(String(i + 1), bx - 4, y, 9, here ? "y" : "g", "right");
      if (here) { var py = y + sh - 2 - Math.round((sh - 3) * prog(V)); DS.rect(bx + 1, py, bw - 2, y + sh - 2 - py, "#0058f8"); if ((DS.tick >> 2) & 1) DS.rect(bx - 2, py - 1, bw + 4, 2, "#f8d878"); }
      for (k = 0; k < d.length; k++) DS.rect(bx + bw + 2 + (k % 12) * 3, y + sh - 3 - Math.round((sh - 4) * d[k] / 100), 2, 2, "#f83800");
      // 隠れキャラの印：帯の中に，出る高さ（進み具合）と横位置で点を打つ．旗は横位置が毎回変わるので横線
      if (save.show) hintsOf(i).forEach(function (h) {
        var hy = y + sh - 3 - Math.round((sh - 4) * (255 - h[1]) / 256);
        if (h[2] === "F") DS.rect(bx + 2, hy, bw - 4, 1, "#f83800"); else DS.rect(bx + 2 + Math.round((bw - 6) * h[3] / 256), hy, 2, 2, "#3cbcfc");
      });
    }
    // 右側：今のエリア
    DS.frame(128, 28, 188, 82, "w");
    if (play) {
      DS.sys("エリア", 138, 36, 11, "c"); num(String(A(V) + 1), 180, 30, 34, "y"); DS.sys("/ 16", 226, 50, 11, "g");
      var p = prog(V), bp = (255 - BORDER) / 256; DS.sys("このエリアの進み具合", 138, 70, 9, "g");
      DS.bar(138, 82, 150, 12, p, 1, p >= bp ? "#58d854" : "#0058f8"); DS.rect(138 + Math.round(146 * bp) + 2, 80, 1, 16, "#f8d878");
      num(Math.round(p * 100) + "%", 310, 81, 11, "w", "right");
      DS.sys(p >= bp ? "線を過ぎた：やられても次のエリアから" : "黄色い線（74%）を過ぎてやられると次のエリアから", 138, 97, 7, p >= bp ? "n" : "g");
    } else { DS.sys("ゲームを始めると", 138, 46, 12, "w"); DS.sys("今のエリアと位置が出ます", 138, 64, 12, "w"); }
    DS.frame(128, 113, 188, 88, save.show ? "y" : "w");
    DS.sys("このエリアの隠れキャラ", 138, 118, 10, "c");
    var hs = play ? hintsOf(A(V)) : [];
    if (!save.show) { DS.sys("かくしています", 138, 140, 11, "g"); DS.sys("HINT のタブで「見せる」にすると", 138, 160, 9, "g"); DS.sys("場所と，帯の印が出ます", 138, 173, 9, "g"); }
    else if (!play) DS.sys("−", 138, 140, 11, "g");
    else if (!hs.length) DS.sys("このエリアには無い", 138, 140, 10, "g");
    else {
      DS.sys("進み", 176, 131, 7, "g"); DS.sys("横の位置（左←→右）", 206, 131, 7, "g");
      hs.slice(0, 6).forEach(function (h, n) {
        var yy = 140 + n * 8, hp = (255 - h[1]) / 256, done = prog(V) > hp + 0.14, near = !done && prog(V) > hp - 0.02;
        DS.sys(mark(h[2]), 138, yy, 8, done ? "d" : h[2] === "F" ? "r" : "c"); num(pct(h[1]) + "%", 200, yy, 8, done ? "d" : near ? "y" : "w", "right");
        DS.rect(206, yy + 3, 100, 1, "#404040");
        if (h[2] === "F") DS.sys("毎回変わる", 256, yy, 7, done ? "d" : "o", "center"); else DS.rect(206 + Math.round(96 * h[3] / 256), yy + 1, 5, 5, done ? "#404040" : "#3cbcfc");
      });
      if (hs.length > 6 && !radar) DS.sys("ほか " + (hs.length - 6) + " 個（HINT に全部）", 138, 189, 7, "g");
      if (radar) {      // いま画面の中にある（種類の番地を直接見ている）
        DS.rect(130, 188, 184, 11, "#302000");
        var rs = radar.t === 0x38 ? "旗が画面内！" : radar.t === 0x3E ? "旗が出た！取ろう" : radar.t === 0x36 ? "ソルが画面内！" : "ソルが出た";
        DS.sys(rs, 134, 189, 8, "y");
        DS.rect(226, 193, 84, 1, "#7c7c7c"); if ((DS.tick >> 1) & 1) DS.rect(226 + Math.round(80 * radar.x / 256), 190, 5, 7, "#f8d878");
      }
    }
    DS.sys("帯の右の赤い点＝やられた場所（下が入口）", 130, 204, 7, "g");
  }
  function drawHint(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 200, 30, "w"); DS.sys("隠れキャラの場所", 12, 32, 11, "c"); DS.sys("この ROM の出現表から．実測で確認ずみ", 12, 46, 7, "n");
    DS.frame(208, 28, 108, 30, save.show ? "y" : "n", save.show ? "#302000" : "#082008");
    DS.sys(save.show ? "かくす" : "見せる", 262, 35, 14, "w", "center"); DS.hit("show", 208, 28, 108, 30);
    if (!save.show) { DS.sys("ヒントはかくしています．", 160, 100, 12, "g", "center"); DS.sys("自力で探したいときはこのままで", 160, 120, 10, "g", "center"); return; }
    var cur = playing(V) ? A(V) : -1, y = 61, a;
    DS.sys("旗：ブラスターを当てると出る（1000 点）．取ると 1 機増える．横の位置は毎回変わる", 6, y, 7, "r");
    DS.sys("ソ：ソル．ブラスターで出てきて（2000 点），もう 1 発で壊せる（2000 点）．照準が光る", 6, y + 9, 7, "c");
    DS.sys("数字＝エリアの進み具合（%）", 6, y + 18, 7, "g");
    for (a = 0; a < 16; a++) {
      var x = 6 + (a < 8 ? 0 : 158), yy = 90 + (a % 8) * 15, hs = hintsOf(a);
      num(DS.pad(a + 1, 2), x, yy, 10, a === cur ? "y" : "w");
      var f = hs.filter(function (h) { return h[2] === "F"; }), s = hs.filter(function (h) { return h[2] === "S"; }), tx = x + 18;
      if (f.length) { DS.sys("旗" + pct(f[0][1]), tx, yy + 1, 8, "r"); tx += 30; }
      if (s.length) {
        var ps = []; s.forEach(function (h) { var q = pct(h[1]); if (ps.indexOf(q) < 0) ps.push(q); });
        DS.sys("ソ×" + s.length, tx, yy + 1, 8, "c"); DS.sys(ps.slice(0, 4).join(" "), tx + 26, yy + 2, 7, "w");
      }
      if (!hs.length) DS.sys("なし", tx, yy + 1, 8, "d");
    }
  }
  function drawKills(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var sk = (sess && sess.kills) || (save.games[0] && save.games[0].kills) || {}, y, tot = 0, all = 0, k;
    for (k in sk) if (k.indexOf("up") < 0 && k !== "flagget") tot += sk[k];
    for (k in save.kills) if (k.indexOf("up") < 0 && k !== "flagget") all += save.kills[k];
    DS.sys(sess ? "今回たおした数" : "前回たおした数", 6, 28, 10, "c"); num(String(tot), 110, 27, 12, "y"); DS.sys("通算", 150, 28, 10, "g"); num(String(all), 176, 27, 12, "w");
    DS.sys("（左＝今回／右＝通算）", 314, 30, 7, "g", "right");
    function col(list, x, title, c) {
      DS.sys(title, x, 43, 9, c); y = 55;
      list.forEach(function (e) {
        var n = sk[e[0]] || 0, m = save.kills[e[0]] || 0;
        DS.sys(e[1], x, y, 8, n ? "w" : "g"); if (e[2]) DS.sys(e[2] + "点", x + 96, y + 1, 6, "d", "right");
        num(String(n), x + 118, y, 9, n ? "y" : "d", "right"); num(String(m), x + 146, y, 9, m ? "w" : "d", "right"); y += 11;
      });
    }
    col(AIR, 6, "空の敵（ザッパー）", "c");
    col(GND, 166, "地上物（ブラスター）", "o");
    y += 4; DS.sys("隠れキャラ", 166, y, 9, "r"); y += 12;
    EXTRA.forEach(function (e) { var n = sk[e[0]] || 0, m = save.kills[e[0]] || 0; DS.sys(e[1], 166, y, 8, n ? "w" : "g"); num(String(n), 284, y, 9, n ? "y" : "d", "right"); num(String(m), 312, y, 9, m ? "w" : "d", "right"); y += 11; });
    DS.sys("走る地上物（グロブダーなど）とボスは数えていません", 6, 204, 7, "g");
  }
  var resetArm = 0;
  function drawRecord(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 154, 62, "w"); DS.sys("自己ベスト", 12, 32, 10, "c"); num(String(save.best), 12, 44, 18, "y");
    DS.sys(save.bestArea ? "最高到達 エリア " + save.bestArea : "最高到達 −", 12, 64, 9, "w");
    DS.sys("ゲームのハイスコア", 12, 77, 8, "g"); num(String(digits(V, "h")), 152, 76, 10, "w", "right");
    DS.frame(162, 28, 154, 62, "w"); DS.sys("最近のゲーム", 170, 33, 10, "c");
    for (var i = 0; i < 4; i++) { var gm = save.games[i]; if (!gm) break; num(DS.pad(gm.score, 7), 170, 45 + i * 11, 10, "w"); DS.sys("エリア" + (gm.area + 1) + " ミス" + gm.deaths, 232, 45 + i * 11, 9, "g"); }
    if (!save.games.length) DS.sys("まだありません", 170, 48, 9, "d");
    DS.frame(4, 94, 312, 118, "w"); DS.sys("エリアごとのミス", 12, 99, 10, "r");
    var max = 1, a; for (a = 0; a < 16; a++) max = Math.max(max, (save.deaths[a] || []).length);
    for (a = 0; a < 16; a++) {
      var n = (save.deaths[a] || []).length, x = 14 + a * 19, h = Math.round(70 * n / max);
      DS.rect(x, 190 - h, 13, h, "#f83800"); DS.rect(x, 190, 13, 1, "#7c7c7c"); num(String(a + 1), x + 6, 194, 8, "g", "center"); if (n) num(String(n), x + 6, 180 - h, 8, "w", "center");
    }
    var arm = resetArm && DS.tick - resetArm < 45;
    DS.hit("reset", 250, 96, 62, 14); DS.sys(arm ? "もう一度で消す" : "記録を消す", 310, 99, 8, arm ? "r" : "d", "right");
  }
  DS.start({
    assets: {},
    init: function (V) {
      var d = { lives: 0, alive: 0, area: 0, row: 255, dying: 0 }, i;
      for (i = 0; i < 7; i++) { d["d" + i] = 0; d["h" + i] = 0; }
      for (i = 0; i < 16; i++) { d["g" + i] = 0; d["gx" + i] = 0; }
      for (i = 0; i < 8; i++) { d["a" + i] = 0xDF5E; d["ak" + i] = 0; }
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) { save = blank(); if (DS.q.get("show")) save.show = true; }
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
    },
    update: update,
    draw: function (g, V) { [drawArea, drawHint, drawKills, drawRecord][tab](V); header(V); DS.tabs(TABS, tab); },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "show") { save.show = !save.show; persist(); }
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { var s = save.show; save = blank(); save.show = s; persist(); resetArm = 0; } else resetArm = DS.tick; }
    }
  });
})();
