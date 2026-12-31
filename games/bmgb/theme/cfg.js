/* ビートマニアGB（1作め）：赤いクラブの照明と，レコード */
window.BM = {
  id: "bmgb", shuffle: false, round: 3, mask: [2, 12, 1, 32, 16, 128], crop: [0, 48, 160, 40],
  isCard: function (d, w, h, n) { var k = 0, l = 0; for (var i = 0; i < d.length; i += 4) { if (d[i] > 220 && d[i + 1] > 220) k++; if (d[i] < 20 && d[i + 1] < 20 && d[i + 2] < 20) l++; } return k > 250 && k < 2500 && l > w * h * 0.55; },
  names: { "364DBF": "2 gorgeous 4 U", "36659F": "Cow Boy Star", "3759A7": "The Nutcracker Suite", "375179": "Amadeus Mania", "374694": "Feel the Beat!", "367099": "Theme of RAKUGAKIDS", "366A6E": "Kiiroi Kabin", "3764E3": "It's your funky life!", "366063": "OVERDOSER (driving dub mix)", "36566B": "Salamander Beat Crush mix", "364000": "Papayapa Bossa", "365C2C": "Believe again", "36526F": "OVERDOSER (romo mix)", "3645EA": "CAT SONG ～Theme of UPA" },
  order: ["364DBF", "3645EA", "36526F", "365C2C", "364000", "36566B", "366063", "3764E3", "366A6E", "367099", "374694", "375179", "3759A7", "36659F"],
  col: { ink: "#fff4f0", sub: "#e0a0ac", line: "#a02848", pane: "rgba(24,6,14,.86)", field: "rgba(8,2,6,.92)", head: "#16040a", headInk: "#ffe8d8", hot: "#ffc838", hot2: "#e88818", gauge: "#58d868", bar: "#c03860", hit: "#ff3850", good: "#70e878", bad: "#ff5060",
    wht: "#f4f0f0", wht2: "#b8b0b4", blk: "#38303c", blk2: "#181018", scr: "#a82040", scr2: "#58102a", nWht: "#f8f4f0", nBlk: "#38c0f8", nScr: "#ff4050", laneW: "#24121a", laneB: "#1a0d1c", laneS: "#300c18", top: "rgba(255,120,140,.10)", topTag: "#ff90b0", barline: "#d8a0ac", beat: "#5c2c3c", chord: "#fff6", cell: "#2a1019", cell0: "#180a10", stripe: "rgba(255,80,120,.10)", missRGB: "255,40,60", j: ["#ffd850", "#70e878", "#60b8ff", "#ff6070"] },
  btn: { c: "#b02848", c2: "#64102a", line: "#ffb0c0", ink: "#fff4f0", z: 11 }, tabs: { bg: "#100308", on: "#ff4868", on2: "#c01838", off: "#481424", off2: "#280a14", inkOn: "#fff", inkOff: "#f0a8b8", line: "#802040", z: 12 },
  back: function (g, w, h) {
    var K = window.DK, R = K.rnd(7), i; g.fillStyle = K.grad(g, 0, 0, 0, h, ["#30081a", "#14040c", "#080206"]); g.fillRect(0, 0, w, h);
    [[40, 0, "255,60,100"], [160, 0, "255,150,60"], [280, 0, "255,40,120"]].forEach(function (s, k) { for (i = 0; i < 2; i++) { var x = s[0] + (i ? 90 : -90) + R() * 30; g.fillStyle = "rgba(" + s[2] + ",.09)"; g.beginPath(); g.moveTo(s[0], -4); g.lineTo(x - 32, h); g.lineTo(x + 32, h); g.fill(); } g.fillStyle = K.rad(g, s[0], 0, 0, 40, ["rgba(" + s[2] + ",.7)", "rgba(" + s[2] + ",0)"]); g.fillRect(s[0] - 40, 0, 80, 40); });
    [[-8, 176, 70], [328, 176, 70]].forEach(function (s) { for (i = s[2]; i > 4; i -= 3) { g.strokeStyle = i % 2 ? "#26101a" : "#381828"; g.lineWidth = 1.6; g.beginPath(); g.arc(s[0], s[1], i, 0, 7); g.stroke(); } });
  }
};
