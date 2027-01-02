/* スーパーマリオブラザーズ3 2画面目
 *  もちもの … 本体の持ち物（$7D80〜）そのもの．品物をタッチで選び，もう一度タッチ（または「つかう」）で使う．
 *              コースの中でもその場で使え，本体の持ち物から同じコマで1つ減る．マップではゲームのメニューを自動で操作して使う
 *  コース   … いまのコース全体の先読み図（地形は $6000〜，敵の並びは $7B40〜）．ブロックの中身，敵，ゴールの印つき
 *  ちず     … いまのワールドマップ（本体の地形から描く．クリアした所や橋・岩の変化もそのまま出る）と うろつく敵
 *  きろく   … クリア数，やられた回数，カード，手に入れた物の覚え書き
 *
 * DS.ext が false（$0000〜$07FF しか読めない従来の環境）のときは，前からの「ポーチ」（下画面が自分で持つ持ち物）で動く：
 *  - 宝箱（キノコの家など）から品物が出た → ポーチにも同じ物を入れる
 *  - マップ画面で本体のメニューから使った → ポーチからも1つ減らす
 *  - 変身を別の変身で上書きした → 前の変身の品物をポーチへしまう（ext では本体の持ち物へしまう）
 *  - ずれたら「なおす」で手で足し引きできる
 */
(function () {
  "use strict";
  var W = 320, H = 240, VIEW_H = H - DS.TAB_H, MAXP = 28;
  var TABS = ["もちもの", "ちず", "きろく"], TABSX = ["もちもの", "コース", "ちず", "きろく"], tab = +(DS.q.get("tab") || 0);
  // 品物の番号はゲームと同じ（1〜13）
  var NAME = ["", "キノコ", "ファイアフラワー", "このは", "カエルスーツ", "タヌキスーツ", "ハンマースーツ", "ジュゲムの雲", "Pのはね", "スター", "いかり", "ハンマー", "ふえ", "オルゴール"];
  var SUITNAME = ["ちび", "スーパー", "ファイア", "しっぽ", "カエル", "タヌキ", "ハンマー"];
  var DESC = ["", "スーパーマリオになる", "ファイアマリオになる", "しっぽマリオになる", "カエルマリオになる", "タヌキマリオになる", "ハンマーマリオになる",
              "コースを1つ飛びこえる", "しっぽマリオになり，そのコースの間ずっと飛べる", "しばらく無敵になる", "飛行船が逃げなくなる", "マップの岩をこわす", "ワープゾーンへ行く", "マップの敵を眠らせる"];
  var MAPONLY = { 7: 1, 10: 1, 11: 1, 12: 1, 13: 1 };
  var CARDICON = [0, 1, 2, 9];
  var save = DS.load("smb3_ds", null) || {};
  var def = { pouch: [], cards: [], cardCount: [0, 0, 0], rec: {}, deaths: 0, clears: 0, used: 0, stocked: 0, chest: [], stock: true, inside: true };
  for (var k0 in def) if (!(k0 in save)) save[k0] = def[k0];
  var sel = DS.q.get("sel") !== null ? +DS.q.get("sel") : -1, edit = DS.q.get("edit") === "1", resetArm = 0, zoom = +(DS.q.get("zoom") || 0);
  var msg = "", msgT = 0, flashIdx = -1, flashT = 0;
  // 追跡用
  var n = 0, ctx = "", ctxN = 0, suitPrev = -1, prev = null, pending = null, quiet = 0;
  var lastMap = null, mapCand = null, mapCandN = 0, visit = null, coins = -1, score = -1, invSeen = -100, cardsClear = false, mapImgs = {};

  // ext（全メモリが読める環境）だけで使うもの
  var bag = [], bagPrev = null, cardN = -1, stockQ = [], auto = null, view = 0, look = null, mine = 0;

  function persist() { DS.save("smb3_ds", save); }
  function say(s) { msg = s; msgT = 45; }
  function ingame(V) { return V.started > 0; }
  function inLevel(V) { return ingame(V) && V.tileset !== 0; }
  function onMap(V) { return ingame(V) && V.tileset === 0; }
  function timeLeft(V) { return V.t0 * 100 + V.t1 * 10 + V.t2; }
  function who(V) { return DS.ext && V.pcur ? "ルイージ" : "マリオ"; }
  function suitNow(V) { return inLevel(V) ? V.suit : V.msuit; }
  function posKey(p) { return p.w + ":" + (p.hi * 256 + p.x) + ":" + p.y; }
  function rec(p) { var k = posKey(p); return save.rec[k] || (save.rec[k] = { c: 0, d: 0, best: -1 }); }

  // ---- 本体の持ち物（DS.ext のときだけ）．2 人目のぶんは 0x23 後ろに並んでいる ----
  var INV = 0x7D80;
  function off(V) { return V.pcur ? 0x23 : 0; }
  function readBag(V) { var o = off(V), a = []; for (var i = 0; i < MAXP; i++) { var t = V.inv[o + i]; if (t >= 1 && t <= 13) a.push(t); } return a; }
  function items() { return DS.ext ? bag : save.pouch; }
  // 持ち物の並びを list にする書き込みの列（変わる所だけ）
  function bagWrites(V, list) { var o = off(V), w = []; for (var i = 0; i < MAXP; i++) { var x = list[i] || 0; if (V.inv[o + i] !== x) { w.push([INV + o + i, x]); V.inv[o + i] = x; } } return w; }
  function setBag(V, list) { mine = 3; bag = list; bagPrev = list.slice(); return bagWrites(V, list); }

  // ---- ポーチ（ext のときは本体の持ち物） ----
  function addItem(t, why) {
    if (DS.ext) {
      if (bag.length >= MAXP) { say("持ち物がいっぱいで " + NAME[t] + " は入らなかった"); return false; }
      DS.writes(setBag(DS.V, bag.concat([t]))); flashIdx = bag.length - 1; flashT = 14; return true;
    }
    if (save.pouch.length >= MAXP) { say("ポーチがいっぱいで " + NAME[t] + " は入らなかった"); return false; }
    save.pouch.push(t); flashIdx = save.pouch.length - 1; flashT = 14; persist();
    if (why) say(why + NAME[t] + " をポーチに入れた");
    return true;
  }
  function removeItem(t) { var i = save.pouch.lastIndexOf(t); if (i < 0) return false; save.pouch.splice(i, 1); if (sel >= save.pouch.length) sel = -1; persist(); return true; }

  // その品物を今つかえるか．つかえないときは理由の文を返す
  function cannot(V, t) {
    if (!ingame(V)) return "ゲームを始めてから使えます";
    if (DS.ext && auto) return "いまメニューを操作しています";
    if (MAPONLY[t] && !(DS.ext && onMap(V))) return DS.ext ? "これはマップ画面で使えます" : "これはマップ画面で B ボタンのメニューから使ってください";
    if (pending) return "いま変身中です";
    var lv = inLevel(V), s = suitNow(V);
    if (lv && (V.dying || V.goal || V.qsuit || V.grow || V.poof || V.flash)) return "いまは使えません";
    if (lv && (V.tileset === 7 || V.tileset >= 15)) return "ここでは使えません";
    if (t === 9) return (lv ? V.star > 0 : V.mstar > 0) ? "もう効いています" : "";
    if (t === 8) return (lv ? V.fly === 0xFF : V.mitem === 8 && s === 3) ? "もう効いています" : "";
    if (t === 1 && s >= 1) return "いまは キノコを使っても変わりません";
    if (s === t) return "もう その姿です";
    return "";
  }
  // コースの中：ゲームがアイテムを取ったときと同じ手順（音 → 演出の時間 → 変身の予約）を書く．最後の1つで効果が出る
  var LEVEL_W = {
    1: [[0x4F2, 0x20], [0x551, 0x2F], [0x578, 2]],
    2: [[0x4F2, 0x20], [0x555, 0x1F], [0x578, 3]],
    3: [[0x4F2, 0x80], [0x554, 0x17], [0x578, 4]],
    4: [[0x4F2, 0x80], [0x554, 0x17], [0x578, 5]],
    5: [[0x4F2, 0x80], [0x554, 0x17], [0x578, 6]],
    6: [[0x4F2, 0x80], [0x554, 0x17], [0x578, 7]],
    9: [[0x4F5, 0x0A], [0x553, 0xE0]]
  };
  var FLY_W = [[0x3DD, 0x7F], [0x56E, 0xFF]];
  function use(V, idx) {
    var t = items()[idx]; if (!t) return;
    var why = cannot(V, t); if (why) { say(why); return; }
    if (DS.ext) { useExt(V, idx, t); return; }
    if (inLevel(V)) {
      if (t === 8) {
        if (V.suit === 3) { DS.writes(FLY_W); pending = { t: t, n: 20, step: 1 }; }
        else { DS.writes(LEVEL_W[3]); pending = { t: t, n: 30, step: 0 }; }
      } else { DS.writes(LEVEL_W[t]); pending = { t: t, n: 30, step: 1 }; }
    } else {
      // マップ画面：コースに持ち込む姿（$0746），P のはねの印（$03F3＝8），スターの印（$03F2）
      if (t === 9) DS.writes([[0x3F2, 1]]);
      else if (t === 8) DS.writes(V.msuit === 3 ? [[0x3F3, 8]] : [[0x746, 3], [0x3F3, 8]]);
      else DS.writes([[0x746, t]]);
      pending = { t: t, n: 20, step: 1 }; quiet = 25;
    }
    save.pouch.splice(idx, 1); save.used++; sel = -1; persist(); say(NAME[t] + " を使った！");
  }
  // ext：コースの中では「本体の持ち物から1つ抜く」と「アイテムを取ったときの書き込み」を同じコマに入れる．マップではゲームのメニューを自動で操作する
  function useExt(V, idx, t) {
    if (inLevel(V)) {
      var rest = bag.slice(); rest.splice(idx, 1);
      var w = setBag(V, rest);
      if (t === 8 && V.suit === 3) { w = w.concat(FLY_W); pending = { t: t, n: 20, step: 1 }; }
      else { w = w.concat(LEVEL_W[t === 8 ? 3 : t]); pending = { t: t, n: 30, step: t === 8 ? 0 : 1 }; }
      DS.writes(w); save.used++; sel = -1; persist(); say(NAME[t] + " を使った！");
    } else {
      if (V.invopen) { say("ゲームのメニューを閉じてから使ってください"); return; }
      if (V.pcur) {                                        // ルイージは 2P のコントローラなのでメニューを自動で操作できない．マップでの姿などを直接書く
        if (MAPONLY[t]) { say("ルイージの番では ゲームのメニューから使ってください"); return; }
        var rest2 = bag.slice(); rest2.splice(idx, 1);
        DS.writes(setBag(V, rest2).concat(t === 9 ? [[0x3F2, 1]] : t === 8 ? [[0x747, 3], [0x3F3, 8]] : [[0x747, t]]));
        pending = { t: t, n: 20, step: 1 }; save.used++; sel = -1; persist(); say(NAME[t] + " を使った！"); return;
      }
      auto = { t: t, idx: idx, step: 0, n: 25, had: bag.length }; DS.press("b", 4); sel = -1; say(NAME[t] + " を使います…");
    }
  }
  function autoStep(V) {
    var a = auto; a.n--;
    if (a.step === 0) {                                    // メニューが開ききるのを待って，カーソルを品物に合わせて A
      if (V.invopen === 4 && ++a.ok >= 2) {
        if (bag[a.idx] !== a.t) { DS.press("b", 4); auto = null; say("持ち物が変わったので やめました"); return; }
        DS.writes([[0x3E7, ((a.idx / 7) | 0) * 7], [0x3E9, a.idx % 7], [0x3E8, 72 + 24 * (a.idx % 7)]]); a.step = 1; a.n = 30;
      } else if (V.invopen !== 4) a.ok = 0;
      if (a.n <= 0) { auto = null; say("いまは使えません"); }
    } else if (a.step === 1) { if (a.n < 28) { DS.press("a", 4); a.step = 2; a.n = 30; } }
    else if (a.had > bag.length || V.world === 8) { auto = null; save.used++; persist(); say(NAME[a.t] + " を使った！"); }
    else if (a.n <= 0 || V.invopen === 0) { if (V.invopen) DS.press("b", 4); auto = null; say(NAME[a.t] + " は ここでは使えませんでした"); }
  }
  // ext：毎回，本体の持ち物・コイン・得点・カードを読む
  function readGame(V, c) {
    var o = off(V), now = readBag(V), i;
    if (bagPrev && now.length > bagPrev.length && !mine) {           // 増えた物＝手に入れた物
      var left = bagPrev.slice(), got = [];
      now.forEach(function (t) { var k = left.indexOf(t); if (k >= 0) left.splice(k, 1); else got.push(t); });
      if (got.length && got.length <= 3 && ctxN > 3) {
        got.forEach(function (t) { save.chest.push([V.world + 1, t]); if (save.chest.length > 40) save.chest.shift(); });
        flashIdx = now.length - 1; flashT = 14; say(NAME[got[0]] + " を手に入れた"); persist();
      }
    }
    if (mine > 0) mine--;
    bag = now; bagPrev = now.slice(); if (sel >= bag.length) sel = -1;
    coins = V.inv[o + 0x22]; score = (V.inv[o + 0x1F] * 65536 + V.inv[o + 0x20] * 256 + V.inv[o + 0x21]) * 10;
    var cs = []; for (i = 0; i < 3; i++) { var k = V.inv[o + 0x1C + i]; if (k >= 1 && k <= 3) cs.push(k); }
    if (cardN >= 0 && cs.length === cardN + 1 && ctxN > 3) { save.cardCount[cs[cs.length - 1] - 1]++; persist(); }
    cardN = cs.length; save.cards = cs;
    // しまう予定の前の姿：メニューを開いていないときに持ち物へ入れる
    if (stockQ.length && !V.invopen && !auto && !(c === "L" && V.dying)) {
      var t = stockQ.shift();
      if (addItem(t)) { save.stocked++; persist(); say("前の姿の " + NAME[t] + " を持ち物にしまった"); }
    }
  }
  function done(V, t) {
    if (inLevel(V)) return t === 9 ? V.star > 0 : t === 8 ? V.fly === 0xFF : V.suit === t;
    return t === 9 ? V.mstar > 0 : t === 8 ? (V.mitem === 8 && V.msuit === 3) : V.msuit === t;
  }

  // ---- 値が届くたび ----
  function update(V, first) {
    n++;
    if (msgT > 0) msgT--;
    if (quiet > 0) quiet--;
    if (!ingame(V)) { ctx = ""; prev = null; suitPrev = -1; bag = []; bagPrev = null; cardN = -1; stockQ = []; auto = null; pending = null; return; }
    if (DS.ext && V.pcur) {                                // 2 人目の番：マップの位置・残り人数・マップでの姿は 1 つ後ろの番地
      V.lives = V.lives2; V.msuit = V.msuit2;
      if (V.tileset === 0) { V.mapy = V.oxh[0]; V.mapxhi = V.mapxhi2; V.mapx = V.mapx2; }
    }
    var c = inLevel(V) ? "L" : "M";
    if (c !== ctx) { leave(V, ctx); ctx = c; ctxN = 0; suitPrev = -1; if (c === "L") enter(V); }
    ctxN++;

    if (DS.ext) { readGame(V, c); if (auto) { if (c === "L") auto = null; else autoStep(V); } }
    // ステータスバーの描画用バッファ（$0300〜）からコインと得点を読む．別の物を描いている間は前の値のまま
    else if (V.g2 === 0x28 && V.g3 === 0x0C && V.g10 === 0x2B && V.g11 === 0x45) {
      var d1 = V.c1 - 0xF0, d10 = V.c10 === 0xFE ? 0 : V.c10 - 0xF0;
      if (d1 >= 0 && d1 <= 9 && d10 >= 0 && d10 <= 9) coins = d10 * 10 + d1;
      var s = 0, ok = true;
      for (var i = 0; i < 6; i++) { var d = V["sc" + i] - 0xF0; if (d < 0 || d > 9) ok = false; s = s * 10 + d; }
      if (ok) score = s * 10;
    }

    // 下画面から使った品物の後始末
    if (pending) {
      if (pending.step === 0 && inLevel(V) && V.suit === 3 && !V.qsuit) { DS.writes(FLY_W); pending.step = 1; pending.n = 20; }   // P のはね：しっぽになってから飛ぶ力を書く
      else if (pending.step === 1 && done(V, pending.t)) pending = null;
      else if (--pending.n <= 0) { addItem(pending.t); save.used--; persist(); say(NAME[pending.t] + " は使えなかった（" + (DS.ext ? "持ち物" : "ポーチ") + "に戻した）"); pending = null; }
    }

    // 変身の上書き → 前の変身の品物をしまう（場面が変わってすぐは値が落ち着かないので見ない）
    var s2 = suitNow(V);
    if (ctxN > 8) {
      if (suitPrev >= 1 && s2 >= 1 && s2 <= 6 && s2 !== suitPrev && !(c === "L" && (V.dying || DS.tag === "us" && s2 === 1))) {      // 米国版は，やられると しっぽ などから 大きいマリオ に戻る（日本版は 小さくなる）．それは着替えではないので しまわない
        if (DS.ext) { if (save.stock) stockQ.push(suitPrev); }
        else if (addItem(suitPrev)) { save.stocked++; persist(); say("前の姿の " + NAME[suitPrev] + " をポーチにしまった"); }
      }
      suitPrev = s2;
    }

    if (c === "M") {
      // 現在地（マス目にそろって 2 回つづけて同じ値のときだけ採用）
      var p = { w: V.world, hi: V.mapxhi, x: V.mapx, y: V.mapy };
      if (p.y >= 0x10 && p.y < 0xC0 && p.x % 16 === 0 && p.y % 16 === 0 && p.hi < 4) {
        if (mapCand && posKey(mapCand) === posKey(p)) { if (++mapCandN >= 2) lastMap = p; } else { mapCand = p; mapCandN = 1; }
      }
      if (V.invopen) invSeen = n;
      // 本体のメニューから使った → ポーチからも減らす
      if (!DS.ext && prev && prev.c === "M" && ctxN > 8 && quiet === 0) {
        var usedItem = 0;
        if (V.mitem !== prev.mitem && V.mitem >= 1 && V.mitem <= 8) usedItem = V.mitem;
        else if (V.msuit !== prev.msuit && V.msuit >= 1 && V.msuit <= 6 && n - invSeen < 60) usedItem = V.msuit;
        else if (V.mstar === 1 && prev.mstar === 0) usedItem = 9;
        else if (V.world === 8 && prev.world !== 8) usedItem = 12;
        if (usedItem && removeItem(usedItem)) say("本体で " + NAME[usedItem] + " を使ったので ポーチからも減らした");
      }
      if (!DS.ext && cardsClear && ctxN > 20) { save.cards = []; cardsClear = false; persist(); }
    } else {
      // 宝箱から出た品物（物体 $35．品物の番号が物体の変数に入っている）
      for (var j = 0; j < 5 && !DS.ext; j++) {
        var id = V["o" + j + "id"], v = V["o" + j + "v"];
        if (id === 0x35 && v >= 1 && v <= 13 && !(prev && prev.chest[j])) {
          addItem(v, "宝箱の ");
          save.chest.push([V.world + 1, v]); if (save.chest.length > 40) save.chest.shift(); persist();
        }
      }
      if (visit) {
        var t = timeLeft(V);
        if (t > 0) visit.timer = true;
        if (V.dying && !visit.died) { visit.died = true; save.deaths++; if (lastMap) rec(lastMap).d++; persist(); }
        if (V.goal & 0x80) {
          if (visit.goalTime < 0) visit.goalTime = t;
          // ゴールのカード：物体 6（$41）の変数を 3 で割った余りが絵柄（0 キノコ，1 フラワー，2 スター）
          if (!DS.ext && !visit.card && V.o6id === 0x41 && V.o6v >= 3 && V.o6v <= 14) {
            if (visit.cardCand === V.o6v % 3) visit.cardN++; else { visit.cardCand = V.o6v % 3; visit.cardN = 1; }
            if (visit.cardN >= 2) {
              visit.card = visit.cardCand + 1;
              if (save.cards.length >= 3) save.cards = [];
              save.cards.push(visit.card); save.cardCount[visit.card - 1]++; persist();
            }
          }
        }
        visit.time = t;
      }
    }
    var ch = []; for (var q = 0; q < 5; q++) ch.push(V["o" + q + "id"] === 0x35);
    prev = { c: c, mitem: V.mitem, msuit: V.msuit, mstar: V.mstar, world: V.world, chest: ch };
  }
  function enter(V) { visit = { died: false, timer: false, goalTime: -1, card: 0, cardCand: -1, cardN: 0, time: 0, toad: V.tileset === 7 }; }
  function leave(V, from) {
    if (from !== "L" || !visit) return;
    // タイマーの動くコースから，やられずにマップへ戻った＝クリア
    if (!visit.died && visit.timer && !visit.toad && lastMap) {
      var r = rec(lastMap), t = visit.goalTime >= 0 ? visit.goalTime : visit.time;
      r.c++; save.clears++;
      if (t > r.best) r.best = t;
      persist(); say("クリア！ のこりタイム " + t);
    }
    if (save.cards.length >= 3) cardsClear = true;        // 3 枚そろったら，マップに戻ってから空にする
    visit = null;
  }

  // ---- 描画：芝居の舞台（幕・書き割り・ねじ止めの板） ----
  var INK = "#2c1408", SHORT = ["", "キノコ", "フラワー", "このは", "カエル", "タヌキ", "ハンマー服", "雲", "Pのはね", "スター", "いかり", "ハンマー", "ふえ", "オルゴール"];
  function icon(t, x, y, s) { DK.art("i" + t, x + (16 - DK.size("i" + t)[0]) * (s || 1) / 2, y + (16 - DK.size("i" + t)[1]) * (s || 1) / 2, s || 1); }
  function face(V, s) { return (DS.ext && V.pcur ? "l" : "m") + Math.max(0, Math.min(6, s)); }
  // 書き割りの板：黒いふち，右下へ落ちるかたい影，四すみのねじ
  function board(x, y, w, h, c, c2, o) {
    o = o || {}; DK.put("bd" + [w, h, c, o.k || ""].join(), x - 2, y - 2, w + 10, h + 10, function (g) {
      g.translate(2, 2); if (!o.flat) { g.fillStyle = "rgba(60,20,0,.38)"; g.fillRect(5, 5, w, h); } g.fillStyle = "#201008"; DK.rr(g, -1.4, -1.4, w + 2.8, h + 2.8, 4); g.fill(); g.fillStyle = DK.grad(g, 0, 0, 0, h, [c, c2]); DK.rr(g, 0, 0, w, h, 3); g.fill();
      g.save(); g.clip(); g.fillStyle = "rgba(255,255,255,.45)"; g.fillRect(0, 0, w, 1.6); g.fillRect(0, 0, 1.6, h); g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(0, h - 2, w, 2); g.fillRect(w - 2, 0, 2, h); g.restore();
      if (!o.plain) [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]].forEach(function (p, i) { g.save(); g.translate(p[0], p[1]); g.rotate(0.6 + i); g.fillStyle = "#201008"; g.beginPath(); g.arc(0, 0, 3.4, 0, 6.3); g.fill(); g.fillStyle = "#f4f0e4"; g.beginPath(); g.arc(0, 0, 2.5, 0, 6.3); g.fill(); g.fillStyle = "#605040"; g.fillRect(-2.2, -0.45, 4.4, 0.9); g.restore(); });
    });
  }
  function hill(g, x, by, w, h, c, d) { g.fillStyle = "rgba(60,20,0,.25)"; g.beginPath(); g.moveTo(x + 5, by); g.lineTo(x + 5, by - h + w / 2); g.arc(x + 5 + w / 2, by - h + w / 2 + 3, w / 2, 3.1416, 0); g.lineTo(x + 5 + w, by); g.fill(); g.beginPath(); g.moveTo(x, by); g.lineTo(x, by - h + w / 2); g.arc(x + w / 2, by - h + w / 2, w / 2, 3.1416, 0); g.lineTo(x + w, by); g.closePath(); g.fillStyle = "#201008"; g.fill(); g.save(); g.clip(); g.beginPath(); g.moveTo(x + 1.4, by); g.lineTo(x + 1.4, by - h + w / 2); g.arc(x + w / 2, by - h + w / 2, w / 2 - 1.4, 3.1416, 0); g.lineTo(x + w - 1.4, by); g.closePath(); g.fillStyle = c; g.fill(); g.clip(); g.fillStyle = d; for (var yy = by - h - 4; yy < by; yy += 9) for (var xx = x - 9 + ((yy - by + 900) / 9 & 1) * 9; xx < x + w + 9; xx += 18) { g.beginPath(); g.moveTo(xx, yy + 9); g.lineTo(xx + 9, yy); g.lineTo(xx + 9, yy + 9); g.fill(); } g.restore(); }
  function cloud(g, x, y, s) { g.strokeStyle = "#8c6a48"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - 9 * s, 0); g.lineTo(x - 9 * s, y); g.moveTo(x + 9 * s, 0); g.lineTo(x + 9 * s, y); g.stroke(); [["#201008", 1.3, 0, 0], ["#fff", 0, 0, 0]].forEach(function (c) { g.fillStyle = c[0]; [[-12, 2, 7], [-3, -3, 9], [8, -1, 8], [14, 3, 6], [0, 4, 8]].forEach(function (q) { g.beginPath(); g.arc(x + q[0] * s, y + q[1] * s, q[2] * s + c[1], 0, 6.3); g.fill(); }); }); }
  function stage() {
    DK.put("stage", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#ffe9b8", "#ffd08c"]); g.fillRect(0, 0, w, h); g.globalAlpha = 0.5; g.fillStyle = "#ffdc9c"; for (var i = 0; i < 9; i++) g.fillRect(i * 40, 0, 20, h); g.globalAlpha = 1;
      cloud(g, 60, 40, 0.9); cloud(g, 236, 34, 0.8); hill(g, 8, 200, 40, 88, "#40c838", "#189820"); hill(g, 262, 200, 46, 104, "#40c838", "#189820"); hill(g, 120, 200, 44, 70, "#ff9c70", "#e87048");
      for (var x = 0; x < w; x += 16) for (var y = 0; y < 3; y++) { g.fillStyle = (x / 16 + y) & 1 ? "#fff8ec" : "#241410"; g.fillRect(x, 192 + y * 8, 16, 8); } g.fillStyle = "#201008"; g.fillRect(0, 190.6, w, 1.6);
      [[0, 1], [320, -1]].forEach(function (q) { for (var i = 0; i < 3; i++) { var x0 = q[0] + q[1] * i * 5; g.fillStyle = DK.grad(g, x0, 0, x0 + q[1] * 6, 0, ["#7c0c10", "#e03028", "#a81418"]); g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + q[1] * 5.4, 0); g.quadraticCurveTo(x0 + q[1] * (9 - i * 2), 120, x0 + q[1] * 5.4, h); g.lineTo(x0, h); g.fill(); } });
    });
  }
  // 上の幕（ふさ飾りつき）．ワールド・人数・コイン・タイム
  function header(V) {
    DK.put("val", 0, 0, 320, 34, function (g, w) {
      g.save(); g.shadowColor = "rgba(60,10,0,.5)"; g.shadowBlur = 6; g.shadowOffsetY = 7; g.fillStyle = "#a01014"; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, 21); for (var i = 7; i >= 0; i--) g.quadraticCurveTo(i * 40 + 20, 32, i * 40, 21); g.closePath(); g.fill(); g.restore(); g.save(); g.clip();
      for (i = 0; i < 32; i++) { g.fillStyle = DK.grad(g, i * 10, 0, i * 10 + 10, 0, ["#8c0c10", "#d82c24", "#c01c1c", "#8c0c10"]); g.fillRect(i * 10, 0, 10, 34); } g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, 0, w, 3); g.restore();
      g.strokeStyle = "#ffd048"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 21); for (i = 0; i < 8; i++) g.quadraticCurveTo(i * 40 + 20, 32, i * 40 + 40, 21); g.stroke(); g.fillStyle = "#ffd048"; for (i = 0; i <= 8; i++) { g.beginPath(); g.arc(i * 40, 22, 2.6, 0, 6.3); g.fill(); }
    });
    var g = DS.g, t = timeLeft(V), lv = inLevel(V), E = "#5a0408"; if (!ingame(V)) { DK.txt("タイトル", 160, 4, 13, "#ffe8a0", "center", E); return; }
    DK.rr(g, 5, 3, 40, 17, 4); g.fillStyle = "#201008"; g.fill(); DK.rr(g, 6.2, 4.2, 37.6, 14.6, 3); g.fillStyle = "#ffd048"; g.fill(); DK.bold("W", 17, 5.6, 11, INK, "center"); DK.num(V.world + 1, 27, 6, 1.4, INK);
    var f = face(V, 1); clip(52, 2, 20, 18, function () { DK.art(f, 53, 2, 1.1); }); DK.num("×" + V.lives, 73, 6, 1.33, "#fff", { edge: E });
    g.fillStyle = "#201008"; g.beginPath(); g.ellipse(132, 11.5, 6.4, 8, 0, 0, 6.3); g.fill(); g.fillStyle = "#ffc828"; g.beginPath(); g.ellipse(132, 11.5, 5.2, 6.8, 0, 0, 6.3); g.fill(); g.fillStyle = "#c87c08"; g.fillRect(130.8, 7.5, 2.4, 8); DK.num(coins < 0 ? "--" : DS.pad(coins, 2, "0"), 142, 6, 1.33, "#ffe070", { edge: E });
    g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.beginPath(); g.arc(188, 11.5, 6, 0, 6.3); g.moveTo(188, 8); g.lineTo(188, 11.5); g.lineTo(191, 13); g.stroke(); DK.num(lv ? DS.pad(t, 3, "0") : "---", 198, 6, 1.33, lv && t > 0 && t < 100 ? ((DS.tick >> 2) & 1 ? "#fff" : "#ffa080") : "#fff", { edge: E });
    DK.rr(g, 256, 3.5, 58, 16, 8); g.fillStyle = lv ? "#2c8c28" : "#1c64c0"; g.fill(); DK.fitx(lv ? "コース" : "マップ", 285, 6, 10.5, "#fff", "center", 50, true);
  }
  function clip(x, y, w, h, fn) { var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(g); g.restore(); }
  function pmeter(V, x, y) {
    var g = DS.g, v = V.pmeter, lit = 0, i, full = (v & 0x40) !== 0; for (var b = 0; b < 6; b++) if (v >> b & 1) lit++;
    DK.rr(g, x - 3, y - 3, 84, 15, 4); g.fillStyle = "#201008"; g.fill();
    for (i = 0; i < 6; i++) { g.fillStyle = i < lit ? (full && (DS.tick >> 1) & 1 ? "#ff6030" : "#ffe060") : "#6c5040"; g.beginPath(); g.moveTo(x + i * 10, y); g.lineTo(x + i * 10 + 8.4, y + 4.5); g.lineTo(x + i * 10, y + 9); g.fill(); }
    DK.rr(g, x + 62, y - 1, 16, 11, 3); g.fillStyle = full ? ((DS.tick >> 1) & 1 ? "#f83800" : "#ffe060") : "#6c5040"; g.fill(); DK.bold("P", x + 70, y - 0.8, 10, full ? "#fff" : "#201008", "center");
  }
  // 品物のます．持っている数で大きさが変わる（8 個まで 4×2，15 個まで 5×3，それより多いと 7×4）
  var BX = 10, BY = 34, BW = 206, BH = 101;
  function layout(n) { var q = !DS.ext || n > 15 ? [7, 4] : n > 8 ? [5, 3] : [4, 2], w = (BW - 14) / q[0], h = (BH - 13) / q[1]; return { c: q[0], r: q[1], w: w, h: h, s: q[0] === 4 ? 1.67 : q[0] === 5 ? 1.5 : 1.1, at: function (i) { return [BX + 7 + (i % q[0]) * w, BY + 8 + ((i / q[0]) | 0) * h]; } }; }
  function cell(x, y, w, h, t, s, on, hot, no) {
    var g = DS.g, up = on ? 2 + Math.sin(DS.tick * 0.5) * 1.5 : 0;
    if (!t) { DK.rr(g, x + 1.5, y + 1.5, w - 3, h - 3, 4); g.fillStyle = "rgba(0,20,80,.28)"; g.fill(); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 0.8; g.stroke(); return; }
    DK.rr(g, x + 3, y + 3.5, w - 3, h - 3, 4); g.fillStyle = "rgba(0,10,50,.5)"; g.fill(); DK.rr(g, x + 1, y + 1 - up, w - 3, h - 3, 4); g.fillStyle = "#201008"; g.fill(); DK.rr(g, x + 2.2, y + 2.2 - up, w - 5.4, h - 5.4, 3); g.fillStyle = on ? DK.grad(g, 0, y, 0, y + h, ["#fffbd0", "#ffd848"]) : DK.grad(g, 0, y, 0, y + h, ["#fffaf0", hot ? "#ffe070" : "#ffdcc8"]); g.fill();
    var nm = h > 40; DK.artc("i" + t, x + w / 2 - 0.5, y + (nm ? h / 2 - 6 : h / 2 - 0.5) - up, s, { a: no ? 0.45 : 1 }); if (nm) DK.fitx(SHORT[t], x + w / 2 - 0.5, y + h - 12.5 - up, 8.5, no ? "#a08878" : INK, "center", w - 7, true);
    if (on) { g.strokeStyle = "#f83818"; g.lineWidth = 2; DK.rr(g, x + 1, y + 1 - up, w - 3, h - 3, 4); g.stroke(); }
  }
  function bigUse(why) {
    var g = DS.g, x = 226, y = 109, w = 84, h = 26, p = why ? 0 : DK.pulse(14); DK.rr(g, x + 3, y + 4, w, h, 7); g.fillStyle = "rgba(60,20,0,.4)"; g.fill(); DK.rr(g, x - 1.4, y - 1.4, w + 2.8, h + 2.8, 8); g.fillStyle = "#201008"; g.fill(); DK.rr(g, x, y, w, h, 7); g.fillStyle = why ? "#a89c90" : DK.grad(g, 0, y, 0, y + h, p > 0.5 ? ["#a0f860", "#28a020"] : ["#78e040", "#188018"]); g.fill(); DK.rr(g, x + 3, y + 2, w - 6, 8, 4); g.fillStyle = "rgba(255,255,255,.35)"; g.fill();
    DK.txt("つかう", x + w / 2, y + 5, 15, why ? "#e0d8d0" : "#fff", "center", why ? "#706458" : "#0c4808", 3); DS.hit("use", x - 4, y - 4, w + 8, h + 8);
  }
  function drawPouch(V) {
    stage(); var L = items(), q = layout(L.length), g = DS.g, i, st = sel >= 0 ? L[sel] : 0, lv = inLevel(V), s = suitNow(V);
    if (!ingame(V) && DS.ext) { closed(); return; }
    // 持ち物の箱
    board(BX, BY, BW, BH, edit ? "#e8a020" : "#3c90f0", edit ? "#b06c08" : "#1c54b8", { k: edit ? "e" : "" });
    for (i = 0; i < q.c * q.r; i++) { var p = q.at(i), t = L[i] || 0; cell(p[0], p[1], q.w, q.h, t, q.s, i === sel && !edit, i === flashIdx && flashT > 0 && (DS.tick >> 1) & 1, t && DS.ext && MAPONLY[t] && lv); if (i < MAXP) DS.hit("p:" + i, p[0], p[1], q.w, q.h); }
    if (!L.length && !edit) { DK.txt("まだ からっぽ", BX + BW / 2, BY + 36, 17, "#fff", "center", "#0c2c70", 4); DK.txt("キノコの家の宝箱などで 手に入る", BX + BW / 2, BY + 62, 9.5, "#e0f0ff", "center", "#0c2c70"); }
    DK.tag((DS.ext ? "持ち物 " : "ポーチ ") + L.length, BX + 8, BY - 8, { bg: "#d82c20", z: 9.5, w: 62 });
    if (flashT > 0) flashT--;
    // 右：えらんだ品物か，いまの姿
    if (st && !edit) {
      var why = cannot(V, st); board(222, 34, 92, 70, "#fff6e0", "#ffd8a0", { k: "s" }); g.save(); g.fillStyle = DK.rad(g, 268, 60, 2, 34, ["rgba(255,220,60,.9)", "rgba(255,220,60,0)"]); g.fillRect(230, 36, 76, 50); g.restore();
      DK.sticker("i" + st, 268, 60 + Math.sin(DS.tick * 0.25) * 1.5, 2.33, { edge: 2 }); DK.fitx(NAME[st], 268, 85, 12, "#c02018", "center", 80, true); bigUse(why);
    } else {
      board(222, 34, 92, 101, "#ffb0a8", "#f07870", { k: "m", plain: 1 }); clip(224, 36, 88, 62, function () { g.fillStyle = "rgba(255,250,210,.6)"; g.beginPath(); g.moveTo(258, 34); g.lineTo(278, 34); g.lineTo(304, 100); g.lineTo(232, 100); g.fill(); }); g.fillStyle = "rgba(90,20,10,.35)"; g.beginPath(); g.ellipse(268, 94, 30, 4, 0, 0, 6.3); g.fill();
      DK.artb(face(V, s), 268, 94, 1.67); var fx = 229; if (lv ? V.fly === 0xFF : (V.mitem === 8 && s === 3)) { DK.sticker("i8", 236, 48, 1, { edge: 1.2 }); fx += 18; }
      if (lv ? V.star > 0 : V.mstar > 0) { DK.sticker("i9", 300, 48, 1, { edge: 1.2, color: (DS.tick >> 1) & 1 ? "#ffe040" : "#fff" }); if (lv) DK.num(V.star >> 4, 304, 58, 1, "#fff", { al: "center", edge: INK }); } if (lv && V.kuribo) DK.tag("クツ", 228, 60, { bg: "#2c8c28", z: 8, w: 24 });
      DK.txt(SUITNAME[s] || "?", 268, 98, 13, "#fff", "center", "#8c1810", 3); pmeter(V, 231, 119);
    }
    // 下の舞台
    if (edit) { editor(); return; }
    var why2 = st ? cannot(V, st) : "";
    if (DS.ext && !st && lv && msgT <= 0) { var lv0 = Course.level(V); if (lv0) { picture(6, 143, 308, 67); drawCourseAt(V, lv0, 10, 147, 300, 59, 0.25); DK.tag("この先", 12, 140, { bg: "#2c8c28", z: 8.5, w: 42 }); DS.hit("tab:1", 6, 140, 308, 70); return; } }
    if (DS.ext && !st && onMap(V) && msgT <= 0 && Course.map(V)) { var M = Course.map(V), px = V.mapxhi * 256 + V.mapx, k = Math.max(0.55, 300 / (M.w - 32)), vw = 300 / k, vh = 59 / k, ox = Math.max(16, Math.min(M.w - 16 - vw, px + 8 - vw / 2)), oy = Math.max(28, Math.min(190 - vh, V.mapy + 8 - vh / 2)); picture(6, 143, 308, 67); clip(10, 147, 300, 59, function () { g.imageSmoothingEnabled = true; g.drawImage(M.cv, ox, oy, vw, vh, 10, 147, 300, 59); g.imageSmoothingEnabled = false; here(V, 10 + (px + 8 - ox) * k, 147 + (V.mapy + 8 - oy) * k, 0.8); }); DK.tag("いまの所", 12, 140, { bg: "#1c64c0", z: 8.5, w: 48 }); DS.hit("tab:2", 6, 140, 308, 70); return; }
    board(8, 146, 304, 58, "#fffaf0", "#ffe4bc", { k: "p" });
    if (msgT > 0) { var im = msg.indexOf("を使った") > 0; if (im) { var a = msgT > 38 ? 1 + (msgT - 38) * 0.05 : 1; burst(160, 175); g.save(); g.translate(160, 175); g.scale(a, a); DK.txt(msg, 0, -9, Math.min(19, 280 / Math.max(1, DS.sysW(msg, 10)) * 10), "#fff", "center", "#c01810", 5); g.restore(); } else { var mz = Math.min(14, 276 / Math.max(1, DK.fitw(msg, 10)) * 10); DK.fitx(msg, 160, 175 - mz / 2 - 1, mz, "#a81810", "center", 284, true); } if (!DS.ext) editBtn(); return; }
    if (st) { icon(st, 20, 157, 2.2); DK.fitx(NAME[st], 64, 152, 13, "#c02018", "left", 180, true); DK.wrap(DESC[st], 64, 169, 232, 10.5, INK, 12); DK.fitx(why2 || "もう一度さわるか「つかう」で その場で 使える", 64, 189, 9.5, why2 ? "#b06000" : "#287820", "left", DS.ext ? 236 : 176, true); }
    else { DK.fitx("えらんで，もう一度さわると 使える！", 160, 154, 15, "#c02018", "center", 280, true); DK.fitx(DS.ext ? "コースの中でも その場で 使える" : save.pouch.length ? "コースの中でも その場で 使える" : "宝箱の品物や，上書きした前の変身が ここに入ります", 160, 174, 10.5, INK, "center", 284); if (!DS.ext) DK.fitx("（ゲーム本体の持ち物は読めないので，下画面が覚えている分です）", 20, 191, 8, "#806850", "left", 210); }
    if (!DS.ext) editBtn();
  }
  function editBtn() { DK.btn("edit", 254, 184, 52, 17, "なおす", false, { c: "#8c6a48", c2: "#644628", z: 9.5 }); }
  function editor() {
    board(8, 143, 304, 64, "#fff6d8", "#ffe09c", { k: "ed" }); DK.fitx("なおす：下の品物をタッチ＝ポーチに足す／上の品物をタッチ＝消す", 16, 147, 9, "#a04808", "left", 288, true);
    for (var e = 1; e <= 13; e++) { var ex = 12 + (e - 1) * 22.8; cell(ex, 159, 22.8, 24, e, 1, false, false); DS.hit("add:" + e, ex, 159, 22.8, 24); }
    DK.btn("clear", 14, 186, 100, 18, resetArm > 0 ? "もう一度で空に" : "ポーチを空にする", resetArm > 0, { c: "#c03020", c2: "#801810", z: 9.5 }); DK.btn("edit", 236, 186, 70, 18, "おわる", false, { c: "#38a030", c2: "#1c6c18", z: 10 }); if (resetArm > 0) resetArm--;
  }
  function burst(x, y) { var g = DS.g; clip(9, 147, 302, 56, function () { g.fillStyle = "#ffd838"; g.fillRect(9, 147, 302, 56); g.fillStyle = "#ffb010"; for (var i = 0; i < 18; i++) { var a = i * 0.349 + DS.tick * 0.02; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 200, y + Math.sin(a) * 200); g.lineTo(x + Math.cos(a + 0.175) * 200, y + Math.sin(a + 0.175) * 200); g.fill(); } }); }
  function picture(x, y, w, h) { var g = DS.g; DK.put("pic" + w + "," + h, x - 2, y - 2, w + 8, h + 8, function (g) { g.translate(2, 2); g.fillStyle = "rgba(60,20,0,.38)"; g.fillRect(4, 4, w, h); g.fillStyle = "#201008"; DK.rr(g, -1, -1, w + 2, h + 2, 3); g.fill(); g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#ffe890", "#d89820", "#ffd860"]); DK.rr(g, 0, 0, w, h, 3); g.fill(); g.fillStyle = "#7c4c08"; g.fillRect(3, 3, w - 6, h - 6); }); }
  function closed() {                       // 始まる前：幕が閉まっている
    DK.put("closed", 0, 0, 320, 214, function (g, w, h) { for (var i = 0; i < 20; i++) { g.fillStyle = DK.grad(g, i * 16, 0, i * 16 + 16, 0, ["#780a0e", "#e03428", "#b81a1a", "#780a0e"]); g.fillRect(i * 16, 0, 16.5, h); } g.fillStyle = DK.rad(g, 160, 110, 20, 190, ["rgba(255,230,140,.35)", "rgba(40,0,0,.5)"]); g.fillRect(0, 0, w, h); g.fillStyle = "#ffd048"; g.fillRect(0, h - 12, w, 2.4); for (i = 0; i < 80; i++) g.fillRect(i * 4, h - 10, 2, 7); });
    DK.txt("まもなく 開幕", 160, 52, 26, "#fff4c0", "center", "#5a0408", 6); for (var i = 0; i < 7; i++) DK.artb("m" + i, 46 + i * 38, 150 - Math.abs(Math.sin(DS.tick * 0.12 + i * 0.7)) * 7, 1.33); DK.txt("ゲームを始めると 本体の持ち物が出ます", 160, 168, 11, "#ffe8b0", "center", "#5a0408");
  }
  function here(V, x, y, s) { var g = DS.g, p = DK.pulse(16); g.strokeStyle = "rgba(255,255,255," + (1 - p * 0.6) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9 + p * 5, 0, 6.3); g.stroke(); DK.sticker(face(V, V.msuit), x, y - 4, s, { edge: 1.4, flat: 1, color: "#fff" }); }

  // ---- コースの先読み図（ext） ----
  // ブロックの中身：マスの番号 → 絵（数字＝品物の絵）か字．頭でたたいて出る物を1つずつ確かめた番号だけ
  var INSIDE = { 0x2F: 2, 0x30: 3, 0x31: 9, 0x44: "$", 0x45: "1", 0x46: "♪", 0x60: 2, 0x61: 3, 0x62: 9, 0x68: 2, 0x69: 3, 0x6A: 9, 0x6B: "$", 0x6C: "$", 0x6D: "$", 0x6E: "1", 0x6F: "ツ", 0x70: "P" };
  var POWER = { 0x0B: 1, 0x0C: 1, 0x0D: 1, 0x19: 1, 0x1E: 1 };
  function playerPos(V) { return { x: V.mapy * 256 + V.pxl, y: V.pyh * 256 + V.pyl }; }     // $0075 はコースの中では X の上位
  function mark(x, y, r, c, line) { var g = DS.g; g.fillStyle = line || "#000"; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  // L を画面の (x,y,w,h) に倍率 sc で描く．(cx, cy) がコースの中で左上に来る点
  function blit(V, L, x, y, w, h, sc, cx, cy) {
    var g = DS.g, sw = Math.min(L.w - cx, w / sc), sh = Math.min(L.h - cy, h / sc), blink = (DS.tick >> 2) & 1, p = playerPos(V), k;
    if (sw <= 0 || sh <= 0) return;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.imageSmoothingEnabled = sc < 1; g.drawImage(L.cv, cx, cy, sw, sh, x, y, sw * sc, sh * sc); g.imageSmoothingEnabled = false;
    function inside(px, py) { return px >= cx - 16 && px < cx + w / sc && py >= cy - 16 && py < cy + h / sc; }
    if (save.inside && sc >= 0.25) {
      var cols = L.w >> 4, sz = Math.max(8, 16 * sc);
      for (var r = Math.max(0, cy >> 4); r < L.h >> 4 && r * 16 < cy + h / sc; r++) for (var c = Math.max(0, cx >> 4); c < cols && c * 16 < cx + w / sc; c++) {
        var it = INSIDE[L.old[r * cols + c]]; if (!it) continue;
        var ix = x + (c * 16 + 8 - cx) * sc, iy = y + (r * 16 + 8 - cy) * sc;
        g.fillStyle = "#201008"; DK.rr(g, ix - sz / 2 - 2, iy - sz / 2 - 2, sz + 4, sz + 4, 3); g.fill(); g.fillStyle = typeof it === "number" ? "#fffbe0" : "#ffd848"; DK.rr(g, ix - sz / 2 - 1, iy - sz / 2 - 1, sz + 2, sz + 2, 2); g.fill();
        if (typeof it === "number") DK.artc("i" + it, ix, iy, sz / 16);
        else DS.sys(it === "1" ? "UP" : it, ix, iy - (it === "1" ? 3 : 4), it === "1" ? 6 : 8, it === "1" ? "#00a800" : "k", "center");
      }
    }
    // これから出る敵（コースの敵の並び．画面の近くは実際の位置のほうを描く）
    var o = V.lvobj || [], camx = V.vert ? 0 : p.x;
    for (k = 1; k + 2 < o.length && o[k] !== 0xFF; k += 3) {
      var ox = o[k + 1] * 16 + 8, oy = o[k + 2] * 16 + 8, near = V.vert ? Math.abs(oy - p.y) < 160 : Math.abs(ox - camx) < 200;
      if (o[k] === 0x41) { if (inside(ox, oy)) { var gx = Math.min(x + w - 15, x + (ox - cx) * sc), gy = y + (oy - cy) * sc; DK.rr(g, gx - 15, gy - 6, 30, 12, 3); g.fillStyle = "#201008"; g.fill(); DK.fitx("ゴール", gx, gy - 5, 8.5, blink ? "#ffe060" : "#fff", "center", 28, true); } continue; }
      if (!near && inside(ox, oy) && o[k] < 0xB4) mark(x + (ox - cx) * sc, y + (oy - cy) * sc, sc < 0.4 ? 1.5 : 2.5, "#fca044");
    }
    // いま画面のあたりにいる物（赤＝敵など，緑＝アイテム）
    for (k = 0; k < 8; k++) {
      if (!V.ost[k] || V.ost[k] > 5 || V.oid[k] === 0x41 || V.oid[k] === 6) continue;
      var ex = V.oxh[k] * 256 + V.oxl[k] + 8, ey = V.oyh[k] * 256 + V.oyl[k] + 8;
      if (inside(ex, ey)) mark(x + (ex - cx) * sc, y + (ey - cy) * sc, sc < 0.4 ? 2 : 3, POWER[V.oid[k]] ? "#58d854" : "#f83800", "#fff");
    }
    var mx = x + (p.x + 8 - cx) * sc, my = y + (p.y + 32 - cy) * sc, pu = DK.pulse(14); if (sc < 0.2) { mark(mx, my - 3, 2.5 + pu, blink ? "#f83800" : "#fff", "#201008"); }
    else { g.strokeStyle = "rgba(255,255,255," + (1 - pu * 0.6) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(mx, my - 14 * sc, Math.max(8, 20 * sc) + pu * 4, 0, 6.3); g.stroke(); DK.sticker(face(V, V.suit), mx, my - DK.size(face(V, V.suit))[1] * Math.max(0.5, sc) / 2, Math.max(0.5, sc), { edge: 1.3, flat: 1 }); }
    g.restore();
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(Math.max(a, b), v)); }
  // マリオの少し先が広く見えるように合わせる
  function drawCourseAt(V, L, x, y, w, h, sc) {
    var p = playerPos(V), vw = w / sc, vh = h / sc;
    blit(V, L, x, y, w, h, sc, clamp(L.vert ? (L.w - vw) / 2 : p.x - vw * 0.25, 0, L.w - vw), clamp(p.y + 16 - vh * (L.vert ? 0.7 : 0.6), 0, L.h - vh));
  }
  function drawCourse(V) {
    var y0 = 22, vh = VIEW_H - y0, L = inLevel(V) ? Course.level(V) : null, sc = view ? 1 : 0.5, p = playerPos(V);
    if (!L) { if (!ingame(V)) { closed(); return; } stage(); board(28, 74, 264, 64, "#fffaf0", "#ffe4bc", { k: "nl" }); DK.fitx(onMap(V) ? "コースに入ると，コース全体の地図が出ます" : "ここには地図がありません", W / 2, 98, 14, "#c02018", "center", 240, true); return; }
    DS.rect(0, y0, W, vh, "#201008");
    if (look && --look.n <= 0) look = null;
    if (!L.vert) {
      var sh = 38, mh = vh - sh, vw = W / sc, sw = Math.min(W / L.w, 36 / L.h), stw = L.w * sw;
      var cx = clamp(look ? look.x - vw / 2 : p.x - vw * 0.3, 0, L.w - vw), cy = clamp(p.y + 16 - mh / sc * 0.65, 0, L.h - mh / sc);
      if (look && !view) cy = L.h - mh / sc;
      blit(V, L, 0, y0, W, mh, sc, cx, cy); DS.hit("cview", 0, y0, W, mh);
      DS.rect(0, y0 + mh - 1.5, W, sh + 1.5, "#ffc838"); DS.rect(0, y0 + mh, W, sh, "#4c1410"); blit(V, L, 0, y0 + mh + 2, stw, L.h * sw, sw, 0, 0); DS.hit("cstrip", 0, y0 + mh, W, sh);
      box((cx) * sw, y0 + mh + 2 + cy * sw, Math.min(stw, vw * sw), mh / sc * sw);
      drawCourse.sw = sw;
    } else {
      // たてのコース：左にいまの所，となりにその上（先）を並べ，右端に全体
      var hh = vh / sc, sv = vh / L.h, stx = W - L.w * sv - 2, n = view ? 1 : 2, cy2 = clamp(look ? look.y - hh / 2 : p.y + 16 - hh * 0.6, 0, L.h - hh);
      for (var i = 0; i < n; i++) {
        var top = cy2 - i * hh; if (top <= -hh) break;
        var bx = view ? 4 : 4 + i * (L.w * sc + 8), cut = Math.max(0, -top);
        blit(V, L, bx, y0 + cut * sc, L.w * sc, vh - cut * sc, sc, 0, Math.max(0, top));
        if (!view) { DK.tag(i ? "その上" : "いまの所", bx + 2, y0 + 12, { bg: i ? "#1c64c0" : "#d82c20", z: 9, w: 50 }); }
      }
      blit(V, L, stx, y0, L.w * sv, vh, sv, 0, 0); box(stx, y0 + cy2 * sv, L.w * sv, hh * sv); DS.hit("cview", 0, y0, stx - 6, vh); DS.hit("cstripv", stx - 6, y0, W - stx + 6, vh);
      drawCourse.sv = sv;
    }
    DK.btn("inside", 236, y0 + 13, 78, 20, save.inside ? "なかみ ○" : "なかみ ×", save.inside, { c: "#8c6a48", c2: "#644628", on: "#ffe060", on2: "#f0a020", line: "#201008", z: 11 });
  }
  function box(x, y, w, h) { var g = DS.g; g.fillStyle = "#fff"; g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); }

  // マップの上の物の種類：各ワールドを開いて絵と位置を見比べた番号
  var MOBJ = { 2: ["船", "#a81000"], 3: ["敵", "#f83800"], 4: ["敵", "#f83800"], 5: ["敵", "#f83800"], 6: ["敵", "#f83800"], 7: ["花", "#a81000"], 13: ["船", "#a81000"], 14: ["車", "#a81000"], 15: ["空", "#a81000"], 16: ["舟", "#0058f8"] };
  function mapImg(w) {
    var e = mapImgs[w];
    if (!e) { e = mapImgs[w] = new Image(); e.src = "assets/maps/w" + w + ".png"; }
    return e.complete && e.naturalWidth ? e : null;
  }
  function drawMap(V) {
    var g = DS.g, w = V.world + 1, MW = (window.SMB3_MAPS || {})[w] || 0, im = MW ? mapImg(w) : null, y0 = 22, vh = VIEW_H - 22;
    var live = DS.ext && ingame(V) ? Course.map(V) : null;
    if (live) { im = live.cv; MW = live.w; }
    stage();
    var p = onMap(V) && V.mapy >= 0x10 && V.mapy < 0xC0 && V.mapxhi < 4 ? { w: V.world, hi: V.mapxhi, x: V.mapx, y: V.mapy } : lastMap;
    if (p && p.w !== V.world) p = null;
    var px = p ? p.hi * 256 + p.x : 0, out = p && px >= MW;
    if (!im) { if (!ingame(V) && DS.ext) { closed(); return; } board(28, 74, 264, 64, "#fffaf0", "#ffe4bc", { k: "nl" }); DK.fitx("このワールドの地図はありません", W / 2, 98, 14, "#c02018", "center", 240, true); }
    else {
      // まわりの黒いふち（左右 16，上 28，下 2）は切り落とし，金の額に入れる
      var sc = zoom === 1 ? Math.min(1, 304 / (MW - 32)) : 1, vw = Math.min(MW - 32, 304 / sc), ox = Math.max(16, Math.min(MW - 16 - vw, px + 8 - vw / 2)), oy = 28, fw = vw * sc, fh = 162 * sc, fx = (W - fw) / 2, fy = 32 + (162 - fh) / 2;
      if (out) ox = MW - 16 - vw; var dy = fy - oy * sc; ox -= fx / sc;
      picture(fx - 4, fy - 4, fw + 8, fh + 8); g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
      g.imageSmoothingEnabled = sc < 1; g.drawImage(im, ox + fx / sc, oy, vw, 162, fx, fy, fw, fh); g.imageSmoothingEnabled = false;
      // うろつく敵・船など（ext）：$7EEB から Y，X の下位，X の上位，種類が 14 個ずつ並ぶ
      if (live && V.mobj) for (var q = 0; q < 14; q++) {
        var ty = V.mobj[42 + q]; if (!MOBJ[ty]) continue;
        var qx = (V.mobj[28 + q] * 256 + V.mobj[14 + q] - ox + 8) * sc, qy = dy + (V.mobj[q] + 8) * sc;
        if (qx < -8 || qx > W + 8) continue;
        var qr = Math.max(5, 8 * sc); mark(qx, qy, qr, MOBJ[ty][1], "#fff"); DK.bold(MOBJ[ty][0], qx, qy - qr * 0.68, qr * 1.25, "#fff", "center");
      }
      if (p && !out) {
        here(V, (px - ox + 8) * sc, dy + (p.y + 8) * sc, 0.9);
      }
      g.restore();
    }
    // 上の帯：今いる所の記録
    var info = "";
    if (!ingame(V)) info = "ゲームを始めると現在地が出ます";
    else if (out) info = "この先の地図の絵は まだありません";
    else if (p) { var rr = save.rec[posKey(p)]; info = (inLevel(V) ? "コースの中（入った所を表示）" : "現在地") + (live ? "　このワールドのクリア " + cleared(V) + " か所" : "") + (rr ? "　クリア" + rr.c + "　やられ" + rr.d + (rr.best >= 0 ? "　最高のこり" + rr.best : "") : ""); }
    if (!im) return;
    if (info) { board(5, 199, MW > W ? 236 : 310, 13, "#fffaf0", "#ffe4bc", { k: "in", plain: 1, flat: 1 }); DK.fitx(info, 11, 200.3, 9.5, INK, "left", MW > W ? 224 : 298, true); }
    DS.hit("zoom", 0, y0, W, vh); if (MW > W) DK.btn("zoom", 246, 196, 70, 18, zoom ? "ちかくを見る" : "ぜんたい", false, { c: "#1c64c0", c2: "#103c80", line: "#201008", z: 10 });
  }

  // 本体のクリア済みの印（$7D00〜．1 人 64 バイト，1 ビットが 1 か所）を数える
  function cleared(V) { var n = 0, o = V.pcur ? 64 : 0; for (var i = 0; i < 64; i++) for (var b = V.comp[o + i]; b; b >>= 1) n += b & 1; return n; }
  function drawRecord(V) {
    stage(); var g = DS.g, i; board(8, 34, 304, 74, "#58c848", "#1c8424", { k: "r1" });
    var per = []; for (var w = 0; w < 9; w++) per.push([0, 0]);
    for (var k in save.rec) { var a = +k.split(":")[0], r = save.rec[k]; if (per[a]) { if (r.c > 0) per[a][0]++; per[a][1] += r.d; } }
    for (i = 0; i < 8; i++) {
      var x = 18 + (i % 4) * 72, y = 42 + (i >> 2) * 31, cur = V.world === i && ingame(V); DK.rr(g, x, y, 68, 27, 4); g.fillStyle = "#201008"; g.fill(); DK.rr(g, x + 1.2, y + 1.2, 65.6, 24.6, 3); g.fillStyle = cur ? "#ffe060" : "#fffaf0"; g.fill();
      DK.bold("W" + (i + 1), x + 6, y + 7, 12, "#c02018"); DK.num(per[i][0], x + 37, y + 5, 1.33, per[i][0] ? "#187018" : "#c8b8a0", { al: "right" }); DK.num(per[i][1], x + 63, y + 5, 1.33, per[i][1] ? "#c02018" : "#c8b8a0", { al: "right" }); DK.fitx("クリア", x + 36, y + 17, 6, "#806850", "center", 24); DK.fitx("やられ", x + 57, y + 17, 6, "#806850", "center", 20);
    }
    board(8, 113, 304, 95, "#fffaf0", "#ffe4bc", { k: "r2" });
    [["クリア", save.clears, "#187018"], ["やられた", save.deaths, "#c02018"], [DS.ext ? "使った" : "ポーチから", save.used, "#1c54b8"], ["しまった", save.stocked, "#a05808"]].forEach(function (e, i) { var x = 22 + i * 38; DK.fitx(e[0], x, 117, 8, "#806850", "left", 35); DK.num(e[1], x, 127, 1.5, e[2]); });
    DK.fitx("ゴールのカード", 180, 117, 8, "#806850", "left", 90); for (var c = 0; c < 3; c++) { DK.artc("i" + CARDICON[c + 1], 188 + c * 40, 133, 1); DK.num(Math.min(99, save.cardCount[c]), 198 + c * 40, 128, 1.33, INK); }
    DK.fitx(DS.ext ? "手に入れた物（新しい順）" : "宝箱でもらった物（新しい順）", 20, 145, 8.5, "#806850", "left", 180); var ch = save.chest.slice(-12).reverse(); if (!ch.length) DS.sys("まだありません", 20, 163, 10, "#a89878");
    ch.forEach(function (e, j) { var cx = 18 + j * 23.6; cell(cx, 155, 23.6, 24, e[1], 1, false, false); DK.bold("W" + e[0], cx + 11, 179, 7, "#806850", "center"); });
    if (DS.ext) DK.btn("stock", 18, 188, 196, 17, "上書きした変身を 持ち物にしまう " + (save.stock ? "○" : "×"), save.stock, { c: "#8c6a48", c2: "#644628", on: "#ffe060", on2: "#f0a020", z: 9.5 }); else DS.sys("ポーチは消えません", 20, 191, 9, "#806850");
    DK.btn("reset", 222, 188, 80, 17, resetArm > 0 ? "もう一度で消去" : "記録を消す", resetArm > 0, { c: "#c03020", c2: "#801810", z: 9.5 }); if (resetArm > 0) resetArm--;
  }

  DS.dbg = function () { return { bag: bag, cells: function () { var q = layout(items().length), o = []; for (var i = 0; i < MAXP; i++) { var p = q.at(i); o.push([p[0] + q.w / 2, p[1] + q.h / 2]); } return o; }(), pending: pending, auto: auto, msg: msg, stockQ: stockQ, press: DS.log.filter(function (w) { return typeof w[0] === "string"; }), coins: coins, score: score, cards: save.cards, save: save }; };
  DS.start({
    assets: { font: "assets/font.png", items: "assets/items.png", art: "assets/art.png" },
    font: { rows: DS.tag === "us" ? ["0123456789/×.!?", "ABCDEFGHIJKLMNOP", "QRSTUVWXYZ"] : ["0123456789/×.!?っ", "あいうえおかきくけこさしすせそた", "ちつてとなにぬねのはひふへほまみ", "むめもやゆよらりるれろわん゛゜を"], daku: "after", dakuIdx: 61, handakuIdx: 62 },
    init: function (V) {
      var d = { started: 0, tileset: 0, world: 0, lives: 4, suit: 0, msuit: 0, mapy: 0, mapxhi: 0, mapx: 0, pmeter: 0, t0: 0, t1: 0, t2: 0, dying: 0, star: 0, fly: 0,
                qsuit: 0, kuribo: 0, grow: 0, poof: 0, flash: 0, goal: 0, mstar: 0, mitem: 0, invopen: 0, o6id: 0, o6v: 0, g2: 0, g3: 0, c10: 0, c1: 0, g10: 0, g11: 0 };
      for (var i = 0; i < 5; i++) { d["o" + i + "id"] = 0; d["o" + i + "v"] = 0; }
      for (var j = 0; j < 6; j++) d["sc" + j] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      var pages = DS.ext ? [drawPouch, drawCourse, drawMap, drawRecord] : [drawPouch, drawMap, drawRecord];
      if (tab >= pages.length) tab = 0;
      pages[tab](V); header(V);
      DK.tabs(DS.ext ? TABSX : TABS, tab, { bg: "#241410", on: "#ffe060", on2: "#ffb820", off: "#c02420", off2: "#7c1014", inkOn: "#5a1408", inkOff: "#fff0d8", line: "#201008", z: 12, icons: DS.ext ? ["i1", "i8", "i12", "i9"] : ["i1", "i12", "i9"] });
    },
    tap: function (id, tx, ty) {
      var V = DS.V;
      if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); resetArm = 0; }
      else if (id === "zoom") zoom = 1 - zoom;
      else if (id === "cview") { view = 1 - view; look = null; }
      else if (id === "cstrip") look = { x: tx / drawCourse.sw, n: 75 };
      else if (id === "cstripv") look = { y: (ty - 22) / drawCourse.sv, n: 75 };
      else if (id === "inside") { save.inside = !save.inside; persist(); }
      else if (id === "stock") { save.stock = !save.stock; persist(); }
      else if (id === "edit") { edit = !edit; sel = -1; resetArm = 0; }
      else if (id.indexOf("add:") === 0) addItem(+id.slice(4));
      else if (id === "clear") { if (resetArm > 0) { save.pouch = []; resetArm = 0; persist(); } else resetArm = 45; }
      else if (id === "reset") {
        if (resetArm > 0) { save.rec = {}; save.deaths = save.clears = save.used = save.stocked = 0; save.cardCount = [0, 0, 0]; save.chest = []; resetArm = 0; persist(); }
        else resetArm = 45;
      }
      else if (id.indexOf("p:") === 0) {
        var i = +id.slice(2);
        if (edit) { if (i < save.pouch.length) { save.pouch.splice(i, 1); persist(); } }
        else if (i >= items().length) sel = -1;
        else if (i === sel) use(V, i);
        else { sel = i; msgT = 0; }
      }
      else if (id === "use" && sel >= 0) use(V, sel);
    }
  });
})();
