const fs=require('fs');(async()=>{const M=await require(require('path').join(__dirname,'../.cache/core/web/mesen.js'))();M.FS.mkdir('/save');M.FS.mkdir('/rom');
const rom=fs.readFileSync(process.argv[2]);M.FS.writeFile('/rom/game.nes',rom);const p=M._malloc(rom.length);M.HEAPU8.set(rom,p);const c=M.stringToNewUTF8('/rom/game.nes');
console.log('load',M._w_load(c,p,rom.length,1),M._w_fps(),M._w_rate());let t=performance.now();for(let i=0;i<600;i++){M._w_run(1,0);if(i==599)console.log('audio',M._w_audio_len());M._w_audio_clear()}console.log('ms/frame',(performance.now()-t)/600);
const f=M._w_frame();fs.writeFileSync(process.argv[3],Buffer.from(M.HEAPU8.buffer,f,256*240*4))})()
