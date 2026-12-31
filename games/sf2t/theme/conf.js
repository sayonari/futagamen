/* ストリートファイターII ターボ：番地と見た目．app.js と live.js は ../sf2 の物 */
window.SF = {
  key: "sf2t", turbo: true, title: "ストリートファイターII ターボ", n: 12, order: [0, 1, 2, 3, 10, 11, 4, 5, 6, 7, 9, 8],
  base: 0x7E0500, hp: 0x2F, hpw: [0x2F, 0x30, 0x136], stun: 0x8E, stunT: 0x8F, diz: 0xB3, lim: 31, anim: 0xF9, str: 0xE6, cam: 0x7E12E7, timer: 0x7E18F3, box: 0xC40000, proj: 0x7E0900,
  on: [2], full: 4, after: 6,
  charge: { 1: { b: [0x01, 60], d: [0x2C, 60] }, 2: { b: [0x01, 60], d: [0x11, 60] }, 3: { b: [0x01, 60], d: [0x11, 60] }, 5: { d: [0x01, 60] }, 8: { b: [0x01, 60], b2: [0x11, 108], d: [0x21, 60] }, 10: { b: [0x07, 70] }, 11: { b: [0x01, 80], d: [0x11, 60] } }, stOff: 1,
  look: { ink: "#e8f0ff", gold: "#ffe23a", hot: "#ff3f9e", dim: "#8fa6e0", me: "#ffe23a", you: "#ff7ac0", panel: "#10204e", panel2: "#080f2c", line: "#3f6be0", tabOn: "#fff04a", tabOn2: "#ff5aa8", tabOff: "#16307c", tabOff2: "#0b1a4c", tabInk: "#d8e6ff", bar: "#040818",
    sky: ["#060a24", "#10286a", "#1c50b8", "#3a86e0"], floor: ["#b08a30", "#5a4210"], seam: "#3a2c0c" },
  paint: function (g, w, h) {      // 題名の青い帯と桃色の線
    var i; g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#0a1236", "#122a78", "#070c26"]); g.fillRect(0, 0, w, h); for (i = -6; i < 24; i++) { g.globalAlpha = i % 3 ? 0.06 : 0.14; g.fillStyle = i % 3 ? "#6aa0ff" : "#ff4aa8"; g.beginPath(); g.moveTo(i * 20, h); g.lineTo(i * 20 + 90, 0); g.lineTo(i * 20 + 96 + (i % 3 ? 6 : 0), 0); g.lineTo(i * 20 + 6 + (i % 3 ? 6 : 0), h); g.fill(); } g.globalAlpha = 1;
  },
  title2: function (g) {
    var i, R = DK.rnd(6); g.fillStyle = "#04060f"; g.fillRect(0, 0, 320, 214); g.fillStyle = DK.grad(g, 0, 16, 0, 164, ["#1a5cd0", "#2f7ce8"]); g.fillRect(0, 16, 320, 148); for (i = 0; i < 46; i++) { g.globalAlpha = 0.1 + R() * 0.16; g.fillStyle = ["#ff5ac0", "#fff04a", "#0a2a80"][i % 3]; var x = Math.floor(R() * 20) * 16, y = 16 + Math.floor(R() * 9) * 16; g.fillRect(x, y, 16, 16); } g.globalAlpha = 1; g.fillStyle = "#ff4aa8"; g.fillRect(0, 14, 320, 2); g.fillRect(0, 164, 320, 2);
  }
};
