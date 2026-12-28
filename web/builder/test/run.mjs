// ヘッドレス Chrome（作業用の別プロファイル）で素材を作り，out/<id>/ に書き出す．  node web/builder/test/run.mjs <出力先> <id>…|all [--jobs 2] [--core 別のコアのフォルダ] [--cache]
import { spawn, execFileSync } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { serve } from "./server.mjs";
const A = process.argv.slice(2), opt = k => { const i = A.indexOf("--" + k); return i < 0 ? null : A.splice(i, 2)[1]; }, jobs = +(opt("jobs") || 1), core = opt("core"), cache = A.includes("--cache") && A.splice(A.indexOf("--cache"), 1), [out, ...want] = A;
const R = path.resolve(import.meta.dirname, "../../.."), B = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../packs/builds.json"))), ids = want[0] === "all" || want[0] === "odd" || want[0] === "even" ? Object.keys(B).sort((a, b) => B[a].frames - B[b].frames).filter((_, i) => want[0] === "all" || i % 2 === +(want[0] === "odd")) : want;
process.on("SIGTERM", () => { ch.kill(); process.exit(1); });
const srv = await serve(0, { core }), port = srv.address().port, prof = fs.mkdtempSync(path.join(os.tmpdir(), "fg-builder-"));
const ch = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--user-data-dir=" + prof, "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const ws = await new Promise((ok, ng) => { let s = ""; ch.stderr.on("data", d => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) ok(m[0]); }); ch.on("exit", () => ng(Error(s))); });
const W = new WebSocket(ws, { }); await new Promise(r => W.onopen = r); let n = 0; const wait = new Map(); W.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const [ok, ng] = wait.get(m.id); wait.delete(m.id); m.error ? ng(Error(m.error.message)) : ok(m.result); } };
const cdp = (method, params = {}, sessionId) => new Promise((ok, ng) => { wait.set(++n, [ok, ng]); W.send(JSON.stringify({ id: n, method, params, sessionId })); });
export const page = async url => { const { targetId } = await cdp("Target.createTarget", { url }), { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true }); await new Promise(r => setTimeout(r, 1000)); return async x => { const r = await cdp("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }; };
fs.mkdirSync(path.join(out, "result"), { recursive: true });
// 機械が混んでいても比べられるよう，経過時間のほかに CPU 時間と実メモリの最大も測る（--jobs 1 のとき）
const procs = async () => (await cdp("SystemInfo.getProcessInfo")).processInfo.filter(p => p.type === "renderer"), cpu = async () => (await procs()).reduce((a, p) => a + p.cpuTime, 0);
let rss = 0; setInterval(async () => { try { const ids = (await procs()).map(p => p.id); rss = Math.max(rss, execFileSync("ps", ["-o", "rss=", "-p", ids.join(",")]).toString().trim().split(/\s+/).reduce((a, b) => a + +b, 0) / 1024); } catch {} }, 1000);
const q = [...ids]; const t0 = Date.now();
await Promise.all(Array.from({ length: jobs }, async () => {
  const ev = await page(`http://127.0.0.1:${port}/web/builder/test/blank.html`); await ev(`import("/web/builder/index.js").then(m=>{window.B=new m.Builder({debug:true})})`);
  for (let id; (id = q.shift()); ) {
    const beat = setInterval(async () => console.log("   …", id, await ev("window.P")), 60000), c0 = await cpu(); rss = 0;
    const r = await ev(`(async()=>{const t=performance.now();try{const rom=new Uint8Array(await(await fetch(${JSON.stringify("/roms/" + encodeURIComponent(B[id].rom))})).arrayBuffer());let mx=0,ps=0;const x=await B.build(${JSON.stringify(id)},rom,p=>{ps++;if(p.percent<mx)window.back=(window.back||0)+1;mx=p.percent;window.P=p.percent+'% '+p.name+' '+p.frames});
      window.F=x.files;return{ok:true,ms:Math.round(performance.now()-t),stat:x.stat,key:x.buildKey,names:Object.keys(x.files),bytes:Object.values(x.files).reduce((a,b)=>a+b.length,0),progress:ps}}catch(e){return{ok:false,ms:Math.round(performance.now()-t),error:String(e),code:e.code,log:(e.log||"").slice(-3000)}}})()`);
    if (r.ok) { const d = path.join(out, id); fs.rmSync(d, { recursive: true, force: true }); for (const f of r.names) { const b = await ev(`(async()=>{const r=new FileReader();r.readAsDataURL(new Blob([F[${JSON.stringify(f)}]]));await new Promise(k=>r.onload=k);return r.result.split(",")[1]||""})()`); const p = path.join(d, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(b, "base64")); } }
    clearInterval(beat); r.cpu = await cpu() - c0; r.rss = Math.round(rss); fs.writeFileSync(path.join(out, "result", id + ".json"), JSON.stringify(r)); console.log(id.padEnd(18), r.ok ? `ok ${(r.ms / 1000).toFixed(1)}秒（CPU ${r.cpu.toFixed(1)}秒 実${r.rss}MB） ${r.names.length}個 ${r.stat.frames}コマ（予定 ${B[id].frames}） ${Math.round(r.stat.heap / 1e6)}MB start ${Math.round(r.stat.startMs)}ms ` + r.stat.steps.map(s => s.step + " " + s.ms).join(" / ") : "NG " + r.error + "\n" + r.log);
  }
}));
console.log("計 %d 秒", Math.round((Date.now() - t0) / 1000)); try { await cdp("Browser.close"); } catch {} srv.close(); setTimeout(() => { fs.rmSync(prof, { recursive: true, force: true }); process.exit(0); }, 1500);
