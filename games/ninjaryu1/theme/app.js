/* 忍者龍剣伝 2画面目 ―― 忍者の巻物
 * 画面の作りは nj.js（1〜3 で同じ）．ここには，この作品の番地の読み方・忍術・物・ボスだけを書く．
 * 忍術の持ち替えは $C9（いまの忍術）に1バイト書くだけ．ゲームがアイテムを取ったときに入れる値と同じ．
 * 忍術の弾が画面に残っている間（$C8≠0）と，火炎車（無敵）の最中は書かない．
 */
(function () {
  "use strict";
  var L = ["1-1", "1-2", "2-1", "2-2", "2-3", "3-1", "3-2", "3-3", "4-1", "4-2", "4-3", "4-4", "5-1", "5-2", "5-3", "5-4", "6-1", "6-2", "6-3", "6-4", "6-5"];
  var N = [1, 1, 4, 3, 1, 1, 1, 1, 3, 1, 4, 1, 1, 4, 7, 1, 1, 5, 4, 2, 1], NAMES = []; N.forEach(function (n, i) { while (n--) NAMES.push(L[i]); });       // 部屋（$6E）→ 場面の名前．ROM の表 $AF2C・$AF6E と同じ
  NINJA({
    key: "ninjaryu1_ds", title: "忍者龍剣伝", nact: 6, names: NAMES, top: 48, lifeItem: 2, good: [2, 3, 7],
    col: { main: "#8a2438", dark: "#2a1230", paper: "#fff0d0", line: "#ffb878", sky: ["#3a1a5a", "#a03a6a", "#ffa060"] },
    // 忍術：$C9 の値，名前，1回に使う忍力，絵（物の種類の番号）
    arts: [{ id: 0x81, name: "手裏剣", cost: 3, icon: 8, note: "まっすぐ 飛ぶ．忍力が 少なくて すむ" }, { id: 0x82, name: "風車手裏剣", cost: 5, icon: 9, note: "敵を つらぬいて 戻ってくる" }, { id: 0x80, name: "火炎の術", cost: 5, icon: 10, note: "ななめ上へ 火の玉を 3つ" }, { id: 0x85, name: "回転斬り", cost: 5, icon: 11, note: "ジャンプ中に B．体当たりで 斬る" }],
    special: { id: 0x84, name: "火炎車", icon: 7 },        // 取ると一定時間むてき．その間は持ち替えない
    items: ["忍力 +5", "忍力 +10", "1UP", "体力 回復", "時間が 止まる", "500点", "1000点", "火炎車", "手裏剣", "風車手裏剣", "火炎の術", "回転斬り"],
    bosses: [
      { room: 1, spr: "boss1", name: "大きな 刃の 男", tip: "歩いて 近づき，大きく ふる．ふり終わりに 斬って，すぐ はなれる", best: 3 },
      { room: 9, spr: "boss9", name: "くさりがまの 男", tip: "かまを 投げて くる．とびこえて ふところに 入り，つづけて 斬る", best: 3 },
      { room: 12, spr: "boss12", name: "かぎづめの 忍者", tip: "大きく とびはねる．下を くぐって，おりて きた ところを うつ", best: 3 },
      { room: 21, spr: "boss21", name: "2ひきの けもの", tip: "かべと 台の 上を とびまわる．よけながら 近い ほうへ とびこむ", best: 3 },
      { room: 34, spr: "boss34", name: "いなずまの 武者", tip: "いなずまから 玉を つくって 投げる．とびこえて 近づき，斬って はなれる", best: -1, why: "1発ずつ．よくばらない" },
      { room: 45, spr: "boss45", name: "仮面の 男と 像", tip: "本人には きかない．うしろの 像の 赤い 玉を ねらう", best: 2, why: "火の玉が ななめ上の 玉に とどく" },
      { room: 46, spr: "boss46", name: "空とぶ 魔王", tip: "上を 左右に 動き，火の玉を 2つ 落とす．玉の あいだに 立つ", best: 2 },
      { room: 47, spr: "boss47", name: "よみがえった 魔神", tip: "口から たくさんの 弾が 出る．頭の 近くへ とびこんで 斬る", best: 3 }],
    // この場面でやられると戻される場所の注意
    warn: function (V) { return V.level >= 19 ? "ここで やられると 6-1 まで 戻される" : ""; },
    // ゲームオーバーの画面でも $10 は 1 のまま．そのときは残り時間が 255 になっている
    playing: function (V) { V.over = V.mode === 1 && V.time === 255 ? 1 : 0; return V.mode === 1 && !V.over; }, isTitle: function (V) { return V.mode === 0; },        // 0＝タイトルなど．やられたあとの再開では通らない
    room: function (V) { return V.room; }, cam: function (V) { return { x: V.camh * 256 + V.caml, y: 0 }; }, me: function (V) { return { x: V.px, y: V.py }; },
    boss: function (V) { var i; if (!V.fty) return null; for (i = 7; i >= 0; i--) if (V.fon >> i & 1 && V.fty[i] >= 0x17) return { x: V.fx[i], y: V.fy[i] }; return null; },
    busy: function (V) { return V.busy !== 0; },           // 忍術の弾が画面に残っている
    newGame: function (V) { return V.level === 0 && V.sc0 === 0 && V.sc1 === 0 && V.art === 0; },
    writes: function (i) { return [[0xC9, this.arts[i].id]]; },
    defaults: { mode: 0, pause: 0, level: 0, room: 0, time: 150, ninpo: 0, hp: 16, bosshp: 16, lives: 2, busy: 0, art: 0, sc0: 0, sc1: 0, caml: 0, camh: 0, px: 40, py: 208, fon: 0 }
  });
})();
