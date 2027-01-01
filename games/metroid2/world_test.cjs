// world.js を画面なしで動かして確かめる： node games/metroid2/world_test.cjs [残り（16 進）]
//   引数なし：地震のおきる残り数ごとに，行ける画面の数とメトロイドの数（本物の区切り 1，4，8，10，1，2，7，1 と合うはず）．引数あり：その残りで行ける画面を JSON で（states.py が使う）
const fs = require("fs"), path = require("path"), H = path.join(__dirname, "../.."); globalThis.window = globalThis;
(0, eval)(fs.readFileSync(path.join(H, "dist/themes/METROID2_Metroid2DS/assets/data.js"), "utf8")); globalThis.VR = { pic: () => ({ px: [], done() {} }) }; (0, eval)(fs.readFileSync(path.join(__dirname, "theme/world.js"), "utf8"));
const S = { g: [7, 0x6000], t: 0x5280, c: 0x4580, s: 0x69 }, MET = [0xA0, 0xA3, 0xA4, 0xAD, 0xB3, 0xCE], run = (c) => { WD.go(15, 0x76, S, c); WD.step(1e9); return WD.map.list; };
if (process.argv[2]) console.log(JSON.stringify(run(parseInt(process.argv[2], 16)).map((v) => [v.b, v.p, v.s.g[0], v.s.g[1], v.s.t, v.s.c, v.s.s, WD.things(v.b, v.p)])));
else { let last = new Set(); for (const c of [0x47, 0x46, 0x42, 0x34, 0x24, 0x23, 0x21, 0x14, 0x13, 0x12, 0x09]) { const t = Date.now(), L = run(c), now = new Set(); for (const v of L) for (const q of WD.things(v.b, v.p)) if (q[0] >= 0x40 && MET.includes(q[1])) now.add(v.b + ":" + q[0]); const add = [...now].filter((x) => !last.has(x)).length; now.forEach((x) => last.add(x)); console.log("残り " + c.toString(16), "画面", L.length, "置けた", L.filter((v) => v.on).length, "新しく行けるメトロイド", add, Date.now() - t + "ms"); } }
