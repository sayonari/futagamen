// ブラウザが起動しない環境用．実際のテーマのCanvas命令を記録する（ブラウザ画像ではない）．
// node games/zgundam/check_canvas.js THEME VALUES.json '?tab=0' > .cache/<id>/canvas.json
const fs=require('fs'),path=require('path');
const root=process.argv[2],input=JSON.parse(fs.readFileSync(process.argv[3])),values=input.values||input,buffers=[],store=input.storage||{};
function canvas(){
 const b={id:buffers.length,width:320,height:240,ops:[],style:{},addEventListener(){},getBoundingClientRect(){return {left:0,top:0,width:320,height:240};}};buffers.push(b);
 let st={fillStyle:'#000',font:'10px sans',textAlign:'left',globalAlpha:1},stack=[];
 const methods={measureText(s){let n=parseFloat(st.font)||10;return {width:[...String(s)].reduce((a,c)=>a+(c.charCodeAt(0)<128?0.6:1)*n,0)};},save(){stack.push({...st});},restore(){st=stack.pop()||st;},setTransform(){},clearRect(...a){b.ops=[];},drawImage(im,...a){b.ops.push({op:'image',src:im.id!==undefined?{buffer:im.id}:{file:im.src},a,s:{...st}});}};
 const ctx=new Proxy({}, {get(t,k){return methods[k]||(k in st?st[k]:(...a)=>b.ops.push({op:k,a,s:{...st}}));},set(t,k,v){st[k]=v;return true;}});b.getContext=()=>ctx;return b;
}
const cv=canvas();globalThis.window=globalThis;globalThis.document={getElementById:()=>cv,createElement:canvas};
globalThis.location={search:process.argv[4]||''};globalThis.innerWidth=320;globalThis.innerHeight=240;globalThis.addEventListener=()=>{};globalThis.setInterval=()=>0;
globalThis.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v};globalThis.emulink={write(){throw Error('read-only capture');}};
globalThis.Image=class{set src(v){this._src=path.resolve(root,v);const d=fs.readFileSync(this._src);this.width=this.naturalWidth=d.readUInt32BE(16);this.height=this.naturalHeight=d.readUInt32BE(20);setImmediate(()=>this.onload&&this.onload());}get src(){return this._src;}};
for(const m of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="([^"]+)"/g))(0,eval)(fs.readFileSync(path.join(root,m[1]),'utf8'));
setTimeout(()=>{for(let i=0;i<3;i++)window.updateData(Buffer.from(JSON.stringify({values,isConnected:true})).toString('base64'),false);cv.ops=[];DS.redraw();if(DS.err)throw Error(DS.err);console.log(JSON.stringify({buffers:buffers.map(b=>({width:b.width,height:b.height,ops:b.ops})),store}));},60);
