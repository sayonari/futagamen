/* ポップンミュージックGB アニメーションメロディ：白いフィルムの帯と，色とりどりの升目 */
window.BM = {
  id: "popnani", easy: false, mid: 116, round: 6, ms: 78, fall: 96, crop: null,
  show: function (k, easy) { return k === 4 || k === 5 && !easy; },
  names: { 0: "魔法使いサリー", 1: "ひみつのアッコちゃん", 2: "すきすきソング", 3: "タイガー・マスク", 4: "ゲゲゲの鬼太郎", 5: "カランコロンの歌", 6: "マジンガーZ", 7: "キューティーハニー", 8: "ゲッターロボ！", 9: "魔女っ子メグちゃん", 10: "とんちんかんちん一休さん", 11: "キャプテンハーロック", 12: "銀河鉄道999", 13: "花の子ルンルン", 14: "ワイワイワールド", 15: "キン肉マン Go Fight!", 16: "聖闘士神話～ソルジャー・ドリーム～", 17: "摩訶不思議アドベンチャー！", 18: "CHA-LA HEAD-CHA-LA", 19: "ムーンライト伝説" },
  order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
  col: { ink: "#182048", sub: "#5868a0", line: "#2048b0", pane: "rgba(255,255,255,.96)", field: "#1c1030", head: "#101018", headInk: "#ffd840", hot: "#f05000", gauge: "#48c8e8", bar: "#60b8f0", hit: "#ffd020", good: "#108848", bad: "#e01848",
    k: ["#08985c", "#2070e8", "#e82838", "#2070e8", "#08985c"], n: ["#20c080", "#40a0ff", "#ff4838", "#40a0ff", "#20c080"], lane: ["#103830", "#182860", "#501428", "#182860", "#103830"], top: "rgba(255,170,220,.16)", topTag: "#ffb8e0", barline: "#b0a8e0", beat: "#483c70", chord: "#fff7", cell: "#282050", cell0: "#b8c0e0", stripe: "rgba(120,224,232,.28)", missRGB: "240,24,64", j: ["#e05000", "#108848", "#2068d0"] },
  board: Object.assign({}, BOARD.light, { ink: "#1c2860", num: "#1c2860", ink0: "#1c2860", sub: "#56649c", bg0: "#c8f0ff", bg1: "#ffd8f0", dots: "#ffffff90", cap: "#1c2860", head: "#3c64e8", headInk: "#ffffff", headNext: "#fff0a0", headWarn: "#ffd870", headWin: "#b8ffd0", turn: "#1c2860", tick: "#a0acd0", chip: "#dce6ff", chipInk: "#3c64e8", me: "#ff7c20", me2: "#f04870", c10: "#ffc030", best: "#20b0c8", best2: "#1078b8", goal: "#9858f0", goal2: "#6028c0", dens: "#c4ccf0", past: "#7c98f0", gauge: "#f04890", j: ["#f08000", "#e84098", "#2890e8"] }),
  btn: { c: "#ffb818", c2: "#f08800", line: "#a04800", ink: "#402000", z: 11 }, tabs: { bg: "#3c64e8", on: "#ffffff", inkOn: "#3c50d0", inkOff: "#ffffff" },
  back: function (g, w, h) {
    var i, j, P = ["#ffb0e8", "#80f0f0", "#fff0a8"]; for (j = 0; j < 9; j++) for (i = -1; i < 9; i++) { g.fillStyle = P[(i + j * 2 + 9) % 3]; g.fillRect(i * 44 + (j % 2) * 22, j * 28, 43, 27); if ((i * 5 + j * 3) % 7 === 0) { var x = i * 44 + (j % 2) * 22 + 21, y = j * 28 + 14; g.fillStyle = "#ffffffa0"; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = "#e060a0"; g.fillRect(x - 4, y - 3, 2, 3); g.fillRect(x + 2, y - 3, 2, 3); g.fillRect(x - 3, y + 3, 6, 1.4); } }
    g.fillStyle = "#101018"; g.fillRect(0, 0, w, 24); g.fillRect(0, 196, w, 18); g.fillStyle = "#fff"; for (i = 0; i < 40; i++) g.fillRect(i * 8 + 2, 207, 4, 3);
  }
};
