// 実際の DS と app.js の Canvas 呼び出しを記録する．ブラウザ撮影の代わりではなく，制限環境の描画検査用．
const fs=require('fs'),path=require('path');
const dir=process.argv[2],input=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));let surfaces=[],listeners={},writes=[];
function surface(){
 const c={id:surfaces.length,width:320,height:240,style:{},ops:[],addEventListener:(k,f)=>{listeners[k]=f;},getBoundingClientRect:()=>({left:0,top:0,width:320,height:240})};surfaces.push(c);
 const ctx={fillStyle:'#fff',strokeStyle:'#fff',font:'10px sans-serif',textAlign:'left',textBaseline:'top',globalCompositeOperation:'source-over',lineWidth:1};
 function log(op,args){c.ops.push({op,args,fill:ctx.fillStyle,stroke:ctx.strokeStyle,font:ctx.font,align:ctx.textAlign,composite:ctx.globalCompositeOperation,lineWidth:ctx.lineWidth});}
 for(const k of ['fillRect','strokeRect','clearRect','fillText','beginPath','arc','fill','moveTo','lineTo','stroke','closePath'])ctx[k]=(...a)=>log(k,a);
 ctx.drawImage=(im,...a)=>log('drawImage',[im.id===undefined?{src:im.src}:{canvas:im.id},...a]);
 ctx.setTransform=()=>{c.ops=[];};ctx.measureText=s=>({width:Array.from(String(s)).reduce((a,ch)=>a+(/[\u0000-\u007f]/.test(ch)?0.6:1),0)*(parseFloat(ctx.font.match(/[\d.]+px/)?.[0])||10)});
 c.getContext=()=>ctx;return c;
}
const cv=surface();globalThis.window=globalThis;globalThis.document={getElementById:()=>cv,createElement:surface};globalThis.location={search:process.argv[4]||''};
globalThis.innerWidth=320;globalThis.innerHeight=240;globalThis.addEventListener=()=>{};globalThis.setInterval=()=>0;
const storage={};globalThis.localStorage={getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=String(v)};
globalThis.Image=class {set src(v){this._src=path.resolve(dir,v);this.width=128;this.height=24;setImmediate(()=>this.onload&&this.onload());}get src(){return this._src;}};
globalThis.emulink={write:(a,n,v)=>writes.push([a,v]),log:()=>{}};
for(const name of ['ds.js','app.js'])(0,eval)(fs.readFileSync(path.join(dir,name),'utf8'));
setTimeout(()=>{
 for(const step of Array.isArray(input)?input:[{v:input}]){
  if(step.v)updateData(Buffer.from(JSON.stringify({values:step.v,isConnected:true})).toString('base64'),false);
  DS.redraw();if(step.tap)listeners.pointerdown({clientX:step.tap[0],clientY:step.tap[1],preventDefault(){}});
 }
 DS.redraw();process.stdout.write(JSON.stringify({surfaces:surfaces.map(c=>({id:c.id,width:c.width,height:c.height,ops:c.ops})),errors:DS.err||null,writes}));
},50);
