/* テトリス2（北米版．日本版テトリスフラッシュと同じゲーム）2画面目．games/tetrisflash と同じ作り（番地は北米版で実測して同じと確認）
 *  PLAY  … 次のブロック（大きく．色つき），いまのブロック，ラウンド・スピード・得点，残りブロック（数と減りぐあい），
 *          このラウンドで使ったブロック数と最少記録，出てきたマスの色の内訳
 *  RECORD… 自己ベスト，ラウンドごとの最少ブロック数，最近のゲーム
 *  盤面 … 全メモリ対応時に盤面・色別残数・フラッシュ・最初の接地予測・安全条件付きホールド（1人用）．
 * 旧環境は PLAY／RECORD の従来機能．番地と書き込みの試験は NOTES.md．
 */
(function () {
  "use strict";
  var W = 320, H = 240;
  var TABS = ["PLAY", "RECORD", "盤面"], tab = +(DS.q.get("tab") || 0);
  // 色：次のブロックの小さい絵のタイル番号 $C1＝黄，$C2＝緑，$C3＝赤
  var COLOR = ["#f8d038", "#58d854", "#f83830"], CNAME = ["黄", "緑", "赤"], SPEED = ["LOW", "MED", "HI"];

  var save = DS.load("tetris2usa_ds", null) || {};
  (function (d) { for (var k in d) if (!(k in save)) save[k] = d[k]; })({ best: { score: 0, round: 0 }, rd: {}, hist: [], games: 0, clears: 0 });
  // 0.3.0〜0.3.1 では，この ROM が「テトリスフラッシュ（米国版）」に登録されていた．その記録を1度だけ足し合わせる（元の記録は消さない）
  (function (o) {
    if (!o || save.fromUs) return;
    var b = o.best || {}, rd = o.rd || {};
    save.best.score = Math.max(save.best.score, b.score || 0); save.best.round = Math.max(save.best.round, b.round || 0);
    for (var k in rd) if (rd[k] > 0 && (!(save.rd[k] > 0) || rd[k] < save.rd[k])) save.rd[k] = rd[k];
    save.hist = (o.hist || []).concat(save.hist).slice(0, 6); save.games += o.games || 0; save.clears += o.clears || 0;
    save.fromUs = 1; DS.save("tetris2usa_ds", save);
  })(DS.load("us:tetrisflash_ds", null));
  var sess = null, next = null, cur = null, lastPieces = -1, msg = "", msgT = 0, dirty = false, saveT = 0;

  function say(s) { msg = s; msgT = 40; }
  function sgn(b) { return b > 127 ? b - 256 : b; }
  function score(V) { return V.sc0 + V.sc1 * 256 + V.sc2 * 65536; }
  function topScore(V) { return V.top0 + V.top1 * 256 + V.top2 * 65536; }
  function inGame(V) { return V.mode === 7; }
  // 次のブロック：4 マスぶんの [横のずれ, 縦のずれ, 色]．演出中などで値が崩れているときは null
  function readNext(V) {
    var p = [];
    for (var i = 0; i < 4; i++) {
      var x = sgn(V["nx" + i]), y = sgn(V["ny" + i]), c = V["nc" + i] - 0xC1;
      if (c < 0 || c > 2 || x < -24 || x > 16 || y < -16 || y > 16 || (x & 3) || (y & 3)) return null;
      p.push([x, y, c]);
    }
    return p;
  }
  function key(p) { return p ? p.map(function (c) { return c.join(","); }).join(";") : ""; }
  function newSess(V) { return { round0: V.round + 1, round: V.round + 1, score: 0, pieces: 0, total: 0, init: V.blocks, col: [0, 0, 0], over: false }; }
  function finish() {
    if (!sess || sess.over) return;
    sess.over = true;
    if (sess.total + sess.pieces < 2 && sess.score === 0) return;
    save.games++;
    save.hist.unshift({ a: sess.round0, b: sess.round, s: sess.score, p: sess.total + sess.pieces });
    save.hist = save.hist.slice(0, 6);
    DS.save("tetris2usa_ds", save); dirty = false;
  }
  function update(V) {
    holdUpdate(V);
    if (!inGame(V)) { finish(); next = null; cur = null; lastPieces = -1; return; }
    if (!sess || sess.over) { sess = newSess(V); lastPieces = -1; cur = null; }
    var rd = V.round + 1, n = readNext(V);
    if (rd !== sess.round) {
      if (rd === sess.round + 1) {                  // ラウンドクリア：直前までに使ったブロック数を記録
        save.clears++; if (sess.round > save.best.round) save.best.round = sess.round;
        var k = sess.round + "-" + V.speed;
        if (sess.pieces > 0 && (!(save.rd[k] > 0) || sess.pieces < save.rd[k])) save.rd[k] = sess.pieces;
        say("ラウンド " + sess.round + " クリア！ " + sess.pieces + "個"); DS.save("tetris2usa_ds", save); dirty = false;
      }
      sess.total += sess.pieces; sess.round = rd; sess.pieces = 0; sess.init = V.blocks; sess.col = [0, 0, 0]; lastPieces = -1; cur = null;
    }
    if (V.blocks > sess.init) sess.init = V.blocks;
    // ブロックが出た（$0350 が増えた）：それまで「次」だったものが今のブロックになる
    if (V.pieces !== lastPieces) {
      if (lastPieces >= 0 && V.pieces > lastPieces && next) { cur = next; for (var i = 0; i < 4; i++) sess.col[next[i][2]]++; }
      lastPieces = V.pieces;
    }
    if (n) next = n;
    if (V.pieces > 0) sess.pieces = V.pieces;
    sess.score = score(V);
    if (sess.score > save.best.score) { save.best.score = sess.score; dirty = true; }
    if (dirty && ++saveT >= 20) { saveT = 0; dirty = false; DS.save("tetris2usa_ds", save); }
  }
  DS.dbg = function () { return { hold:held, used:usedPiece, pending:holdPending, safe:holdSafe(DS.V), field: field(DS.V), falling: falling(DS.V), landing: landing(DS.V), sess: sess, next: next, cur: cur, msg: msgT > 0 ? msg : "" }; };

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    return "rgb(" + Math.round(r * k) + "," + Math.round(g * k) + "," + Math.round(b * k) + ")";
  }
  function block(x, y, s, c) {
    var g = DS.g, e = s >= 12 ? 2 : 1;
    g.fillStyle = "#000"; g.fillRect(x, y, s, s);
    g.fillStyle = c; g.fillRect(x, y, s - 1, s - 1);
    g.fillStyle = shade(c, 0.55); g.fillRect(x, y + s - 1 - e, s - 1, e); g.fillRect(x + s - 1 - e, y, e, s - 1);
    g.fillStyle = "#000"; g.fillRect(x + 2 * e, y + 2 * e, s - 1 - 4 * e, s - 1 - 4 * e);
    g.fillStyle = shade(c, 0.8); g.fillRect(x + 3 * e, y + 3 * e, s - 1 - 6 * e, s - 1 - 6 * e);
  }
  // ブロックを (cx, cy) を中心に描く．s＝1 マスの大きさ（ゲーム内は 8 ドット）
  function piece(p, cx, cy, s) {
    var x0 = 99, x1 = -99, y0 = 99, y1 = -99, i;
    for (i = 0; i < 4; i++) { x0 = Math.min(x0, p[i][0]); x1 = Math.max(x1, p[i][0]); y0 = Math.min(y0, p[i][1]); y1 = Math.max(y1, p[i][1]); }
    var k = s / 8, ox = Math.round(cx - ((x1 - x0) * k + s) / 2), oy = Math.round(cy - ((y1 - y0) * k + s) / 2);
    for (i = 0; i < 4; i++) block(ox + Math.round((p[i][0] - x0) * k), oy + Math.round((p[i][1] - y0) * k), s, COLOR[p[i][2]]);
  }
  function box(x, y, w, h, title, c) { DS.frame(x, y, w, h, c || "w"); DS.text(title, x + 8, y + 6, c || "w"); }

  function drawPlay(V) {
    var on = inGame(V), i;
    box(4, 4, 124, 104, "NEXT", "c");
    if (on && next) piece(next, 66, 62, 20); else DS.sys(on ? "…" : "ゲームをはじめてね", 66, 54, 10, "g", "center");
    box(4, 110, 124, 62, "NOW", "w");
    if (on && cur) piece(cur, 76, 146, 12); else DS.sys("—", 76, 138, 10, "g", "center");
    DS.frame(4, 174, 124, 38, "w");
    if (msgT > 0) DS.sysWrap(msg, 10, 179, 112, 10, "y", 14);
    else DS.sysWrap("同じ色を縦か横に 3 つ並べると消える", 10, 179, 112, 9, "g", 13);

    DS.frame(132, 4, 184, 46, "w");
    DS.text("ROUND " + DS.pad(on ? V.round + 1 : 0, 2, "0"), 140, 10, "w"); DS.text("SPEED " + (on ? SPEED[V.speed] || "-" : "-"), 228, 10, "o");
    DS.text("SCORE " + DS.pad(on ? score(V) : 0, 6, "0"), 140, 23, "w");
    DS.text("TOP   " + DS.pad(topScore(V), 6, "0"), 140, 36, "g");

    DS.frame(132, 52, 184, 58, "w");
    var b = on ? V.blocks : 0, init = sess && !sess.over ? Math.max(sess.init, b) : b;
    DS.sys("残りの固定ブロック", 140, 57, 10, "w");
    var g = DS.g; g.font = "bold 28px sans-serif"; g.textBaseline = "top"; g.textAlign = "right"; g.fillStyle = b <= 3 && on ? "#f8d878" : "#fff"; g.fillText(String(b), 306, 55); g.textAlign = "left";
    DS.sys(on ? "はじめ " + init + " 個 → " + (init - b) + " 個 消した" : "", 140, 74, 9, "g");
    DS.rect(140, 92, 168, 8, "#181818"); DS.rect(140, 92, init ? Math.round(168 * b / init) : 0, 8, "c");

    DS.frame(132, 112, 184, 42, "w");
    var p = on && sess ? sess.pieces : 0, bestP = save.rd[(V.round + 1) + "-" + V.speed];
    DS.sys("使ったブロック", 140, 117, 10, "w"); DS.rtext(DS.pad(p, 3), 290, 119, "w"); DS.sys("個", 294, 117, 10, "w");
    DS.sys("このラウンドの最少記録", 140, 134, 10, "w");
    if (bestP > 0) { DS.rtext(DS.pad(bestP, 3), 290, 136, p > bestP ? "g" : "y"); DS.sys("個", 294, 134, 10, "w"); } else DS.sys("なし", 284, 135, 9, "g");

    DS.frame(132, 156, 184, 56, "w");
    DS.sys("このラウンドで出たマスの色", 140, 160, 9, "y");
    var col = sess && on ? sess.col : [0, 0, 0], mx = Math.max(1, col[0], col[1], col[2]);
    for (i = 0; i < 3; i++) {
      var y = 173 + i * 12; block(140, y, 10, COLOR[i]); DS.text(DS.pad(col[i], 3), 154, y + 1, "w");
      DS.rect(184, y + 1, 124, 8, "#181818"); DS.rect(184, y + 1, Math.round(124 * col[i] / mx), 8, COLOR[i]);
    }
  }
  function drawRecord(V) {
    var i;
    DS.frame(4, 4, 150, 62, "w"); DS.sys("自己ベスト", 12, 8, 10, "y");
    DS.sys("得点", 12, 26, 10, "w"); DS.rtext(DS.pad(save.best.score, 6, "0"), 146, 28, "w");
    DS.sys("クリアした最高ラウンド", 12, 44, 10, "w"); DS.rtext(save.best.round ? DS.pad(save.best.round, 2, "0") : "--", 146, 46, "w");
    DS.frame(158, 4, 158, 62, "w"); DS.sys("これまでの合計", 166, 8, 10, "y");
    DS.sys("ゲーム", 166, 26, 10, "w"); DS.rtext(String(save.games), 290, 28, "w"); DS.sys("回", 294, 26, 9, "w");
    DS.sys("クリアしたラウンド", 166, 44, 10, "w"); DS.rtext(String(save.clears), 290, 46, "w"); DS.sys("回", 294, 44, 9, "w");
    DS.frame(4, 68, 312, 50, "w"); DS.sys("ラウンドごとの最少ブロック数", 12, 72, 10, "y");
    var ks = Object.keys(save.rd).sort(function (a, b) { return parseInt(a) - parseInt(b); });
    if (!ks.length) DS.sys("まだクリアしていません", 160, 92, 10, "g", "center");
    for (i = 0; i < Math.min(8, ks.length); i++) {
      var x = 12 + (i % 4) * 76, y = 88 + (i >> 2) * 14, q = ks[i].split("-");
      DS.text(DS.pad(q[0], 2, "0"), x, y, "o"); DS.sys(SPEED[q[1]] || "", x + 20, y - 1, 8, "g"); DS.text(DS.pad(save.rd[ks[i]], 3), x + 42, y, "w");
    }
    DS.frame(4, 120, 312, 92, "w"); DS.sys("最近のゲーム", 12, 124, 10, "y");
    DS.sys("ラウンド", 100, 124, 9, "g"); DS.sys("得点", 176, 124, 9, "g"); DS.sys("ブロック", 252, 124, 9, "g");
    if (!save.hist.length) DS.sys("まだ記録がありません", 160, 160, 10, "g", "center");
    for (i = 0; i < Math.min(5, save.hist.length); i++) {
      var e = save.hist[i], yy = 140 + i * 14, best = e.s === save.best.score && e.s > 0;
      DS.text(String(i + 1), 12, yy, "g"); DS.text(DS.pad(e.a, 2, "0") + "-" + DS.pad(e.b, 2, "0"), 96, yy, "o");
      DS.text(DS.pad(e.s, 6, "0"), 164, yy, best ? "y" : "w"); DS.text(DS.pad(e.p, 4), 256, yy, "w");
    }
  }


  // 拡張メモリ：盤面は16バイト幅，左右の壁を含む．上2行は出現用．
  function field(V) {
    if (!DS.ext || V.mode !== 7 || V.players !== 0 || !Array.isArray(V.board) || V.board.length !== 368) return null;
    var cells = [], colors = [0,0,0], flashes = [0,0,0];
    for (var r=2;r<22;r++) for(var c=1;c<=10;c++) {
      var b=V.board[r*16+c], color=(b&3)-1;
      if(b && b!==255 && color>=0) { colors[color]++;  }
      cells.push(b);
    }
    var flashCells=[];
    if(Array.isArray(V.flashState)&&V.flashState.length===9) for(var k=0;k<3;k++) {
      var fx=(V.flashState[k]-80)/8,fy=(V.flashState[k+3]-48)/8;
      if(!(V.flashState[k+6]&128)&&fx>=0&&fx<10&&fy>=0&&fy<20){
        var at=fy*10+fx,fc=(cells[at]&3)-1;
        if(fc>=0){flashes[fc]++;flashCells.push(at);}
      }
    }
    return {cells:cells,colors:colors,flashes:flashes,flashCells:flashCells};
  }
  function falling(V) {
    var a=V.active;
    if(!field(V)||!a||a.length!==82||a[0]!==4||V.detail!==4||V.players!==0||V.paused) return [];
    var p=[];
    for(var i=0;i<4;i++) {
      if(a[3+i*5]&128) return [];
      var x=(a[24+i]+sgn(a[7+i*5])-80)/8;
      var y=(a[29+i*2]+sgn(a[4+i*5])-48)/8;
      var color=a[63+i*5]-193;
      if(x!==Math.floor(x)||y!==Math.floor(y)||color<0||color>2) return [];
      p.push([x,y,color]);
    }
    return p;
  }
  function landing(V) {
    var f=field(V), p=falling(V);
    if(!f||p.length!==4) return null;
    function fits(d){return p.every(function(q){var y=q[1]+d;return q[0]>=0&&q[0]<10&&y<20&&(y<0||!f.cells[y*10+q[0]]);});}
    if(!fits(0)) return null;
    var d=0;while(d<24&&fits(d+1))d++;
    return {distance:d,cells:p.map(function(q){return [q[0],q[1]+d,q[2]];})};
  }
  function drawBoard(V) {
    var f=field(V);
    if(!f) {DS.sysWrap(DS.ext?"1人用のゲーム中に盤面を表示します．":"盤面は自前アプリで使えます．PLAY と RECORD は従来どおり使えます．",16,44,288,12,"w",18);return;}
    var x=12,y=12,s=9;
    DS.frame(x-4,y-4,98,188,"c");
    for(var r=0;r<20;r++)for(var c=0;c<10;c++) {
      var b=f.cells[r*10+c], col=(b&3)-1;
      DS.rect(x+c*s,y+r*s,8,8,"#18202b");
      if(b&&b!==255&&col>=0) {DS.rect(x+c*s,y+r*s,8,8,COLOR[col]);if(f.flashCells.indexOf(r*10+c)>=0)DS.rect(x+c*s+3,y+r*s+3,2,2,"w");}
    }
    var land=landing(V);if(land)land.cells.forEach(function(q){if(q[1]>=0){DS.g.strokeStyle=COLOR[q[2]];DS.g.strokeRect(x+q[0]*s+.5,y+q[1]*s+.5,7,7);}});
    falling(V).forEach(function(q){if(q[1]>=0&&q[1]<20)DS.rect(x+q[0]*s,y+q[1]*s,8,8,COLOR[q[2]]);});
    DS.sys("ROUND "+(V.round+1),120,12,15,"w");
    DS.sys("盤面に残っている色",120,39,11,"c");
    for(var i=0;i<3;i++) {DS.rect(120,61+i*24,12,12,COLOR[i]);DS.sys(CNAME[i]+"　"+f.colors[i]+" 個",140,60+i*24,12,"w");}
    DS.sys("ホールド",236,48,10,"c");
    if(held){
      var hx=[0,1,2,3].map(function(i){return sgn(held.big[i*5+4]);}),hy=[0,1,2,3].map(function(i){return sgn(held.big[i*5+1]);});
      var ox=260-(Math.min.apply(null,hx)+Math.max.apply(null,hx))/2*1.25,oy=93-(Math.min.apply(null,hy)+Math.max.apply(null,hy))/2*1.25;
      for(var h=0;h<4;h++)DS.rect(ox+hx[h]*1.25,oy+hy[h]*1.25,9,9,COLOR[held.small[2+h*5]-193]);
    }else DS.sys("空",257,86,15,"g");
    DS.sys("白点：フラッシュ",120,137,10,"g");
    DS.sys("残り "+f.flashes.reduce(function(a,b){return a+b;},0)+" 個",120,152,14,"y");
    DS.button("hold",118,174,194,24,held?"HOLD / SWAP":"HOLD",holdSafe(V));
    DS.sys(holdNote,118,201,8,"g");
    DS.sys("枠：最初の接地",12,199,8,"g");
  }

  // 1人用だけ．最上部・十分な空き・未分離・ポーズ外でのみ受け付ける．
  var holdLastPieces=-1, held=null, usedPiece=-1, holdPending=null, holdRound=-1, holdNote="上部で1回だけ交換";
  function holdUpdate(V) {
    if(!DS.ext||V.mode!==7||V.round!==holdRound||(holdLastPieces>=0&&V.pieces<holdLastPieces&&!(holdLastPieces>250&&V.pieces<5))) {held=null;usedPiece=-1;holdPending=null;holdRound=V.round;}
    holdLastPieces=V.pieces;
    if(holdPending) {
      if(V.mode!==7||V.players!==0||V.paused) {holdPending=null;held=null;holdNote="場面変更で取り消しました";return;}
      if(V.active&&V.active[0]===4 && (!holdPending.empty||V.pieces!==holdPending.piece)) {
        held=holdPending.payload;usedPiece=V.pieces;holdPending=null;holdNote="次のブロックまで使用済み";
      }
    }
  }
  function holdSafe(V) {
    var p=falling(V), l=landing(V),a=V.active;
    if(!Array.isArray(V.board))return false;
    for(var r=0;r<10;r++)for(var c=1;c<=10;c++)if(V.board[r*16+c])return false;
    return DS.connected&&p.length===4&&l&&l.distance>=8&&p.every(function(q){return q[1]>=-2&&q[1]<=4;})&&
      a.slice(36,40).every(function(x){return x===0;})&&!holdPending&&V.pieces!==usedPiece;
  }
  function doHold(V) {
    if(!holdSafe(V)){holdNote="上部・空きがあるときだけ使えます";return;}
    var a=V.active, payload={shape:a[1],rotation:a[2],big:a.slice(3,24),small:a.slice(61,82),links:a.slice(40,44)},w=[];
    if(!held) {w.push([0x240,0]);}
    else {
      // 保存時の向き・色・接続情報を戻す．位置は出現位置でそろえる．
      var dx=[0,1,2,3].map(function(i){return sgn(held.big[i*5+4]);});
      var dy=[0,1,2,3].map(function(i){return sgn(held.big[i*5+1]);});
      var left=Math.min.apply(null,dx),right=Math.max.apply(null,dx);
      var x=80+Math.floor((10-(right-left)/8-1)/2)*8-left;
      var y=48-Math.min.apply(null,dy);
      var safe=true;
      for(var i=0;i<4;i++){
        var cx=Math.floor((x+sgn(held.big[5*i+4])-80)/8),cy=Math.floor((y+sgn(held.big[5*i+1])-48)/8);
        if(cx<0||cx>=10||cy>=20||(cy>=-2&&V.board[(cy+2)*16+cx+1]))safe=false;
      }
      if(!safe){holdNote="戻す場所がふさがっています";return;}
      w.push([0x241,held.shape],[0x242,held.rotation]);
      held.big.forEach(function(v,i){w.push([0x243+i,v]);});
      held.small.forEach(function(v,i){w.push([0x27d+i,v]);});
      held.links.forEach(function(v,i){w.push([0x268+i,v]);});
      for(var j=0;j<4;j++)w.push([0x258+j,x],[0x25c+j*2,0],[0x25d+j*2,y],[0x264+j,0]);
      w.push([0x26f,0]);
    }
    holdPending={empty:!held,piece:V.pieces,payload:payload};usedPiece=V.pieces;DS.writes(w);holdNote="反映を確認中";
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { mode: 0, round: 0, speed: 1, blocks: 0, pieces: 0, sc0: 0, sc1: 0, sc2: 0, top0: 0, top1: 0, top2: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      for (var i = 0; i < 4; i++) { if (!("nx" + i in V)) V["nx" + i] = 0; if (!("ny" + i in V)) V["ny" + i] = 0; if (!("nc" + i in V)) V["nc" + i] = 0; }
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      [drawPlay, drawRecord, drawBoard][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if(id === "hold") doHold(DS.V); if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
})();
