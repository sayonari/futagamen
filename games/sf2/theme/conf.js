/* ストリートファイターII（最初の作品）：番地と見た目．app.js と live.js は ターボと同じ物を使う */
window.SF = {
  key: "sf2", turbo: false, rel: true, title: "ストリートファイターII", n: 8, order: [0, 1, 2, 3, 4, 5, 6, 7],
  base: 0x7E0C00, hp: 0x2B, hpw: [0x2B, 0x35, 0x112], stun: 0x53, stunT: 0x52, diz: 0x89, lim: 30, anim: 0xF7, str: 0xB9, cam: 0x7E19E7, timer: 0x7E1AC8, box: 0x070000, proj: 0x7E1000,
  on: [0x80], full: 0x80, after: 0x40,      // ための様子：たまっている間・残り 0 でたまった・はなした後
  charge: { 1: { b: [0x12, 61] }, 2: { b: [0x12, 61] }, 3: { b: [0x12, 61], d: [0x1B, 61] }, 5: { d: [0x12, 61] } }, stOff: 2,
  look: { ink: "#ffe9b8", gold: "#ffb52a", hot: "#ff5a1e", dim: "#b98a5c", me: "#ffd23c", you: "#ff6a3c", panel: "#2a1208", panel2: "#170904", line: "#a8521c", tabOn: "#ffc53a", tabOn2: "#f0741a", tabOff: "#5a2a12", tabOff2: "#341606", tabInk: "#ffdca0", bar: "#120502",
    sky: ["#200c18", "#5a1c18", "#c2551c", "#e88a30"], floor: ["#b07a4c", "#6a3a20"], seam: "#4a2410" }
};
