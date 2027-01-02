/* ドラゴンボール 大魔王復活 2画面目（土台は kit.js．表示だけで，ゲームのメモリへは書かない） */
(function () {
  "use strict";
  var K = KIT, VB = K.VB;
  var TYPE = ["拳", "蹴", "連", "銃", "化", "？", "棒", "必", "逃", "尾", "剣", "術", "光"];
  var NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  var PLACE = { 0x1D: "カメハウス", 0x1E: "西のみやこ", 0x13: "いどう中", 0x53: "たたかい" };
  var BOARD = 0x13, BATTLE = 0x53;
  var MAXHP = window.DB_MAXHP || [];
  // サイコロと同じ並びの点（星の数 1〜7）
  var DOTS = [[], [[1, 1]], [[0, 0], [2, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
    [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]]];
  var sb = 0, sbRaw = -1, sbN = 0, lastCell = null, contiguous = false;

  function card(v, t) {
    var stars = (v >> 4) & 7, num = v & 15, ty = t & 15;
    if (!stars || !num || num > 9 || ty >= TYPE.length) return null;
    return { stars: stars, num: num, type: ty, down: !!(v & 0x80), played: !!(t & 0x80) };
  }
  function hand(V) { var h = []; for (var i = 0; i < 5; i++) h.push(card(V["c" + i + "v"], V["c" + i + "t"])); return h; }
  function best(h, key, sub) {
    var b = -1;
    h.forEach(function (c, i) { if (c && !c.played && (b < 0 || c[key] > h[b][key] || (c[key] === h[b][key] && c[sub] > h[b][sub]))) b = i; });
    return b;
  }
  function maxhp(V) { return MAXHP[V.lv - 1] || 0; }
  function inBattle(V) { return V.bank === BATTLE; }
  function onBoard(V) { return V.bank === BOARD; }
  function steps(V) { return onBoard(V) && V.steps >= 1 && V.steps <= 7 ? V.steps : 0; }
  function cell(V) {
    if ((V.px & 15) || (V.py & 15) || (!V.px && !V.py && !V.pxh && !V.pyh)) return null;
    return [(V.px >> 4) + V.pxh * 16, (V.py >> 4) + V.pyh * 16];
  }
  function hpColor(hp, mx) { return mx && hp * 4 <= mx ? "r" : mx && hp * 2 <= mx ? "y" : "n"; }

  function drawCard(c, x, y, w, h, mark, enemy) {
    if (!c) { DS.frame(x, y, w, h, "d"); DS.sys("—", x + w / 2, y + h / 2 - 7, 12, "d", "center"); return; }
    var edge = mark ? "y" : c.played ? "o" : enemy ? "p" : "w", bg = c.played ? "#402000" : "#181008";
    DS.frame(x, y, w, h, edge, bg);
    var kc = c.type === 7 ? "r" : c.type === 8 ? "c" : "w";
    if (h < 70) {          // 小さい見本
      DOTS[c.stars].forEach(function (d) { DS.rect(x + w / 2 - 7 + d[0] * 6, y + 5 + d[1] * 4, 3, 3, "y"); });
      DS.sys(TYPE[c.type], x + w / 2, y + 18, 15, kc, "center"); DS.sys(NUM[c.num], x + w / 2, y + h - 14, 9, "c", "center");
      return;
    }
    var ox = x + w / 2 - 10, oy = y + 7;
    DOTS[c.stars].forEach(function (d) { DS.rect(ox + d[0] * 8, oy + d[1] * 5, 4, 4, "y"); });
    DS.sys(TYPE[c.type], x + w / 2, y + 24, 26, kc, "center");
    DS.sys(NUM[c.num], x + w / 2, y + h - 20, 13, "c", "center");
    if (c.played) DS.sys("出した", x + w / 2, y + 53, 8, "o", "center");
  }

  var handTab = {
    name: "てふだ",
    draw: function (V) {
      var h = hand(V), mx = maxhp(V), a = best(h, "stars", "num"), d = best(h, "num", "stars"), bt = inBattle(V);
      // 左：悟空　右：敵（戦闘中）／すごろく（移動中）
      if (!K.playing()) {
        K.panel(2, 24, 316, 44, "悟空", "g");
        DS.sys("タイトル画面（GAME START か CONTINUE をえらぶ）", 10, 46, 10, "g");
      } else {
        K.panel(2, 24, 156, 44, "悟空  Lv " + V.lv, "w");
        DS.bar(10, 42, 96, 9, V.hp, mx || V.hp, hpColor(V.hp, mx));
        DS.sys(V.hp + " / " + (mx || "?"), 150, 41, 11, hpColor(V.hp, mx) === "r" && K.blink() ? "r" : "w", "right");
        DS.sys("けいけん " + V.exp, 10, 54, 9, "g");
      }
      if (!K.playing()) { /* 右の枠は出さない */ } else if (bt) {
        K.panel(160, 24, 158, 44, "敵  Lv " + V.elv, "p");
        DS.bar(168, 42, 96, 9, V.ehp, V.emhp, "p");
        DS.sys(V.ehp + " / " + V.emhp, 310, 41, 11, "w", "right");
        if (V.eexp) DS.sys("かつと けいけん +" + V.eexp, 168, 54, 9, "g");
      } else {
        K.panel(160, 24, 158, 44, PLACE[V.bank] || "ばめん", "c");
        var s = steps(V);
        if (s) { DS.sys("あと", 168, 44, 11, "w"); DS.sys(s + "", 200, 38, 20, "y"); DS.sys("歩", 216, 44, 11, "w"); K.cells(236, 46, s, 7, "y", 10, 10); }
        else if (onBoard(V)) DS.sys("カードをえらぶと 星の数だけ進める", 168, 46, 9, "w");
        else DS.sys("もちもの " + items(V), 168, 46, 9, "w");
      }
      // 手札 5 枚
      for (var i = 0; i < 5; i++) {
        var x = 5 + i * 63, c = h[i];
        drawCard(c, x, 72, 58, 84, i === a || i === d);
        if (c && i === a) badge(x + 2, 159, "攻", "y", i === d ? 27 : 54);
        if (c && i === d) badge(x + (i === a ? 29 : 2), 159, "守", "c", i === a ? 27 : 54);
      }
      // ひとこと
      var y = 178;
      if (a >= 0) {
        DS.sys("攻", 8, y, 10, "y"); DS.sys("星がいちばん多い ＝ " + (a + 1) + "まい目（星" + h[a].stars + "）", 22, y, 10, "w");
        DS.sys("守", 8, y + 14, 10, "c"); DS.sys("数がいちばん大きい ＝ " + (d + 1) + "まい目（" + NUM[h[d].num] + "）", 22, y + 14, 10, "w");
        var e = bt && (V.ect & 0x80) ? card(V.ecv, V.ect) : null;   // 敵がその回に出した札だけ（出す前の値は前の札の残り）
        if (e) {
          DS.frame(232, 174, 84, 36, "p");
          DS.sys("敵が出した札", 238, 178, 8, "p");
          DS.sys(TYPE[e.type], 238, 189, 16, "w"); var mine = h.filter(function (c) { return c && c.played; })[0] || h[a];   // こちらが出した札（まだなら いちばん強い札）と星を比べる
          DS.sys("星" + e.stars + " " + NUM[e.num], 260, 192, 11, mine.stars > e.stars ? "n" : mine.stars < e.stars ? "r" : "y");
        } else if (onBoard(V)) DS.sys("いちばん進める：星" + h[a].stars, 312, y, 10, "y", "right");
      } else DS.sys("ゲームをはじめると 手札がここに出ます", 160, y + 6, 11, "g", "center");
    }
  };
  function badge(x, y, s, c, w) { DS.rect(x, y, w, 14, c); DS.sys(s, x + w / 2, y + 2, 10, "k", "center"); }
  function items(V) {
    var a = [];
    if (V.items & 0x80) a.push("如意棒"); if (V.items & 0x40) a.push("レーダー"); if (V.items & 0x20) a.push("カプセル");
    return a.length ? a.join("・") : "—";
  }

  // ---- すごろく盤の歩いたマス（自動で描く） ----
  var CW = 13, COLS = 23, ROWS = 11;
  var mapTab = {
    name: "ちず",
    draw: function (V) {
      var m = K.save.walk, ids = Object.keys(m), cur = cell(V) || lastCell, ctr = cur || (ids.length ? ids[0].split(",").map(Number) : [0, 0]);
      K.panel(2, 24, 316, VB - 26, "すごろく盤  歩いたマス " + ids.length + (steps(V) ? "　あと " + steps(V) + " 歩" : ""));
      if (!ids.length) { DS.sys("盤を歩くと 通ったマスがここに描かれていきます", 160, 110, 11, "g", "center"); return; }
      var x0 = ctr[0] - (COLS >> 1), y0 = ctr[1] - (ROWS >> 1), ox = 160 - (COLS * CW >> 1), oy = 43;
      DS.rect(ox - 1, oy - 1, COLS * CW + 2, ROWS * CW + 2, "#0c1c0c");
      ids.forEach(function (id) {
        var p = id.split(","), cx = +p[0] - x0, cy = +p[1] - y0, b = m[id];
        if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return;
        var x = ox + cx * CW, y = oy + cy * CW, here = cur && cur[0] === +p[0] && cur[1] === +p[1], mk = K.save.marks[id];
        if ((b & 2) && cx < COLS - 1) DS.rect(x + 9, y + 5, 8, 3, "#58a858");
        if ((b & 8) && cy < ROWS - 1) DS.rect(x + 5, y + 9, 3, 8, "#58a858");
        DS.rect(x + 2, y + 2, 9, 9, here ? (K.blink() ? "y" : "o") : mk === "p" ? "w" : "#58d854");
        if (mk === "b" && !here) DS.rect(x + 4, y + 4, 5, 5, "r");
        if (mk === "p" && !here) DS.rect(x + 4, y + 4, 5, 5, "b");
      });
      var ly = oy + ROWS * CW + 5;
      DS.rect(10, ly + 2, 7, 7, "y"); DS.sys("いま", 20, ly, 9, "g");
      DS.rect(52, ly + 2, 7, 7, "#58d854"); DS.sys("歩いた", 62, ly, 9, "g");
      DS.rect(104, ly + 2, 7, 7, "#58d854"); DS.rect(105, ly + 3, 5, 5, "r"); DS.sys("たたかいになった", 114, ly, 9, "g");
      DS.rect(208, ly + 2, 7, 7, "w"); DS.rect(209, ly + 3, 5, 5, "b"); DS.sys("場所・できごと", 218, ly, 9, "g");
    }
  };
  function link(a, b) {   // となり合うマスを線でつなぐ（右＝2，下＝8 を左上側のマスに持たせる）
    var m = K.save.walk, dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    if (dx === 1) m[a.join(",")] |= 2; else if (dx === -1) m[b.join(",")] |= 2; else if (dy === 1) m[a.join(",")] |= 8; else m[b.join(",")] |= 8;
  }

  // 位置の値は数歩ぶんまとめて変わることがある．まっすぐ 7 マス以内なら，あいだのマスも歩いたことにしてつなぐ
  function path(a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], n = Math.abs(dx) + Math.abs(dy);
    if ((dx && dy) || n > 7) return;
    var p = a;
    for (var i = 1; i <= n; i++) {
      var q = [a[0] + Math.sign(dx) * i, a[1] + Math.sign(dy) * i], id = q.join(",");
      if (!(id in K.save.walk)) K.save.walk[id] = 1;
      link(p, q); p = q;
    }
  }

  // ---- カードの字の一覧 ----
  var READ = ["けん", "しゅう", "れん", "じゅう", "か", "？", "ぼう", "ひつ", "とう", "び", "けん", "じゅつ", "こう"];
  var legendTab = {
    name: "カード",
    draw: function (V) {
      K.panel(2, 24, 316, 62, "カードの見かた");
      drawCard({ stars: 5, num: 3, type: 0 }, 10, 38, 36, 46, false);
      DS.sys("上の点 ＝ 星（1〜7）．たたかいでは こうげきの強さ，", 52, 42, 9, "w");
      DS.sys("すごろく盤では 進める歩数", 52, 54, 9, "w");
      DS.sys("下の漢数字 ＝ ぼうぎょの強さ　　まん中 ＝ カードの種類", 52, 68, 9, "w");
      K.panel(2, 88, 316, VB - 90, "まん中の字（13 種類）　黄色わく＝いま手札にある");
      var h = hand(V), have = {};
      h.forEach(function (c) { if (c) have[c.type] = (have[c.type] || 0) + 1; });
      for (var i = 0; i < TYPE.length; i++) {
        var x = 8 + (i % 7) * 44, y = 104 + Math.floor(i / 7) * 44;
        DS.frame(x, y, 40, 41, have[i] ? "y" : "g", have[i] ? "#302000" : "#000");
        DS.sys(TYPE[i], x + 20, y + 4, 20, i === 7 ? "r" : i === 8 ? "c" : "w", "center");
        DS.sys(READ[i], x + 20, y + 28, 8, "g", "center");
        if (have[i]) { DS.rect(x + 30, y + 3, 7, 9, "y"); DS.sys(have[i] + "", x + 33.5, y + 4, 8, "k", "center"); }
      }
      DS.sys("逃：出すと たたかいが終わる", 10, 195, 9, "c");
      DS.sys("必：ひっさつわざ", 310, 195, 9, "r", "right");
    }
  };

  var LV = []; for (var i = 1; i <= 14; i++) LV.push("レベル " + i);
  K.start({
    key: "dragonball_ds", stageWord: "レベル",
    defaults: { c0v: 0, c0t: 0, c1v: 0, c1t: 0, c2v: 0, c2t: 0, c3v: 0, c3t: 0, c4v: 0, c4t: 0, lv: 0, hp: 0, exp: 0, ecv: 0, ect: 0, elv: 0, ehp: 0, emhp: 0, eexp: 0,
      items: 0, bank: 0, px: 0, py: 0, pxh: 0, pyh: 0, steps: 0 },
    stages: LV,
    stage: function (V) { return V.lv - 1; },
    playing: function (V) { return V.lv >= 1 && V.lv <= 14; },
    lives: null,
    // 体力が 0 になったら「まけた」と数える（電源を入れ直した直後は数えない）
    died: function (V, last) { return contiguous && V.hp === 0 && last.hp > 0; },
    fresh: function () { return { walk: {}, marks: {}, battles: 0, wins: 0, best: 0 }; },
    head: function (V) {
      if (!(V.lv >= 1 && V.lv <= 14)) return [["ドラゴンボール 大魔王復活", "y"]];
      var mx = maxhp(V);
      return [[PLACE[V.bank] || "ぼうけん中", "y"], ["Lv " + V.lv, "w"], ["体力 " + V.hp + "/" + (mx || "?"), hpColor(V.hp, mx) === "n" ? "w" : hpColor(V.hp, mx)], ["けいけん " + V.exp, "g"]];
    },
    tabs: [handTab, mapTab, legendTab],
    update: function (V, first) {
      var on = K.playing(), S = K.save, dirty = false;
      // 場面（絵の切り替え番号）は 3 回つづけて同じ値になってから採用する（切り替えの途中の値を拾わない）
      if (V.bank === sbRaw) sbN++; else { sbRaw = V.bank; sbN = 1; }
      var prev = sb; if (sbN >= 3) sb = sbRaw;
      if (on && contiguous) {
        var c = cell(V);
        if (c && (sb === BOARD || V.bank === BOARD)) {
          var id = c.join(",");
          if (!(id in S.walk)) { S.walk[id] = 1; dirty = true; }
          if (lastCell && (lastCell[0] !== c[0] || lastCell[1] !== c[1])) { path(lastCell, c); dirty = true; }
          lastCell = c;
        }
        if (sb !== prev && prev === BOARD && lastCell) {
          var k = lastCell.join(",");
          if (sb === BATTLE) { S.marks[k] = "b"; dirty = true; }
          else if (PLACE[sb] && S.marks[k] !== "b") { S.marks[k] = "p"; dirty = true; }
        }
        if (sb !== prev && sb === BATTLE) { S.battles++; dirty = true; }
        if (this._exp !== undefined && V.exp > this._exp && sb === BATTLE) { S.wins++; dirty = true; K.say("かった！ けいけん +" + (V.exp - this._exp)); }
        if (V.lv > S.best) { if (S.best && contiguous) K.say("レベルアップ！ Lv " + V.lv + "  体力の上限 " + (maxhp(V) || "?")); S.best = V.lv; dirty = true; }
      }
      this._exp = on ? V.exp : undefined;
      if (!on) lastCell = null;
      contiguous = on;
      if (dirty) K.persist();
    },
    onDeath: function () { K.say("まけてしまった…（きろくに 1 回）", 60); },
    record: function (K) {
      var S = K.save;
      return [["たたかった回数", S.battles], ["かった回数", S.wins], ["歩いたマス", Object.keys(S.walk).length], ["さいこうレベル", S.best || "—"]];
    }
  });
})();
