// ゲームの絵を描く．見え方（そのまま・ブラウン管ふう・やわらかく）は Android 版と同じ式．GPLv3
const VS = "#version 300 es\nout vec2 uv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}";
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 P; uniform int look;      // P＝絵の大きさ（ゲームボーイは 160×144．描き場の左上だけを使う）
const vec2 S=vec2(256.,240.);
vec3 sharp(vec2 p){vec2 w=fwidth(p),f=floor(p-.5)+.5,d=p-f;d=clamp((d-.5)/max(w,vec2(1e-4))+.5,0.,1.);return texture(t,clamp(f+d,vec2(.5),P-.5)/S).rgb;}
void main(){
  vec2 p=uv*P; vec3 c;
  if(look==2){c=texture(t,clamp(p,vec2(.5),P-.5)/S).rgb;}
  else if(look==1){
    vec2 e=uv*2.-1.; e*=1.+vec2(e.y*e.y,e.x*e.x)*vec2(.012,.018); vec2 u=e*.5+.5;
    if(u.x<0.||u.x>1.||u.y<0.||u.y>1.){o=vec4(0,0,0,1);return;}
    p=u*P; c=sharp(p); vec3 g=vec3(0); for(int i=-2;i<=2;i++)g+=texture(t,clamp(p+vec2(float(i)*.9,0.),vec2(.5),P-.5)/S).rgb*(i==0?.3:abs(i)==1?.22:.13); c=mix(c,g,.45);
    float l=dot(c,vec3(.3,.6,.1)),d=abs(fract(p.y)-.5)*2.; c*=mix(1.,1.-.62*d*d,1.-.45*l);
    float m=mod(gl_FragCoord.x,3.); c*=vec3(m<1.?1.:.86,m>=1.&&m<2.?1.:.86,m>=2.?1.:.86); c*=1.32;
    vec2 q=u*(1.-u); c*=pow(16.*q.x*q.y*4.,.10);
  } else c=sharp(p);
  o=vec4(c,1);
}`;
export class Video {
  constructor(cv) { this.cv = cv; this.look = 0; this.w = 256; this.h = 240; this.px = new Uint8Array(256 * 240 * 4); this.drawn = 0; this.raf = 0; this.gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false }); if (this.gl) { this.setup(); cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; }); cv.addEventListener("webglcontextrestored", () => { this.lost = false; this.setup(); this.draw(); }); } else { this.c2 = cv.getContext("2d", { alpha: false }); this.small = document.createElement("canvas"); this.small.width = 256; this.small.height = 240; } }
  setup() {
    const g = this.gl, sh = (k, s) => { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); return h; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) console.error("shader", g.getProgramInfoLog(p));
    g.useProgram(p); this.uLook = g.getUniformLocation(p, "look"); this.uP = g.getUniformLocation(p, "P"); g.bindVertexArray(g.createVertexArray()); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, 256, 240);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
  }
  /** 絵の大きさ（機種で決まる） */
  view(w, h) { this.w = w; this.h = h; this.ask(); }
  /** 新しい絵を受け取り，次の描き替えで出す */
  put(b) { this.px.set(b); this.ask(); }
  clear() { for (let i = 0; i < this.px.length; i++) this.px[i] = i & 3 ^ 3 ? 0 : 255; this.ask(); }
  ask() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  size(w, h) { if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; this.draw(); } }
  draw() {
    this.drawn++; const w = this.cv.width, h = this.cv.height;
    if (!this.gl) { const s = this.small.getContext("2d"); s.putImageData(new ImageData(new Uint8ClampedArray(this.px), 256, 240), 0, 0); this.c2.imageSmoothingEnabled = this.look === 2; this.c2.drawImage(this.small, 0, 0, this.w, this.h, 0, 0, w, h); return; }
    if (this.lost) return; const g = this.gl; g.viewport(0, 0, w, h); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 256, 240, g.RGBA, g.UNSIGNED_BYTE, this.px); g.uniform1i(this.uLook, this.look); g.uniform2f(this.uP, this.w, this.h); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
}
/** RGBA → PNG（保存枠の見出し絵） */
export async function png(px, w = 256, h = 240) { const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(px), 256, 240), 0, 0); const b = await new Promise((r) => c.toBlob(r, "image/png")); return b ? new Uint8Array(await b.arrayBuffer()) : null; }
