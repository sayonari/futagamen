/* キャッ党忍伝てやんでえ 2画面目（土台は kit.js）
 * 交代の考え方：プレイ中に $3B を書くだけでは色（パレット）と忍術の表が替わらない（NOTES.md）．
 * そこで，ゲーム本来のポーズ画面を開いている間だけ，カーソルの番地 $3B（主役 3 びきは $3A も）を書く．
 * 交代そのものは，プレイヤーが A を押したときにゲーム自身が行う． */
(function () {
  "use strict";
  var K = KIT;
  // 番号はゲームの中の並び（$3B）．0〜2＝主役，3〜6＝おたすけ隊
  var CH = [
    { n: "ヤッ太郎", c: "#f8b8f8", role: "主役", skill: "" },
    { n: "スカシー", c: "#3cbcfc", role: "主役", skill: "" },
    { n: "プルルン", c: "#f878f8", role: "主役", skill: "" },
    { n: "リキノシン", c: "#b888f8", role: "おたすけ隊", skill: "とくていの岩を こわせる", how: "岩の前で B" },
    { n: "ゴットン", c: "#fca044", role: "おたすけ隊", skill: "土のあるところを ほりすすむ", how: "土にむかって B" },
    { n: "ミエトル", c: "#6888fc", role: "おたすけ隊", skill: "いっていじかん 空をとべる", how: "空中で A をおしっぱなし" },
    { n: "ネッキー", c: "#58d854", role: "おたすけ隊", skill: "水の中の うごきは メンバー1", how: "水中で A をおすと うかぶ" }
  ];
  var HB = [[0x17, 0xFC], [0x17, 0xFC], [0x18, 0xF8], [0x1A, 0xFC], [0x1A, 0xFC], [0x1A, 0xFC], [0x1A, 0xFC]];   // $0417，$0418（キャラごとの当たり判定）
  var COST3 = [112, 96, 96, 51, 51, 64, 32];      // 3番の忍術の消費量（実測）
  var HELP_MAX = 0xC0;
  var STAGES = []; for (var i = 1; i <= 11; i++) STAGES.push("ラウンド " + i);
  var pauseSeen = 0, bad = 0, bad2 = 0, gap = true;

  function cur(V) { return V.cur >= 0 && V.cur <= 6 ? V.cur : 0; }
  function playing(V) { return V.irq === 0xAF && V.rd >= 1 && V.rd <= 11 && V.hp <= 10; }
  // やられた回数を数える範囲：やられた直後の「出動キャラ選び」（$20＝0）で残機が減るので，そこも含める
  function counting(V) { return (V.irq === 0xAF || V.irq === 0) && V.rd >= 1 && V.rd <= 11; }
  function paused(V) { return (V.ea & 0x80) !== 0; }
  function menuOpen(V) { return playing(V) && paused(V) && V.ctile === 0xEA; }       // ポーズ画面のカーソル（スプライト）が出ている
  function score(V) { var s = 0; for (var i = 0; i < 6; i++) s = s * 10 + (V["s" + i] <= 9 ? V["s" + i] : 0); return s; }
  function cost(V) { var t = V.ntype, c = cur(V); return t === 1 ? 21 : t === 2 ? (c === 2 ? 25 : 32) : t === 3 ? COST3[c] : 0; }
  function c5of(c) { return (0xFD + 8 * c) & 0xFF; }      // $C5（忍術の表の位置の下位バイト）はキャラごとに決まる

  function halfHearts(x, y, hp, s) {
    for (var i = 0; i < 5; i++) {
      var v = hp - i * 2, hx = x + i * 8 * s, low = hp <= 2 && K.blink();
      K.heart(hx, y, "#402030", s);
      if (v >= 2) K.heart(hx, y, low ? "y" : "r", s);
      else if (v === 1) {       // 半分：左の 4 列だけ塗る
        var H = ["0110", "1111", "1111", "0111", "0011", "0001"];
        for (var r = 0; r < 6; r++) for (var q = 0; q < 4; q++) if (H[r][q] === "1") DS.rect(hx + q * s, y + r * s, s, s, low ? "y" : "r");
      }
    }
  }
  function gauge(x, y, w, val, max, c) {
    DS.rect(x - 1, y - 1, w + 2, 10, "g"); DS.rect(x, y, w, 8, "#000");
    DS.rect(x, y, Math.round(w * Math.max(0, Math.min(max, val)) / max), 8, c);
  }
  function helpText(V) {
    var c = cur(V), h = Math.min(V.help, HELP_MAX);
    if (c === 3) return "岩を あと " + Math.floor(h / 8) + " こ こわせる";
    if (c === 5) return "あと およそ " + Math.floor(h / 38) + " 秒 とべる";
    if (c === 4) return "土をほると へる";
    if (c === 6) return "水中をおよぐと へる";
    return "おたすけ隊の とくぎで へる";
  }

  // ---- じょうたい ----
  function drawStatus(V) {
    var c = cur(V), P = CH[c], on = playing(V);
    K.panel(2, 24, 316, 50, "たいりょく");
    if (!on) { DS.sys("ゲームが はじまると ここに でます", 160, 46, 11, "g", "center"); }
    else {
      halfHearts(70, 34, V.hp, 3);
      DS.sys("のこり", 218, 30, 9, "g"); DS.sys("× " + V.lives, 258, 28, 13, "w");
      DS.sys(V.hp <= 2 ? "ピンチ！ ハート " + (V.hp / 2) : "ハート " + (V.hp / 2), 218, 52, 10, V.hp <= 2 ? "r" : "g");
    }
    K.panel(2, 76, 316, 42, "忍術ゲージ");
    gauge(84, 82, 224, on ? V.ninpo : 0, 255, "p");
    if (on) {
      var k = cost(V);
      DS.sys("えらんでいる忍術 " + V.ntype + "番", 10, 98, 10, "w");
      DS.sys(k ? "あと " + Math.floor(V.ninpo / k) + " 回 つかえる（上＋B）" : "", 310, 98, 10, k && V.ninpo < k ? "r" : "y", "right");
    }
    K.panel(2, 120, 316, 42, "HELP ゲージ");
    gauge(84, 126, 224, on ? V.help : 0, HELP_MAX, "n");
    if (on) DS.sys(helpText(V), 10, 142, 10, c >= 3 ? "y" : "g");
    K.panel(2, 164, 316, 48, "いまのキャラ");
    DS.rect(10, 184, 8, 20, P.c);
    DS.sys(P.n, 24, 180, 14, P.c); DS.sys(P.role, 24, 198, 9, "g");
    if (P.skill) { DS.sys(P.skill, 116, 170, 10, "w"); DS.sys("やりかた：" + P.how, 116, 184, 10, "c"); DS.sys("とくぎを つかうと HELP ゲージが へる", 116, 198, 9, "g"); }
    else { DS.sys("岩・土・高い所・水中で こまったら", 116, 172, 10, "w"); DS.sys("START で おたすけ隊を よぼう", 116, 186, 10, "c"); DS.sys("（なかまタブで とくぎを かくにん）", 116, 199, 9, "g"); }
  }

  // ---- なかま ----
  function card(id, x, y, w, h, V) {
    var P = CH[id], here = cur(V) === id && playing(V), open = menuOpen(V);
    DS.frame(x, y, w, h, here ? "y" : open ? "w" : "g", here ? "#302800" : "#000");
    DS.rect(x + 4, y + 5, 5, 12, P.c);
    DS.sys(P.n, x + 13, y + 4, 12, here ? "y" : P.c);
    if (here && w > 100) DS.sys("いま", x + w - 5, y + 6, 9, "y", "right");
    if (P.skill) { DS.sysWrap(P.skill, x + 5, y + 22, w - 8, 9, "w", 11); DS.sysWrap(P.how, x + 5, y + 48, w - 8, 8, "c", 10); }
    else DS.sys(id === V.main ? "この面の主役" : "主役", x + 13, y + 20, 9, id === V.main ? "w" : "g");
    DS.hit("c:" + id, x, y, w, h);
  }
  function drawMembers(V) {
    for (var i = 0; i < 3; i++) card(i, 2 + i * 106, 24, 104, 36, V);
    for (var j = 0; j < 4; j++) card(3 + j, 2 + j * 79.5, 62, 78, 72, V);
    var open = menuOpen(V);
    K.panel(2, 136, 316, 76, "タッチで えらぶ", open ? "y" : "w");
    if (open) {
      DS.sys("ポーズ中！ なかまをタッチ → カーソルが とぶ", 10, 154, 11, K.blink(3) ? "y" : "w");
      DS.sys("そのあと A ボタンで こうたい（ゲームの交代と同じ）", 10, 170, 10, "w");
      DS.sys("カーソル： " + CH[cur(V)].n, 10, 186, 10, CH[cur(V)].c);
    } else {
      DS.sys("1. START でポーズ（なかまを えらぶ画面）", 10, 153, 10, "w");
      DS.sys("2. ここで なかまをタッチ → カーソルが とぶ", 10, 167, 10, "w");
      DS.sys("3. A ボタンで こうたい", 10, 181, 10, "w");
    }
    DS.sys("スカシー・プルルンにも かえられる（本来は かくし操作）", 10, 197, 9, "c");
  }
  function tapMembers(id, V) {
    if (id.indexOf("c:") !== 0) return;
    var c = +id.slice(2);
    if (!playing(V)) { K.say("ゲーム中だけ つかえます"); return; }
    if (!paused(V)) { K.say("さきに START でポーズしてね"); return; }
    if (!menuOpen(V) || pauseSeen < 2) { K.say("もうすこし まってから タッチしてね"); return; }
    if (c === cur(V)) { K.say("カーソルは もう " + CH[c].n + " です"); return; }
    // 最後の1バイト（$3B）でカーソルが動く．主役は「この面の主役」$3A も同じ値にする（ゲームのかくし操作と同じ結果）
    DS.writes(c < 3 ? [[0x3A, c], [0x3B, c]] : [[0x3B, c]]);
    K.save.sw++; K.persist();
    K.say(CH[c].n + " に カーソルを うごかした．A で こうたい", 60);
  }

  K.start({
    key: "teyandee_ds", stageWord: "ラウンド",
    defaults: { rd: 0, ar: 0, hp: 10, lives: 2, ninpo: 255, help: 192, ntype: 1, main: 0, cur: 0, sel0: 0, ea: 0, irq: 0, ctile: 0, c5: 0xFD, hb: 0x17, hb2: 0xFC, s0: 0, s1: 0, s2: 0, s3: 0, s4: 0, s5: 0 },
    stages: STAGES,
    stage: function (V) { return V.rd - 1; },
    playing: counting,
    // 残機が 1 減ったら 1 回．リセットをはさんだ減り方（新しく始めた）は数えない
    died: function (V, lastV) { return !gap && V.lives === lastV.lives - 1; },
    fresh: function () { return { use: [0, 0, 0, 0, 0, 0, 0], down: [0, 0, 0, 0, 0, 0, 0], sw: 0, fix: 0 }; },
    onDeath: function (lastV, K) { var c = lastV.cur; if (c >= 0 && c <= 6) { K.save.down[c]++; K.persist(); } },
    head: function (V) {
      if (!playing(V)) return [["キャッ党忍伝てやんでえ", "w"]];
      return [["ラウンド " + V.rd, "w"], ["のこり " + V.lives, "w"], [CH[cur(V)].n, CH[cur(V)].c], [score(V) + " 点", "g"]];
    },
    tabs: [{ name: "じょうたい", draw: drawStatus }, { name: "なかま", draw: drawMembers, tap: tapMembers }],
    update: function (V, first, K) {
      pauseSeen = menuOpen(V) ? pauseSeen + 1 : 0; gap = !counting(V);
      if (!playing(V) || paused(V)) { bad = 0; bad2 = 0; return; }
      var c = cur(V);
      K.save.use[c]++; if (K.save.use[c] % 50 === 0) K.persist();
      // 見張り：ポーズを閉じるのと入れ違いに書き込みが届くと，$3B だけ替わって色や忍術の表が古いままになる（実測）．
      // 3 回つづけて食い違いを見たら，$3B を「表が指しているキャラ」へ戻す（1 バイトで元どおりになる）
      if (V.c5 !== c5of(c)) {
        bad2 = 0;
        if (++bad >= 3) {
          var d = (V.c5 - 0xFD) & 0xFF, old = d >> 3; bad = 0;
          if ((d & 7) === 0 && old <= 6) { DS.writes(old < 3 ? [[0x3A, old], [0x3B, old]] : [[0x3B, old]]); K.save.fix++; K.persist(); K.say("まにあわなかった．もういちど ポーズして えらんでね", 75); }
        }
      } else {
        bad = 0;
        if (V.hb !== HB[c][0] || V.hb2 !== HB[c][1]) { if (++bad2 >= 3) { bad2 = 0; DS.writes([[0x417, HB[c][0]], [0x418, HB[c][1]]]); K.save.fix++; K.persist(); } }
        else bad2 = 0;
      }
    },
    record: function (K) {
      var s = K.save, best = 0, worst = -1;
      for (var i = 1; i < 7; i++) if (s.use[i] > s.use[best]) best = i;
      for (var j = 0; j < 7; j++) if (s.down[j] > 0 && (worst < 0 || s.down[j] > s.down[worst])) worst = j;
      var help = 0; for (var k = 3; k < 7; k++) help += s.use[k];
      return [["タッチ選び", s.sw + " 回"],
              ["よく使う", s.use[best] ? CH[best].n + " " + Math.round(s.use[best] / 600) + "分" : "―"],
              ["よくやられる", worst >= 0 ? CH[worst].n + " " + s.down[worst] + "回" : "―"],
              ["おたすけ隊", Math.round(help / 600) + " 分"]];
    }
  });
  var dbg0 = DS.dbg;
  DS.dbg = function () { var d = dbg0(); d.pauseSeen = pauseSeen; d.bad = bad; d.bad2 = bad2; return d; };
})();
