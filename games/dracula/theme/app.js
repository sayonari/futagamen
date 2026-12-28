/* 悪魔城すぺしゃる ぼくドラキュラくん 2画面目
 *  ぶき   … 体力（ハート），今の武器，**持っている武器のタッチ切りかえ**（セレクトを何度も押さなくてよい）と，武器の説明
 *  きろく … ステージごとのやられた回数，いちばん先まで進んだステージ
 * 拡張環境は武器の番号 $AC と上画面の武器名を同時に更新．旧環境は番号だけ．選べるのは，セレクトで選べる範囲（ノーマル〜ステージ番号ぶん）だけ．
 * 文字は本体フォント．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VIEW_H = H - DS.TAB_H;
  var TABS = ["ぶき", "きろく", "ミニゲーム"], tab = +(DS.q.get("tab") || 0);
  var KEY = "dracula_ds";
  var save = DS.load(KEY, { deaths: {}, seen: {}, total: 0, far: 0, switches: 0 });
  if (!Array.isArray(save.mini)) save.mini = [];
  var mini = null;
  var prev = null, resetArm = 0, msg = "", msgT = 0, info = -1;
  // 武器の番号（$AC）は 2 から始まる．ステージ n（0 始まり $3C）では 2〜min(2+n, 7) が選べる（実測）
  var WEAPONS = [
    { id: 2, n: "ノーマル", e: "まっすぐ飛ぶ弾．ためなくても撃てる" },
    { id: 3, n: "ホーミング", e: "ため撃ちで，敵を追いかける弾がたくさん出る" },
    { id: 4, n: "さくれつ", e: "ため撃ちで，当たると爆発する弾を撃つ" },
    { id: 5, n: "コーモリ", e: "ため撃ちで，しばらくコウモリに変身して空を飛べる" },
    { id: 6, n: "れいとう", e: "ため撃ちで，敵をこおらせる弾を撃つ" },
    { id: 7, n: "さかさ", e: "ため撃ちで，天井にさかさまに立てる" }
  ];
  var COL = ["o", "n", "r", "p", "c", "y"];

  function persist() { DS.save(KEY, save); }
  function say(s) { msg = s; msgT = 40; }
  function playing(V) { return V.mode === 3; }
  function maxWeapon(V) { return Math.min(7, 2 + V.stage); }
  function choose(V, w) {
    info = w;
    if (!playing(V)) { say("いまは 切りかえられません"); return; }
    if (w > maxWeapon(V)) { say("まだ 持っていません"); return; }
    if (w === V.weapon) return;
    if (DS.ext) {
      if (V.transform || !Array.isArray(V.shots) || V.shots.length !== 4 || V.shots.some(function(n){return n !== 0;}) || !window.DRACULA_NAMES) {
        say("変身や弾が終わってから切りかえてください"); return;
      }
      var writes = [[0xAC, w]];
      window.DRACULA_NAMES[w - 2].forEach(function(tile, i) { writes.push([DS.ppu(0x2728 + i), tile]); });
      DS.writes(writes);
    } else DS.write(0xAC, w);
    save.switches++; persist(); say(WEAPONS[w - 2].n + " に切りかえた");
  }

  function coins(V) {
    return Number.isInteger(V.coinBCD) && Number.isInteger(V.coinHundreds) &&
      (V.coinBCD & 15) < 10 && (V.coinBCD >> 4) < 10 && V.coinHundreds < 10 ?
      V.coinHundreds * 100 + (V.coinBCD >> 4) * 10 + (V.coinBCD & 15) : null;
  }
  function update(V, first) {
    if (!DS.ext && tab >= 2) tab = 0;
    if (first) { mini = null; prev = null; }
    if (DS.ext) {
      if (V.mode === 5 && V.miniPhase < 2 && !mini && coins(V) !== null) {
        mini = { coin:coins(V), lives:V.lives, kind:0 };tab=2;
      }
      if (mini && V.mode===5 && V.miniPhase>=2 && V.miniPhase<=5) mini.kind=V.miniPhase;
      if (mini && V.mode===3 && prev && prev.mode===5 && mini.kind && coins(V)!==null) {
        save.mini.unshift({ time:Date.now(),kind:mini.kind,
          spent:Math.max(0,mini.coin-coins(V)),gain:Math.max(0,V.lives-mini.lives) });
        save.mini=save.mini.slice(0,12);persist();mini=null;
      } else if (V.mode!==5) mini=null;
    }
    if (prev && V.lives === prev.lives - 1) { save.deaths[V.stage] = (save.deaths[V.stage] || 0) + 1; save.total++; persist(); }
    if (playing(V)) {
      if (!save.seen[V.stage]) { save.seen[V.stage] = 1; persist(); }
      if (V.stage > save.far && V.stage < 16) { save.far = V.stage; persist(); }
    }
    prev = { lives: V.lives, mode:V.mode };
  }

  function box(x, y, w, h, c, t) { t = t || 1; DS.rect(x, y, w, t, c); DS.rect(x, y + h - t, w, t, c); DS.rect(x, y, t, h, c); DS.rect(x + w - t, y, t, h, c); }
  function heart(x, y, s, full) {
    var g = DS.g; g.fillStyle = full ? "#f83800" : "#383838";
    g.beginPath(); g.arc(x + s * 0.27, y + s * 0.3, s * 0.27, 0, 6.3); g.arc(x + s * 0.73, y + s * 0.3, s * 0.27, 0, 6.3); g.fill();
    g.beginPath(); g.moveTo(x + s * 0.02, y + s * 0.42); g.lineTo(x + s * 0.98, y + s * 0.42); g.lineTo(x + s * 0.5, y + s); g.fill();
  }
  function header(V) {
    DS.rect(0, 0, W, 20, "#000");
    DS.sys(DS.ext && V.mode===5 ? "ミニゲーム" : "ステージ " + (V.stage + 1), 6, 4, 12, "y");
    if (DS.ext && V.mode===3 && coins(V)!==null) DS.sys("コイン " + coins(V), 116, 5, 10, "c");
    DS.sys("のこり " + V.lives + " 人", W - 6, 5, 11, "w", "right");
  }

  function drawMain(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    // 体力
    DS.frame(4, 22, 312, 44, V.hp <= 1 ? "r" : "w");
    DS.sys("たいりょく", 12, 27, 10, "g");
    var n = Math.max(1, Math.min(8, V.hpmax));
    for (var i = 0; i < n; i++) heart(84 + i * 28, 30, 24, i < V.hp);
    if (V.hp <= 1 && playing(V)) DS.sys("あと1つ！", 12, 44, 11, (DS.tick >> 2) & 1 ? "r" : "y");
    // 武器（タッチで切りかえ）
    DS.frame(4, 70, 312, 142, "c");
    DS.sys("ぶき（タッチで切りかえ）", 12, 75, 10, "c");
    var mx = maxWeapon(V);
    for (var k = 0; k < 6; k++) {
      var w = WEAPONS[k], x = 10 + (k % 3) * 101, y = 90 + ((k / 3) | 0) * 34, own = w.id <= mx, cur = V.weapon === w.id;
      DS.rect(x, y, 97, 30, cur ? "#303000" : "#101010");
      box(x, y, 97, 30, cur ? "y" : own ? COL[k] : "d", cur ? 2 : 1);
      DS.sys(w.n, x + 48, y + 8, 12, cur ? "y" : own ? "w" : "d", "center");
      if (!own) DS.sys("ステージ " + (w.id - 1) + " から", x + 48, y + 20, 7, "d", "center");
      DS.hit("w:" + w.id, x, y, 97, 30);
    }
    var show = info >= 2 ? info : (V.weapon >= 2 && V.weapon <= 7 ? V.weapon : 2);
    DS.rect(10, 160, 300, 1, "d");
    if (msgT > 0) DS.sys(msg, 160, 170, 12, "y", "center");
    else { DS.sys(WEAPONS[show - 2].n, 12, 165, 11, COL[show - 2]); DS.sysWrap(WEAPONS[show - 2].e, 12, 180, 296, 10, "w", 13); }
    DS.sys("ノーマル以外は B を押し続けて ためてから離す", 160, 198, 9, "g", "center");
  }

  function drawRecord(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    DS.frame(4, 22, 312, 130, "w");
    DS.sys("ステージごとの やられた回数", 12, 27, 10, "y");
    for (var s = 0; s < 9; s++) {
      var x = 16 + (s % 3) * 100, y = 48 + ((s / 3) | 0) * 32, d = save.deaths[s] || 0, cur = s === V.stage;
      DS.sys("ステージ " + (s + 1), x, y, 10, cur ? "y" : save.seen[s] ? "w" : "d");
      DS.sys(save.seen[s] || d ? d + " 回" : "--", x + 8, y + 13, 12, d ? "o" : save.seen[s] ? "w" : "d");
    }
    DS.frame(4, 154, 312, 32, "w");
    DS.sys("やられた回数（合計） " + save.total + "　　いちばん先： ステージ " + (save.far + 1), 12, 159, 10, "w");
    DS.sys("タッチで武器を切りかえた回数 " + save.switches, 12, 172, 10, "w");
    DS.button("reset", 190, 188, 126, 22, "", resetArm > 0, "g"); DS.sys(resetArm > 0 ? "もう一度押すと消えます" : "記録を消す", 253, 193, 10, resetArm > 0 ? "y" : "g", "center");
    if (resetArm > 0) resetArm--;
  }

  function drawMini(V) {
    DS.rect(0,20,W,VIEW_H-20,"#000");
    DS.sys("ミニゲームの記録",12,29,14,"y");
    if(!DS.ext){DS.sys("自前アプリで使えます",12,65,12,"g");return;}
    DS.sys(mini?"プレイ中：終わると結果を保存します":"コース選びから見ていた回を自動保存",12,52,10,"c");
    if(!save.mini.length) DS.sysWrap("結果はまだありません．使ったコインと増えた残り人数を記録します．",12,85,296,12,"g",18);
    save.mini.slice(0,6).forEach(function(r,i){
      var y=78+i*20;
      DS.sys(r.kind===4?"ふくびき":"ミニゲーム",12,y,10,"w");
      DS.sys(r.spent+"枚  ＋"+r.gain+"人",306,y,11,r.gain?"n":"g","right");
    });
    DS.sys("この端末の最新12回（表示は6回）",12,202,9,"g");
  }

  DS.start({
    init: function (V) { var d = { mode: 3, lives: 3, stage: 0, hpmax: 3, hp: 3, weapon: 2 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMain, drawRecord, drawMini][tab](V); header(V); DS.tabs(DS.ext ? TABS : TABS.slice(0, 2), tab); },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("w:") === 0) choose(DS.V, +id.slice(2));
      else if (id === "reset") {
        if (resetArm > 0) { save.deaths = {}; save.seen = {}; save.total = 0; save.far = 0; save.switches = 0; persist(); resetArm = 0; }
        else resetArm = 45;
      }
    }
  });
})();
