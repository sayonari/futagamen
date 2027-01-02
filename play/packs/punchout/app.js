/* パンチアウト!! 2画面目：試合のポスター．相手の体力の数値，あと何発，セコンドの助言，最短KOの記録，好きな相手から始める．絵はすべて自作（ROM の絵は使わない） */
(function () {
  "use strict";
  var RED = "#c8281e", NAVY = "#1c2c5c", CREAM = "#f6e7c0", GOLD = "#f2b01e", INK = "#2a1c14", GREEN = "#2f9e44", FULL = 96;
  // 相手：番号は $0001 の順．h は セコンドの助言（自分の言葉で書いた，よく知られた攻略）
  var O = [
    { n: "グラス・ジョー", s: "GJ", c: "#4a78d8", cir: 0, h: ["大きく下がったら，もどってきた瞬間に 顔へ1発．それだけで たおせる．", "パンチの前に 構えがゆれる．よけたら 顔を連打．", "あわてないこと．ガードの あいた所を 見てから打つ．"] },
    { n: "フォン・カイザー", s: "VK", c: "#8a5a3a", cir: 0, h: ["首を ぶるぶる ふったら アッパーの合図．左右によける．", "空ぶりしたら 顔を連打．とまるまで 打ちこむ．", "首をふっている間に 先に打つと，★が ねらえる．"] },
    { n: "ピストン本田", s: "PH", c: "#d8432e", cir: 0, h: ["まゆ毛が ぴくぴく したら，すぐ パンチが来る．", "1分ごろに ラッシュ．ガードで たえてから 打ちかえす．", "ラッシュの出ばなに 腹へ1発 合わせると，大きく くずれる．"] },
    { n: "ドン・フラメンコ", s: "DF", c: "#b0389a", cir: 1, h: ["自分からは あまり打たない．さそってから アッパーを よける．", "よけたら 顔を 左・右・左・右と 交互に．止めなければ ずっと入る．", "同じ手で つづけて打つと ガードされる．"] },
    { n: "キング・ヒッポー", s: "KH", c: "#e08a28", cir: 1, h: ["うでを上げて 口をあけたら，そこへ パンチ．", "口に入ると ズボンが落ちる．腹を つづけて打つ チャンス．", "1回 たおせば 起きてこない．★は もらえない．"] },
    { n: "グレート・タイガー", s: "GT", c: "#1f9e94", cir: 1, h: ["ターバンの宝石が 光ったら，パンチが来る．", "分身して回る タイガーパンチは，下でガードし続ける．", "分身のあとは ふらふら．1発で たおせる．"] },
    { n: "ボールド・ブル", s: "BB", c: "#7a4a9e", cir: 1, h: ["はなれてから 突進してくる．3歩目に合わせて 腹へ1発で ダウン．", "突進に まともに当たると 一発で たおされる．", "ふだんは よけてから 1〜2発ずつ．よくばらない．"] },
    { n: "ピストン本田 2", s: "PH", c: "#d8432e", cir: 2, h: ["まゆ毛の合図は 前と同じ．パンチは 速い．", "ラッシュは ガードで たえ，終わりぎわに 打ちかえす．", "ハートを 使いきらないように，よける方を 先に．"] },
    { n: "ソーダ・ポピンスキー", s: "SP", c: "#e0568a", cir: 2, h: ["フックを つづけて打ってくる．あせって 打ちかえさず 全部よける．", "アッパーのあとが いちばん大きな すき．", "動きが 速い．ガードより 左右のよけが 安全．"] },
    { n: "ボールド・ブル 2", s: "BB", c: "#7a4a9e", cir: 2, h: ["ふつうのパンチでは たおれない．★アッパーか，突進への 腹の1発だけ．", "先に 体力をけずり，最後の1発に ★を のこす．", "突進は 3歩目に合わせる．早すぎても おそすぎても だめ．"] },
    { n: "ドン・フラメンコ 2", s: "DF", c: "#b0389a", cir: 2, h: ["今度は 自分から打ってくる．連打も とちゅうで 止められる．", "よけてから 短く打って，すぐ守りにもどる．", "3ラウンドまで 使うつもりで，あせらずに．"] },
    { n: "ミスター・サンドマン", s: "SM", c: "#5a6470", cir: 2, h: ["目を ぱちっとしたら，アッパー3連発．3回つづけて よける．", "3回目の空ぶりの すぐあとに 打ちかえす．", "1発が とても重い．体力が半分を切ったら よけるだけに．"] },
    { n: "スーパー・マッチョマン", s: "MM", c: "#3a8ad0", cir: 2, h: ["回転パンチは 下に しゃがんで よける．横には よけにくい．", "回転が 1回のときと，つづけて来るときがある．最後まで 数える．", "回転が 終わって 止まった所を 打つ．"] },
    { n: "タイソン／ドリーム", s: "??", c: "#c8281e", cir: 3, h: ["はじめの1分半は，1発でも もらうと ダウン．よけることだけ 考える．", "まばたきが 合図．その直後に パンチが来る．", "よけたら 1発だけ．よくばると つぎが 来る．"] }
  ];
  var CIR = ["マイナー", "メジャー", "ワールド", "ドリームマッチ"], RANK = ["2位", "1位", "王者", "3位", "2位", "1位", "王者", "5位", "4位", "3位", "2位", "1位", "王者", "夢"];
  var TABS = ["試合", "対戦カード", "戦績"], tab = +(DS.q.get("tab") || 0), pick = DS.q.get("pick") === null ? -1 : +DS.q.get("pick"), page = 0;
  var save = DS.load("punchout_ds", null) || {}; ["ko", "w", "l"].forEach(function (k) { if (!save[k]) save[k] = {}; }); if (!save.log) save.log = [];
  var f = null, want = -1, msg = "", msgT = 0, hint = 0, hintT = 0, shakeO = 0, shakeM = 0, lastDmg = 0, confirm = 0, result = null;

  function put() { DS.save("punchout_ds", save); }
  function say(s) { msg = s; msgT = 50; }
  function ok(V) { return V.opp >= 0 && V.opp < 14; }
  // 負けてゲームオーバーになったあとの題名は，ラウンドが 1 のまま残り，相手の番号が 14 以上になる．NEW を押すと番号が 0 に，紹介の画面が出るとき両者の体力が 0 になる
  var again = false;
  function watchTitle(V) { if (V.scr !== 1 || V.round === 0 || !V.ohp && !V.mhp) again = false; else if (V.opp > 13) again = true; }
  function atTitle(V) { return V.scr === 1 && (V.round === 0 || again); }              // NEW / CONTINUE を選ぶ画面と，そこから紹介の画面が出るまでの約 3.5 秒
  function inFight(V) { return V.scr === 255 && ok(V) && V.round >= 1 && V.round <= 4; }      // 4＝3ラウンドのあとの判定（$00 が FA＝勝ち，F9＝負け）
  function sec(V) { return V.mn * 60 + V.s10 * 10 + V.s1; }
  function clock(t) { return Math.floor(t / 60) + ":" + DS.pad(t % 60, 2, "0"); }
  function rt(t) { var r = Math.min(2, Math.floor((t - 1) / 180)); return t <= 0 ? "R1 0:00" : "R" + (r + 1) + " " + clock(t - r * 180); }

  function fin(win, how, opp, t) {
    if (!f || f.done) return; f.done = true; f.wait = 0; var o = win ? save.w : save.l; o[opp] = (o[opp] || 0) + 1; var best = false;
    if (win && how !== "判定" && (save.ko[opp] === undefined || t < save.ko[opp])) { best = save.ko[opp] !== undefined; save.ko[opp] = t; }
    save.log.unshift([opp, win ? 1 : 0, how, t]); save.log = save.log.slice(0, 7); put(); result = { win: win, how: how, t: t, best: best };
    DK.kick("end"); if (win) say(best ? "最短KOを こうしん！" : "おめでとう！");
  }

  function update(V, first) {
    watchTitle(V);
    // 予約した相手：題名の画面から紹介の画面が出るまでの間，相手の番号を書いておく
    if (want >= 0) { if (atTitle(V)) { if (V.opp !== want && !(again && V.opp > 13)) DS.write(0x0001, want); } else if (V.round >= 1) { if (V.opp === want) say("この相手と 試合だ！"); want = -1; } }
    if (!inFight(V)) {
      if (V.scr === 1 && !(f && f.done)) lastDmg = 0;      // 前の相手に当てたパンチの強さを，次の相手の「あと何発」に使わない
      if (atTitle(V)) { f = null; result = null; }
      else if (f && f.done && V.scr === 1 && ++f.wait > 60) { f = null; result = null; }      // 結果の判子は 6 秒ほど見せてから，次の対戦の紹介へ
      return;
    }
    if (!f || f.opp !== V.opp || f.done && V.phase === 1 && V.ohp === FULL && V.round === 1 && sec(V) < 3) { f = { opp: V.opp, od: 0, md: 0, rOd: 0, rMd: 0, r: V.round, hits: 0, done: false, wait: 0 }; result = null; lastDmg = 0; hint = 0; first = true; }
    if (!first && f.ohp !== undefined) {
      if (V.ohp < f.ohp && V.phase === 1) { lastDmg = f.ohp - V.ohp; f.hits++; shakeO = 8; DK.kick("hitO"); }
      if (V.mhp < f.mhp && V.phase === 1) { shakeM = 8; DK.kick("hitM"); }
    }
    if (V.round !== f.r) { f.r = V.round; f.rOd = f.rMd = 0; }
    if (V.od > f.rOd && V.od <= 3) { f.od += V.od - f.rOd; DK.kick("downO"); } if (V.md > f.rMd && V.md <= 3) { f.md += V.md - f.rMd; DK.kick("downM"); } f.rOd = V.od; f.rMd = V.md;
    f.ohp = V.ohp; f.mhp = V.mhp; f.ph = V.phase;
    if (V.round === 4) { if (V.phase >= 0xF8 && V.phase < 0xFF) fin(V.phase === 0xFA, "判定", V.opp, 540); }
    else if (V.phase >= 0xF8 && V.phase < 0xFF) { var t = (V.round - 1) * 180 + sec(V), tko = V.phase === 0xFC || V.phase === 0xFB; if (V.ohp === 0) fin(true, tko ? "TKO" : "KO", V.opp, t); else if (V.mhp === 0) fin(false, tko ? "TKO" : "KO", V.opp, t); }
  }

  // ---- 絵 ----
  function shade(c, k) { var n = parseInt(c.slice(1), 16), q = function (v) { v = k < 0 ? v * (1 + k) : v + (255 - v) * k; return Math.round(v); }; return "rgb(" + q(n >> 16) + "," + q(n >> 8 & 255) + "," + q(n & 255) + ")"; }
  function glove(cx, cy, z, c, flip, o) {      // 左を向いた（flip で右を向いた）グローブ．z＝大きさ
    o = o || {}; var g = DS.g, im = DK.tex("glove" + c, 60, 54, function (g) {
      g.lineJoin = "round"; g.lineWidth = 2.6; g.strokeStyle = INK;
      g.beginPath(); g.moveTo(44, 14); g.lineTo(57, 14); g.lineTo(57, 42); g.lineTo(44, 42); g.closePath(); g.fillStyle = "#fff8e4"; g.fill(); g.stroke(); g.fillStyle = c; g.fillRect(49, 15.4, 3.4, 25.2);
      g.beginPath(); g.moveTo(46, 11); g.bezierCurveTo(38, 2, 14, 1, 6, 12); g.bezierCurveTo(-1, 23, 3, 39, 14, 43); g.bezierCurveTo(25, 47, 38, 47, 46, 43); g.closePath(); g.fillStyle = DK.rad(g, 18, 14, 3, 40, [shade(c, 0.42), c, shade(c, -0.32)]); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(43, 22); g.bezierCurveTo(33, 16, 22, 18, 19, 25); g.bezierCurveTo(17, 32, 26, 35, 34, 32); g.fillStyle = shade(c, 0.12); g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(15, 13, 7, 3.4, -0.6, 0, 6.3); g.fill();
    });
    g.save(); g.translate(cx, cy); if (o.rot) g.rotate(o.rot); if (flip) g.scale(-1, 1); if (o.a !== undefined) g.globalAlpha = o.a; g.imageSmoothingEnabled = true; g.drawImage(im, -30 * z, -27 * z, 60 * z, 54 * z); g.restore();
  }
  function poster(c1, c2, key) {      // 左右の色が ぶつかる，放射状の 地
    DK.put("poster" + key, 0, 0, 320, 240, function (g, w, h) {
      [[0, c1], [1, c2]].forEach(function (p) { g.save(); g.beginPath(); if (!p[0]) { g.moveTo(0, 0); g.lineTo(174, 0); g.lineTo(146, h); g.lineTo(0, h); } else { g.moveTo(174, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(146, h); } g.clip(); g.fillStyle = p[1]; g.fillRect(0, 0, w, h);
        g.fillStyle = "rgba(255,255,255,.13)"; for (var i = 0; i < 24; i++) { var a = i * 0.2618; g.beginPath(); g.moveTo(160, 62); g.lineTo(160 + Math.cos(a) * 400, 62 + Math.sin(a) * 400); g.lineTo(160 + Math.cos(a + 0.13) * 400, 62 + Math.sin(a + 0.13) * 400); g.fill(); } g.restore(); });
      g.strokeStyle = CREAM; g.lineWidth = 3; g.beginPath(); g.moveTo(174, 0); g.lineTo(146, h); g.stroke(); dots(g, w, h);
    });
  }
  function dots(g, w, h) { var R = DK.rnd(5); g.fillStyle = "rgba(255,240,200,.16)"; for (var i = 0; i < 700; i++) g.fillRect(R() * w, R() * h, R() * 1.2 + 0.3, R() * 1.2 + 0.3); }      // 刷りむら
  function rope(y) { DK.put("rope", 0, y, 320, 9, function (g) { g.fillStyle = INK; g.fillRect(0, 1, 320, 7); for (var x = -8; x < 326; x += 8) { g.fillStyle = (x / 8 & 1) ? RED : "#fff8e4"; g.beginPath(); g.moveTo(x, 7); g.lineTo(x + 5, 2); g.lineTo(x + 13, 2); g.lineTo(x + 8, 7); g.fill(); } }); }
  function paper(x, y, w, h, o) { DK.card(x, y, w, h, Object.assign({ c: "#fff6dc", c2: CREAM, line: INK, lw: 1.4, r: 2, key: "p" }, o || {})); }
  function bar(x, y, w, h, v, c, rev, was) {
    var g = DS.g; g.fillStyle = INK; g.fillRect(x - 1.5, y - 1.5, w + 3, h + 3); g.fillStyle = "#5c4a3c"; g.fillRect(x, y, w, h); var q = w * Math.max(0, Math.min(1, v / FULL)); g.fillStyle = DK.grad(g, 0, y, 0, y + h, [shade(c, 0.45), c, shade(c, -0.25)]); g.fillRect(rev ? x + w - q : x, y, q, h);
    g.fillStyle = "rgba(0,0,0,.35)"; for (var i = 1; i < 8; i++) g.fillRect(x + w * i / 8, y, 0.7, h);
  }
  function lamps(x, y, n, c) { var g = DS.g; for (var i = 0; i < 3; i++) { g.beginPath(); g.arc(x + i * 12, y, 4.4, 0, 6.3); g.fillStyle = i < n ? c : "rgba(0,0,0,.28)"; g.fill(); g.strokeStyle = CREAM; g.lineWidth = 1.2; g.stroke(); if (i < n) { g.fillStyle = "#fffb"; g.fillRect(x + i * 12 - 2, y - 2.6, 1.6, 1.6); } } }
  function tabs() { DK.tabs(TABS, tab, { bg: INK, on: "#fff6dc", on2: CREAM, off: RED, off2: "#96180f", inkOn: INK, inkOff: "#fff0d0", line: "#00000055" }); }
  function toast() { if (msgT > 0) { msgT--; DK.card(40, 186, 240, 22, { c: GOLD, c2: "#e0900c", line: INK, lw: 1.4, r: 3, key: "t" }); DK.fitx(msg, 160, 190, 12, INK, "center", 226, true); } }

  function drawFight(g, V) {
    var on = f && (inFight(V) || result), id = on ? f.opp : ok(V) ? V.opp : 0, o = O[id], vs = V.scr === 1 && V.round >= 1 && !result && !atTitle(V);
    if (!on && !vs) { drawPoster(g, V); return; }
    if (vs) { o = O[ok(V) ? V.opp : 0]; id = ok(V) ? V.opp : 0; }
    poster(GREEN, o.c, "f" + id); var hm = vs ? FULL : V.mhp, ho = vs ? FULL : V.ohp, sx = shakeO > 0 ? Math.sin(shakeO * 2.4) * shakeO * 0.6 : 0, sm = shakeM > 0 ? Math.sin(shakeM * 2.4) * shakeM * 0.6 : 0; if (shakeO > 0) shakeO--; if (shakeM > 0) shakeM--;
    // 名前と体力
    DK.txt("リトル・マック", 8, 5, 13, "#fff", "left", INK, 2.4); DK.txt(o.n, 312, 5, 13, "#fff", "right", INK, 2.4);
    bar(8, 24, 118, 11, hm, hm <= 24 ? "#e8402c" : "#f8d030", true); bar(194, 24, 118, 11, ho, ho <= 24 ? "#e8402c" : "#f8d030");
    var tO = DK.t("hitO", 7), tM = DK.t("hitM", 7);
    glove(112 + sm + (tO >= 0 ? (1 - tO) * 22 : 0), 70, 0.74, "#38b04e", true, { rot: 0.1 }); glove(208 + sx - (tM >= 0 ? (1 - tM) * 22 : 0), 70, 0.74, o.c === "#c8281e" ? "#e8402c" : o.c, false, { rot: -0.1 });
    if (tO >= 0) burst(g, 188, 64, 12 + tO * 10); if (tM >= 0) burst(g, 132, 64, 12 + tM * 10);
    DK.txt(String(hm), 8 + sm, 40, 32, "#fff", "left", INK, 4); DK.txt(String(ho), 312 + sx, 40, 32, "#fff", "right", INK, 4);
    // まん中の時計
    paper(130, 6, 60, 40, { key: "clk" }); DK.fitx(vs ? "もうすぐ" : V.round > 3 ? "判定" : "ラウンド " + V.round, 160, 9, 10, RED, "center", 54, true); DS.g.save(); DK.bold(vs ? "VS" : V.round > 3 ? "--" : clock(sec(V)), 160, 20, 21, INK, "center"); DS.g.restore();
    // ダウン
    DK.txt("ダウン", 8, 80, 10, "#fff", "left", INK, 2); lamps(46, 86, vs ? 0 : V.md, "#ff4a36"); DK.txt("ダウン", 312, 80, 10, "#fff", "right", INK, 2); lamps(250, 86, vs ? 0 : V.od, "#ffd83a");
    rope(98);
    // 持ち物と あと何発
    paper(6, 111, 142, 30, { key: "own" }); var h = V.h10 * 10 + V.h1, i; for (i = 0; i < 3; i++) DK.star(20 + i * 17, 126, 8, i < V.star && !vs ? "#f2a010" : "#d8c8a0", 0);
    heart(g, 80, 126, 8, h > 0 ? RED : "#a89880"); DK.bold(vs ? "--" : String(h), 93, 117, 17, h > 0 && h <= 5 ? RED : INK); if (!vs && h === 0) DK.fitx("よけて回復！", 143, 121, 9, RED, "right", 36, true);
    paper(154, 111, 160, 30, { key: "left" }); var left = lastDmg > 0 && ho > 0 ? Math.ceil(ho / lastDmg) : 0;
    if (result) DK.fitx((result.win ? "勝ち " : "負け ") + result.how, 234, 117, 16, result.win ? RED : NAVY, "center", 150, true);
    else if (V.down === 1 && !vs) DK.fitx("ダウンさせた！ このラウンド " + V.od + "回目", 234, 119, 11, RED, "center", 150, true);
    else if (V.down === 2 && !vs) DK.fitx("A と B を連打して 起きろ！", 234, 119, 11, RED, "center", 150, true);
    else if (left) { DK.fitx("いまのパンチで", 162, 121, 9, INK, "left", 58); DK.fitx("あと " + left + " 発", 306, 116, 17, RED, "right", 84, true); }
    else DK.fitx("3回ダウンで TKO", 234, 119, 12, INK, "center", 150, true);
    // セコンドの助言
    if (++hintT > 110) { hintT = 0; hint++; } var hs = o.h, k = hint % hs.length; paper(6, 147, 308, 60, { key: "sec" }); DK.tag("セコンドの助言", 12, 151, { bg: NAVY, z: 9 }); for (i = 0; i < hs.length; i++) { g.fillStyle = i === k ? RED : "#cbb88c"; g.beginPath(); g.arc(288 + i * 9, 158, 2.6, 0, 6.3); g.fill(); }
    DK.wrap(hs[k], 14, 169, 292, 12.5, INK, 16); DS.hit("hint", 6, 147, 308, 60);
    if (save.ko[id] !== undefined && !vs) DK.fitx("最短KO " + rt(save.ko[id]), 276, 153, 9.5, RED, "right", 150, true);
    if (V.phase === 0xFF && !result && !vs) DK.stamp("ラウンド\n終了", 160, 76, 21, RED, -0.15, 9);
    if (result) { var t = DK.t("end", 8), z = t >= 0 ? 1 + (1 - t) * 1.4 : 1; g.save(); g.translate(160, 76); g.scale(z, z); g.fillStyle = "#fff6dc"; g.beginPath(); g.arc(0, 0, 25, 0, 6.3); g.fill(); DK.stamp(result.win ? result.how + "\n" + rt(result.t) : "また\n挑戦", 0, 0, 24, result.win ? RED : NAVY, -0.18, 11); g.restore(); }
    var d = DK.t("downO", 26); if (d >= 0 && !result) { DK.txt("ダウン!!", 160, 58 - Math.sin(Math.min(1, d * 4) * 1.57) * 6, 26, GOLD, "center", INK, 4); }
  }
  function burst(g, x, y, r) { g.save(); g.fillStyle = "#fff"; g.strokeStyle = RED; g.lineWidth = 1.6; g.beginPath(); for (var i = 0; i < 20; i++) { var a = i * 0.314, q = i & 1 ? r * 0.5 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); g.restore(); }
  function heart(g, x, y, r, c) { g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.7, y - r * 0.3, x - r * 0.8, y - r * 1.4, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.8, y - r * 1.4, x + r * 1.7, y - r * 0.3, x, y + r * 0.9); g.fill(); g.stroke(); }

  function drawPoster(g, V) {      // 題名の画面：今夜の興行ポスター
    var o = want >= 0 ? O[want] : O[Math.floor(DS.tick / 45) % 14]; poster(RED, NAVY, "t"); paper(22, 12, 276, 190, { key: "bill" });
    g.strokeStyle = RED; g.lineWidth = 1.2; g.strokeRect(27.5, 17.5, 265, 179); DK.fitx("★ 今夜 リングで 大勝負 ★", 160, 24, 12, NAVY, "center", 250, true); DK.fitx("パンチアウト!!", 160, 39, 30, RED, "center", 250, true);
    glove(74, 104, 1.05, "#38b04e", true, { rot: 0.12 + Math.sin(DS.tick / 9) * 0.05 }); glove(246, 104, 1.05, o.c, false, { rot: -0.12 - Math.sin(DS.tick / 9) * 0.05 }); DK.bold("VS", 160, 92, 24, INK, "center");
    DK.fitx("リトル・マック", 74, 136, 12, INK, "center", 96, true); DK.fitx(o.n, 246, 136, 12, INK, "center", 96, true);
    if (want >= 0) { DK.card(44, 158, 232, 30, { c: GOLD, c2: "#e8980e", line: INK, lw: 1.4, r: 3, key: "w" }); DK.fitx("NEW を えらぶと この相手と試合", 160, 166, 12, INK, "center", 220, true); }
    else { DK.fitx("「対戦カード」で 相手をえらぶと，", 160, 158, 11, INK, "center", 250); DK.fitx("その相手から 始められる", 160, 173, 12.5, RED, "center", 250, true); }
  }

  function drawCards(g, V) {
    poster("#d8432e", "#b82a1e", "c"); rope(20); DK.fitx("対戦カード", 10, 4, 13, "#fff6dc", "left", 100, true); var n = 0, i; for (i = 0; i < 14; i++) if (save.w[i]) n++; DK.fitx("14人のうち " + n + "人に 勝利", 310, 5, 11, "#ffe08a", "right", 150, true);
    if (pick >= 0) { detail(g, V, pick); return; }
    for (i = 0; i < 14; i++) {
      var o = O[i], x = 5 + i % 5 * 62.4, y = 33 + Math.floor(i / 5) * 60, now = f && f.opp === i && !f.done; DK.card(x, y, 60, 56, { c: "#fff6dc", c2: now ? "#ffd860" : CREAM, line: now ? "#fff" : INK, lw: now ? 2 : 1.2, r: 2, key: "c" });
      glove(x + 24, y + 19, 0.56, o.c, i & 1); DK.fitx(RANK[i], x + 57, y + 3, 7.5, RED, "right", 24, true); DK.fitx(o.n, x + 30, y + 35, 8.5, INK, "center", 56, true);
      if (save.w[i]) DK.stamp("勝", x + 48, y + 22, 8, RED, -0.2, 9); if (want === i) DK.stamp("予約", x + 48, y + 22, 9, NAVY, -0.2, 7);
      DK.fitx(save.ko[i] !== undefined ? rt(save.ko[i]) : save.w[i] ? "判定勝ち" : CIR[o.cir], x + 30, y + 46, 7.5, save.w[i] ? RED : "#8a765a", "center", 56, !!save.w[i]); DS.hit("op:" + i, x, y, 62, 59);
    }
    paper(255, 153, 60, 56, { key: "how" }); DK.wrap("さわると 攻略と 記録", 260, 160, 51, 9.5, INK, 13);
  }
  function detail(g, V, i) {
    var o = O[i]; paper(5, 33, 310, 176, { key: "det" }); g.fillStyle = o.c; g.fillRect(7, 35, 306, 38); glove(40, 54, 0.72, o.c === "#c8281e" ? "#e8402c" : o.c, true); DK.txt(o.n, 72, 39, 17, "#fff", "left", INK, 3); DK.fitx(CIR[o.cir] + "・" + RANK[i], 72, 60, 9.5, "#fff6dc", "left", 150, true);
    DK.fitx("最短KO " + (save.ko[i] !== undefined ? rt(save.ko[i]) : "--"), 308, 40, 11, "#fff", "right", 90, true); DK.fitx((save.w[i] || 0) + "勝 " + (save.l[i] || 0) + "敗", 308, 56, 11, "#ffe08a", "right", 90, true);
    for (var k = 0; k < 3; k++) { g.fillStyle = RED; g.beginPath(); g.arc(18, 86 + k * 32, 6.5, 0, 6.3); g.fill(); DK.bold(String(k + 1), 18, 80.5 + k * 32, 10, "#fff", "center"); DK.wrap(o.h[k], 30, 79 + k * 32, 278, 11, INK, 14); }
    DK.btn("back", 12, 181, 84, 23, "もどる", false, { c: "#8a765a", c2: "#6a563c" }); var t = atTitle(V); DK.btn("go", 104, 181, 204, 23, want === i ? "予約を とりけす" : t ? "この相手から 始める" : "題名の画面で えらべます", t, { on: GOLD, on2: "#e0900c", c: "#c8b48c", c2: "#b09a70" });
  }
  function drawRec(g, V) {
    poster(NAVY, "#2a4488", "r"); rope(20); DK.fitx("戦績", 10, 4, 13, "#fff6dc", "left", 80, true); var w = 0, l = 0, k; for (k in save.w) w += save.w[k]; for (k in save.l) l += save.l[k]; DK.fitx(w + "勝 " + l + "敗", 310, 4, 13, "#ffe08a", "right", 150, true);
    paper(5, 34, 200, 175, { key: "log" }); DK.tag("最近の試合", 11, 39, { bg: RED, z: 9 }); if (!save.log.length) DK.wrap("まだ 試合がありません．まずは グラス・ジョーから．", 14, 66, 180, 12, INK, 17);
    save.log.forEach(function (r, i) { var y = 60 + i * 21; g.fillStyle = "#0000000d"; if (i & 1) g.fillRect(8, y - 3, 194, 20); DK.stamp(r[1] ? "勝" : "負", 20, y + 6, 8, r[1] ? RED : NAVY, -0.15, 9); DK.fitx(O[r[0]].n, 34, y, 11, INK, "left", 88, true); DK.fitx(r[2] === "判定" ? "判定" : r[2] + " " + rt(r[3]), 200, y + 1, 10, r[1] ? RED : NAVY, "right", 74, true); });
    paper(211, 34, 104, 138, { key: "best" }); DK.tag("はやいKO", 217, 39, { bg: NAVY, z: 9 }); var b = Object.keys(save.ko).map(Number).sort(function (a, c) { return save.ko[a] - save.ko[c]; }).slice(0, 5);
    b.forEach(function (id, i) { DK.fitx(O[id].n, 217, 60 + i * 22, 9, INK, "left", 94, true); DK.fitx(rt(save.ko[id]), 311, 70 + i * 22, 10, RED, "right", 60, true); }); if (!b.length) DK.fitx("--", 263, 90, 16, "#a89880", "center", 60);
    DK.btn("clear", 211, 182, 104, 26, confirm > 0 ? "もう一度で 消す" : "戦績を 消す", confirm > 0, { c: "#5a6a94", c2: "#3e4c74", on: "#f06a50", on2: RED }); if (confirm > 0) confirm--;
  }

  DS.start({
    assets: {},
    init: function () { hint = +(DS.q.get("hint") || 0); },
    update: update,
    draw: function (g, V) { if (tab === 0) drawFight(g, V); else if (tab === 1) drawCards(g, V); else drawRec(g, V); toast(); tabs(); },
    tap: function (id) {
      if (!id) return; var V = DS.V;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = -1; confirm = 0; }
      else if (id.indexOf("op:") === 0) pick = +id.slice(3);
      else if (id === "back") pick = -1; else if (id === "hint") { hint++; hintT = 0; }
      else if (id === "go") { if (want === pick) { want = -1; if (atTitle(V)) DS.write(0x0001, 0); say("予約を とりけした"); } else if (!atTitle(V)) say("題名の画面（NEW と CONTINUE）で さわってね"); else { want = pick; tab = 0; pick = -1; if (!(again && V.opp > 13)) DS.write(0x0001, want); DS.buzz(20); say("予約した！ NEW を えらんで START"); } }
      else if (id === "clear") { if (confirm > 0) { save = { ko: {}, w: {}, l: {}, log: [] }; put(); confirm = 0; say("戦績を 消した"); } else confirm = 60; }
    }
  });
  DS.dbg = function () { return { save: save, f: f, want: want, result: result, dmg: lastDmg }; };
})();
