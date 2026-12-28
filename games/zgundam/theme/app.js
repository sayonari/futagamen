/* $7E はエネルギー本体，$7D は差分描画用の控え．読むだけ． */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), last = null, history = [], reset = false;
  var record = DS.load("zgundam_ds", { best: 0, low: 80 });
  function energy(v) { return v.energy < 128 ? Math.min(80, v.energy + 1) : 0; }
  function score(v) {
    if (!DS.ext || !Array.isArray(v.scoreDigits) || v.scoreDigits.length !== 8 || v.scoreDigits.some(function (n) { return n > 9; })) return null;
    return v.scoreDigits.reduce(function (a, n) { return a * 10 + n; }, 0) * 10;
  }
  function playing(v) {
    // 拡張環境では実際のHUD見出しのタイル配置を照合．旧環境は従来のRAMだけで表示．
    return v.energy !== undefined && (!DS.ext || Array.isArray(v.hud) && v.hud[0x23] === 69 && v.hud[0x24] === 50 && v.hud[0x25] === 47);
  }
  function update(v) {
    if (!playing(v)) { last = null; return; }
    var e = energy(v), s = score(v);
    history.push(e); if (history.length > 150) history.shift();
    if (s !== null && s > record.best) { record.best = s; DS.save("zgundam_ds", record); }
    if (e > 0 && e < record.low) { record.low = e; DS.save("zgundam_ds", record); }
    last = e;
  }
  DS.start({ update: update, draw: function (g, v) {
    DS.rect(0, 0, 320, 240, "#050b13");
    DS.sys("Z GUNDAM", 12, 10, 13, "c");
    if (!playing(v)) { DS.sys("ゲーム開始を待っています", 160, 98, 13, "w", "center"); DS.tabs(["じょうたい", "きろく"], tab); return; }
    DS.sys("ステージ " + (v.stage + 1), 308, 12, 10, "w", "right");
    if (!tab) {
      var e = energy(v), col = e <= 16 ? "r" : e <= 32 ? "y" : "c";
      DS.sys(e ? "エネルギー" : "GAME OVER", 14, 42, 13, col);
      DS.sys(String(e), 302, 37, 30, col, "right");
      for (var i = 0; i < 10; i++) DS.bar(14 + i * 29, 80, 25, 23, Math.max(0, Math.min(8, e - i * 8)), 8, col);
      DS.sys("最大80 ／ 上画面は10目盛り", 14, 114, 10, "g");
      DS.frame(10, 137, 145, 62, "#31435d", "#0b1625");
      DS.sys("POWER", 20, 146, 10, "c");
      DS.sys("左 " + (v.power1 ? "あり" : "なし") + "   右 " + (v.power2 ? "あり" : "なし"), 20, 170, 11, "w");
      DS.frame(163, 137, 147, 62, "#31435d", "#0b1625");
      DS.sys("得点", 173, 146, 10, "c");
      DS.sys(score(v) === null ? "自前アプリで表示" : String(score(v)), 300, 170, score(v) === null ? 10 : 18, "w", "right");
    } else {
      DS.sys("最近のエネルギー", 14, 40, 12, "c");
      DS.rect(14, 64, 292, 86, "#0b1625");
      history.forEach(function (e, i) { DS.rect(16 + i * 1.92, 146 - e, 2, e, e <= 16 ? "r" : "c"); });
      DS.sys("最高得点 " + record.best, 14, 165, 13, "w");
      DS.sys("最低エネルギー（0を除く） " + record.low, 14, 188, 10, "g");
      DS.button("reset", 244, 161, 64, 22, reset ? "もう一度" : "消去", reset);
    }
    DS.tabs(["じょうたい", "きろく"], tab);
  }, tap: function (id) {
    if (!id) return;
    if (id.indexOf("tab:") === 0) { tab = +id.slice(4); reset = false; }
    if (id === "reset") { if (reset) { record = {best:0,low:80}; DS.save("zgundam_ds",record);history=[];reset=false; } else reset=true; }
  }});
})();
