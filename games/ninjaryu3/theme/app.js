/* 忍者龍剣伝III 黄泉の方船 2画面目 ―― 忍者の巻物
 * 画面の作りは nj.js（1〜3 で同じ）．ここには，この作品の番地の読み方・忍術・物・ボスだけを書く．
 * 忍術の持ち替え：このゲームは忍術の番号（$9F）を書くだけでは画面上部の絵も術の弾も変わらない．
 * そこで，その忍術のアイテムを自機の位置に出現させ，ゲーム自身に「取った」処理をさせる．
 *   アイテムの枠 X（0〜3）について  $03E2+X＝種類，$051A+X＝X 座標，$0592+X＝Y 座標，最後に $04EA+X＝$81（出現）
 */
(function () {
  "use strict";
  // エリア番号（$5F）→ 画面上部のステージ表示（0〜47 を書いて全部読んだ実測）
  var AREA = ["1-1A", "1-1B", "1-1C", "1-2A", "2-1A", "2-2A", "2-2B", "2-2C", "2-2D", "2-3A", "3-1A", "3-2A", "3-2B", "3-2C", "3-2D", "3-3A", "4-1A", "4-2A", "4-2B", "4-2C", "4-3A", "5-1A", "5-1B", "5-1C", "5-2A", "5-2B", "5-2C", "5-2D", "5-2E", "5-3A", "6-1A", "6-1B", "6-1C", "6-2A", "6-2B", "6-3A", "7-1A", "7-2A", "7-2B", "7-2C", "7-2D", "7-3A", "7-3B", "7-3C", "7-3D", "7-4A", "7-5A", "7-6A"];
  var chase = null;
  NINJA({
    key: "ninjaryu3_ds", title: "忍者龍剣伝III", sub: "黄泉の方船", nact: 7, names: AREA, top: 50, lifeItem: 10, good: [5, 8, 9, 10],
    col: { main: "#1a6a5a", dark: "#0c2a2e", paper: "#fff0d0", line: "#8af0c8", sky: ["#0a2a4a", "#1a7a7a", "#c8f0a0"] },
    // 忍術：$9F の値（＝アイテムの種類），名前，1回に使う忍力（実測），絵（物の種類の番号）
    arts: [{ id: 0, name: "風車手裏剣", cost: 10, icon: 0, note: "敵を つらぬいて 戻ってくる" }, { id: 1, name: "火炎の術", cost: 8, icon: 1, note: "ななめ上へ 火の玉" }, { id: 2, name: "火竜の術", cost: 8, icon: 2, note: "ななめ下へ 火の玉" }, { id: 3, name: "真空斬り", cost: 10, icon: 3, note: "上と下へ 刃を とばす" }, { id: 4, name: "火炎車の術", cost: 20, icon: 4, note: "しばらく 体のまわりを 火が回る" }],
    items: ["風車手裏剣", "火炎の術", "火竜の術", "真空斬り", "火炎車の術", "長い剣", "忍力 +10", "忍力\n満タン", "忍力の\n最大 +10", "体力 回復", "1UP", "", ""],
    bosses: [
      { room: 3, spr: "boss3", name: "緑の 怪人", tip: "ゆかを はう 火を 出す．とびこえて 近づき，つづけて 斬る", best: 2 },
      { room: 9, spr: "boss9", name: "とげの 虫", tip: "部屋じゅうを とびまわる．台の 上で 待ち，来た ところを うつ", best: 1 },
      { room: 15, spr: "boss15", name: "紫の 2人組", tip: "丸まって とび，手裏剣を なげる．2人の あいだに 入らない", best: 1 },
      { room: 20, spr: "boss20", name: "岩の 怪物", tip: "とびあがって 火を ふらせる．岩が ころがる あいだに 斬る", best: -1 },
      { room: 29, spr: "boss29", name: "紫の 忍者", tip: "かべを はしり，玉を 落とす．おりて きた ときに 近づく", best: 1 },
      { room: 35, spr: "boss35", name: "暗がりの けもの", tip: "ゆかの 上で まちかまえる．近づきすぎず，1回ずつ 斬る", best: -1, why: "1発ずつ．よくばらない" },
      { room: 45, spr: "boss45", name: "羽の ある 魔人", tip: "空から いなずまを 落とす．真下に いると あぶない", best: 3 },
      { room: 46, spr: "boss46", name: "かべの 魔人", tip: "顔は まんなか．台に のって ねらい，ならんで 来る 弾を とぶ", best: 3 },
      { room: 47, spr: "boss47", name: "巨大な 方船の 竜", tip: "うでと 口から うって くる．からだの 赤い 所へ とびこむ", best: 4 }],
    warn: function () { return ""; }, pauseNote: "忍術に さわると もどった時に 替わる",
    // $80＝動ける．ゲームオーバーの画面は $81 で，残機と残り時間が 0
    playing: function (V) { V.over = V.mode !== 0x80 && V.mode && !V.time && !V.lives && V.hp ? 1 : 0; return V.mode === 0x80; }, isTitle: function (V) { return V.mode === 0; },
    room: function (V) { return V.area; }, cam: function (V) { return { x: V.cxh * 256 + V.cxl, y: V.cyh * 256 + V.cyl }; }, me: function (V) { return { x: V.px, y: V.py }; }, boss: function (V) { return V.bon & 0x80 ? { x: V.bx, y: V.by } : null; },
    busy: function () { return false; },                  // 取る処理はゲーム自身がするので，術の最中でも待たない
    newGame: function (V) { return V.area === 0 && V.sc0 === 0 && V.sc1 === 0 && V.sc2 === 0; },
    // アイテムの枠：使っていない（ビット7 が 0）か，取り終わって残っているだけ（ビット1 が 1）の枠を後ろから探す
    writes: function (i, V) {
      var f = [V.it0, V.it1, V.it2, V.it3];
      for (var x = 3; x >= 0; x--) if (!(f[x] & 0x80) || (f[x] & 2)) {
        chase = { x: x, t: 12, id: this.arts[i].id };
        return [[0x3E2 + x, this.arts[i].id], [0x51A + x, V.px], [0x592 + x, V.py], [0x4EA + x, 0x81]];
      }
      return null;
    },
    // 出したアイテムを取りそこねたら（動いていて離れた），自機の位置へ置き直す．1.2 秒たっても取れなければ消す
    after: function (V) {
      if (!chase || V.pause) return;                       // ポーズ中は ゲームが止まっているので，もどるまで待つ
      var f = [V.it0, V.it1, V.it2, V.it3][chase.x];
      if (V.art === chase.id || chase.t < 10 && ((f & 2) || !(f & 0x80))) { chase = null; return; }      // 書いた直後は まだ前の値が届くので，はじめの3回は枠の印を信じない
      if (--chase.t <= 0) { DS.write(0x4EA + chase.x, 0); chase = null; return; }
      DS.writes([[0x51A + chase.x, V.px], [0x592 + chase.x, V.py]]);
    },
    sword: function (V) { return V.sword; },
    defaults: { mode: 0, pause: 0, area: 0, time: 250, ninpo: 10, ninpomax: 40, hp: 16, bosshp: 16, lives: 2, art: 0, sword: 0, px: 48, py: 160, it0: 0, it1: 0, it2: 0, it3: 0, sc0: 0, sc1: 0, sc2: 0, cxh: 0, cxl: 0, cyh: 0, cyl: 0, bx: 0, by: 0, bon: 0 }
  });
})();
