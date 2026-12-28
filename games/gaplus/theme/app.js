(function(){
  "use strict";
  var tab=+(DS.q.get("tab")||0),prev=null;
  var save=DS.load("gaplus_ds_ext",{best:0,stages:{},deaths:0});
  function score(V){if(!Array.isArray(V.score))return null;var n=0;for(var i=0;i<V.score.length;i++){var b=V.score[i];if(b!==0&&(b<16||b>25))return null;n=n*10+(b?b-16:0);}return n;}
  function cells(V){if(!DS.ext||!Array.isArray(V.formation)||V.formation.length!==80)return null;var a=[];for(var r=0;r<5;r++)for(var c=0;c<10;c++)a.push(V.formation[r*16+c]);return a;}
  function playing(V){return DS.ext&&V.mode===0x8148&&V.stage>0&&score(V)!==null;}
  function update(V){
    if(!playing(V)){prev=null;return;}
    var sc=score(V),k=String(V.stage),r=save.stages[k]||(save.stages[k]={best:0,deaths:0,visits:0});
    var dirty=false;if(sc>save.best){save.best=sc;dirty=true;}if(sc>r.best){r.best=sc;dirty=true;}
    if(!prev||prev.stage!==V.stage){r.visits++;dirty=true;}
    if(prev&&V.lives<prev.lives&&prev.stage===V.stage){r.deaths+=prev.lives-V.lives;save.deaths+=prev.lives-V.lives;dirty=true;}
    if(dirty)DS.save("gaplus_ds_ext",save);
    prev={stage:V.stage,lives:V.lives};
  }
  function draw(V){
    DS.rect(0,0,320,240,"#09111f");DS.sys("ギャプラス / フライト記録",12,9,13,"c");
    if(!DS.ext){DS.sysWrap("この下画面は自前アプリで使えます．拡張メモリを受信すると，得点・残機・面・敵の残りを表示します．",16,55,288,13,"w",20);DS.tabs(["プレイ","記録"],tab);return;}
    if(tab===0){
      DS.frame(8,32,304,47,"#3e607d","#111e32");
      DS.sys("得点",18,40,10,"g");DS.sys(String(score(V)===null?"—":score(V)),18,55,17,"w");
      DS.sys("面",153,40,10,"g");DS.sys(String(V.stage||"—"),153,55,17,"y");
      DS.sys("予備機",241,40,10,"g");DS.sys(String(V.lives===undefined||V.lives===255?"—":V.lives),241,55,17,"w");
      var a=cells(V),n=a?a.filter(function(x){return x!==0;}).length:null;
      DS.sys("敵の残り　"+(n===null?"—":n),12,89,16,"c");
      if(a) a.forEach(function(v,i){var x=14+i%10*18,y=119+Math.floor(i/10)*15;DS.rect(x,y,14,10,v?(v&128?"#f4ae57":"#6cc9c1"):"#1b293a");});
      DS.sys("水色：編隊",209,120,10,"c");DS.sys("橙色：飛行中",209,138,10,"o");
      DS.sys(playing(V)?"今の面を記録しています":"ゲーム開始を待っています",12,201,10,"g");
      if(n===0)DS.sys("出現前・切替中は 0 表示",209,164,8,"g");
    }else{
      DS.sys("自己ベスト　"+save.best,12,38,17,"y");DS.sys("記録したミス　"+save.deaths,12,65,11,"w");
      DS.sys("面　　　　最高得点　　　　ミス",12,94,11,"c");
      Object.keys(save.stages).sort(function(a,b){return +b-+a;}).slice(0,6).forEach(function(k,i){var r=save.stages[k],y=116+i*15;DS.sys(k,15,y,11,"w");DS.sys(String(r.best),110,y,11,"w");DS.sys(String(r.deaths),244,y,11,"w");});
      if(!Object.keys(save.stages).length)DS.sys("まだ記録はありません",12,122,12,"g");
    }
    DS.tabs(["プレイ","記録"],tab);
  }
  DS.dbg=function(){var a=cells(DS.V);return {score:score(DS.V),remaining:a?a.filter(function(x){return x!==0;}).length:null,save:save,playing:playing(DS.V)};};
  DS.start({update:update,draw:function(g,V){draw(V);},tap:function(id){if(id&&id.indexOf("tab:")===0)tab=+id.slice(4);}});
})();
