/* ポップンミュージックGB ディズニーチューンズ：赤い幕の舞台と，橙のれんが */
window.BM = {
  id: "popndis", easy: true, round: 8, ms: 93, fall: 93, crop: [30, 34, 106, 63],
  show: function (k, easy) { return k !== 4 || !easy; },
  isCard: function (at) { var n = 0, k = 0, i; for (i = 0; i < 30; i++) { var p = at(3 + i, 150), q = at(200 + i, 60), t = at(60 + i * 2, 70); if (p[0] > 200 && p[1] > 50 && p[1] < 255 && p[2] < 90) n++; if (q[2] > 100 && q[0] < 60) k++; else if (q[1] > 90 && q[0] < 60) k++; } return n > 15 && k > 25; },
  names: { 0: "D. D. D!", 1: "エレクトリカル・パレード", 2: "わらの中の七面鳥", 3: "みわくのチキルーム", 4: "ミニーの ユー フー！", 5: "ミッキーマウス・マーチ", 6: "メニー メニー スターズ", 7: "トータリー・ミニー", 8: "ウエルカム・トゥー・リオ", 9: "ザ・グレイテスト・バンド", 10: "ジッパ・ディー・ドゥー・ダー", 11: "マウストラップ", 12: "イッツ・ア・スモール・ワールド", 13: "イージー・ホリデイ！" },
  order: [0, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
  col: { ink: "#4a1804", sub: "#98582c", line: "#c05010", pane: "rgba(255,246,216,.96)", field: "#2c1030", head: "#8c0c10", headInk: "#fff0b0", hot: "#f06800", gauge: "#38b848", bar: "#48a0e8", hit: "#ffd820", good: "#108830", bad: "#d81828",
    k: ["#109848", "#1870d8", "#e02020", "#1870d8", "#109848"], n: ["#28b860", "#3890f8", "#f04030", "#3890f8", "#28b860"], lane: ["#143c30", "#182c60", "#581420", "#182c60", "#143c30"], top: "rgba(255,220,120,.15)", topTag: "#ffd870", barline: "#c0a0d0", beat: "#584068", chord: "#fff7", cell: "#3c1c48", cell0: "#c8a088", stripe: "rgba(240,144,32,.18)", missRGB: "240,48,16", j: ["#e05800", "#108830", "#1868c8"] },
  btn: { c: "#f09018", c2: "#d05808", line: "#802800", ink: "#fff8e0", z: 11 }, tabs: { bg: "#50080c", on: "#ffc828", on2: "#f09010", off: "#b02020", off2: "#780c14", inkOn: "#4a1804", inkOff: "#ffe8b0", line: "#40060a", z: 12 },
  back: function (g, w, h) {
    var K = window.DK, i, j; for (i = 0; i < 40; i++) { var x = i * 8; g.fillStyle = K.grad(g, x, 0, x + 8, 0, ["#8c0c10", "#d82420", "#a01014"]); g.fillRect(x, 0, 8.3, h); }
    for (j = 0; j < 8; j++) for (i = -1; i < 11; i++) { g.fillStyle = (i * 3 + j * 5) % 4 === 0 ? "#e84810" : (i + j) % 3 ? "#f89020" : "#f87010"; g.fillRect(i * 32 + (j % 2) * 16, 132 + j * 13, 31, 12); } g.fillStyle = "#ffe098"; for (j = 0; j < 9; j++) g.fillRect(0, 131 + j * 13, w, 1);
    g.fillStyle = "#e8b020"; for (i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 40, 0, 21, 0, Math.PI); g.fill(); } g.fillStyle = "#b81418"; for (i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 40, -2, 19, 0, Math.PI); g.fill(); }
  }
};
