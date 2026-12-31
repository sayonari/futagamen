/* ビートマニアGB2 ガッチャミックス：黒地に青い輪の列と，緑の文字 */
window.BM = {
  id: "bmgb2", shuffle: true, round: 2, mask: [2, 12, 1, 32, 16, 128], crop: [0, 38, 160, 44],
  isCard: function (d, w, h, n) { var k = 0, l = 0; for (var i = 0; i < d.length; i += 4) { if (d[i] > 200 && d[i + 1] > 200) k++; if (d[i] < 20 && d[i + 1] < 20 && d[i + 2] < 20) l++; } return k > 250 && k < 3000 && l > w * h * 0.45 && n < 14; },
  names: { "3E4C1B": "Automatic", "3D487F": "夢みる少女じゃいられない", "3965E6": "Time goes by", "3D648B": "負けないで", "3E622D": "ロビンソン", "3C6DFB": "さすらい", "3E693D": "Over Drive", "3D4000": "BELIEVE", "3D52F7": "夜空ノムコウ", "3948D8": "渚にまつわるエトセトラ", "394000": "Catch You Catch Me", "3C4000": "抱いてHOLD ON ME!", "3D5B40": "宇宙戦艦ヤマト", "384000": "素敵な君", "3E5825": "翔べ！ガンダム", "395AC6": "天使の休息", "3C6690": "RVTK-1", "384A2E": "Miracle Moon", "3E436C": "Hunting For You", "3D6F46": "LUV TO ME (disco mix)" },
  order: ["3E4C1B", "3D487F", "3965E6", "3D648B", "3E622D", "3C6DFB", "3E693D", "3D4000", "3D52F7", "3948D8", "394000", "3C4000", "3D5B40", "384000", "3E5825", "395AC6", "3C6690", "384A2E", "3E436C", "3D6F46"],
  col: { ink: "#f0fcff", sub: "#88b8d0", line: "#1868a0", pane: "rgba(2,10,20,.88)", field: "rgba(0,4,10,.94)", head: "#020a10", headInk: "#d8ffe8", hot: "#a8f030", hot2: "#58b010", gauge: "#20c868", bar: "#1870d8", hit: "#30e870", good: "#80f070", bad: "#ff5878",
    wht: "#f0f8fc", wht2: "#a8bcc8", blk: "#203850", blk2: "#0a1828", scr: "#108048", scr2: "#044024", nWht: "#f4fcff", nBlk: "#2898ff", nScr: "#30e070", laneW: "#0a1a28", laneB: "#06101c", laneS: "#062018", top: "rgba(60,200,255,.10)", topTag: "#70c8f0", barline: "#80c0e8", beat: "#1c3c54", chord: "#fff6", cell: "#0c2034", cell0: "#061018", stripe: "rgba(40,140,255,.12)", missRGB: "255,40,90", j: ["#a8f030", "#48d0ff", "#f0b040", "#ff6080"] },
  btn: { c: "#1058b0", c2: "#062c60", line: "#58b0ff", ink: "#f0fcff", z: 11 }, tabs: { bg: "#00060c", on: "#38d870", on2: "#108840", off: "#0c2c4c", off2: "#061828", inkOn: "#001808", inkOff: "#90d0ff", line: "#185888", z: 12 },
  back: function (g, w, h) {
    var K = window.DK, i, j; g.fillStyle = K.grad(g, 0, 0, w, h, ["#020814", "#04182a", "#02060e"]); g.fillRect(0, 0, w, h);
    for (j = -1; j < 5; j++) for (i = -1; i < 8; i++) { var x = i * 48 + (j % 2 ? 24 : 0), y = j * 60 + 10, a = 0.10 + 0.5 * Math.pow(Math.abs(Math.sin(i * 0.9 + j * 1.7)), 3); g.globalAlpha = a; g.strokeStyle = g.fillStyle = "#0868e8"; g.lineWidth = 5; g.beginPath(); g.arc(x, y + 20, 9, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 18, y, 9, 0, 7); a > 0.42 ? g.fill() : g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(x + 6, y + 13); g.lineTo(x + 12, y + 7); g.stroke(); } g.globalAlpha = 1;
  }
};
