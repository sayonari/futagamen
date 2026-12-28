/* パロディウスだ！ 2画面目
 *  GAUGE  … パワーアップゲージ（キャラごとの見出し）を大きく表示．光っている所をタッチすると装備が付く（メモリへ書く）．
 *            カプセルのストック，やられる直前の装備と復活ナビ
 *  BELL   … ベルの色と効果の早見，キャラごとの装備の説明
 *  RECORD … 自己ベスト，最近のゲーム，直前の装備の履歴
 * 書き込みの中身はゲーム自身のパワーアップ処理と同じ（NOTES.md）．「!?」（ルーレット）だけはカートリッジ側のメモリを使うのでタッチでは付けられない
 */
(function () {
  "use strict";
  var CHARS = ["ビックバイパー", "タコ", "ツインビー", "ペン太郎"];
  var LABELS = [["SPEED", "MISSILE", "DOUBLE", "LASER", "OPTION", "!?", "SHIELD"], ["SPEED", "2-WAY", "TAILGUN", "RIPPLE", "OPTION", "!?", "O-TRAP"],
                ["SPEED", "ROCKET", "TAILGUN", "3-WAY", "OPTION", "!?", "F-FIELD"], ["SPEED", "POTON", "DOUBLE", "SPREAD", "OPTION", "!?", "BUBBLE"]];
  var JP = ["スピード", "ミサイル系", "ダブル系", "レーザー系", "オプション", "ルーレット", "バリア系"];
  var seenPlay = false;
  function bitpos(g) { for (var i = 0; i < 7; i++) if (g >> i & 1) return i + 1; return 0; }
  function optMax(V) { return V.char < 2 ? 4 : 3; }
  var GAME = {
    key: "parodius_ds", stockMax: 3, gaugeAddr: 0x78,
    cells: JP.map(function (j, i) { return [LABELS[0][i], j]; }),
    label: function (V, i) { return (LABELS[V.char] || LABELS[0])[i - 1]; },
    gauge: function (V) { return bitpos(V.gauge); },                 // $78 は「光っているマスのビット」
    gaugeVal: function (p) { return p ? 1 << (p - 1) : 0; },
    playing: function (V) { return V.mode === 4 && (V.sub === 4 || seenPlay); },      // $21：4・0＝プレイ中，1〜3＝やられ〜復活（キャラ選びも 2 なので，一度 4 を見てから数える）
    alive: function (V) { return V.mode === 4 && (V.sub === 4 || (V.sub === 0 && seenPlay)); },
    dying: function (V) { return V.mode === 4 && V.sub === 1 && seenPlay; },
    have: function (V, i) { return (V.mask >> (i - 1) & 1) === 1; },
    status: function (V, i) {
      var e = V.eqp, n = e & 7;
      if (i === 1) return ["X" + V.speed, V.speed ? "w" : "d"];
      if (i === 2) return [e & 8 ? "ON" : "--", e & 8 ? "w" : "d"];
      if (i === 3) return [e & 0x40 ? "ON" : "--", e & 0x40 ? "w" : "d"];
      if (i === 4) return [e & 0x80 ? "ON" : "--", e & 0x80 ? "w" : "d"];
      if (i === 5) return [n + "/" + optMax(V), n ? "w" : "d"];
      if (i === 6) return ["?", "g"];
      return [e & 0x20 ? "ON" : "--", e & 0x20 ? "c" : "d"];
    },
    equip: function (V, p) {
      var e = V.eqp, m = V.mask, w = [[0x78, 0]];
      if (p === 1) { w.push([0x7A, V.speed + 1]); if (V.speed + 1 === 4) w.push([0x79, (m | 1) & 0xDF]); }
      else if (p === 2) w.push([0x76, e | 8], [0x79, (m | 2) & 0xDF]);
      else if (p === 3) w.push([0x76, (e & 0x3F) | 0x40], [0x79, ((m & 0xF3) | 4) & 0xDF]);
      else if (p === 4) w.push([0x76, (e & 0x3F) | 0x80], [0x79, ((m & 0xF3) | 8) & 0xDF]);
      else if (p === 5) { w.push([0x76, e + 1]); if (V.char < 2 ? ((e + 1) & 4) : (((e + 1) & 3) === 3)) w.push([0x79, (m | 0x10) & 0xDF]); }
      else if (p === 6) return "ルーレットは上画面のボタンで回してください";
      else w.push([0x76, (e & 0xDF) | 0x20], [0x79, (m | 0x40) & 0xDF]);
      return w;
    },
    done: function (V, p, before) {
      var e = V.eqp;
      return p === 1 ? V.speed > before.sp : p === 2 ? (e & 8) > 0 : p === 3 ? (e & 0x40) > 0 : p === 4 ? (e & 0x80) > 0 : p === 5 ? (e & 7) > (before.e & 7) : (e & 0x20) > 0;
    },
    eq: function (V) { return { sp: V.speed, e: V.eqp, g: bitpos(V.gauge), ch: V.char }; },
    eqText: function (e) {
      var L = LABELS[e.ch] || LABELS[0], s = "速さ" + e.sp;
      if (e.e & 8) s += "・" + L[1]; if (e.e & 0x40) s += "・" + L[2]; if (e.e & 0x80) s += "・" + L[3];
      if (e.e & 7) s += "・OPTION" + (e.e & 7); if (e.e & 0x20) s += "・" + L[6]; if (e.g) s += "　ゲージ" + e.g;
      return s;
    },
    navi: function (V, e) {
      var L = LABELS[e.ch] || LABELS[0], lack = [], n = 0, c = V.eqp;
      if (V.speed < e.sp) { lack.push("速さ×" + (e.sp - V.speed)); n += e.sp - V.speed; }
      if ((e.e & 8) && !(c & 8)) { lack.push(L[1]); n += 2; }
      if ((e.e & 7) > (c & 7)) { lack.push("OPTION×" + ((e.e & 7) - (c & 7))); n += ((e.e & 7) - (c & 7)) * 5; }
      if ((e.e & 0x40) && !(c & 0x40)) { lack.push(L[2]); n += 3; }
      if ((e.e & 0x80) && !(c & 0x80)) { lack.push(L[3]); n += 4; }
      return lack.length ? "復活ナビ：" + lack.join("・") + "（カプセル " + n + " 個ぶん）" : "直前の装備まで戻りました！";
    }
  };

  var W = 320, H = 240, NC = GAME.cells.length;
  var TABS = ["GAUGE", "BELL", "RECORD"], tab = +(DS.q.get("tab") || 0);
  function blank() { return { deaths: {}, stageDeaths: {}, far: {}, total: 0, best: 0, bestStage: 0, games: [], hist: [], stock: 0, touch: 0, stocked: 0 }; }
  var save = DS.load(GAME.key, blank());
  // 旧版の deaths[0] は面不明の全履歴なので，面1の記録へ流用しない．
  if (!save.stageDeaths) save.stageDeaths = {};
  var prev = null, eqPrev = null, eqPrev2 = null, sess = null, expect = null, msg = "", msgT = 0, flash = 0, capsules = 0;

  function persist() { DS.save(GAME.key, save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V, p) { return (bcd(V[p + "0"]) * 10000 + bcd(V[p + "1"]) * 100 + bcd(V[p + "2"])) * 100; }
  function G(V) { return GAME.gauge(V); }
  function need(p, i) { return i > p ? i - p : i + NC - p; }
  function jp(i) { return GAME.cells[i - 1][1]; }

  function equip(V) {
    var p = G(V), w;
    if (!GAME.alive(V)) return say("自機が動かせるときだけ使えます");
    if (p < 1 || p > NC) return say("カプセルを取ると光ります");
    if (GAME.have(V, p)) return say(jp(p) + " はこれ以上付けられません");
    if (expect) return;
    w = GAME.equip(V, p); if (typeof w === "string") return say(w);
    DS.writes(w);
    expect = { kind: "equip", p: p, before: GAME.eq(V), n: 0 }; flash = 10; save.touch++; persist();
    say(jp(p) + " を付けました");
  }
  function stockIn(V) {
    if (!GAME.alive(V)) return say("自機が動かせるときだけ使えます");
    if (G(V) < 1) return say("ためるカプセルがありません");
    if (save.stock >= GAME.stockMax) return say("ストックは " + GAME.stockMax + " 個までです");
    if (expect) return;
    DS.write(GAME.gaugeAddr, GAME.gaugeVal(G(V) - 1));
    expect = { kind: "in", g: G(V) - 1, n: 0 };
    save.stock++; save.stocked++; persist(); say("カプセルを 1 個ためました");
  }
  function advance(V, i) {
    var n = i - G(V);
    if (!GAME.alive(V)) return say("自機が動かせるときだけ使えます");
    if (n <= 0) return say("光より右のマスだけ選べます");
    if (save.stock < n) return say("ストックが足りません（あと " + (n - save.stock) + " 個）");
    if (expect) return;
    DS.write(GAME.gaugeAddr, GAME.gaugeVal(i));
    expect = { kind: "out", g: i, used: n, n: 0 };
    save.stock -= n; persist(); say("ストック " + n + " 個で " + jp(i) + " まで進めました");
  }
  function tapCell(V, i) {
    if (i === G(V)) equip(V);
    else if (i > G(V) && save.stock > 0) advance(V, i);
    else if (!GAME.alive(V)) say("自機が動かせるときだけ使えます");
    else say(jp(i) + " まであと " + need(G(V), i) + " 個");
  }
  function undo() {
    if (expect.kind === "in") save.stock = Math.max(0, save.stock - 1);
    if (expect.kind === "out") save.stock = Math.min(GAME.stockMax, save.stock + expect.used);
    persist();
  }

  function update(V, first) {
    if (V.mode !== 4) seenPlay = false; else if (V.sub === 4) seenPlay = true;
    var play = GAME.playing(V), sc = score(V, "sc");
    if (expect) {
      var ok = expect.kind === "equip" ? G(V) === 0 && GAME.done(V, expect.p, expect.before) : G(V) === expect.g;
      if (ok) expect = null;
      else if (!GAME.alive(V) || ++expect.n > 8) { undo(); expect = null; say("書き込みが間に合いませんでした"); }
    }
    if (prev) {
      if (play && !prev.play) { sess = { score: 0, stage: 0, deaths: 0 }; save.stock = 0; capsules = 0; persist(); }
      if (play && prev.play && !expect && GAME.alive(V) && prev.alive && (G(V) === prev.gauge + 1 || (prev.gauge === NC && G(V) === 1))) capsules++;
      if (play && GAME.dying(V) && prev.alive) {
        var k = DS.ext ? String(V.stage) : "0", e = eqPrev2 || eqPrev || GAME.eq(V);
        if (DS.ext) save.stageDeaths[k] = (save.stageDeaths[k] || 0) + 1;
        else { (save.deaths[k] = save.deaths[k] || []).push(V.pos); if (save.deaths[k].length > 40) save.deaths[k].shift(); }
        save.total++;
        save.hist.unshift({ st: DS.ext ? V.stage : 0, pos: V.pos, e: e }); save.hist.length = Math.min(save.hist.length, 8);
        if (sess) sess.deaths++;
        capsules = 0; persist();
      }
      if (prev.play && !play && sess) {
        save.games.unshift({ score: sess.score, stage: sess.stage, deaths: sess.deaths }); save.games.length = Math.min(save.games.length, 6);
        sess = null; save.stock = 0; persist();
      }
    }
    if (play) {
      if (!sess) sess = { score: 0, stage: 0, deaths: 0 };
      sess.score = sc; sess.stage = DS.ext ? V.stage : 0;
      if(DS.ext && V.stage<=9){var sk=String(V.stage), old=save.far[sk]||0;if(!(sk in save.far)||V.pos>old){save.far[sk]=V.pos;persist();}}
      var ch = false;
      if (sc > save.best) { save.best = sc; ch = true; }
      if (ch) persist();
    }
    if (GAME.alive(V)) { eqPrev2 = eqPrev; eqPrev = GAME.eq(V); }
    prev = { play: play, alive: GAME.alive(V), gauge: G(V) };
  }
  DS.dbg = function () { return { stock: save.stock, expect: expect, msg: msg, total: save.total, hist: save.hist, deaths: DS.ext ? save.stageDeaths : save.deaths, far: save.far, capsules: capsules, games: save.games }; };

  // ---- 描画（字は本体フォント．数字は太字で大きく） ----
  function num(str, x, y, size, c, align) {
    var g = DS.g; g.font = "bold " + size + "px 'Menlo','Courier New',monospace"; g.textBaseline = "top"; g.textAlign = align || "left";
    g.fillStyle = DS.COLORS[c] || c; g.fillText(str, x, y); g.textAlign = "left";
  }
  function header(V) {
    var play = GAME.playing(V);
    DS.rect(0, 0, W, 24, "#000");
    DS.sys("SCORE", 4, 1, 8, "c"); num(DS.pad(score(V, "sc"), 7, "0"), 34, 0, 11, "w");
    DS.sys("HI", 4, 12, 8, "r"); num(DS.pad(score(V, "hi"), 7, "0"), 34, 11, 11, "w");
    DS.sys(V.mode === 4 ? CHARS[V.char] || "" : "", 100, 1, 10, "y");
    DS.sys(V.mode === 4 ? (V.auto ? "オート装備" : "マニュアル装備") : "", 100, 13, 8, V.auto ? "o" : "g");
    if(play){if(DS.ext){DS.sys("面 "+(V.stage+1),186,2,10,"c");DS.sys("区間 "+V.pos,186,14,8,"g");}else{DS.sys("区間",186,2,9,"c");num(String(V.pos),210,2,14,"w");}}
    DS.sys(DS.ext ? "残機" : "ミス",250,2,10,"c");num(String(DS.ext?Math.max(0,(V.lives||0)-1):save.total),314,2,12,"w","right");
    DS.rect(0, 24, W, 1, "#404040");
  }
  function drawGauge(V) {
    var play = GAME.playing(V), ok = GAME.alive(V), p = play ? G(V) : 0, i, x, y = 28, blink = (DS.tick >> 2) & 1, cw = Math.floor(312 / NC);
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    for (i = 1; i <= NC; i++) {
      x = 4 + (i - 1) * cw;
      var lit = p === i, got = GAME.have(V, i), reach = !lit && i > p && save.stock >= i - p && ok;
      DS.frame(x, y, cw, 66, lit ? (flash > 0 && blink ? "w" : "y") : reach ? "n" : "w", lit ? "#402000" : "#000");
      DS.rect(x + 4, y + 5, cw - 8, 14, lit ? "#fca044" : got ? "#202060" : "#2038ec");
      if (lit || !got) DS.sys(GAME.label(V, i), x + cw / 2, y + 8, 8, lit ? "k" : "w", "center");
      var st = GAME.status(V, i); num(st[0], x + cw / 2, y + 23, 18, lit && got ? "g" : st[1], "center");
      if (lit) DS.sys(got ? "これ以上不可" : i === 6 ? "ボタンで" : "タッチ装備", x + cw / 2, y + 45, 8, got || i === 6 ? "g" : blink ? "y" : "w", "center");
      else if (play) DS.sys("あと" + need(p, i) + "個", x + cw / 2, y + 45, 8, reach ? "n" : "g", "center");
      DS.sys(jp(i), x + cw / 2, y + 55, 7, "g", "center");
      DS.hit("cell:" + i, x, y, cw, 66);
    }
    if (flash > 0) flash--;
    y = 98;
    DS.frame(4, y, 196, 38, "w");
    DS.sys("カプセルのストック", 12, y + 5, 10, "c");
    for (i = 0; i < GAME.stockMax; i++) { DS.rect(118 + i * 16, y + 5, 12, 10, i < save.stock ? "#f83800" : "#303030"); DS.rect(120 + i * 16, y + 7, 4, 3, i < save.stock ? "#fca044" : "#404040"); }
    DS.sys(save.stock ? "緑のマスをタッチ → そこまで光が進む" : "光を1つ戻してためる．やられても残る", 12, y + 21, 9, "g");
    var can = ok && G(V) >= 1 && save.stock < GAME.stockMax;
    DS.frame(204, y, 112, 38, can ? "n" : "d", can ? "#082008" : "#000");
    DS.sys("ためる", 260, y + 6, 13, can ? "w" : "d", "center"); DS.sys("光を1つ戻す", 260, y + 23, 9, can ? "n" : "d", "center");
    DS.hit("stock", 204, y, 112, 38);
    y = 140;
    DS.frame(4, y, 312, 56, "w");
    var h = save.hist[0];
    if (h) {
      DS.sys("やられる直前の装備", 12, y + 5, 10, "r"); DS.sys("区間 " + h.pos, 118, y + 6, 9, "g");
      DS.sys(GAME.eqText(h.e), 12, y + 21, 10, "w");
      DS.sys(GAME.navi(V, h.e), 12, y + 38, 10, "y");
    } else {
      DS.sys("やられたとき，直前の装備をここに記録します", 12, y + 6, 10, "w");
      DS.sys(V.auto && V.mode === 4 ? "オート装備中：カプセルは自動で使われます（タッチ装備はマニュアル用）" : "光っているマスをタッチ ＝ パワーアップボタン（A）と同じ", 12, y + 22, 9, "g");
      DS.sys("この自機で取ったカプセル " + capsules + " 個", 12, y + 38, 10, "g");
    }
    if (msgT > 0) DS.sys(msg, 160, 200, 11, "y", "center");
    else if (!play) DS.sys("ゲームを始めると使えます", 160, 200, 11, "g", "center");
    else if (h) DS.sys("この自機で取ったカプセル " + capsules + " 個　タッチ装備 " + save.touch + " 回", 160, 200, 10, "g", "center");
  }

  // ベルの色と効果（一般に知られている内容を自分の言葉でまとめたもの．この ROM での実測は NOTES.md）
  var BELLS = [["#f8d878", "黄", "得点．落とさず続けて取ると点が上がっていく"], ["#3cbcfc", "青", "スーパーボム．ボタンで画面じゅうの敵に大ダメージ（1 回）"],
               ["#58d854", "緑", "巨大化．しばらく大きくなって無敵（撃てない）"], ["#ffffff", "白", "メガホン．前へ字の弾を出し続ける（しばらくの間）"],
               ["#f83800", "赤", "菊一文字．縦に伸びるバリア状の攻撃（3 回）"]];
  function drawBell(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 312, 104, "w");
    DS.sys("ベルの色と効果", 12, 32, 10, "c"); DS.sys("雲を撃つとベルが出る．ベルは撃つたびに色が変わる", 100, 33, 8, "g");
    for (var i = 0; i < BELLS.length; i++) {
      var y = 48 + i * 16, g = DS.g;
      g.fillStyle = BELLS[i][0]; g.beginPath(); g.arc(20, y + 5, 5, 3.14, 0); g.fill(); g.fillRect(14, y + 5, 12, 4); g.fillRect(18, y + 9, 4, 2);
      DS.sys(BELLS[i][1], 32, y, 11, BELLS[i][0]); DS.sys(BELLS[i][2], 50, y + 1, 9, "w");
    }
    DS.frame(4, 136, 312, 76, "w");
    var L = LABELS[V.char] || LABELS[0];
    DS.sys((V.mode === 4 ? CHARS[V.char] : CHARS[0]) + " のゲージ", 12, 140, 10, "y");
    DS.sys("1 " + L[0] + "　2 " + L[1] + "　3 " + L[2] + "　4 " + L[3], 12, 156, 9, "w");
    DS.sys("5 " + L[4] + "　6 !?（ルーレット）　7 " + L[6], 12, 170, 9, "w");
    DS.sys("ベルパワーを持っているあいだは " + (V.bell & 0x25 ? "【いま保持中】" : "") + " B で発動（マニュアル装備）", 12, 186, 8, "g");
    DS.sys(DS.ext?"画面上のベルの色の読み取りは未対応です":"色の順番と撃つ回数は，この ROM では確かめていません（NOTES.md）",12,198,8,"g");
  }

  function drawRecord(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 154, 66, "w");
    DS.sys("自己ベスト", 12, 33, 10, "c"); num(DS.pad(save.best, 7, "0"), 12, 46, 20, "y");
    DS.sys("タッチ装備 " + save.touch + " 回", 12, 70, 10, "w");
    DS.sys("ミスの合計 " + save.total + "　ストック " + save.stocked + " 回", 12, 82, 9, "g");
    DS.frame(162, 28, 154, 66, "w");
    DS.sys("最近のゲーム", 170, 33, 10, "c");
    for (var i = 0; i < 4; i++) {
      var gm = save.games[i]; if (!gm) break;
      num(DS.pad(gm.score, 7, "0"), 170, 46 + i * 11, 10, "w"); DS.sys("ミス" + gm.deaths, 232, 46 + i * 11, 9, "g");
    }
    if (!save.games.length) DS.sys("まだありません", 170, 48, 9, "d");
    DS.frame(4, 98, 312, 114, "w");
    DS.sys(DS.ext?"面ごとの到達区間 / ミス":"やられる直前の装備（新しい順）",12,103,10,"r");
    if(DS.ext) Object.keys(save.far).slice(0,7).forEach(function(k,i){DS.sys((+k+1)+":"+save.far[k]+" / "+(save.stageDeaths[k]||0),12+i*43,120,8,"c");});
    for (var k = 0; k < (DS.ext?4:6); k++) {
      var h = save.hist[k], y = (DS.ext?142:118) + k * 15; if (!h) break;
      DS.sys(CHARS[h.e.ch] || "", 12, y, 8, "y"); DS.sys(GAME.eqText(h.e), 84, y, 9, "w");
    }
    if (!save.hist.length) DS.sys("装備の履歴はまだありません", 12, 142, 9, "d");
    DS.hit("reset", 250, 100, 62, 14); DS.sys("記録を消す", 310, 103, 8, "d", "right");
  }

  var resetArm = 0;
  DS.start({
    assets: {},
    init: function (V) {
      var d = { mode: 0, sub: 0, auto: 0, char: 0, pos: 0, gauge: 0, mask: 0, eqp: 0, speed: 0, bell: 0, sc0: 0, sc1: 0, sc2: 0, hi0: 0, hi1: 0, hi2: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank();
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawGauge, drawBell, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("cell:") === 0) tapCell(DS.V, +id.slice(5));
      else if (id === "stock") stockIn(DS.V);
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { save = blank(); persist(); resetArm = 0; } else { resetArm = DS.tick; say("もう一度タッチすると記録を消します"); tab = 0; } }
    }
  });
})();
