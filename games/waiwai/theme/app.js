/* コナミ ワイワイワールド 2画面目
 *  ナカマ   … 仲間 8 人の顔・体力を並べて表示．タッチでそのキャラに交代（助けた仲間で，生きている者だけ）
 *             「いちばん元気」「ひとつ前」のボタン，今のキャラの武器と特徴
 *  ステージ … 6 つのステージと，そこで助けられる仲間，鍵・弾・ビッグバイパー・ツインビー
 *  キロク   … キャラごとの使った時間・受けたダメージ・やられた回数
 *
 * 交代の仕組み（くわしくは NOTES.md）
 *  ゲームの「上＋A」は，$07C8（選んだキャラ）を次の仲間に進めてから $0066（交代の合図）を 1 にする．
 *  次のコマで本体の処理（$E568→$E58F）が $07C8 を $07CA（今のキャラ）へ写し，絵・色・武器を入れ替えて合図を 0 に戻す．
 *  下画面は $07C8 に行き先を書き，最後に $0066＝1 を書く．入れ替えそのものはゲーム自身が行う．
 */
(function () {
  "use strict";
  var W = 320, H = 240, PLAY = 0x0A, HPMAX = 14;
  var TABS = ["ナカマ", "ステージ", "キロク"], tab = +(DS.q.get("tab") || 0);
  // 仲間（$07D0〜 の並び順）．w＝ふつうの攻撃，s＝弾を使う武器，d＝特徴
  var CH = [
    { n: "コナミマン", w: "パンチ", s: "ビームガン", d: "マントを手に入れると空を飛べる．" },
    { n: "コナミレディ", w: "キック", s: "レーザーガン", d: "マントを手に入れると空を飛べる．" },
    { n: "ゴエモン", w: "キセル", s: "小判", d: "宝箱を開けられる．" },
    { n: "シモン", w: "ムチ（遠くまで届く）", s: "十字架（戻ってくる）", d: "離れた敵を安全にたたける．" },
    { n: "フウマ", w: "剣（威力が高い）", s: "手裏剣", d: "接近戦に強い．" },
    { n: "マイキー", w: "キック", s: "パチンコ", d: "体が小さく，せまい通路に入れる．" },
    { n: "モアイ", w: "頭突き", s: "イオンリング", d: "頭突きで岩のブロックを壊せる．" },
    { n: "コング", w: "パンチ", s: "岩投げ", d: "ジャンプが高い．" }
  ];
  // ステージ（$0036 の値＝選択画面の左上から）．who＝そこで助けられる仲間
  var ST = [
    { n: "海", who: 5 }, { n: "江戸", who: 2 }, { n: "地獄", who: 4 },
    { n: "城", who: 3 }, { n: "都市", who: 7 }, { n: "島", who: 6 }
  ];
  var save = DS.load("waiwai_ds", { use: [0, 0, 0, 0, 0, 0, 0, 0], dmg: [0, 0, 0, 0, 0, 0, 0, 0], down: [0, 0, 0, 0, 0, 0, 0, 0], sw: 0, last: -1 });
  var prev = null, msg = "", msgT = 0, pend = null, dirty = 0, flashT = 0, mism = 0;

  function persist() { DS.save("waiwai_ds", save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function hp(V, i) { return V["hp" + i] | 0; }
  function got(V, i) { return ((V.got >> i) & 1) === 1; }
  function started(V) { return V.got !== 0; }
  function inStage(V) { return V.mode === PLAY && V.base === 0; }
  function bullets(V) { return V.bl | (V.bh << 8); }
  function alive(V, i) { return got(V, i) && hp(V, i) > 0; }

  // ---- 交代 ----
  function refuse(V, c) {
    if (!started(V)) return "ゲームを始めると使えます";
    if (!got(V, c)) return "まだ助けていない仲間です";
    if (hp(V, c) === 0) return CH[c].n + "は たおれています（基地で生き返らせてもらう）";
    if (c === V.cur) return "いま " + CH[c].n + "です";
    if (!inStage(V)) return "交代はステージの中だけ（基地では 上＋A）";
    if (V.stage > 5) return "このステージでは交代できません";      // 最後のステージ（シューティング）は未検証なので書かない
    if (V.pause) return "状態画面を閉じてから";
    if (hp(V, V.cur) === 0) return "いまは交代できません";
    if ((V.two & 4) && c === V.sel2) return "2P が使っているキャラです";
    if (V.req !== 0 || pend) return "交代中です";
    return null;
  }
  function switchTo(V, c) {
    var no = refuse(V, c);
    if (no) { say(no); return false; }
    // 行き先 → 最後に合図．合図を見た本体が次のコマで絵と武器を入れ替える
    DS.writes([[0x7C8, c], [0x66, 1]]);
    pend = { c: c, from: V.cur, n: 12 };
    say(CH[c].n + "に こうたい！");
    return true;
  }
  function healthiest(V) {
    var best = -1;
    for (var i = 0; i < 8; i++) if (i !== V.cur && alive(V, i) && (best < 0 || hp(V, i) > hp(V, best))) best = i;
    return best;
  }

  function update(V, first) {
    var i;
    if (prev && started(V)) {
      if (inStage(V) && !V.pause && V.cur < 8) { save.use[V.cur]++; dirty++; }
      for (i = 0; i < 8; i++) {
        var a = prev.hp[i], b = hp(V, i);
        if (b < a && V.base === 0) { save.dmg[i] += a - b; if (b === 0) save.down[i]++; dirty += 50; }
      }
      if (prev.cur !== V.cur && V.cur < 8 && prev.cur < 8) { save.last = prev.cur; save.sw++; dirty += 50; flashT = 10; }
    }
    if (pend) {
      if (V.cur === pend.c) pend = null;
      else if (--pend.n <= 0) pend = null;
    }
    // 合図が消えたのに替わっていない（書き込みが届く前に状態画面を開いたときなど）→ 選んだキャラの番地を今のキャラに戻して食い違いをなくす
    mism = (!pend && inStage(V) && !V.pause && V.req === 0 && V.sel !== V.cur && V.cur < 8 && hp(V, V.cur) > 0) ? mism + 1 : 0;
    if (mism >= 5) { DS.write(0x7C8, V.cur); mism = 0; say("交代できなかった"); }
    if (dirty >= 50) { dirty = 0; persist(); }
    prev = { cur: V.cur, hp: [0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { return hp(V, k); }) };
  }

  // ---- 描画 ----
  function face(i, x, y, s, dim) {
    var g = DS.g;
    g.drawImage(DS.img.faces, i * 16, 0, 16, 16, x, y, 16 * s, 16 * s);
    if (dim) { g.fillStyle = "rgba(0,0,0," + dim + ")"; g.fillRect(x, y, 16 * s, 16 * s); }
  }
  function icon(i, x, y, s) { DS.g.drawImage(DS.img.icons, i * 16, 0, 16, 16, x, y, 16 * s, 16 * s); }
  function hpbar(x, y, v, w) {
    for (var k = 0; k < HPMAX; k++) DS.rect(x + k * w, y, w - 1, 7, k < v ? (v <= 3 ? "r" : "#d82800") : "#f8d8a0");
  }
  function header(V) {
    DS.rect(0, 0, W, 20, "#000");
    if (!started(V)) { DS.text("ワイワイワールド", 6, 9, "y"); DS.sys("ゲームを始めると表示されます", 140, 5, 10, "g"); return; }
    var where = inStage(V) && ST[V.stage] ? "ステージ" + (V.stage + 1) : "キチ";
    DS.text(where, 4, 9, "y");
    if (inStage(V) && ST[V.stage]) DS.sys(ST[V.stage].n, 4 + DS.textW(where) + 4, 5, 10, "w");
    icon(0, 150, 2, 1); DS.text(DS.pad(V.keys, 2), 168, 9, "w");
    icon(1, 200, 2, 1); DS.text(DS.pad(bullets(V), 3), 218, 9, "w");
    if (V.viper) icon(2, 262, 2, 1);
    if (V.twin) icon(3, 282, 2, 1);
    if (V.pause) DS.sys("状態画面", 300, 5, 8, "c", "center");
  }
  function drawParty(V) {
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#000818");
    var on = started(V), i;
    for (i = 0; i < 8; i++) {
      var x = (i % 4) * 80, y = 21 + ((i / 4) | 0) * 56, g = on && got(V, i), v = hp(V, i), cur = on && V.cur === i, dead = g && v === 0;
      var want = pend && pend.c === i;
      DS.frame(x + 1, y, 78, 55, cur ? ((DS.tick & 4) || flashT > 0 ? "y" : "o") : want ? "c" : g ? (dead ? "r" : "w") : "d", cur ? "#302000" : "#000");
      DS.text(g ? CH[i].n : "？？？", x + 6, y + 13, cur ? "y" : g ? (dead ? "r" : "w") : "d");
      face(i, x + 6, y + 23, 1.75, g ? (dead ? 0.6 : 0) : 0.85);
      if (g) {
        hpbar(x + 38, y + 26, v, 2.6);
        DS.text(dead ? "ダウン" : DS.pad(v, 2) + "", x + 38, y + 38, dead ? "r" : v <= 3 ? "r" : "w");
        if (!dead && v <= 3 && (DS.tick & 4)) DS.text("！", x + 62, y + 38, "r");
      }
      DS.hit("ch:" + i, x, y, 80, 56);
    }
    if (flashT > 0) flashT--;
    // 今のキャラの説明
    DS.frame(1, 134, 204, 78, "w");
    if (on && V.cur < 8) {
      var c = CH[V.cur];
      DS.text(c.n, 8, 147, "y");
      DS.sys("攻撃：" + c.w, 8, 158, 10, "w");
      DS.sys("弾を使う武器：" + c.s, 8, 171, 10, "w");
      DS.sysWrap(msgT > 0 ? msg : c.d, 8, 185, 192, 10, msgT > 0 ? "y" : "c", 12);
    } else DS.sysWrap(msgT > 0 ? msg : "顔をタッチすると，そのキャラに交代します（助けた仲間だけ）．", 8, 146, 190, 10, msgT > 0 ? "y" : "g", 12);
    // ボタン
    var b = on ? healthiest(V) : -1, lowNow = on && inStage(V) && V.cur < 8 && hp(V, V.cur) > 0 && hp(V, V.cur) <= 3 && b >= 0;
    DS.frame(208, 134, 111, 38, lowNow && (DS.tick & 4) ? "r" : "n", "#001800");
    DS.sys(lowNow ? "ピンチ！元気な仲間へ" : "いちばん元気な仲間へ", 263, 138, 9, lowNow ? "r" : "n", "center");
    if (b >= 0) { face(b, 216, 151, 1, 0); DS.text(CH[b].n, 236, 159, "w"); } else DS.sys("（いません）", 263, 154, 9, "g", "center");
    DS.hit("best", 208, 134, 111, 38);
    var l = on && save.last >= 0 && save.last !== V.cur && alive(V, save.last) ? save.last : -1;
    DS.frame(208, 174, 111, 38, "c", "#000820");
    DS.sys("ひとつ前のキャラへ", 263, 178, 9, "c", "center");
    if (l >= 0) { face(l, 216, 191, 1, 0); DS.text(CH[l].n, 236, 199, "w"); } else DS.sys("（いません）", 263, 194, 9, "g", "center");
    DS.hit("last", 208, 174, 111, 38);
  }
  function drawStage(V) {
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#000");
    var on = started(V), g = DS.g, n = 0;
    for (var k = 0; k < 6; k++) {
      var x = 4 + (k % 3) * 68, y = 24 + ((k / 3) | 0) * 82, s = ST[k], ok = on && got(V, s.who), here = on && inStage(V) && V.stage === k;
      if (ok) n++;
      g.drawImage(DS.img.stages, k * 64, 0, 64, 64, x, y, 64, 64);
      if (ok) { g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(x, y, 64, 64); }
      g.strokeStyle = here ? ((DS.tick & 4) ? "#f8d878" : "#fff") : ok ? "#58d854" : "#7c7c7c"; g.lineWidth = here ? 2 : 1; g.strokeRect(x + 0.5, y + 0.5, 63, 63);
      DS.rect(x, y, 13, 11, "#000"); DS.text("" + (k + 1), x + 2, y + 2, "w");
      face(s.who, x + 46, y + 46, 1, ok ? 0 : 0.7);
      DS.sys(s.n, x + 2, y + 65, 9, "w"); DS.sys(ok ? "たすけた" : CH[s.who].n, x + 62, y + 65, 9, ok ? "n" : "g", "right");
    }
    // 右側：持ち物と最後のステージ
    DS.frame(210, 22, 108, 190, "w");
    DS.text("アイテム", 218, 36, "y");
    icon(0, 218, 46, 1); DS.sys("かぎ", 238, 48, 10, "w"); DS.text(DS.pad(on ? V.keys : 0, 3), 286, 51, "w");
    icon(1, 218, 66, 1); DS.sys("たま", 238, 68, 10, "w"); DS.text(DS.pad(on ? bullets(V) : 0, 3), 286, 71, "w");
    icon(2, 218, 88, 1); DS.sys("ビッグバイパー", 238, 90, 9, on && V.viper ? "w" : "g"); DS.text(on && V.viper ? "！" : "", 304, 91, "n");
    icon(3, 218, 108, 1); DS.sys("ツインビー", 238, 110, 9, on && V.twin ? "w" : "g"); DS.text(on && V.twin ? "！" : "", 304, 111, "n");
    if (!(on && V.viper)) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(218, 88, 16, 16); }
    if (!(on && V.twin)) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(218, 108, 16, 16); }
    DS.sys("たすけた仲間 " + n + "/6", 218, 130, 10, "c");
    DS.sysWrap(on && V.viper && V.twin ? "2機そろった．基地の3番の扉から最後のステージへ．" : "ビッグバイパーとツインビーがそろうと，基地の3番の扉が開く．", 218, 146, 94, 9, "w", 11);
    DS.sysWrap("パスワードは下画面から読めません（NOTES）．", 218, 186, 94, 8, "g", 10);
  }
  function time(n) { var s = Math.round(n / 10); return ((s / 60) | 0) + ":" + DS.pad(s % 60, 2, "0"); }
  function drawRecord(V) {
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#000");
    DS.frame(2, 22, 316, 190, "w");
    DS.sys("使った時間", 132, 27, 9, "y", "center"); DS.sys("受けたダメージ", 206, 27, 9, "y", "center"); DS.sys("やられた回数", 280, 27, 9, "y", "center");
    var tot = 0, mx = 1, i;
    for (i = 0; i < 8; i++) { tot += save.use[i]; mx = Math.max(mx, save.use[i]); }
    for (i = 0; i < 8; i++) {
      var y = 42 + i * 19, g = started(V) && got(V, i);
      face(i, 8, y - 2, 1, g ? 0 : 0.7);
      DS.text(CH[i].n, 28, y + 5, started(V) && V.cur === i ? "y" : g ? "w" : "g");
      DS.rect(100, y + 11, Math.round(64 * save.use[i] / mx), 2, "c");
      DS.sys(time(save.use[i]), 160, y + 1, 9, "w", "right");
      DS.sys("" + save.dmg[i], 216, y + 1, 9, "w", "right");
      DS.sys("" + save.down[i], 290, y + 1, 9, save.down[i] ? "r" : "w", "right");
    }
    DS.sys("交代した回数 " + save.sw + "　　合計 " + time(tot), 8, 197, 9, "c");
    DS.button("reset", 262, 192, 52, 17, "", false, "g"); DS.sys("けす", 288, 195, 9, "g", "center");
  }

  var resetArm = 0;
  DS.dbg = function () { return { pend: pend, msg: msg, last: save.last, sw: save.sw, use: save.use, dmg: save.dmg, down: save.down }; };
  DS.start({
    assets: { font: "assets/font.png", faces: "assets/faces.png", icons: "assets/icons.png", stages: "assets/stages.png" },
    font: { rows: ["アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフヘホマミ", "ムメモヤユヨラリルレロワヲンァィ", "ゥェォャュョッー01234567", "89。\u0000・！？P"],
            daku: "above", dakuIdx: 67, handakuIdx: 80, alias: { "-": "ー", "!": "！", "?": "？" } },
    init: function (V) {
      var d = { mode: 0, base: 0, pause: 0, stage: 0, req: 0, two: 0, sel: 0, cur: 0, sel2: 0, got: 0, viper: 0, twin: 0, bl: 0, bh: 0, keys: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      for (var i = 0; i < 8; i++) if (!(("hp" + i) in V)) V["hp" + i] = 0;
      ["use", "dmg", "down"].forEach(function (k) { if (!save[k] || save[k].length !== 8) save[k] = [0, 0, 0, 0, 0, 0, 0, 0]; });
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawParty, drawStage, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      var V = DS.V, c;
      if (!id) return;
      if (id !== "reset") resetArm = 0;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("ch:") === 0) switchTo(V, +id.slice(3));
      else if (id === "best") { c = started(V) ? healthiest(V) : -1; if (c < 0) say("交代できる仲間がいません"); else switchTo(V, c); }
      else if (id === "last") { c = save.last; if (!started(V) || c < 0 || c === V.cur || !alive(V, c)) say("ひとつ前のキャラがいません"); else switchTo(V, c); }
      else if (id === "reset") {
        if (++resetArm >= 2) { save.use = [0, 0, 0, 0, 0, 0, 0, 0]; save.dmg = [0, 0, 0, 0, 0, 0, 0, 0]; save.down = [0, 0, 0, 0, 0, 0, 0, 0]; save.sw = 0; persist(); resetArm = 0; }
      }
    }
  });
})();
