/* スーパーマリオUSA 2画面目
 *  じょうたい … 今のキャラクターと4人の特徴，ライフ，残り人数，さくらんぼ（スターまであと何個），コイン，持っているかどうか
 *  きろく     … コースごとのクリア記録（どのキャラクターでクリアしたか），やられた回数
 * 拡張環境では能力・色の控え・PPU・CHRバンクを同時に切り替える．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VIEW_H = H - DS.TAB_H;
  var TABS = ["じょうたい", "きろく"], tab = +(DS.q.get("tab") || 0), resetArm = 0;
  // 並びは $008F の番号順
  var NAME = ["マリオ", "ピーチ", "キノピオ", "ルイージ"], COL = ["#f83800", "#f878f8", "#3cbcfc", "#58d854"], ORDER = [0, 3, 2, 1];
  // 特徴は自分の言葉で（5 段階の目安：ジャンプ／はやさ／ひきぬく力）
  var STAT = [[4, 4, 4], [3, 2, 2], [2, 5, 5], [5, 3, 3]];
  var NOTE = ["くせがなく使いやすい", "A を押し続けると しばらく宙に浮ける", "足が速く，引きぬくのも持って走るのも速い", "いちばん高く跳ぶ．ふわっと落ちる"];
  var save = DS.load("smbusa_ds", null) || {};
  var def = { clear: {}, deaths: {}, total: 0, byChar: [0, 0, 0, 0] };
  for (var k0 in def) if (!(k0 in save)) save[k0] = def[k0];
  var prev = null, msg = "", msgT = 0;

  function persist() { DS.save("smbusa_ds", save); }
  function wl(l) { var w = Math.min(6, (l / 3) | 0); return (w + 1) + "-" + (l - w * 3 + 1); }
  function hearts(V) { return V.life === 0 ? 0 : (V.life >> 4) + 1; }

  function switchTo(c) {
    var V = DS.V, data = window.USA_SWITCH;
    if (!DS.ext || !data) return;
    if (c === V.chr) return;
    if (V.chr < 0 || V.chr > 3 || !data[V.chr]) return;
    if (!DS.connected || V.started !== 1 || V.render !== 192 || V.state !== 0 || !V.life ||
        V.lock || V.hurt || V.exit || V.door || V.subspace || V.star || (V.small !== 0 && V.small !== 1) ||
        V.charbank !== data[V.chr].banks[V.small]) {
      msg = "交代は通常の操作中にできます"; msgT = 40; return;
    }
    var d = data[c], writes = [[0x8F, c], [0x6F9, d.banks[V.small]]];
    d.stats.forEach(function (v, i) { writes.push([0x546 + i, v]); });
    d.palette.forEach(function (v, i) { writes.push([0x637 + i, v], [DS.ppu(0x3F10 + i), v]); });
    DS.writes(writes); DS.buzz(20);
    msg = NAME[c] + " に交代"; msgT = 40;
  }

  function update(V, first) {
    if (first) prev = null;
    if (msgT > 0) msgT--;
    if (prev) {
      // やられた：状態が 7 になった瞬間
      if (V.state === 7 && prev.state !== 7) { save.deaths[V.level] = (save.deaths[V.level] || 0) + 1; save.total++; save.byChar[V.chr & 3]++; persist(); }
      // クリア：コース番号が 1 つ進んだ（ワープで飛んだときは数えない）
      if (!DS.ext && V.level === prev.level + 1 && V.level < 20) {
        var c = save.clear[prev.level] || (save.clear[prev.level] = [0, 0, 0, 0]); c[prev.chr & 3]++; persist();
        msg = wl(prev.level) + " を " + NAME[prev.chr & 3] + " でクリア！"; msgT = 60;
      }
    }
    // ゲーム自身が $E7A7 で増やすキャラ別クリア数．巻き戻し・新規開始では加算しない．
    if (DS.ext && prev && prev.clears && V.clears) {
      V.clears.forEach(function (n, c) {
        if (n === prev.clears[c] + 1 && prev.level >= 0 && prev.level < 20) {
          var rec = save.clear[prev.level] || (save.clear[prev.level] = [0, 0, 0, 0]);
          rec[c]++; persist(); msg = wl(prev.level) + " をクリア"; msgT = 60;
        }
      });
    }
    prev = { state: V.state, level: V.level, chr: V.chr, clears: V.clears && V.clears.slice() };
  }

  function sprite(c, x, y, s) { DS.g.drawImage(DS.img.chars, c * 16, 0, 16, 32, x, y, 16 * s, 32 * s); }
  function heart(x, y, on) {
    var g = DS.g; g.fillStyle = "#fff"; g.fillRect(x + 1, y, 6, 12); g.fillRect(x, y + 2, 8, 8);
    g.fillStyle = on ? "#f83800" : "#000"; g.fillRect(x + 2, y + 1, 4, 10); g.fillRect(x + 1, y + 3, 6, 6);
  }
  function header(V) {
    DS.rect(0, 0, W, 22, "#000");
    DS.sys("WORLD " + wl(V.level), 6, 5, 11, "w");
    DS.sys("のこり " + V.lives, 110, 5, 11, "w");
    DS.sys(NAME[V.chr & 3], 314, 5, 11, COL[V.chr & 3], "right");
  }
  function drawStatus(V) {
    var g = DS.g, c = V.chr & 3;
    DS.rect(0, 22, W, VIEW_H - 22, "#000");
    // 今のキャラクター
    DS.frame(4, 24, 92, 124, COL[c]);
    sprite(c, 26, 30, 3);
    for (var i = 0; i < V.maxl + 2; i++) heart(12 + i * 12, 130, i < hearts(V));
    if (V.hold) DS.sys("持っている", 92, 131, 9, "y", "right");
    // 4人の特徴
    for (var n = 0; n < 4; n++) {
      var ch = ORDER[n], x = 100, y = 24 + n * 31, on = ch === c;
      DS.frame(x, y, 216, 31, on ? COL[ch] : "d", on ? "#101828" : "#000");
      sprite(ch, x + 5, y + 3, 0.78);
      if (DS.ext) DS.hit("char:" + ch, x, y, 216, 31);
      DS.sys(NAME[ch], x + 22, y + 4, 10, on ? "y" : "w");
      var lab = ["跳", "速", "力"];
      for (var s = 0; s < 3; s++) {
        var bx = x + 70 + s * 48; DS.sys(lab[s], bx, y + 4, 9, "g");
        for (var b = 0; b < 5; b++) { g.fillStyle = b < STAT[ch][s] ? COL[ch] : "#303030"; g.fillRect(bx + 11 + b * 6, y + 6, 5, 6); }
      }
      DS.sys(NOTE[ch], x + 22, y + 17, 9, on ? "w" : "g");
    }
    // さくらんぼ・コイン
    DS.frame(4, 150, 312, 62, "w");
    if (msgT > 0) { DS.sys(msg, 12, 156, 12, "y"); }
    else {
      DS.sys("さくらんぼ", 12, 156, 10, "r");
      var k = V.cherry % 5;
      for (var q = 0; q < 5; q++) { g.fillStyle = "#fff"; g.fillRect(74 + q * 14, 156, 11, 11); g.fillStyle = q < k ? "#f83800" : "#000"; g.fillRect(75 + q * 14, 157, 9, 9); }
      DS.sys("スターまで あと " + (5 - k) + " こ", 150, 156, 10, "w"); DS.sys("（" + V.cherry + " こ）", 260, 156, 10, "g");
    }
    DS.sys("コイン", 12, 175, 10, "y"); DS.sys(String(V.coin), 50, 174, 12, "w");
    DS.sys(V.coin ? "コースの終わりに ボーナスチャンスが " + V.coin + " 回できる" : "裏の世界の草から出る（ボーナスチャンス用）", 70, 175, 10, "g");
    DS.sys(DS.ext ? "右のキャラクターをタッチして交代" : "やられた回数 " + save.total + "　このコース " + (save.deaths[V.level] || 0), 12, 193, 10, "w");
  }
  function drawRecord(V) {
    DS.rect(0, 22, W, VIEW_H - 22, "#000");
    DS.frame(4, 24, 312, 150, "w");
    DS.sys("クリアしたキャラクター（色つき）／ やられた回数（赤）", 12, 28, 10, "y");
    for (var l = 0; l < 20; l++) {
      var w = Math.min(6, (l / 3) | 0), s = l - w * 3, x = 10 + s * 102, y = 44 + w * 18, cur = V.level === l, c = save.clear[l] || [0, 0, 0, 0];
      DS.sys(wl(l), x, y, 10, cur ? "y" : "g");
      for (var n = 0; n < 4; n++) { var ch = ORDER[n]; DS.g.fillStyle = c[ch] ? COL[ch] : "#282828"; DS.g.fillRect(x + 26 + n * 11, y + 1, 9, 9); }
      if (save.deaths[l]) DS.sys(String(save.deaths[l]), x + 74, y, 10, "r");
    }
    DS.frame(4, 176, 312, 36, "w");
    for (var i = 0; i < 4; i++) { var cc = ORDER[i]; DS.g.fillStyle = COL[cc]; DS.g.fillRect(12 + i * 52, 182, 9, 9); DS.sys(NAME[cc], 24 + i * 52, 181, 9, "w"); }
    DS.sys("やられた回数 " + ORDER.map(function (cc) { return NAME[cc] + " " + save.byChar[cc]; }).join("　"), 12, 196, 9, "g");
    DS.button("reset", 236, 179, 74, 16, "", resetArm > 0, "r"); DS.sys(resetArm > 0 ? "もう一度で消去" : "記録を消す", 273, 182, 9, resetArm > 0 ? "y" : "r", "center");
    if (resetArm > 0) resetArm--;
  }

  DS.start({
    assets: { chars: "assets/chars.png" },
    font: { rows: [], daku: "none" },
    init: function (V) {
      var d = { chr: 0, life: 0x1F, maxl: 0, lives: 3, cherry: 0, coin: 0, level: 0, area: 0, world: 0, hold: 0, state: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) { [drawStatus, drawRecord][tab](V); header(V); DS.tabs(TABS, tab); },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); resetArm = 0; }
      else if (id.indexOf("char:") === 0) switchTo(+id.slice(5));
      else if (id === "reset") { if (resetArm > 0) { save.clear = {}; save.deaths = {}; save.total = 0; save.byChar = [0, 0, 0, 0]; resetArm = 0; persist(); } else resetArm = 45; }
    }
  });
})();
