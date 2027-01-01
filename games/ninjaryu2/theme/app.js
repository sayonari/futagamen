/* 忍者龍剣伝II 暗黒の邪神剣 2画面目 ―― 忍者の巻物
 * 画面の作りは nj.js（1〜3 で同じ）．ここには，この作品の番地の読み方・忍術・物・ボスだけを書く．
 * 忍術の持ち替え：このゲームは忍術の番号（$7D）を書くだけでは画面上部の絵も術の弾の絵も変わらない．
 * ゲームがアイテムを取ったときにする書きかえ（バンク4 $98EB〜$9921）と同じ結果になる 25 バイトを書く（表は build.py が ROM から作る → window.NINJA_DATA）．
 */
(function () {
  "use strict";
  var DATA = window.NINJA_DATA || { artWrites: [[], [], [], [], []] };
  // エリア番号（$7E）→ 場面の名前（0〜47 の全部に入って，上の画面の表示を読んだ）
  var NAMES = []; [["1-1", 3], ["1-2", 1], ["2-1", 1], ["2-2", 3], ["2-3", 1], ["3-1", 1], ["3-2", 5], ["3-3", 1], ["4-1", 3], ["4-2", 3], ["4-3", 1], ["5-1", 3], ["5-2", 3], ["5-3", 1], ["6-1", 3], ["6-2", 1], ["6-3", 1], ["7-1", 5], ["7-2", 5], ["7-3", 1], ["7-4", 1], ["7-5", 1]].forEach(function (q) { while (q[1]--) NAMES.push(q[0]); });
  NINJA({
    key: "ninjaryu2_ds", title: "忍者龍剣伝II", sub: "暗黒の邪神剣", nact: 7, names: NAMES, top: 48, lifeItem: 9, good: [7, 8, 9, 10],
    col: { main: "#2a4a9a", dark: "#141a42", paper: "#fff0d0", line: "#9ac8ff", sky: ["#101a5a", "#3a4ab0", "#a0b8ff"] },
    // 忍術：$7D の値，名前，1回に使う忍力（実測），絵（物の種類の番号）
    arts: [{ id: 0, name: "手裏剣", cost: 5, icon: 0, note: "まっすぐ 飛ぶ" }, { id: 1, name: "風車手裏剣", cost: 10, icon: 1, note: "敵を つらぬいて 戻ってくる" }, { id: 2, name: "火炎の術", cost: 8, icon: 2, note: "ななめ上へ 火の玉" }, { id: 3, name: "火竜の術", cost: 8, icon: 3, note: "ななめ下へ 火の玉" }, { id: 4, name: "火炎車の術", cost: 15, icon: 4, note: "しばらく 体のまわりを 火が回る" }],
    items: ["手裏剣", "風車手裏剣", "火炎の術", "火竜の術", "火炎車の術", "忍力 +10", "忍力\n満タン", "忍力の\n最大 +10", "体力 回復", "1UP", "分身", "1000点", "2000点"],
    bosses: [
      { room: 3, spr: "boss3", name: "緑の けもの男", tip: "かべから かべへ つっこんで くる．とびこえて うしろから 斬る", best: -1 },
      { room: 8, spr: "boss8", name: "足場の 上の 男", tip: "クモを 落として くる．クモを さけ，足場の 下から 火で ねらう", best: 2, why: "ななめ上の 足場まで とどく" },
      { room: 15, spr: "boss15", name: "空とぶ よろい", tip: "高い 所を 左右に とぶ．台に のり，近くへ 来たら うつ", best: 2, why: "剣は なかなか とどかない" },
      { room: 22, spr: "boss22", name: "上の 大きな 口", tip: "きばを つぎつぎ 出す．足場を わたり，口の 近くで うつ", best: 2, why: "口は 高い 所に ある" },
      { room: 29, spr: "boss29", name: "剣を もつ 魔王", tip: "光の玉を 輪に して とばす．玉の すきまで とび，体を うつ", best: 2 },
      { room: 34, spr: "boss34", name: "2ひきの けもの", tip: "とびはねる 2ひきと 玉．まとめて つらぬく 術が よく あたる", best: 1 },
      { room: 45, spr: "boss45", name: "よみがえった 魔王", tip: "画面を ななめに とびまわる．かべに つかまって やりすごす", best: 4 },
      { room: 46, spr: "boss46", name: "かべの 顔", tip: "天井から しずくが 落ち，口から 玉が 出る．しずくの あいだに 立つ", best: 2 },
      { room: 47, spr: "boss47", name: "顔と まるい 心臓", tip: "まず 顔，つぎに まるい 心臓．弾は 近づくほど すくない", best: 2 }],
    warn: function (V) { return V.area >= 45 ? "ここで やられると 7-2 の はじめまで 戻される" : ""; },
    // ゲームオーバーの画面では残機が 255 になっている
    playing: function (V) { V.over = V.lives === 255 ? 1 : 0; return V.mode === 0 && V.title !== 3 && !V.over; }, isTitle: function (V) { return V.title === 3; },
    room: function (V) { return V.area; }, cam: function (V) { return { x: V.camh * 256 + V.caml, y: 0 }; }, me: function (V) { return { x: V.px, y: V.py }; }, boss: function (V) { return V.by < 0xF0 ? { x: V.bx, y: V.by } : null; },
    extra: function (V) { return (V.slots >> 1 & 1) + (V.slots >> 2 & 1); },          // 分身の数：物体の枠1・2 が使用中かどうか（$48 のビット1・2）
    busy: function (V) { return (V.busy & 7) !== 0; },      // 忍術の弾が出ている（$49 の下3ビット）
    newGame: function (V) { return V.area === 0 && V.sc0 === 0 && V.sc1 === 0 && V.sc2 === 0; },
    writes: function (i) { return DATA.artWrites[i]; },
    defaults: { mode: 0x1A, title: 3, pause: 0, area: 0, time: 250, ninpo: 10, ninpomax: 40, hp: 16, bosshp: 16, lives: 2, slots: 0, busy: 0, art: 0, sc0: 0, sc1: 0, sc2: 0, caml: 0, camh: 0, px: 48, py: 184, bx: 0, by: 255 }
  });
})();
