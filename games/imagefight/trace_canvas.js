// Canvas API の呼び出しを記録する．ブラウザ不在時のレイアウト点検用（ブラウザ実機試験の代用ではない）．
const fs=require('fs'),path=require('path');
const root=process.argv[2],input=process.argv[3],output=process.argv[4],query=process.argv[5]||'';
let records=[],serial=0,listener;
function canvas(){
 const id=serial++,o={id,width:320,height:240,style:{},getBoundingClientRect:()=>({left:0,top:0,width:320,height:240}),addEventListener:(type,fn)=>{if(type==='pointerdown')listener=fn;}};
 const ctx={};let attrs={font:'10px sans-serif',fillStyle:'#fff',strokeStyle:'#fff',textAlign:'left',lineWidth:1,globalCompositeOperation:'source-over'};
 o.getContext=()=>new Proxy(ctx,{set(t,k,v){attrs[k]=v;records.push([id,'set',k,v]);return true;},get(t,k){
  if(k in attrs)return attrs[k];
  if(k==='measureText')return s=>{const z=+(attrs.font.match(/([\d.]+)px/)||[0,10])[1];return {width:Array.from(String(s)).reduce((n,c)=>n+z*(c.charCodeAt(0)>255?1:.6),0)};};
  return (...a)=>records.push([id,k,...a.map(x=>x&&typeof x==='object'&&'id'in x?{canvas:x.id}:x&&x._src?{image:path.resolve(root,x._src)}:x)]);
 }});
 return o;
}
let main=canvas();
Object.assign(global,{window:global,document:{getElementById:()=>main,createElement:()=>canvas()},location:{search:query},innerWidth:320,innerHeight:240,addEventListener(){},setInterval(){},localStorage:{getItem(){return null},setItem(){}},emulink:{write(){throw Error('Unexpected memory write')},log(){}}});
global.Image=class{set src(v){this._src=v;setImmediate(()=>this.onload&&this.onload());}get width(){return 128}get height(){return 24}};
let scripts=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
let en=new URLSearchParams(query).get('lang')==='en';if(en)scripts.splice(1,0,'en.js');
for(let f of scripts){(0,eval)(fs.readFileSync(path.join(root,f),'utf8'));if(f==='ds.js'&&en)DS.lang='en';}
setTimeout(()=>{
 const data=JSON.parse(fs.readFileSync(input,'utf8')),steps=Array.isArray(data)?data:[{v:data}];
 for(let step of steps){if(step.v)window.updateData(Buffer.from(JSON.stringify({values:step.v,isConnected:true})).toString('base64'),false);}
 DS.redraw();
 // 保持した字体キャンバスも含めて再生する．最終フレームまで同じキャンバスへ描く．
 fs.writeFileSync(output,JSON.stringify({records,error:DS.err||null,missing:Object.keys(DS.missing)}));
 if(DS.err)throw Error(DS.err);
},60);
