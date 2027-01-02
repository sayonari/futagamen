/* 共通部品：拡大縮小，window.app の包み，文，色，題名の組み方，模様，パッド操作 */
'use strict';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function el(html){var t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstChild}
function fnv(s){for(var h=0x811c9dc5,i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x01000193)>>>0;return h}

/* ---- 基準の大きさ：上 1200×720，下 960×720．窓に合わせて全体を拡大縮小 ---- */
var SCALE=1;
function fitStage(){var s=$('#stage');if(!s)return;var w=s.offsetWidth,h=s.offsetHeight;
  SCALE=Math.min(innerWidth/w,innerHeight/h)||1;
  s.style.transform='translate('+(innerWidth-w*SCALE)/2+'px,'+(innerHeight-h*SCALE)/2+'px) scale('+SCALE+')'}
addEventListener('resize',fitStage);

/* ---- アプリの口 ---- */
function has(n){return !!(window.app&&typeof window.app[n]==='function')}
function call(n){if(!has(n))return null;try{var a=Array.prototype.slice.call(arguments,1);return window.app[n].apply(window.app,a)}catch(e){console.error(n,e);return null}}
function callJson(n,def){var r=call(n);if(r==null||r==='')return def;try{return typeof r==='string'?JSON.parse(r):r}catch(e){return def}}
var HANDLERS={};
function on(ev,f){(HANDLERS[ev]=HANDLERS[ev]||[]).push(f)}
window.onApp=function(ev,d){if(typeof d==='string'&&d!==''){try{d=JSON.parse(d)}catch(e){}}
  (HANDLERS[ev]||[]).forEach(function(f){f(d)})};

/* ---- 設定 ---- */
var DEF={lang:'ja',swap:'0',aspect:'square',scale:'int',look:'plain',volume:'100',light:'100',vibe:'1',rewind:'1','list.sort':'kana','list.filter':'all','list.id':'',welcomed:'0'};
var SET={};
function loadSet(o){SET=Object.assign({},DEF,o||callJson('settings',{})||{})}
function put(k,v){v=String(v);SET[k]=v;call('set',k,v)}
function buzz(ms){if(SET.vibe==='1')call('buzz',ms)}

/* ---- 文 ---- */
function en(){return SET.lang==='en'}
function T(k,v){var t=TEXT[k];t=t?t[en()?1:0]:k;return v?t.replace(/\{(\w+)\}/g,function(m,n){return v[n]!=null?v[n]:m}):t}
function applyText(r){MW={};document.documentElement.lang=en()?'en':'ja';$$('[data-t]',r).forEach(function(e){e.textContent=T(e.dataset.t)})}
function enOf(s){return CATALOG_EN[fnv(s||'').toString(16)]}

/* ---- 日づけと時間 ---- */
function fDate(ms){var d=new Date(ms),n=new Date(),a=new Date(d.getFullYear(),d.getMonth(),d.getDate()),b=new Date(n.getFullYear(),n.getMonth(),n.getDate()),k=Math.round((b-a)/864e5);
  return k<=0?T('today'):k===1?T('yesterday'):k<14?T('daysAgo',{n:k}):(d.getFullYear()!==n.getFullYear()?d.getFullYear()+'/':'')+T('date',{m:d.getMonth()+1,d:d.getDate()})}
function fClock(ms){var d=new Date(ms);return d.getHours()+':'+('0'+d.getMinutes()).slice(-2)}
function fPlayed(sec,big){var m=Math.max(1,Math.floor(sec/60)),h=Math.floor(m/60),u=function(n,k){return big?'<b>'+n+'</b><i>'+T(k)+'</i>':n+(en()?' ':'')+T(k)};
  return h?u(h,'hour')+(h<100&&m%60?(en()?' ':'')+u(m%60,'min'):''):u(m,'min')}

/* ---- 色紙：五十音の行（英語では頭文字の組）が色になる ---- */
var ROWS=[['あ','A','#E8472E'],['か','B','#F58A1F'],['さ','C','#FFC928'],['た','D','#A6CF3A'],['な','E–G','#27A35B'],['は','H–K','#14A79F'],['ま','L–M','#58BCEB'],['や','N–P','#2C66D3'],['ら','Q–R','#F285AC'],['わ','S','#B97B45'],['他','T–Z','#8796A0']];
var KROW='あいうえお|かきくけこ|さしすせそ|たちつてと|なにぬねの|はひふへほ|まみむめも|やゆよ|らりるれろ|わをん'.split('|');
function rgb(h){return [1,3,5].map(function(i){return parseInt(h.slice(i,i+2),16)})}
function mix(a,b,t){a=rgb(a);b=rgb(b);return '#'+a.map(function(x,i){return ('0'+Math.round(x+(b[i]-x)*t).toString(16)).slice(-2)}).join('')}
function lum(h){return rgb(h).reduce(function(s,x,i){x/=255;x=x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4);return s+x*[.2126,.7152,.0722][i]},0)}
var INK='#14212B',PAPER='#FCFDFB';
function inkOn(c){var l=lum(c);return 1.05/(l+.05)>=3.6?PAPER:INK}
function colors(g){var c=ROWS[g._row][2],h=fnv(g.id),v=h%3;if(v===1)c=mix(c,'#FFFFFF',.16);if(v===2)c=mix(c,INK,.09);
  return {c:c,t:inkOn(c),l:mix(c,'#FFFFFF',.35),d:mix(c,INK,.24)}}
function colorVars(g){var k=g._c;return '--c:'+k.c+';--t:'+k.t+';--l:'+k.l+';--d:'+k.d}

/* ---- 読みと検索のための整え ---- */
var SMALL={'ぁ':'あ','ぃ':'い','ぅ':'う','ぇ':'え','ぉ':'お','っ':'つ','ゃ':'や','ゅ':'ゆ','ょ':'よ','ゎ':'わ'};
function norm(s){return String(s).normalize('NFKD').toLowerCase().replace(/[\u3099\u309a\u0300-\u036f]/g,'').replace(/[ァ-ヶ]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-96)}).replace(/[ぁぃぅぇぉっゃゅょゎ]/g,function(c){return SMALL[c]}).replace(/[^\p{L}\p{N}]/gu,'').replace(/ー/g,'')}
/* 一覧の1件に，表示用の値を足す */
function dress(g){var m=CATALOG[g.id]||CATALOG[g.id.replace(/_[a-z0-9]+$/,'')]||[];
  g._kana=g.kana||m[0]||g.title;g._kind=g.kind||m[1]||'etc';if(!TEXT[g._kind+'_'])g._kind='etc';
  g._en=g.titleEn||(m[2]||g.title)+(g.ver&&m[2]?' ('+g.ver[1]+')':'');g._title=en()?g._en:g.title;
  g._hl=en()?(g.highlightEn||enOf(g.highlight)||''):(g.highlight||'');
  g._fe=en()?(g.featuresEn||(g.features||[]).map(enOf).filter(Boolean)):(g.features||[]);
  g._cv=en()&&g.caveatsEn?g.caveatsEn:(g.caveats||[]).map(function(s){return en()?enOf(s):s}).filter(Boolean); // 英訳の無い文は英語表示では出さない
  g._cr=g.guest||g.creditJa?(en()?g.creditEn:g.creditJa)||g.author||'':g.original?T('ownCredit'):'';      // 作者と使用条件
  g._pf=(en()?g.panelFeaturesEn:g.panelFeatures)||[];      // ほかの作者の作品で，専用の下画面があるとき
  g._vr=(g.vers||[]).map(function(v){return v[en()?1:0]}).join(en()?', ':'，');      // 動く版の名前（1.2版，1.0版 …）
  g._wn=(en()?g.warnEn:g.warnJa)||'';      // 遊ぶ前の案内（点滅など）
  g._key=norm(en()?g._en:g._kana);
  g._hay=[norm(g._kana),norm(g.title),norm(g._en)];g._words=(g._kana+' '+g.title+' '+g._en).split(/[\s:\-・+＋]+/).map(norm);
  var c=g._key[0]||'';
  if(en()){var i='abc'.indexOf(c);g._row=i>=0&&c?i:c==='d'?3:c>='e'&&c<='g'?4:c>='h'&&c<='k'?5:c>='l'&&c<='m'?6:c>='n'&&c<='p'?7:c>='q'&&c<='r'?8:c==='s'?9:10}
  else{g._row=KROW.findIndex(function(r){return c&&r.indexOf(c)>=0});if(g._row<0)g._row=10}
  g._res=g.hasRom&&(g.canResume!=null?g.canResume:g.last>0);g._c=colors(g);g._p=splitTitle(g._title);return g}

/* ---- 題名を背に縦組みする ---- */
var CJK=/[\u3040-\u30ff\u3400-\u9fff々〆]/;
function splitTitle(t){var m=t.match(/^(.{2,}?)(?:\s+[-–]\s+|:\s+|（)(.+?)）?$/);if(m)return [m[1],m[2]];
  if(CJK.test(t)){m=t.match(/^(\S*[\u3040-\u30ff\u3400-\u9fff]\S*)\s+(.{3,})$/);if(m)return [m[1],m[2]]}
  return [t,'']}
var RUN=/([A-Z]?\d{1,2}(?!\d)|!!|!\?|II{1,2}(?![A-Za-z])|IV(?![A-Za-z])|[A-Z]{2,4}(?![A-Za-z.])|[A-ZΖ](?![A-Za-z.]))/g;
function vert(t){if(!CJK.test(t))return esc(t);
  return esc(t).replace(/(ブラザーズ|クラシック|ランド|てやんでえ|夢冒険|チャンピオン)/g,'<wbr>$1').replace(RUN,function(m){return /^[A-Z]{2,4}$/.test(m)&&!/^(II|III|IV)$/.test(m)?'<u class="up">'+m+'</u>':'<u class="tcy">'+m+'</u>'})}
var MX=document.createElement('canvas').getContext('2d'),MW={};
function latin(t){if(MW[t]==null){MX.font='700 100px '+getComputedStyle(document.body).fontFamily;MW[t]=MX.measureText(t).width/92}return MW[t]} // 欧文は字の幅が書体で違うので実際に測る
function vlen(t){if(!CJK.test(t))return latin(t);var n=0;t=t.replace(RUN,function(m){n+=/^[A-Z]{2,4}$/.test(m)&&!/^(II|III|IV)$/.test(m)?m.length:1;return ''});
  for(var i=0;i<t.length;i++)n+=CJK.test(t[i])||t.charCodeAt(i)>0xff?1:t[i]===' '?.3:.6;return n}
/* 高さ h に入る字の大きさ */
function vfit(t,h,max,min){return Math.max(min,Math.min(max,Math.floor(h/(vlen(t)+.15))))}

/* ---- 折り紙の小さな印：種類 ---- */
var KIND={act:'<path d="M4 3v18l9-9z"/><path d="M11 3v18l9-9z" opacity=".55"/>',stg:'<path d="M12 2 4 21l8-5z"/><path d="m12 2 8 19-8-5z" opacity=".55"/>',
puz:'<path d="M3 3h9v9H3zM12 12h9v9h-9z"/><path d="M3 12h9v9z" opacity=".55"/><path d="M12 3h9v9z" opacity=".55"/>',rpg:'<path d="M12 2 4 7v7l8 8z"/><path d="m12 2 8 5v7l-8 8z" opacity=".55"/>',
adv:'<path d="M2 5l10 3v13L2 18z"/><path d="M22 5 12 8v13l10-3z" opacity=".55"/>',spo:'<path d="M4 2h3v20H4z"/><path d="M8 3h13l-6 5z"/><path d="M8 13h13l-6-5z" opacity=".55"/><path d="M8 3v10l7-5z" opacity=".8"/>',
fgt:'<path d="M2 4v16l9-8z"/><path d="M22 4v16l-9-8z" opacity=".55"/>',etc:'<path d="M3 3h18L3 21z"/><path d="M21 3v18H3z" opacity=".55"/>'};
/* 機種の札：背のいちばん下に貼る */
var SYSTAG={nes:['FC','NES'],sfc:['SFC','SNES'],gb:['GB','GB']};
function sysOf(g){return SYSTAG[g.sys]?g.sys:'nes'}
function sysTag(g){var s=sysOf(g);return '<span class="sy '+s+'">'+SYSTAG[s][en()?1:0]+'</span>'}
function kindIcon(k,s){return '<svg class="ki" viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="currentColor">'+(KIND[k]||KIND.etc)+'</svg>'}

/* 背（棚の一本） */
function spineInner(g,h){var p=g._p,H=h-70,two=p[1]!=='',a,b='';
  if(g.fav)H-=14;a=vfit(p[0],H,!CJK.test(p[0])?25:two?25:31,two?13:15);var w='';
  if(two){var s=vfit(p[1],H,16,14);var sw=vlen(p[1])*s>H;if(sw)a=Math.min(a,22);b='<i'+(sw?' class="w"':'')+' style="font-size:'+s+'px">'+vert(p[1])+'</i>'}
  else if(vlen(p[0])*a>H-2){a=CJK.test(p[0])?20:18;w=' class="w"'} // 長い1本ものは2行に折る
  return '<div class="tx" style="height:'+H+'px"><b'+w+' style="font-size:'+a+'px">'+vert(p[0])+'</b>'+b+'</div>'+(g.writes?'<span class="dot"></span>':'')+kindIcon(g._kind,22)+sysTag(g)+'<span class="ear"></span>'}
function spineClass(g){return 'sp'+(g.hasRom?'':' no')+(g.fav?' fv':'')+(g.writes?' wr':'')}

/* ---- id から作る折り紙の模様．tone：'art'（絵の代わり）／'bg'（背景の地） ---- */
function art(cv,g,tone){var x=cv.getContext('2d'),W=cv.width,H=cv.height,k=g._c,r=fnv(g.id+'/fold'),
  rnd=function(n){r^=r<<13;r>>>=0;r^=r>>>17;r^=r<<5;r>>>=0;return r%n},n=8,cw=W/n,ch=H/n,i,j;
  var alt=ROWS[(g._row+3+rnd(5))%10][2],pal=tone==='bg'?[k.c,mix(k.c,'#FFFFFF',.10),mix(k.c,INK,.05),k.c,mix(k.c,'#FFFFFF',.05)]:[k.c,k.l,k.d,PAPER,alt];
  x.fillStyle=pal[0];x.fillRect(0,0,W,H);
  var tri=function(p,c){x.fillStyle=c;x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(p[2],p[3]);x.lineTo(p[4],p[5]);x.closePath();x.fill()};
  for(j=0;j<n/2;j++)for(i=0;i<n/2;i++){var a=pal[rnd(5)],b=pal[rnd(5)],d=rnd(2),q=rnd(4)===0;
    [[0,0],[1,0],[0,1],[1,1]].forEach(function(m){var X=m[0]?W-(i+1)*cw:i*cw,Y=m[1]?H-(j+1)*ch:j*ch,f=d^m[0]^m[1],R=X+cw+.5,B=Y+ch+.5;
      if(f){tri([X,Y,R,Y,X,B],a);tri([R,Y,R,B,X,B],b)}else{tri([X,Y,R,Y,R,B],a);tri([X,Y,R,B,X,B],b)}
      if(q&&tone!=='bg'){x.fillStyle=b;x.save();x.translate(X+cw/2,Y+ch/2);x.rotate(Math.PI/4);x.fillRect(-cw/4,-cw/4,cw/2,cw/2);x.restore()}})}
  if(tone!=='bg'){x.fillStyle='rgba(20,33,43,.05)';x.fillRect(0,H/2,W,H/2);} // 中央の折り目
  return cv}

/* ---- 題字：紙テープを折って作った文字 ---- */
var LOGO=[[0,[[8,18,90,18],[82,10,70,58],[74,52,28,94]]],[2,[[44,4,12,54],[32,20,90,20],[83,12,70,60],[74,54,24,96],[38,44,70,66]]],[4,[[6,32,82,32],[75,24,68,92],[72,86,48,84],[42,6,36,58],[38,52,10,94],[84,0,92,15,11],[100,-6,108,9,11]]],[6,[[80,6,58,58],[63,52,12,94],[24,34,84,86]]],[7,[[12,14,40,34],[90,22,64,68],[70,62,14,92]]]];
function logoSvg(w){var o='';LOGO.forEach(function(L,n){L[1].forEach(function(s,i){var c=ROWS[L[0]][2];c=i%2?mix(c,INK,.2):c;
  o+='<line x1="'+(s[0]+n*122)+'" y1="'+s[1]+'" x2="'+(s[2]+n*122)+'" y2="'+s[3]+'" stroke="'+c+'"'+(s[4]?' stroke-width="'+s[4]+'"':'')+' style="--i:'+(n*2+i)+'" pathLength="1"/>'})});
  if(en())o+='<text x="2" y="156" textLength="590" lengthAdjust="spacing" font-family="Roboto,Helvetica Neue,Arial,sans-serif" font-size="58" font-weight="800" fill="'+INK+'" stroke="none">FUTAGAMEN</text>'; // カタカナが読めない人のため
  return '<svg class="logo" viewBox="-4 -8 604 '+(en()?170:112)+'" width="'+w+'" fill="none" stroke-width="17">'+o+'</svg>'}

/* ---- 重なる画面とパッド操作 ----
   層 {el, key(k)→処理したら true, close()}．いちばん上の層だけが操作を受ける．
   押せる物には data-f を付ける．十字キーでいちばん近い物へ動き，A は click と同じ． */
var LAYERS=[];
function layer(l){LAYERS.push(l);if(l.html){l.el=el(l.html);$('#stage').appendChild(l.el)}applyText(l.el);
  var f=$('[data-first]',l.el)||$('[data-f]',l.el);if(f)focusOn(f,l.el);return l}
function unlayer(l){var i=LAYERS.indexOf(l);if(i<0)return;LAYERS.splice(i,1);if(l.onclose)l.onclose();
  if(l.html){l.el.classList.add('out');l.el.style.pointerEvents='none';setTimeout(function(){l.el.remove()},160)}}
function focusOn(e,root){$$('.fo',root||document).forEach(function(x){x.classList.remove('fo')});if(e){e.classList.add('fo');
  var sc=e.closest('.scroll');if(sc){var a=e.offsetTop-12,b=e.offsetTop+e.offsetHeight+12;if(a<sc.scrollTop)sc.scrollTop=a;else if(b>sc.scrollTop+sc.clientHeight)sc.scrollTop=b-sc.clientHeight;
    var c=e.offsetLeft,d=c+e.offsetWidth;if(sc.scrollWidth>sc.clientWidth){if(c<sc.scrollLeft)sc.scrollLeft=c-20;else if(d>sc.scrollLeft+sc.clientWidth)sc.scrollLeft=d-sc.clientWidth+20}}}}
function move(root,k){var cur=$('.fo',root),all=$$('[data-f]',root).filter(function(e){return !e.disabled&&e.offsetParent!==null});if(!all.length)return null;
  if(!cur||all.indexOf(cur)<0){focusOn(all[0],root);return all[0]}
  var a=cur.getBoundingClientRect(),best=null,bs=1e9,h=k==='left'||k==='right',s=k==='right'||k==='down'?1:-1;
  all.forEach(function(e){if(e===cur)return;var b=e.getBoundingClientRect(),
    d=h?(s>0?b.left-a.right:a.left-b.right):(s>0?b.top-a.bottom:a.top-b.bottom);if(d<-6)return;
    var o=h?Math.max(0,Math.max(a.top,b.top)-Math.min(a.bottom,b.bottom)):Math.max(0,Math.max(a.left,b.left)-Math.min(a.right,b.right)),
    c=h?Math.abs(a.top+a.bottom-b.top-b.bottom)/2:Math.abs(a.left+a.right-b.left-b.right)/2,sc=Math.max(0,d)+o*4+c*.2;
    if(sc<bs){bs=sc;best=e}});
  if(best){focusOn(best,root);buzz(4)}return best}
on('key',function(k){if(k&&k.key)k=k.key;if(k==='back')k='b';document.body.classList.add('pad');var l=LAYERS[LAYERS.length-1];if(!l)return;
  if(l.key&&l.key(k))return;
  if(k==='up'||k==='down'||k==='left'||k==='right')move(l.el,k);
  else if(k==='a'){var f=$('.fo',l.el);if(f&&!f.disabled){f.classList.add('hit');setTimeout(function(){f.classList.remove('hit')},120);f.click()}}
  else if(k==='b'&&l.close)l.close()});
addEventListener('pointerdown',function(){document.body.classList.remove('pad')},true);
addEventListener('contextmenu',function(e){e.preventDefault()});

function confirmBox(q,t,yes,f){var l;l=layer({html:'<div class="veil"><div class="ask"><h2>'+esc(q)+'</h2><p>'+esc(t)+'</p><div class="row"><button class="bt" data-f data-no>'+T('cancel')+'</button><button class="bt pri" data-f data-first data-yes>'+esc(yes)+'</button></div></div></div>',close:function(){unlayer(l)}});
  $('[data-no]',l.el).onclick=l.close;$('[data-yes]',l.el).onclick=function(){l.close();f()}}
on('toast',function(d){var g=$('#go');if(g)g.remove();if(d&&d.text)toast(d.text)});
var toastT;function toast(s){var o=$('.toast');if(o)o.remove();o=el('<div class="toast">'+esc(s)+'</div>');$('#stage').appendChild(o);clearTimeout(toastT);toastT=setTimeout(function(){o.remove()},1800)}
