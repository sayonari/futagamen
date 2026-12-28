/* レミングス 2画面目
 *  しょくぎょう … 職業 8 種の残り数を大きなボタンで表示．タッチでその職業を選ぶ．出た数・救った数・必要数・残り時間，「まだ間に合うか」
 *  めん         … 今の面（むずかしさ・番号・名前・放出の速さ），アクセスコードの控え（たどり着いた面まで）
 *  きろく       … 面ごとのクリアと，救った数の最高
 * メモリへの書き込み：職業えらびのときだけ．選択わくのスプライトの X（$0207〜$0223 の 8 か所）と，選んでいる職業 $E4 を書く（NOTES.md）．
 */
(function () {
  "use strict";
  var LV = window.LEMMINGS_LEVELS || [];
  var TABS = ["しょくぎょう", "めん", "きろく"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("lemmings_ds", null) || { r: {}, top: 0 };
  var SKILL = [["クライマー", "かべを登る", "c"], ["フローター", "かさで降りる", "c"], ["ボンバー", "5 秒後に爆発", "r"], ["ブロッカー", "通せんぼ", "o"],
               ["ビルダー", "階段を作る", "y"], ["バッシャー", "横に掘る", "n"], ["マイナー", "ななめに掘る", "n"], ["ディガー", "下に掘る", "n"]];
  var DIFF = ["FUN", "TRICKY", "TAXING", "MAYHEM"];
  var OAMX = [0x207, 0x20B, 0x20F, 0x213, 0x217, 0x21B, 0x21F, 0x223], OFF = [9, 16, 23, 9, 23, 9, 16, 23];   // 選択わくのスプライト 8 枚の X
  var prev = null, lastSaved = 0, lastLvl = -1, flash = -1, flashT = 0, page = 0;

  function persist() { DS.save("lemmings_ds", save); }
  function inPlay(V) { return V.s0y === 0xB0 && V.tm <= 9 && V.ts1 <= 5 && V.ts0 <= 9 && V.sel <= 9 && V.lvl < 100; }   // $0200（スプライト 0 の Y）＝176 は面の画面だけ
  function secs(V) { return V.tm * 60 + V.ts1 * 10 + V.ts0; }
  function out(V) { return Math.max(0, V.total - V.rest); }
  function rec(n) { return save.r[n] || (save.r[n] = { c: 0, s: 0 }); }
  function lvName(i) { return DIFF[Math.floor(i / 25)] + " " + (i % 25 + 1); }
  function select(V, i) {
    if (!inPlay(V) || i < 0 || i > 7) return;
    var w = OAMX.map(function (a, k) { return [a, OFF[k] + 24 * i]; });
    w.push([0xE4, i]);                         // 最後に職業番号．わくの位置は見た目だけ（ゲームは選択が変わったときにしか描き直さない）
    DS.writes(w); flash = i; flashT = 6;
  }

  function update(V, first) {
    var ok = inPlay(V);
    if (ok) {
      lastSaved = V.saved;
      if (V.lvl + 1 > save.top) { save.top = V.lvl + 1; persist(); }
      var R = rec(V.lvl);
      if (V.saved > R.s) { R.s = V.saved; persist(); }
      if (lastLvl >= 0 && V.lvl === lastLvl + 1 && !first) { rec(lastLvl).c++; persist(); }     // 前に遊んでいた面の次の面が始まった＝クリア
      lastLvl = V.lvl;
    }
    prev = { ok: ok, lvl: V.lvl };
  }

  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function header(V) {
    DS.rect(0, 0, 320, 240, "k");
    if (!inPlay(V)) {
      DS.sys("LEMMINGS", 8, 3, 13, "n");
      DS.sys("面が始まると，ここに職業のボタンが出ます", 8, 18, 9, "g");
    } else {
      var t = secs(V), need = V.need, can = V.saved + V.active + V.rest;
      DS.sys("出た", 4, 5, 9, "g"); DS.sys(out(V) + "/" + V.total, 26, 1, 14, "w");
      DS.sys("いま", 72, 5, 9, "g"); DS.sys("" + V.active, 94, 1, 14, "w");
      DS.sys("救った", 116, 5, 9, "g"); DS.sys(V.saved + "/" + need, 148, 1, 14, V.saved >= need ? "n" : "y");
      DS.sys("TIME", 196, 5, 9, "g"); DS.sys(V.tm + ":" + V.ts1 + V.ts0, 222, 1, 14, t < 30 ? "r" : "w");
      DS.sys(lvName(V.lvl), 316, 4, 9, "o", "right");
      // 必要数までのバー：緑＝救った，灰＝まだ救える（出ている＋これから出る）
      var W = 200, x0 = 4, y0 = 19, tot = Math.max(1, V.total);
      DS.rect(x0, y0, W, 7, "#202020");
      DS.rect(x0, y0, Math.round(W * Math.min(tot, can) / tot), 7, "#505050");
      DS.rect(x0, y0, Math.round(W * Math.min(tot, V.saved) / tot), 7, "n");
      DS.rect(x0 + Math.round(W * Math.min(tot, need) / tot) - 1, y0 - 2, 2, 11, "y");
      var msg = V.saved >= need ? "必要数クリア！" : (can < need ? "もう足りません（あと " + (need - V.saved) + " 匹必要）" : "あと " + (need - V.saved) + " 匹");
      DS.sys(msg, 316, 17, 9, V.saved >= need ? "n" : (can < need ? "r" : "w"), "right");
    }
    DS.rect(0, 29, 320, 1, "d");
  }

  // ---- しょくぎょう ----
  function drawSkills(V) {
    if (!inPlay(V)) { DS.sysWrap("面の中では，職業 8 種の残り数が大きなボタンで出ます．ボタンをタッチすると，その職業が選ばれます（上の画面のカーソルは動かさなくてよくなります）．", 10, 46, 300, 11, "w", 16); return; }
    var BW = 78, BH = 86;
    for (var i = 0; i < 8; i++) {
      var x = 3 + (i % 4) * 79, y = 33 + Math.floor(i / 4) * 89, n = V["c" + i], on = V.sel === i, S = SKILL[i];
      DS.frame(x, y, BW, BH, on ? "y" : (n ? "w" : "d"), on ? "#3a3000" : (flash === i && flashT > 0 ? "#303030" : "#000"));
      DS.sys(S[0], x + BW / 2, y + 6, 11, n ? S[2] : "g", "center");
      DS.sys("" + n, x + BW / 2, y + 22, 34, n ? (on ? "y" : "w") : "d", "center");
      DS.sys(S[1], x + BW / 2, y + 61, 9, n ? "g" : "d", "center");
      if (on) DS.sys("えらび中", x + BW / 2, y + 73, 8, "y", "center");
      DS.hit("k:" + i, x, y, BW, BH);
    }
    if (V.sel > 7) DS.sys("（上の画面でポーズ／全員爆破が選ばれています）", 160, 202, 9, "o", "center");
  }

  // ---- めん ----
  function drawLevel(V) {
    var cur = inPlay(V) ? V.lvl : -1, L = LV[cur], y = 34;
    if (cur >= 0) {
      DS.sys("LEVEL " + (cur % 25 + 1), 8, y, 14, "y"); DS.sys(DIFF[Math.floor(cur / 25)], 86, y + 2, 12, "o"); DS.sys("通し " + (cur + 1) + " / 100", 316, y + 3, 10, "g", "right");
      if (L) {
        DS.sys(L.n, 8, y + 18, 11, "w");
        DS.sys("放出の速さ " + L.r, 8, y + 34, 10, "c"); DS.sys("この面のアクセスコード", 110, y + 34, 10, "c"); DS.sys(L.c.split("").join(" "), 316, y + 32, 13, "y", "right");
      } else DS.sys("（この機械には面の表がありません）", 8, y + 18, 10, "g");
    } else DS.sys("面が始まると，名前とアクセスコードが出ます", 8, y + 10, 11, "g");
    // コードの控え：たどり着いた面まで
    var top = Math.max(save.top, cur + 1), y0 = 96, per = 20, pages = 5;
    DS.sys("アクセスコードの控え（タイトルの NEW LEVEL で入力）", 8, y0 - 13, 9, "g");
    if (!LV.length) return;
    for (var k = 0; k < per; k++) {
      var i = page * per + k, x = 6 + Math.floor(k / 10) * 156, yy = y0 + (k % 10) * 10, open = i < top;
      if (i === cur) DS.rect(x - 2, yy - 1, 152, 10, "#303030");
      DS.sys(lvName(i), x, yy, 8, i === cur ? "y" : "g");
      DS.sys(open ? LV[i].c : "??????", x + 62, yy, 9, open ? "w" : "d");
      if (open) DS.sys(LV[i].n.length > 11 ? LV[i].n.slice(0, 10) + "…" : LV[i].n, x + 104, yy + 1, 6, "g");
    }
    for (var p = 0; p < pages; p++) sysButton("pg:" + p, 8 + p * 61, 198, 58, 15, (p * per + 1) + "〜" + (p * per + per), p === page);
  }

  // ---- きろく ----
  function drawRecord(V) {
    var GX = 30, GY = 44, CW = 11.4, CH = 34, clears = 0;
    DS.sys("面ごとの記録：緑＝クリア，数字＝救った数の最高", 8, 33, 9, "g");
    for (var i = 0; i < 100; i++) {
      var d = Math.floor(i / 25), k = i % 25, x = GX + k * CW, y = GY + d * CH, R = save.r[i];
      DS.rect(x, y, CW - 1, CH - 6, R && R.c ? "#0c5010" : (R ? "#282828" : "#141414"));
      DS.sys("" + (k + 1), x + CW / 2 - 0.5, y + 2, 7, "g", "center");
      if (R && R.s) DS.sys("" + R.s, x + CW / 2 - 0.5, y + 14, 8, "w", "center");
      if (R && R.c) clears++;
      if (inPlay(V) && V.lvl === i) { DS.g.strokeStyle = DS.COLORS.y; DS.g.strokeRect(x + 0.5, y + 0.5, CW - 2, CH - 7); }
    }
    for (var dd = 0; dd < 4; dd++) DS.sys(DIFF[dd].slice(0, 3), 4, GY + dd * CH + 8, 9, "o");
    DS.sys("クリア " + clears + " / 100　いちばん先 " + (save.top ? lvName(save.top - 1) : "-"), 8, GY + 4 * CH + 2, 10, "w");
    DS.sys("クリアは「次の面へ進んだ」ときに付きます", 8, GY + 4 * CH + 16, 9, "g");
  }

  var DEF = { sel: 0, tm: 0, ts1: 0, ts0: 0, need: 0, total: 0, rest: 0, active: 0, saved: 0, lvl: 0, s0y: 0 };
  DS.dbg = function () { return { play: inPlay(DS.V), out: out(DS.V), save: save, secs: secs(DS.V) }; };
  DS.start({
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (var i = 0; i < 8; i++) if (!(("c" + i) in V)) V["c" + i] = 0;
      if (DS.q.get("fresh")) save = { r: {}, top: 0 };
      if (DS.q.get("page")) page = +DS.q.get("page");
    },
    update: update,
    draw: function (g, V) {
      if (flashT > 0) flashT--;
      header(V);
      [drawSkills, drawLevel, drawRecord][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 1 && inPlay(DS.V)) page = Math.floor(DS.V.lvl / 20); }
      else if (id.indexOf("k:") === 0) select(DS.V, +id.slice(2));
      else if (id.indexOf("pg:") === 0) page = +id.slice(3);
    }
  });
})();
