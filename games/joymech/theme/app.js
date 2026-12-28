/* ジョイメカファイト 2画面目
 *  バトル   … 自分と相手の体力・ハートを大きく表示，いま使っているロボの技表（タッチで相手の技表に切り替え），ダメージメーター
 *  ステージ … クエストの進み具合（そのステージの相手と，倒したかどうか）
 *  きろく   … ロボごとの勝ち負け（自分が使ったロボ／相手にしたロボ）
 *  ロボ     … 全 36 体の一覧（使えるロボは白）．タッチでそのロボの技表
 * 技表は，ゲーム内の「マニュアル」のデモが入れているボタン入力を記録したもの（assets/data.js．build.py が作る）．
 * 読む番地は NOTES.md を参照．書き込みはしない．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VH = H - DS.TAB_H, HPMAX = 88;
  var TABS = ["バトル", "ステージ", "きろく", "ロボ"], tab = +(DS.q.get("tab") || 0);
  var J = window.JMF || { robots: [], moves: {}, quest: [] };
  var save = DS.load("joymech_ds", null) || {};
  ["rec", "foe", "quest", "got"].forEach(function (k) { if (!save[k]) save[k] = {}; });
  if (!save.q) save.q = { stage: 0, mask: 0, beat: 0 };
  if (!save.maxHit) save.maxHit = 0;
  var START = ["ホノオ", "タイガー", "ネオ", "センジュ", "サスケ", "アイ", "ジャイアント", "スカポン"];   // 最初から「1P vs COM」で使える 8 体
  var KANA = "。「」、・ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン";
  var showFoe = DS.q.get("foe") === "1", pick = DS.q.get("pick") || null, page = +(DS.q.get("page") || 0);
  var shown = { hp1: 0, hp2: 0, ht1: 0, ht2: 0 }, raw = {}, result = false, koN = 0, loseN = 0, aliveN = 0;
  var armed = false, sawZero = false, hit = { give: 0, take: 0, giveAcc: 0, takeAcc: 0, giveT: 0, takeT: 0, giveMax: 0, takeMax: 0 }, banner = "", bannerT = 0;

  function persist() { DS.save("joymech_ds", save); }
  // ロボの名前：$0588〜（自分）と $0688〜（相手）の 8 文字．半角カナのコード（$A1〜$DF）で入っている
  function nameOf(V, p) {
    var s = "";
    for (var i = 0; i < 8; i++) {
      var c = V[p + i] | 0;
      if (c === 0xDE || c === 0xDF) { if (s) s = s.slice(0, -1) + (s.slice(-1) + (c === 0xDE ? "゙" : "゚")).normalize("NFC"); }
      else if (c >= 0xA1 && c <= 0xDD) s += KANA[c - 0xA1];
      else if (c > 0x20 && c < 0x7F) s += String.fromCharCode(c);
      else if (c === 0x20 && s) s += " ";
    }
    return s.replace(/\s+$/, "");
  }
  function inFight(V) { return V.scene === 3 && V.bg === 0xB3; }          // 対戦の画面（マニュアルのデモも含む）
  function live(V) { return inFight(V) && V.sub === 12; }                 // 本番の対戦（記録をつける）
  function recOf(tbl, n) { return tbl[n] || (tbl[n] = { w: 0, l: 0 }); }
  function usable(n) { return START.indexOf(n) >= 0 || save.got[n]; }

  function update(V, first) {
    // 体力とハートはダウンの演出中に 1 コマおきに別の値が入るので，2 回続けて同じ値が来たら採用する
    ["hp1", "hp2", "ht1", "ht2"].forEach(function (k) {
      var before = shown[k];
      if (raw[k] === V[k]) shown[k] = V[k];
      raw[k] = V[k];
      if (first) shown[k] = V[k];
      if (!live(V) || first || !armed) return;
      var d = before - shown[k];
      if (k === "hp2" && d > 0 && d <= HPMAX && shown.ht2 === raw.ht2) { hit.giveAcc += d; hit.giveT = 6; }
      if (k === "hp1" && d > 0 && d <= HPMAX && shown.ht1 === raw.ht1) { hit.takeAcc += d; hit.takeT = 6; }
    });
    // 体力は少しずつ減るので，減り終わるまでを 1 発として数える
    if (hit.giveT > 0 && --hit.giveT === 0) { hit.give = hit.giveAcc; hit.giveAcc = 0; hit.giveMax = Math.max(hit.giveMax, hit.give); if (hit.give > save.maxHit) { save.maxHit = hit.give; persist(); } }
    if (hit.takeT > 0 && --hit.takeT === 0) { hit.take = hit.takeAcc; hit.takeAcc = 0; hit.takeMax = Math.max(hit.takeMax, hit.take); }
    if (V.mode === 0 && (V.scene === 1 || V.scene === 3) && (save.q.stage !== V.stage || save.q.mask !== V.mask || save.q.beat !== V.beat)) {
      save.q = { stage: V.stage, mask: V.mask, beat: V.beat }; persist();
    }
    if (!live(V)) { koN = loseN = 0; armed = sawZero = false; return; }
    // 対戦の最初に体力が 0 から満タンまでたまる演出がある．たまり終わってからダメージを数える
    if (!armed) { if (V.hp1 === 0 && V.hp2 === 0) sawZero = true; else if (sawZero && V.hp1 === HPMAX && V.hp2 === HPMAX) armed = true; }
    // 決着：ハート 0 で体力 0 が 1 秒ほど続いたら負け（演出のちらつきと区別する）
    koN = (V.hp2 === 0 && V.ht2 === 0 && V.hp1 > 0) ? koN + 1 : 0;
    loseN = (V.hp1 === 0 && V.ht1 === 0 && V.hp2 > 0) ? loseN + 1 : 0;
    aliveN = (V.hp1 > 0 && V.hp2 > 0) ? aliveN + 1 : 0;
    if (aliveN >= 5 && result) { result = false; hit.give = hit.take = hit.giveMax = hit.takeMax = 0; }
    if (!result && (koN >= 8 || loseN >= 8)) {
      result = true;
      var me = nameOf(V, "a"), foe = nameOf(V, "b"), won = koN >= 8;
      if (me && foe) {
        recOf(save.rec, me)[won ? "w" : "l"]++; recOf(save.foe, foe)[won ? "w" : "l"]++;
        if (V.mode <= 1) save.got[me] = 1;
        if (won && V.mode === 0) {
          var q = save.quest[V.stage] || (save.quest[V.stage] = []);
          if (q.indexOf(foe) < 0) q.push(foe);
          save.got[foe] = 1;
        }
        persist(); banner = won ? "かち！" : "まけ…"; bannerT = 60;
      }
    }
  }

  // ---- 描画の部品 ----
  // 文字：このゲームの濁点・半濁点は「上の段」に置く絵なので，字の真上に少し重ねて描く（1 文字 1 マスのまま，行の間を詰められる）
  var ROWS = ["0123456789", "\u0000ABCDEFGHIJKLMNO", "PQRSTUVWXYZ", "\u0000。「」、・をぁぃぅぇぉゃゅょっ", "ーあいうえおかきくけこさしすせそ", "たちつてとなにぬねのはひふへほま",
              "みむめもやゆよらりるれろわん", "!?\u0000\u0000\u0000▼ヲァィゥェォャュョッ", "\u0000アイウエオカキクケコサシスセソ", "タチツテトナニヌネノハヒフヘホマ", "ミムメモヤユヨラリルレロワン"];
  var GL = {}, DAKU = 110, HANDAKU = 111;
  ROWS.forEach(function (row, r) { Array.from(row).forEach(function (ch, i) { if (ch !== "\u0000" && !(ch in GL)) GL[ch] = r * 16 + i; }); });
  function cellsOf(str) {
    var out = [];
    Array.from(String(str).normalize("NFC")).forEach(function (ch) {
      if (ch in GL) { out.push({ i: GL[ch] }); return; }
      var d = ch.normalize("NFD");
      if (d.length === 2 && d[0] in GL && (d[1] === "\u3099" || d[1] === "\u309A")) { out.push({ i: GL[d[0]], m: d[1] === "\u3099" ? DAKU : HANDAKU }); return; }
      out.push({ ch: ch });
    });
    return out;
  }
  function TW(str) { return cellsOf(str).length * 8; }
  function T(str, x, y, c, s) {
    s = s || 1; var g = DS.g, cs = cellsOf(str);
    g.save(); g.translate(x, y); g.scale(s, s);
    cs.forEach(function (e, k) {
      if (e.ch !== undefined) { if (e.ch !== " " && e.ch !== "　") DS.sys(e.ch, k * 8, 0, 8, c); }
      else { DS.glyph(e.i, k * 8, 0, c); if (e.m) DS.glyph(e.m, k * 8, -7, c); }
    });
    g.restore(); return x + cs.length * 8 * s;
  }
  function big(str, x, y, s, c) { return T(str, x, y, c, s); }
  function heart(x, y, on) {
    var g = DS.g, rows = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
    for (var r = 0; r < rows.length; r++) for (var c = 0; c < 7; c++) if (rows[r][c] === "1") { g.fillStyle = on ? "#3cbcfc" : "#303030"; g.fillRect(x + c * 2, y + r * 2, 2, 2); }
  }
  function hpColor(v) { return v > HPMAX / 2 ? "c" : v > HPMAX / 4 ? "y" : "r"; }
  function panel(x, name, hp, hearts, c, mine) {
    DS.frame(x, 0, 158, 60, c);
    big(name || "？", x + 8, 5, 2, mine ? "w" : "y");
    for (var i = 0; i < 2; i++) heart(x + 118 + i * 17, 26, i < hearts);
    big(DS.pad(hp, 2), x + 8, 26, 2, hpColor(hp));
    T("/" + HPMAX, x + 42, 34, "g");
    DS.bar(x + 8, 44, 142, 11, hp, HPMAX, hpColor(hp));
  }
  var DIRS = { 1: [0, -1], 2: [0, 1], 3: [-1, 0], 4: [1, 0] };
  function arrow(d, x, y, c, size) {      // 矢印（既定 14×14）
    var g = DS.g, v = DIRS[d], k = (size || 14) / 14; if (!v) return;
    g.save(); g.translate(x + 7 * k, y + 7 * k); g.scale(k, k); g.rotate(Math.atan2(v[1], v[0])); g.fillStyle = DS.COLORS[c] || c;
    g.fillRect(-6, -2, 7, 4); g.beginPath(); g.moveTo(0, -6); g.lineTo(6, 0); g.lineTo(0, 6); g.closePath(); g.fill(); g.restore();
  }
  function button(ch, x, y, size) {       // ボタン（既定 14×14）
    var g = DS.g, r = (size || 14) / 2; g.fillStyle = ch === "A" ? "#f83800" : "#0058f8"; g.beginPath(); g.arc(x + r, y + r, r, 0, 6.3); g.fill();
    T(ch, x + r - 4, y + r - 4, "w");
  }
  // 技の入力を描く．d＝方向（1↑ 2↓ 3← 4→），b＝ボタン（1 B，2 A，3 同時），h＝長く押す，m＝連打
  function command(mv, x, y) {
    var t = mv.t || [], cx = x, i;
    if (!t.length) { DS.sys("（デモに入力なし）", x, y + 1, 10, "g"); return; }
    var throwLike = t.length === 2 && t[0].d === 4 && !t[0].h && t[1].d === 4;
    if (throwLike) { cx = T("ちかづいて", cx, y + 3, "g") + 4; t = [t[1]]; }
    for (i = 0; i < t.length; i++) {
      var k = t[i];
      if (i) { T("▼", cx + 1, y + 3, "d"); cx += 11; }      // 区切り
      if (k.d) { arrow(k.d, cx, y, k.b ? "w" : (k.h ? "y" : "w")); cx += 16; }
      if (!k.b) {
        if (k.d === 1) cx = T("ジャンプ", cx, y + 3, "c") + 2;
        else if (k.h) cx = T("ため", cx, y + 3, "y") + 2;
        continue;
      }
      if (k.d) { DS.sys("＋", cx - 1, y + 1, 11, "w"); cx += 10; }
      if (k.b & 2) { button("A", cx, y); cx += 16; }
      if (k.b & 1) { button("B", cx, y); cx += 16; }
      if (k.b === 3) cx = T("どうじ", cx + 2, y + 3, "g");
      if (mv.m) cx = T("れんだ", cx + 2, y + 3, "o");
    }
  }
  // ゲーム内マニュアルの説明の文を，方向とボタンを絵にして描く（まえ・うしろ は向きで変わるので字のまま色を付ける）
  function rich(str, x, y) {
    var cx = x;
    str.split(" ").forEach(function (w) {
      if (w === "した" || w === "うえ") { arrow(w === "した" ? 2 : 1, cx, y - 1, "y", 10); cx += 12; }
      else if (w === "A" || w === "B") { button(w, cx, y - 1, 10); cx += 12; }
      else if (w === "まえ") cx = T(w, cx, y, "n") + 4;
      else if (w === "うしろ") cx = T(w, cx, y, "o") + 4;
      else cx = T(w, cx, y, "w") + 4;
    });
  }
  function moveList(name, x, y, w, rowH, maxLines, pitch, inline) {
    var mv = J.moves[name];
    if (!mv) { DS.sys(name ? "このロボの技表はありません" : "ロボが決まると技表が出ます", x + w / 2, y + 30, 11, "g", "center"); return; }
    for (var i = 0; i < mv.length; i++) {
      var yy = y + i * rowH, lines = (mv[i].x || []).slice(0, maxLines);
      if (i) DS.rect(x, yy - 2, w, 1, "#303030");
      T(mv[i].n, x, yy + 1, "c");
      if (!lines.length) command(mv[i], inline ? x + 92 : x + 8, inline ? yy : yy + 11);
      else lines.forEach(function (l, k) { if (inline) rich(l, x + 92, yy + 1 + k * (pitch || 11)); else rich(l, x + 8, yy + 12 + k * (pitch || 11)); });
    }
  }

  // ---- バトル ----
  function drawFight(V) {
    var fight = inFight(V), me = nameOf(V, "a"), foe = nameOf(V, "b");
    var h1 = fight ? shown.hp1 : 0, h2 = fight ? shown.hp2 : 0;
    panel(1, me, h1, fight ? shown.ht1 : 0, "c", true);
    panel(161, foe, h2, fight ? shown.ht2 : 0, "r", false);
    // ダメージメーター
    DS.frame(1, 61, 318, 24, "w");
    DS.sys("あてた", 8, 67, 10, "g"); big(DS.pad(hit.giveAcc || hit.give, 2), 42, 65, 2, hit.giveT ? "y" : "w");
    DS.sys("さいだい " + hit.giveMax, 78, 67, 10, "g");
    DS.sys("うけた", 168, 67, 10, "g"); big(DS.pad(hit.takeAcc || hit.take, 2), 202, 65, 2, hit.takeT ? "r" : "w");
    DS.sys("さいだい " + hit.takeMax, 238, 67, 10, "g");
    // 技表（ゲーム内マニュアルの説明）
    var who = showFoe ? foe : me;
    DS.frame(1, 86, 318, 127, showFoe ? "r" : "c");
    DS.sys(showFoe ? "相手の技（タッチで自分の技）" : "自分の技（タッチで相手の技）", 10, 89, 10, showFoe ? "r" : "c");
    moveList(who, 8, 104, 304, 27, 2, 12, true);
    DS.hit("foe", 1, 86, 318, 127);
    if (bannerT > 0) { DS.frame(90, 20, 140, 30, "y", "#000"); big(banner, 160 - TW(banner), 27, 2, "y"); }
  }

  // ---- ステージ ----
  function drawStage(V) {
    DS.rect(0, 0, W, VH, "#000");
    var st = save.q.stage, mask = save.q.mask, list = (J.quest[st] || []).slice(), mine = save.quest[st] || [];
    DS.frame(1, 0, 318, 26, "w");
    big("ステージ " + (st + 1), 10, 5, 2, "y");
    var cnt = 0; for (var b = 0; b < 8; b++) if (!(st === 0 && b === 7) && (mask >> (7 - b)) & 1) cnt++;
    DS.sys("たおした数 " + cnt + "/" + (st === 0 ? 7 : 8), 312, 8, 11, "w", "right");
    mine.forEach(function (n) { if (list.indexOf(n) < 0) list.push(n); });
    // 相手選択画面の 8 つの枠．たおした枠は $03D0 のビット（左上がビット 7）
    for (var i = 0; i < 8; i++) {
      var x = 1 + (i % 2) * 160, y = 28 + (i >> 1) * 34, done = (mask >> (7 - i)) & 1, n = list[i];
      if (st === 0 && i === 7) { DS.frame(x, y, 158, 32, "d"); DS.sys("（ステージ1 は 7 体）", x + 79, y + 10, 10, "d", "center"); continue; }
      DS.frame(x, y, 158, 32, done ? "n" : "w", done ? "#002800" : "#000");
      T(String(i + 1), x + 7, y + 12, "g");
      if (n) big(n, x + 20, y + 8, 2, done ? "n" : "w"); else DS.sys("？（戦うと名前が入る）", x + 22, y + 10, 10, "g");
      if (done) DS.sys("○", x + 140, y + 8, 14, "n");
    }
    var boss = list.slice(8).concat(st === 0 ? list.slice(7, 8) : []);
    DS.frame(1, 165, 318, 48, "o");
    DS.sys("ボス", 8, 170, 10, "o");
    if (boss.length) { var bx = 40; boss.forEach(function (n) { bx = T(n, bx, 171, mine.indexOf(n) >= 0 ? "n" : "w") + 10; }); }
    else DS.sys("8 体を倒すと出てくる", 40, 170, 10, "g");
    var total = 0; for (var k in save.quest) total += save.quest[k].length;
    DS.sys("クエストで倒したロボ（この下画面が数えた分） " + total + " 体", 8, 185, 10, "w");
    DS.sys(V.mode === 0 ? "クエスト中" : "クエスト以外のモード（表示は最後に見たクエストの状態）", 8, 198, 9, "g");
  }

  // ---- きろく ----
  function rows(tbl) {
    var a = []; for (var n in tbl) a.push([n, tbl[n].w, tbl[n].l]);
    a.sort(function (p, q) { return (q[1] + q[2]) - (p[1] + p[2]) || q[1] - p[1]; });
    return a;
  }
  function drawRecord(V) {
    DS.rect(0, 0, W, VH, "#000");
    var A = rows(save.rec), B = rows(save.foe), per = 9, pages = Math.max(1, Math.ceil(Math.max(A.length, B.length) / per));
    page %= pages;
    [["じぶんの ロボ", A, 1, "c"], ["あいての ロボ", B, 161, "r"]].forEach(function (e) {
      DS.frame(e[2], 0, 158, 186, e[3]);
      T(e[0], e[2] + 8, 6, e[3]); DS.sys("勝", e[2] + 112, 4, 10, "n"); DS.sys("負", e[2] + 136, 4, 10, "r");
      if (!e[1].length) DS.sys("まだ記録がありません", e[2] + 79, 80, 10, "g", "center");
      e[1].slice(page * per, page * per + per).forEach(function (r, i) {
        var y = 22 + i * 18;
        T(r[0], e[2] + 8, y, "w"); T(String(r[1]), e[2] + 124 - TW(String(r[1])), y, "n"); T(String(r[2]), e[2] + 148 - TW(String(r[2])), y, "r");
      });
    });
    var w = 0, l = 0; A.forEach(function (r) { w += r[1]; l += r[2]; });
    DS.frame(1, 187, 318, 26, "w");
    DS.sys("ぜんぶで " + w + " 勝 " + l + " 敗", 8, 194, 11, "w");
    DS.sys("1発の最大ダメージ " + save.maxHit, 150, 194, 11, "y");
    if (pages > 1) DS.sys((page + 1) + "/" + pages + " タッチで次", 312, 195, 9, "g", "right");
    DS.hit("page", 0, 0, W, 186);
  }

  // ---- ロボ ----
  function drawRobots(V) {
    DS.rect(0, 0, W, VH, "#000");
    if (pick) {
      DS.frame(1, 0, 318, 213, "y");
      big(pick, 10, 6, 2, "y");
      var r = save.rec[pick], f = save.foe[pick];
      DS.sys((usable(pick) ? "使える" : "まだ使えない") + "　使って " + (r ? r.w + "勝" + r.l + "敗" : "0勝0敗") + "　相手にして " + (f ? f.w + "勝" + f.l + "敗" : "0勝0敗"), 10, 28, 10, "w");
      moveList(pick, 10, 42, 300, 42, 3, 10);
      DS.sys("タッチで一覧にもどる", 312, 198, 9, "g", "right");
      DS.hit("unpick", 0, 0, W, VH);
      return;
    }
    var n = 0; J.robots.forEach(function (name) { if (usable(name)) n++; });
    DS.sys("使えるロボ " + n + "/" + J.robots.length + "　（白＝使える．タッチで技表）", 6, 3, 10, "y");
    J.robots.forEach(function (name, i) {
      var x = (i % 4) * 80, y = 20 + (i >> 2) * 21, ok = usable(name), cur = name === nameOf(V, "a") && inFight(V);
      DS.frame(x, y, 80, 20, cur ? "y" : ok ? "w" : "d");
      T(name, x + 40 - TW(name) / 2, y + 6, cur ? "y" : ok ? "w" : "g");
      DS.hit("pick:" + name, x, y, 80, 20);
    });
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ROWS, daku: "above", dakuIdx: DAKU, handakuIdx: HANDAKU },
    init: function (V) {
      var d = { mode: 0, scene: 0, sub: 0, bg: 0, stage: 0, beat: 0, mask: 0, hp1: 0, hp2: 0, ht1: 0, ht2: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (bannerT > 0) bannerT--;
      DS.rect(0, 0, W, VH, "#000");
      [drawFight, drawStage, drawRecord, drawRobots][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = null; }
      else if (id === "foe") showFoe = !showFoe;
      else if (id === "page") page++;
      else if (id === "unpick") pick = null;
      else if (id.indexOf("pick:") === 0) pick = id.slice(5);
    }
  });
  DS.dbg = function () { return { save: save, shown: shown, hit: hit, result: result }; };
})();
