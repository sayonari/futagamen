// ホーム画面用の絵を icon.svg から作る： node web/icons.cjs   （icon.svg を直したときだけ．できた icon-*.png は src/ に置く）
const fs = require("fs"), path = require("path"), T = require("./test/lib.cjs"), S = path.join(__dirname, "src"), svg = fs.readFileSync(path.join(S, "icon.svg"), "utf8").replace("<svg ", '<svg width="100%" height="100%" ');
(async () => {
  const b = await T.pw.chromium.launch({ channel: "chrome" }), p = await b.newPage();      // [名前, 大きさ, 絵の割合, 地の色]．maskable は，丸く切られても欠けない中央 80% に収める．iPhone は透けた所が黒くなるので，地を塗る
  for (const [n, z, k, bg] of [["icon-192", 192, 1, ""], ["icon-512", 512, 1, ""], ["icon-mask-192", 192, .66, "#DDE8E9"], ["icon-mask-512", 512, .66, "#DDE8E9"], ["icon-apple", 180, .8, "#DDE8E9"]]) { await p.setViewportSize({ width: z, height: z }); await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-content:center;background:${bg || "transparent"}"><div style="width:${z * k}px;height:${z * k}px">${svg}</div>`); await p.screenshot({ path: path.join(S, n + ".png"), omitBackground: !bg }); }
  await b.close();
})();
