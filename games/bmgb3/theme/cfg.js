/* ビートマニアGB ガッチャミックス2：橙の水玉と紺の丸い丘，空色の盤 */
window.BM = {
  id: "bmgb3", shuffle: true, round: 7, mask: [2, 12, 1, 32, 16, 128], crop: [28, 42, 112, 26],
  isCard: function (d, w, h, n) { var k = 0, l = 0; for (var i = 0; i < d.length; i += 4) { if (d[i] > 220 && d[i + 1] > 90 && d[i + 1] < 160 && d[i + 2] < 60) k++; if (d[i] < 40 && d[i + 1] < 60 && d[i + 2] < 90) l++; } return k > w * h * 0.6 && l > 150; },
  names: { "6E7361": "LOVEマシーン", "6C4442": "everybody goes", "6F494E": "HOT LIMIT", "6D7102": "浪漫飛行", "6D49A2": "残酷な天使のテーゼ", "6C60B7": "BE TOGETHER", "6F5E03": "愛の火 3つ オレンジ", "6C738B": "DEPARTURES", "6C4C2D": "ウルトラセブンの歌", "6C5605": "BAD COMMUNICATION", "6D5D2D": "銀河の誓い", "6F4000": "FLY", "6D53A7": "ラムのラブソング", "6C687E": "キューティーハニー", "705BDB": "サザエさん一家", "6D4000": "DREAMS", "704000": "つつみ込むように…", "705231": "DESIRE", "6D67F3": "なぜ…", "6E4EAC": "警部補 古畑任三郎のテーマ" },
  order: ["6E7361", "6C4442", "6F494E", "6D7102", "6D49A2", "6C60B7", "6F5E03", "6C738B", "6C4C2D", "6C5605", "6D5D2D", "6F4000", "6D53A7", "6C687E", "705BDB", "6D4000", "704000", "705231", "6D67F3", "6E4EAC"],
  col: { ink: "#0a2a48", sub: "#3a6888", line: "#003c70", pane: "rgba(255,250,232,.95)", field: "#083058", head: "#003c70", headInk: "#fff4c8", hot: "#ff7800", hot2: "#d84800", gauge: "#30c8e8", bar: "#40a8d8", hit: "#ff3850", good: "#108848", bad: "#e01840",
    wht: "#fffdf4", wht2: "#d8d8d0", blk: "#0878b8", blk2: "#044878", scr: "#d82838", scr2: "#901020", nWht: "#fff8e8", nBlk: "#40d0f8", nScr: "#ff5060", laneW: "#104878", laneB: "#0a3c68", laneS: "#28305c", top: "rgba(255,200,80,.16)", topTag: "#ffd070", barline: "#a8d8f0", beat: "#2c6490", chord: "#fff8", cell: "#0c4070", cell0: "#5c88a8", stripe: "rgba(64,190,240,.20)", missRGB: "232,24,64", j: ["#e05800", "#108848", "#1868c8", "#d01840"] },
  btn: { c: "#ffa010", c2: "#e86c00", line: "#003c70", ink: "#401800", z: 11 }, tabs: { bg: "#003058", on: "#ffb818", on2: "#f08800", off: "#40b8e8", off2: "#1888c0", inkOn: "#401800", inkOff: "#f4fcff", line: "#002848", z: 12 },
  back: function (g, w, h) {
    var K = window.DK, i, j; g.fillStyle = "#ff7c00"; g.fillRect(0, 0, w, h); for (j = 0; j < 12; j++) for (i = -1; i < 28; i++) { g.fillStyle = "#ffd070"; var r = Math.max(0, 5.2 - j * 0.42); g.beginPath(); g.ellipse(i * 12 + (j % 2 ? 6 : 0), j * 8 + 2, r, r * 0.62, 0, 0, 7); g.fill(); }
    g.fillStyle = "#003c70"; g.beginPath(); g.moveTo(0, 190); g.quadraticCurveTo(160, 150, 320, 190); g.lineTo(320, 240); g.lineTo(0, 240); g.fill(); g.strokeStyle = "#30c8e8"; g.lineWidth = 3; for (i = 18; i < 80; i += 14) { g.globalAlpha = 1 - i / 90; g.beginPath(); g.arc(160, 200, i, 0, 7); g.stroke(); } g.globalAlpha = 1;
  }
};
