/* ツインビー 2画面目 ―― ベルの案内
 *  あそぶ … 空のレーダー（ベル入りの雲，ベルの色，地上の宝，救急車に印），「あと何発で何色」と いま取るか撃つか，ベルのストック（タッチで使う），
 *           地上の物をあと何個こわすと 3方向・1UP が出るか，ボスまでの秒とボスの体力
 *  ベル   … 撃った回数の帯，5色の効果，黄色の続けて取った点，地上の宝の順番
 *  そうび … スピード・ツイン砲・3方向・バリア・分身・うで，ストックと「取ったらためる」，やられる直前の装備と戻し方
 *  きろく … 自己ベスト，最高ステージ，ステージごとのミス，最近のゲーム
 * 書き込み（ストックだけ）：スピード $81・$82／ツイン砲 $85（と 3 方向 $07C7）／バリア $90・$91・$92．NOTES.md
 */
(function () {
  "use strict";
  var KEY = "twinbee_ds", TBL = (window.TB_ROM && TB_ROM.bell) || [], BOSS = (window.TB_ROM && TB_ROM.boss) || [];             // 0 黄，1 青，2 白，3 赤，4 点滅
  var COL = ["#e09a00", "#1a7ae0", "#7a8aa8", "#e03030", "#e0409a"], NAME = ["黄", "青", "白", "赤", "点滅"], FX = ["得点", "スピード", "ツイン砲", "バリア", "分身"];
  var TABS = [["あそぶ", "ship"], ["ベル", "bell1"], ["そうび", "bell3"], ["きろく", "bell0"]], tab = +(DS.q.get("tab") || 0), T = 0, rn = 0;
  var SP0 = 0x140, SPMAX = 0x700, STMAX = 3;
  function blank() { return { total: 0, best: 0, games: [], hist: [], maxSpeed: 0, bestStage: 0, sdeaths: {}, auto: false }; }
  var save = DS.load(KEY, blank()), prev = null, sess = null, eqPrev = null, eqPrev2 = null, msg = "", msgT = 0, hold = 0;
  var stock = { sp: 0, tw: 0, ba: 0 };
  function persist() { DS.save(KEY, save); }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V, p) { return (bcd(V[p + "2"]) * 10000 + bcd(V[p + "1"]) * 100 + bcd(V[p + "0"])) * 100; }      // BCD，下位から．画面の値の 1/100
  function playing(V) { return V.mode === 5; }
  function canWrite(V) { return V.mode === 5 && V.pstate === 2 && !V.dying && V.lives > 0; }       // 自機を動かせるときだけ
  function sp16(V) { return V.speed * 256 + V.spfrac; }
  function spN(v) { return Math.max(0, Math.round((v - SP0) / 0x80)); }                          // 青ベル何個ぶんか
  function eq(V) { return { sp: spN(sp16(V)), tw: V.twin ? 1 : 0, w3: V.way3 ? 1 : 0, ba: V.barrier ? 1 : 0, bu: V.bunshin ? 1 : 0 }; }
  function eqText(e) {
    var s = "スピード +" + e.sp + (e.tw ? "・ツイン砲" : "") + (e.w3 ? "・3方向" : "") + (e.ba ? "・バリア" : "") + (e.bu ? "・分身" : "");
    return s + (!e.sp && !e.tw && !e.w3 && !e.ba && !e.bu ? "（初期状態）" : "");
  }
  function say(s) { msg = s; msgT = DS.tick; }

  function update(V) {
    var play = playing(V), sc = score(V, "sc"); if (play && rn++ % 3 === 0) { if (!prev || !prev.play || prev.c7 !== V.c7 || prev.stage !== V.stage) N.dirty(); N.read({ bgBank: 0, nt: 0x2400, w: 512 }); }
    if (prev) {
      if (play && !prev.play) { sess = { score: 0, deaths: 0, stage: 1 }; stock = { sp: 0, tw: 0, ba: 0 }; }
      if (play && prev.play && V.lives === prev.lives - 1) {            // やられた：残機が 1 減った．装備は少し前の値
        var h = eqPrev2 || eqPrev || eq(V); h.st = prev.stage; save.total++; save.hist.unshift(h); save.hist.length = Math.min(save.hist.length, 8);
        save.sdeaths[prev.stage] = (save.sdeaths[prev.stage] || 0) + 1;
        if (sess) sess.deaths++; persist();
      }
      // 「取ったらためる」：ベルの効果が付いた瞬間に元へ戻して，下画面のストックにする（自分の書き込みの直後は見ない）
      if (hold > 0) hold--;
      else if (save.auto && canWrite(V) && prev.ok) {
        var d = sp16(V) - prev.sp;
        if (d === 0x80 && stock.sp < STMAX) { DS.writes([[0x81, prev.sp & 255], [0x82, prev.sp >> 8]]); stock.sp++; hold = 3; say("青ベルをストックに入れた"); }
        else if (V.twin && !prev.twin && stock.tw < STMAX) { DS.writes(prev.way3 ? [[0x85, 0], [0x7C7, 1]] : [[0x85, 0]]); stock.tw++; hold = 3; say("白ベルをストックに入れた"); }
        else if (V.barrier && !prev.barrier && stock.ba < STMAX) { DS.writes([[0x90, 0]]); stock.ba++; hold = 3; say("赤ベルをストックに入れた"); }
      }
      if (prev.play && !play && sess) { save.games.unshift(sess); save.games.length = Math.min(save.games.length, 6); sess = null; persist(); }
    }
    if (play) {
      if (!sess) sess = { score: 0, deaths: 0, stage: 1 };
      sess.score = sc; sess.stage = V.stage;
      var n = spN(sp16(V));
      if (sc > save.best || n > save.maxSpeed || V.stage > save.bestStage) { save.best = Math.max(save.best, sc); save.maxSpeed = Math.max(save.maxSpeed, n); save.bestStage = Math.max(save.bestStage, V.stage); persist(); }
      if (canWrite(V)) { eqPrev2 = eqPrev; eqPrev = eq(V); }
    }
    prev = { play: play, lives: V.lives, stage: V.stage, sp: sp16(V), twin: V.twin, way3: V.way3, barrier: V.barrier, c7: V.c7, ok: canWrite(V) };
  }
  DS.dbg = function () { return { total: save.total, hist: save.hist, games: save.games, best: save.best, stock: stock, msg: msg, next: nextBells(DS.V), boss: toBoss(DS.V), bossHp: bossMax(DS.V) - DS.V.c9, things: things(DS.V), items: items(DS.V), auto: save.auto, sdeaths: save.sdeaths, bestStage: save.bestStage }; };

  // ストックを使う：ベルを取ったときにゲームが書く値と同じものを書く
  function use(kind, V) {
    if (!stock[kind]) return say("ストックがありません");
    if (!canWrite(V)) return say("いまは使えません");
    if (kind === "sp") {
      var cur = sp16(V); if (cur >= SPMAX) return say("スピードはもう最高です");
      var nv = Math.min(SPMAX, cur + 0x80); DS.writes([[0x81, nv & 255], [0x82, nv >> 8]]); say("スピードアップ！");
    } else if (kind === "tw") {
      if (V.twin) return say("ツイン砲はもう付いています");
      DS.writes([[0x7C7, 0], [0x85, 1]]); say("ツイン砲！");
    } else {
      if (V.barrier) return say("バリアはもう付いています");
      if (V.bunshin) return say("分身中はバリアを付けられません");
      DS.writes([[0x91, 0], [0x92, 0], [0x90, 1]]); say("バリア！");
    }
    stock[kind]--; hold = 3;
  }


  // ---- 読み取り ----
  // 物は 16 バイトずつ：$0400＋16n（使用中・種類），＋3 縦，＋5 横，＋$0A 状態（$10 ベル，2 ベル入りの雲，1 空の雲，$80 救急車），$0506＋16n ベルの色
  function things(V) { var a = [], o = V.ob, w = V.ow, i; if (!o || !w) return a; for (i = 0; i < 16; i++) { var b = i * 16, s = o[b + 10]; if (!(o[b] & 128)) continue; if (s === 0x10) a.push({ k: "bell", c: Math.max(0, Math.min(4, w[b + 6] - 0x19)), x: o[b + 5], y: o[b + 3] }); else if (s === 2 && i > 13) a.push({ k: "cloud", x: o[b + 5], y: o[b + 3] }); else if (s === 0x80) a.push({ k: "amb", x: o[b + 5], y: o[b + 3] }); } return a; }
  function items(V) { var a = [], g = V.gd, i; if (g) for (i = 0; i < 8; i++) if (g[i * 16] === 4) a.push({ k: g[i * 16 + 5], x: g[i * 16 + 2], y: g[i * 16 + 1] }); else if (g[i * 16] === 2 && g[i * 16 + 5] < 8) a.push({ k: -1, x: g[i * 16 + 2], y: g[i * 16 + 1] }); return a; }
  function nextBells(V) { var c = V.bellc & 31, a = [], i; for (i = c + 1; i <= 31; i++) { var k = i === 31 ? -1 : TBL[i] || 0; if (k) a.push({ n: i - c, k: k, bad: useless(V, k) }); } return a; }
  function useless(V, k) { return k === 2 ? !!(V.twin || V.way3 || V.way3b) : k === 3 ? !!(V.barrier || V.bunshin) : k === 4 ? !!(V.barrier || V.bunshin) : false; }          // 持っているので黄色に化ける
  function toBoss(V) { var t = [10, 20, 30, 40, 58][V.d0 % 5], r = V.s67 < 3 && V.d0 % 5 === 4 ? V.s67 + 56 : V.s67; return Math.max(0, (t - r) * 16 - (231 - V.s64 + 240) % 240 / 15); }              // 背景 1 画面＝ 960 コマ＝16 秒
  function bossMax(V) { return BOSS[V.stage < 2 ? 8 : Math.min(7, V.d5)] || 20; }
  function yellow(V) { return [500, 1000, 5000, 10000][Math.min(3, V.yel)]; }

  // ---- 絵 ----
  function cloudShape(g, x, y, s) { [[0, 0, 11], [12, 3, 8], [-12, 3, 8], [5, -5, 8]].forEach(function (q) { g.beginPath(); g.arc(x + q[0] * s, y + q[1] * s, q[2] * s, 0, 7); g.fill(); }); }
  function page() { K.draw(K.cache("page", 320, 240, function (g) { var b = g.createLinearGradient(0, 0, 0, 240); b.addColorStop(0, "#5ac8ff"); b.addColorStop(1, "#c8f0ff"); g.fillStyle = b; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,255,255,.75)"; cloudShape(g, 206, 84, 1.2); cloudShape(g, 300, 150, 1.3); cloudShape(g, 30, 200, 1.5); cloudShape(g, 160, 30, 1); }), 0, 0); }
  function card(x, y, w, h, fill, line, lw) { K.box(x, y + 2, w, h, 7, "rgba(0,60,120,.3)"); K.box(x, y, w, h, 7, fill || "#fffdf6", line || "#ff7aa8", lw || 1.8); }
  function star(g, x, y, r, col) { g.fillStyle = col; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, q = i & 1 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }
  function bell(k, x, y, s, al) { if (k === 2 && s > 0.7) { DS.g.fillStyle = "#7a8aa8"; DS.g.globalAlpha = al || 1; DS.g.beginPath(); DS.g.arc(x, y, 9.5 * s, 0, 7); DS.g.fill(); DS.g.globalAlpha = 1; } K.spr("bell" + (k === 4 && DS.tick >> 2 & 1 ? 3 : k), x, y, s, { c: 1, al: al }); }
  var S = 0.74, X0 = 4, Y0 = 4; function sx(x) { return X0 + x * S; } function sy(y) { return Y0 + y * S; }
  function spr16(g, oam) { for (var i = 63; i >= 0; i--) { var y = oam[i * 4], t = oam[i * 4 + 1], a = oam[i * 4 + 2], x = oam[i * 4 + 3]; if (y >= 0xEF) continue; for (var h = 0; h < 2; h++) { var c = N.tile((t & 254) + (a & 128 ? 1 - h : h), a & 3, (t & 1) * 0x1000); if (!c) return; g.save(); g.translate(sx(x) + (a & 64 ? 8 * S : 0), sy(y + 1 + h * 8) + (a & 128 ? 8 * S : 0)); g.scale(a & 64 ? -S : S, a & 128 ? -S : S); g.drawImage(c, 0, 0, 8.05, 8.05); g.restore(); } } }
  function ring(g, x, y, r, col) { g.strokeStyle = "rgba(0,20,60,.6)"; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.strokeStyle = col; g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
  function tag(s, x, y, col) { var w = Math.min(70, K.tw(s, 10.5) + 8), x1 = Math.max(6, Math.min(191 - w, x - w / 2)), y1 = Math.max(6, y); K.box(x1, y1, w, 14, 4, col, "#fff", 1); K.t(s, x1 + w / 2, y1 + 1.8, 10.5, "#fff", { a: "c", w: w - 5 }); }
  function radar(V) {
    var g = DS.g, t = DS.tick, bob = Math.abs(Math.sin(t * 0.4)) * 2; K.box(2, 2, 194, 182, 7, "#4040ff", "#fff", 2.4); g.save(); K.path(g, 4, 4, 190, 178, 5); g.clip(); g.imageSmoothingEnabled = true;
    if (N.bg) { var o = V.s64 % 240, h = 240 - o, b = V.s53 & 2 ? 256 : 0; g.drawImage(N.bg, b, o, 256, h, X0, Y0, 256 * S, h * S); if (o) g.drawImage(N.bg, 256 - b, 0, 256, o, X0, Y0 + h * S, 256 * S, o * S); } g.fillStyle = "rgba(0,10,80,.18)"; g.fillRect(4, 4, 190, 178); if (V.oam) spr16(g, V.oam);
    items(V).forEach(function (q) { var x = sx(q.x + 8), y = sy(q.y + 8); if (q.k < 0) { g.strokeStyle = "#ffe23c"; g.lineWidth = 1.4; g.strokeRect(x - 8, y - 8, 16, 16); } else { var n = q.k === 14 ? "3方向" : q.k === 11 ? "1UP" : q.k === 10 ? "全めつ" : ""; ring(g, x, y, 9 + bob, n ? "#ffe23c" : "#ffb0d0"); if (n) tag(n, x, y - 27, "#e07a00"); } });
    things(V).forEach(function (q) { var x = sx(q.x + 8), y = sy(q.y + 8); if (q.k === "cloud") { ring(g, x + 3, y, 14 + bob, "#fff36a"); K.t("?", x + 3, y - 9, 16, "#fff36a", { a: "c", o: "#a05a00", ow: 3.5 }); } else if (q.k === "amb") { ring(g, x, y, 11 + bob, "#fff"); tag("救急車", x, y - 28, "#e03030"); } else { ring(g, x, y, 11, COL[q.c]); bell(q.c, x, y, 1.05); if (q.c) tag(FX[q.c], x, y + 13, COL[q.c]); } });
    g.restore(); g.imageSmoothingEnabled = false;
  }
  function strip(a, b, fill, k) { card(2, 187, 194, 24, fill, "#fff", 1.6); if (k >= 0) bell(k, 15, 199, 1.05); else K.spr("ship", 16, 199, 0.75, { c: 1 }); K.t(a, 30, 192.5, 13, "#fff", { w: b ? 88 : 162 }); if (b) K.t(b, 191, 194, 11, "#fff", { a: "r", w: 74 }); }
  function coach(V) {
    var L = things(V), G = items(V), sp = null, ye = null, cl = null, amb = null, it = null, nx = nextBells(V).filter(function (q) { return q.k > 0 && !q.bad; })[0]; L.forEach(function (q) { if (q.k === "cloud") cl = q; else if (q.k === "amb") amb = q; else if (q.c) sp = q; else ye = q; }); G.forEach(function (q) { if (q.k === 14 || q.k === 11 || q.k === 10) it = q; });
    if (V.dying || V.pstate === 3) return strip("やられた…", "のこり " + V.lives, "#5a6a9a", -1); if (msg && DS.tick - msgT < 25) return strip(msg, "", "#e8508a", -1);
    if (amb) return strip("救急車を 取ろう！", "うでが なおる", "#e03030", -1); if (sp) return strip(NAME[sp.c] + "ベル！ いま 取る", FX[sp.c], COL[sp.c], sp.c); if (it) return strip(it.k === 14 ? "3方向の 星！" : it.k === 11 ? "1UP が 出た！" : "敵を 全めつ！", "取りに 行こう", "#e07a00", -1);
    if (V.c7) return strip("ボスを うて！", "あと " + Math.max(0, bossMax(V) - V.c9) + " 発", "#8a2ac0", -1); if (V.cb && toBoss(V) < 17) return strip("もうすぐ ボス", "ベルは 黄色だけ", "#8a2ac0", 0);
    if (ye) return nx ? strip("うて！ あと " + nx.n + " 発", "で " + NAME[nx.k] + "に なる", "#1a7ae0", nx.k) : strip("黄色を 取ろう", yellow(V) + "点", "#c07a00", 0); if (!V.arms) return strip("うでが 無い", "地上は うてない", "#7a3a5a", -1); if (cl) return strip("？の 雲を うとう", "ベルが 出る", "#e08a00", 0); return strip("雲を まとう", "A で 地上も うつ", "#3a6ad0", -1);
  }
  function stockBtns(V, x, y, w, h) { [["sp", 1], ["tw", 2], ["ba", 3]].forEach(function (k, i) { var X = x + i * (w + 3), n = stock[k[0]]; K.box(X, y + 1.5, w, h, 6, "rgba(0,0,0,.25)"); K.box(X, y, w, h, 6, n ? COL[k[1]] : "#e4eaf4", "#fff", 1.4); bell(k[1], X + w / 2, y + 14, w > 60 ? 1.3 : 1.15, n ? 1 : 0.35); K.t("×" + n, X + w - 4, y + h - 15, 12.5, n ? "#fff" : "#9aa8c0", { a: "r" }); if (w > 60) K.t(FX[k[1]], X + 4, y + h - 14, 10.5, n ? "#fff" : "#7a88a8", { w: 40 }); DS.hit("use:" + k[0], X, y - 2, w, h + 4); }); }
  function side(V) {
    var g = DS.g, x = 199, w = 119, nx = nextBells(V).filter(function (q) { return q.k > 0; }), good = nx.filter(function (q) { return !q.bad; }), bossy = V.cb && (V.c7 || toBoss(V) < 17), q = bossy ? null : good[0];
    card(x, 2, w, 78, "#fffdf6", q ? COL[q.k] : "#ff7aa8", 2.2); K.t(q ? "あと " : "いまの ベル", x + 8, 7, 11, "#5a6a9a", { w: 60 });
    if (q) { K.t("" + q.n, x + 48, 14, 33, COL[q.k], { a: "r" }); K.t("発で", x + 50, 33, 11, "#5a6a9a", { w: 24 }); bell(q.k, x + 95, 23, 2); K.t(NAME[q.k] + "＝" + FX[q.k], x + w / 2, 47, 12.5, COL[q.k], { a: "c", w: w - 12 }); var r = good[1]; K.t(r ? "そのつぎ " + NAME[r.k] + " " + r.n + "発" : "31発で ハチになる", x + w / 2, 64, 10.5, "#5a6a9a", { a: "c", w: w - 12 }); }
    else { bell(0, x + 95, 23, 2); K.t(yellow(V) + "点", x + w / 2, 45, 16, COL[0], { a: "c", w: w - 12 }); K.t("つづけて 取ると ふえる", x + w / 2, 64, 10.5, "#5a6a9a", { a: "c", w: w - 12 }); }
    K.t("ためた ベル", x + 4, 84.5, 10, "#0a4a90", { w: 60 }); K.t("おすと 使う", x + w - 2, 84.5, 10, "#0a4a90", { a: "r", w: 54 }); stockBtns(V, x, 97, 37.6, 38);
    card(x, 140, w, 31, "#fffdf6", "#5ab04a"); var c = V.gnd, a3 = (6 - c + 25) % 25 || 25, a1 = 25 - c, no = V.p2 || V.bunshin; K.t("地上", x + 6, 149.5, 10.5, "#5a6a9a", { w: 23 }); star(g, x + 35, 155, 6.5, "#ffb400"); K.t("" + a3, x + 61, 146, 16, no ? "#b0b8c8" : "#2a3a6a", { a: "r" }); K.t("1UP", x + 67, 150, 10, "#1a9a48"); K.t("" + a1, x + w - 6, 146, 16, "#2a3a6a", { a: "r" });
    card(x, 175, w, 36, V.c7 ? "#5a1a90" : "#1a6ad8", "#fff"); if (V.c7) { var m = bossMax(V), l = Math.max(0, m - V.c9); K.t("ボス", x + 8, 179, 12, "#fff", { w: 50 }); K.t("" + l, x + w - 8, 177, 17, "#ffe23c", { a: "r" }); K.bar(x + 8, 198, w - 16, 8, l / m, "#ff5a8a", "rgba(0,0,0,.4)"); } else { var tb = toBoss(V); K.t("ステージ" + V.stage, x + 8, 179, 12, "#fff", { w: 62 }); K.t("ボス " + Math.ceil(tb) + "秒", x + w - 7, 180, 11, "#ffe23c", { a: "r", w: 46 }); K.bar(x + 8, 198, w - 16, 8, 1 - tb / 160, "#ffe23c", "rgba(0,0,0,.35)"); }
  }
  function drawTitle(V) {
    var g = DS.g, t = DS.tick; g.fillStyle = "#fff"; for (var i = 0; i < 3; i++) cloudShape(g, (i * 130 + t * 0.8) % 400 - 40, 40 + i * 18, 1.1); K.t("ツインビー", 160, 8, 34, "#ff5a8a", { a: "c", o: "#fff", ow: 7, w: 300 }); K.spr("ship", 160 + Math.sin(t * 0.05) * 60, 78 + Math.sin(t * 0.13) * 5, 2, { c: 1 }); for (i = 0; i < 5; i++) bell(i, 60 + i * 50, 112 + Math.sin(t * 0.15 + i) * 4, 1.5);
    card(4, 130, 154, 46); K.t("自己ベスト", 13, 135, 11, "#5a6a9a", { w: 90 }); K.t("" + save.best, 149, 148, 22, "#e8508a", { a: "r", w: 136 }); card(162, 130, 154, 46); K.t("ゲームの ハイスコア", 171, 135, 11, "#5a6a9a", { w: 120 }); K.t("" + score(V, "hi"), 307, 148, 22, "#1a7ae0", { a: "r", w: 136 }); card(4, 181, 312, 30, "#1a6ad8", "#fff"); K.t(V.mode === 6 ? "おつかれさま！ もう いちど とぼう" : "4発 うつと 青．まずは スピードを 上げよう", 160, 188, 13.5, "#fff", { a: "c", w: 296 });
  }
  function drawBell(V) {
    var g = DS.g, play = playing(V), c = play ? V.bellc & 31 : 0, i; card(3, 3, 314, 62); K.t("うった 回数", 12, 8, 12, "#5a6a9a", { w: 80 }); K.t("" + c, 122, 4, 20, "#e8508a", { a: "r" }); K.t("黄・赤を 取る，ベルを 落とすと 0に もどる", 310, 9, 10.5, "#5a6a9a", { a: "r", w: 180 });
    for (i = 1; i <= 31; i++) { var k = i === 31 ? -1 : TBL[i] || 0, x = 10 + (i - 1) * 9.75; if (k > 0) { K.box(x - 1.5, 30, 11, 18, 3, i <= c ? "#d0d8e4" : COL[k]); bell(k, x + 4, 39, 0.62, i <= c ? 0.4 : 1); } else K.box(x, 34, 8, 11, 2, k < 0 ? "#2a3040" : i <= c ? "#d0d8e4" : "#ffd25a"); if (i === c + 1 && play) K.arrow(g, x + 4, 29 - Math.abs(Math.sin(DS.tick * 0.3)) * 2, 1.57, 4.5, "#e8508a"); if (k || i === 1) K.t("" + i, x + 4, 50, 9.5, k > 0 ? COL[k] : "#5a6a9a", { a: "c" }); }
    [[1, "4発", "とぶ 速さが 上がる．まず 2〜3こ"], [2, "9発", "弾が 2列に．3方向とは 入れかわり"], [4, "14発", "分身が つく．バリアとは 一方だけ"], [3, "19発", "敵の 弾を ふせぐ バリア"]].forEach(function (q, i) { var x = 3 + (i & 1) * 158.5, y = 70 + (i >> 1) * 47, bad = play && useless(V, q[0]); card(x, y, 155, 43, bad ? "#e8ecf2" : "#fffdf6", COL[q[0]], 2); bell(q[0], x + 18, y + 21, 1.6, bad ? 0.5 : 1); K.t(NAME[q[0]] + "＝" + FX[q[0]], x + 36, y + 4, 13, COL[q[0]], { w: 80 }); K.t(q[1], x + 149, y + 5, 11.5, "#2a3a6a", { a: "r", w: 32 }); K.p(bad ? "いまは 黄色に なる（もう 持っている）" : q[2], x + 36, y + 19, 114, 23, 10, "#2a3a6a", { lh: 1.12 }); });
    card(3, 165, 155, 46, "#fffdf6", COL[0], 2); bell(0, 21, 188, 1.6); K.t("黄を つづけて 取る", 39, 169, 11.5, COL[0], { w: 114 }); [500, 1000, 5000, 10000].forEach(function (n, i) { var on = play && Math.min(3, V.yel) === i; K.t("" + n, [38, 60, 87, 153][i], 184 + (on ? 0 : 1), on ? 11 : 10, on ? "#e8508a" : "#8a94a8", i === 3 ? { a: "r", w: 34 } : { w: [20, 25, 26][i] }); }); K.t("落とすと はじめから", 39, 199, 9.5, "#5a6a9a", { w: 114 });
    card(161.5, 165, 155, 46, "#fffdf6", "#5ab04a", 2); star(g, 180, 188, 11, "#ffb400"); K.t("地上を こわした数 " + (play ? V.gnd : 0), 197, 169, 11.5, "#2a8a3a", { w: 114 }); K.p("6こ目 3方向，15こ目 全めつ，25こ目 1UP", 197, 184, 115, 26, 10, "#2a3a6a", { lh: 1.15 });
  }
  function pill(x, y, w, s, on, col) { K.box(x, y, w, 21, 6, on ? col : "#e4eaf4", "#fff", 1.4); K.t(s, x + w / 2, y + 4.5, 12, on ? "#fff" : "#9aa8c0", { a: "c", w: w - 8 }); }
  function drawPower(V) {
    var play = playing(V), i, n = play ? spN(sp16(V)) : 0; card(3, 3, 314, 60); K.t("スピード", 12, 9, 12, "#1a7ae0", { w: 56 }); K.t(play ? "+" + n : "-", 100, 5, 19, "#1a7ae0", { a: "r" }); for (i = 0; i < 12; i++) K.box(108 + i * 17, 9, 14, 13, 3, play && i < n ? (i >= 8 ? "#e03030" : "#3aa0ff") : "#e4eaf4");
    [["ツイン砲", V.twin, "#7a8aa8"], ["3方向", V.way3, "#e07a00"], ["バリア", V.barrier, "#e03030"], ["分身", V.bunshin, "#e0409a"], ["うで", V.arms, "#1a9a48"]].forEach(function (c, i) { pill(10 + i * 60.5, 34, 58, c[0], play && c[1], c[2]); });
    card(3, 68, 314, 84, "#dff2ff", "#1a7ae0"); K.t("ためた ベル", 12, 73, 13, "#0a4a90", { w: 90 }); K.t("やられても 残る．おすと 使う（3こまで）", 308, 74, 11, "#0a4a90", { a: "r", w: 190 }); stockBtns(V, 11, 90, 66, 40);
    K.box(221, 91.5, 88, 40, 7, "rgba(0,0,0,.25)"); K.box(221, 90, 88, 40, 7, save.auto ? "#1a9a48" : "#8a94a8", "#fff", 1.6); K.t("取ったら ためる", 265, 95, 11, "#fff", { a: "c", w: 80 }); K.t(save.auto ? "ON" : "OFF", 265, 109, 16, "#fff", { a: "c" }); DS.hit("auto", 221, 88, 88, 44);
    if (msg && DS.tick - msgT < 40) K.t(msg, 160, 135, 12.5, "#e8508a", { a: "c", w: 296 }); else K.t(save.auto ? "青・白・赤は，つけずに ここへ 入る" : "ON にすると，取った ベルを ためられる", 160, 136, 11, "#0a4a90", { a: "c", w: 296 });
    card(3, 157, 314, 54); K.t("やられる 直前の そうび", 12, 162, 12, "#e03030", { w: 150 });
    if (save.hist.length) { K.t(eqText(save.hist[0]), 12, 178, 12, "#2a3a6a", { w: 296 }); var h = save.hist[0], lack = []; if (play) { if (n < h.sp) lack.push("青ベル×" + (h.sp - n)); if (h.tw && !V.twin) lack.push("白ベル"); if (h.w3 && !V.way3) lack.push("3方向"); if (h.ba && !V.barrier) lack.push("赤ベル"); if (h.bu && !V.bunshin) lack.push("点滅ベル"); } if (play) K.t(lack.length ? "もどすには " + lack.map(function (s) { return DS.tr(s); }).join("・") : "直前の そうびまで もどった！", 12, 194, 12, "#e07a00", { w: 296 }); } else K.t("やられたとき，ここに のこる", 12, 182, 12, "#5a6a9a", { w: 296 });
  }
  var resetArm = 0;
  function drawRecord(V) {
    var g = DS.g, a, i; card(3, 3, 155, 74, "#1a6ad8", "#fff"); K.t("自己ベスト", 12, 8, 11.5, "#d8ecff", { w: 90 }); K.t("" + save.best, 149, 20, 26, "#ffe23c", { a: "r", w: 136 }); K.t("最高ステージ " + (save.bestStage || 1), 12, 51, 11.5, "#fff", { w: 90 }); K.t("ミス " + save.total, 149, 51, 11.5, "#fff", { a: "r", w: 44 }); K.t("最高スピード +" + save.maxSpeed, 12, 63, 10, "#d8ecff", { w: 130 });
    card(162, 3, 155, 74); K.t("さいきんの ゲーム", 171, 8, 11, "#5a6a9a", { w: 130 }); for (i = 0; i < 4; i++) { var gm = save.games[i]; if (!gm) break; K.t("" + gm.score, 224, 21 + i * 13.5, 12, "#2a3a6a", { a: "r", w: 54 }); K.t("ステージ" + (gm.stage || 1), 230, 22 + i * 13.5, 10.5, "#1a7ae0", { w: 46 }); K.t("ミス" + gm.deaths, 311, 22 + i * 13.5, 10.5, "#e03030", { a: "r", w: 32 }); } if (!save.games.length) K.t("まだ ありません", 171, 36, 12, "#9aa8c0", { w: 130 });
    card(3, 82, 314, 54); K.t("ステージごとの ミス", 12, 87, 11, "#e03030", { w: 90 }); var max = 1; for (a = 1; a <= 10; a++) max = Math.max(max, save.sdeaths[a] || 0); for (a = 1; a <= 10; a++) { var n = save.sdeaths[a] || 0, x = 108 + (a - 1) * 20.5, h = 24 * n / max; K.box(x, 121 - h, 15, h, 2, "#ff6a6a"); g.fillStyle = "#c0ccdc"; g.fillRect(x, 121, 15, 1); K.t("" + a, x + 7.5, 123, 9.5, "#5a6a9a", { a: "c" }); if (n) K.t("" + n, x + 7.5, 119 - h - 9, 9.5, "#e03030", { a: "c" }); }
    card(3, 141, 314, 70); K.t("やられる 直前の そうび", 12, 146, 11, "#e03030", { w: 150 }); for (i = 0; i < 3; i++) { if (!save.hist[i]) break; K.t("" + (save.hist[i].st || 1), 14, 162 + i * 15.5, 12, "#1a7ae0"); K.t(eqText(save.hist[i]), 32, 162 + i * 15.5, 11.5, "#2a3a6a", { w: 278 }); } if (!save.hist.length) K.t("まだ ありません", 12, 172, 12, "#9aa8c0", { w: 200 });
    var arm = resetArm && DS.tick - resetArm < 45; K.box(236, 144, 74, 17, 5, arm ? "#e03030" : "#e4eaf4", "#fff", 1.2); K.t(arm ? "もう一度で 消す" : "記録を 消す", 273, 147, 10.5, arm ? "#fff" : "#7a88a0", { a: "c", w: 68 }); DS.hit("reset", 232, 138, 84, 28);
  }
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) {
      var d = { mode: 0, lives: 0, dying: 0, pstate: 0, spfrac: 0x40, speed: 1, twin: 0, barrier: 0, bwear: 0, bunshin: 0, way3: 0, bellc: 0, stage: 1, sc0: 0, sc1: 0, sc2: 0, hi0: 0, hi1: 0, hi2: 0, s67: 0, s64: 231, d0: 0, d5: 0, c7: 0, c9: 0, cb: 0, arms: 3, amb: 0, yel: 0, gnd: 0, way3b: 0, p2: 0, s53: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank();
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
      if (DS.q.get("auto")) save.auto = true;
      try { var st = JSON.parse(DS.q.get("stock") || "null"); if (st) stock = st; } catch (e) {}
    },
    update: update,
    draw: function (g, V) {
      K.begin(); page(); if (tab === 0) { if (playing(V) && V.lives > 0 && V.stage > 0) { radar(V); side(V); coach(V); } else drawTitle(V); } else [0, drawBell, drawPower, drawRecord][tab](V);
      K.tabs(TABS, tab, { bg: "#0a5ab0", on: "#fff36a", onT: "#c02060", off: "#1a7ae0", offT: "#fff", line: "#fff" });
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("use:") === 0) use(id.slice(4), DS.V);
      else if (id === "auto") { save.auto = !save.auto; persist(); }
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { var a = save.auto; save = blank(); save.auto = a; persist(); resetArm = 0; } else resetArm = DS.tick; }
    }
  });
})();
