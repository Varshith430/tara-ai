// Tara's face: one calm picture, nine mouth shapes, closed eyes and six real expressions, melted together live on the graphics chip (WebGL2).
// draw(s): s.e = how much of each expression (happy, laugh, sad, wow, tease, think) is on her upper face, s.g = how much each mouth pulls the skin (nine sounds, then the six expressions),
// s.c = how much of its picture is seen, plus blink, eyes, head and breath. Every picture is matched point by point (work/build_feel.py), so the skin really moves and does not just fade.
const cub = (p, x) => { // smooth line through a few points
  if (x <= p[0][0]) return p[0][1]; const n = p.length; if (x >= p[n - 1][0]) return p[n - 1][1];
  let i = 0; while (x > p[i + 1][0]) i++; const a = p[Math.max(0, i - 1)][1], b = p[i][1], c = p[i + 1][1], d = p[Math.min(n - 1, i + 2)][1], t = (x - p[i][0]) / (p[i + 1][0] - p[i][0]);
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
};
const L = (x0, st, ys) => ys.map((y, i) => [x0 + i * st, y]);
const EYES = { // measured on the pictures: upper lash line, lid fold, lower lid; then closed line and closed fold
  up: [L(1140, 10, [555, 549, 541, 533.5, 527.5, 522, 519, 519, 521, 523.5, 528, 536, 544, 549.5, 553]), L(1408, 10, [553, 549, 541.5, 534, 527, 522, 520, 519, 519, 520.5, 524, 529, 536, 544, 550])],
  fold: [L(1140, 10, [543, 528, 517, 510, 506, 504, 503, 502.5, 503, 505, 510, 518, 528, 540, 549]), L(1408, 10, [546, 533, 522, 512, 505, 502.5, 502, 502, 503, 505, 507.5, 511, 516, 524, 535])],
  low: [L(1140, 10, [555, 553, 551.5, 554, 557, 559, 560, 560, 559.5, 558.5, 557.5, 556.5, 556, 555, 553.5]), L(1408, 10, [554, 556, 557.5, 558.5, 559, 560, 560.5, 561, 561, 560, 558, 555, 552, 550.5, 551.5])],
  shut: [L(1140, 10, [559, 559, 559.5, 560, 560, 559.5, 558.5, 557, 555, 553, 551, 550, 550, 550, 551]), L(1408, 10, [551, 552, 551, 550, 550.5, 552, 554, 556, 558, 559, 559.5, 559.5, 559, 558.5, 558])],
  sfold: [L(1140, 10, [543, 535, 530, 526, 521, 519, 517.5, 517, 518, 519.5, 523, 528, 533, 540, 547]), L(1408, 10, [547, 538, 530, 523, 519, 516, 514.5, 514.5, 515, 517, 519.5, 524, 529, 534, 541])],
};
const VQ = `#version 300 es
in vec2 p; out vec2 q; uniform vec4 r; uniform vec2 S; void main(){ q = r.xy + p*r.zw; gl_Position = vec4(q/S*2.-1., 0., 1.); }`;
const DIS = `
uniform highp sampler2DArray M; uniform vec2 A0, Z, GN; uniform float D;
vec2 dis(vec2 a, float n){ return texture(M, vec3(((a-A0)/D+.5)/GN, n)).xy; }`, MO = `
float mo(vec2 a){ float dx = abs(a.x-1351.), dy = a.y-815.; return dy < 0. ? 1.-smoothstep(165., 245., length(vec2(dx, dy*1.55))) : 1.-smoothstep(165., 245., dx)*(1.-smoothstep(0., 140., dy)); }`;
// one net over the whole face: the lower part follows the mouth, the upper part follows the feeling, the cheeks are in between
const VM = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 p; uniform highp sampler2DArray M; uniform float g[15], e[6], cs, D; uniform vec2 S, A0; out vec2 v;${MO}
void main(){ ivec2 i = ivec2(p); v = A0+p*D; vec2 r = texelFetch(M, ivec3(i,0), 0).xy, u = r, m = cs*texelFetch(M, ivec3(i,9), 0).xy;
 for(int n=0;n<9;n++) m += g[n]*texelFetch(M, ivec3(i,n), 0).xy;
 for(int n=0;n<6;n++){ vec2 f = texelFetch(M, ivec3(i,10+n), 0).xy; m += g[9+n]*f; u += e[n]*(f-r); }
 vec2 q = v+mix(u, m, mo(v)); gl_Position = vec4(q/S*2.-1., 0., 1.); }`;
const FM = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 v; uniform sampler2DArray T; uniform sampler2D K; uniform vec2 R0; uniform float c[15], g[15]; out vec4 o;${DIS}${MO}
void main(){ vec4 m = texture(K, (v-A0)/Z); float al = m.b*mo(v), cl = mix(1., .06, m.g), W = 0., op = 0.; vec3 s = vec3(0.); if (al < .003) discard;
 for(int n=0;n<15;n++){ bool shut = n < 2 || n == 11 || n == 13 || n == 14; if (!shut) op += g[n]; if (c[n] < .002) continue; float w = c[n]*(shut ? cl : 1.); vec2 f = v+dis(v, float(n < 9 ? n : n+1)); s += w*texture(T, vec3((f-R0)/640., float(n))).rgb; W += w; }
 s /= max(W, 1e-4); s *= mix(1., mix(.30, 1., smoothstep(.04, .5, op)), m.g);            // a nearly closed mouth is dark inside
 o = vec4(s, al); }`;
const FC = `#version 300 es
precision highp float; in vec2 q; uniform sampler2D R; uniform vec2 S; out vec4 o; void main(){ o = vec4(texture(R, q/S).rgb, 1.); }`;
const FE = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 v; uniform sampler2DArray U; uniform sampler2D K, B, E; uniform float e[6], k, wd; uniform vec2 gz; out vec4 o;${DIS}
vec3 pic(vec2 a, float n, float l){ return texture(U, vec3((a+dis(a, n)-A0)/Z, l)).rgb; }
vec3 op(vec2 a){ float r = 1.; vec3 s = vec3(0.); for(int n=0;n<6;n++) if(e[n] > .003){ r -= e[n]; s += e[n]*pic(a, float(10+n), float(n+1)); } return s+max(r, 0.)*pic(a, 0., 0.); }
vec3 cl(vec2 a){ return texture(B, (a-vec2(1090.,420.))/vec2(520.,220.)).rgb; }
float ln(float x, float r){ return texture(E, vec2((x-1090.)/520., (r+.5)/6.)).r; }
void main(){ float al = texture(K, (v-A0)/Z).r; if (al < .003) discard; vec3 col = op(v);
 float ed = smoothstep(1090., 1118., v.x)*(1.-smoothstep(1580., 1608., v.x))*smoothstep(422., 450., v.y)*(1.-smoothstep(600., 636., v.y));
 if (ed > 0.) { float x = v.x, y = 541.+(v.y-541.)*(1.-wd*exp(-pow((v.y-541.)/30., 2.))), up = ln(x,0.), fo = ln(x,1.), lo = ln(x,2.), sh = ln(x,3.), sf = ln(x,4.), w = ln(x,5.);
  float K1 = k*w, lid = mix(up, sh, K1), cr = mix(fo, sf, K1), t; vec3 a, b;
  if (y < lid) { float h = (y-cr)/max(lid-cr, 1.); t = smoothstep(0., .7, K1);
   if (h >= 0.) { a = op(vec2(x, mix(fo, up, h))); b = cl(vec2(x, mix(sf, sh, h))); }
   else { float f = smoothstep(462., cr, y); a = op(vec2(x, y-(cr-fo)*f)); b = cl(vec2(x, y-(cr-sf)*f)); t *= smoothstep(446., 482., y); }
  } else { float cy = (up+lo)*.5, px = x < 1344. ? 1209. : 1473., in_ = smoothstep(0., 5., y-lid)*smoothstep(0., 5., lo-y);
   vec2 m = gz*exp(-pow((x-px)/40., 2.))*in_; a = op(vec2(x, y)-m); b = cl(vec2(x, sh+(y-lid)));
   float h = y-lid; t = max(smoothstep(.6, 1., K1), smoothstep(0., .35, K1)*(1.-smoothstep(1., 3.+15.*K1, h))); a *= 1.-.45*smoothstep(0., .5, K1)*exp(-h/9.); }
  col = mix(col, mix(col, mix(a, b, t), smoothstep(0., .6, w)), ed); }
 o = vec4(col, al); }`;
const VP = `#version 300 es
precision highp float; in vec2 p; uniform sampler2D C; uniform vec2 S, tr, sway, V0, V1; uniform vec3 rot; uniform float br, brow, zm, bs; uniform vec4 fx; out vec2 q;
void main(){ q = p; vec4 m = texture(C, p/S); float hd = m.r, z = m.g*330.*zm, ch = m.b; vec2 a = p-vec2(1344.,640.);
 float sy = sin(rot.x), sp = sin(rot.y); vec2 d = vec2(a.x*(cos(rot.x)-1.)+z*sy, a.y*(cos(rot.y)-1.)-z*sp);
 vec2 b = p-vec2(1344.,1010.); float cr = cos(rot.z), sr = sin(rot.z); d += vec2(b.x*cr-b.y*sr, b.x*sr+b.y*cr)-b; d += tr; d *= hd;
 d += (1.-hd)*sway*smoothstep(1512., 1100., p.y); d += ch*br*vec2(.0045*(p.x-1344.), -5.);
 vec2 e1 = (p-vec2(1210.,463.))/vec2(95.,40.), e2 = (p-vec2(1476.,463.))/vec2(95.,40.); d.y -= brow*(exp(-dot(e1,e1))+exp(-dot(e2,e2)));
 vec2 i1 = (p-vec2(1276.,468.))/vec2(56.,46.), i2 = (p-vec2(1412.,466.))/vec2(56.,46.), o1 = (p-vec2(1148.,468.))/vec2(64.,46.), o2 = (p-vec2(1550.,466.))/vec2(64.,46.), c1 = (p-vec2(1192.,664.))/vec2(88.,62.), c2 = (p-vec2(1502.,664.))/vec2(88.,62.); float I = exp(-dot(i1,i1)), J = exp(-dot(i2,i2));
 d.y -= fx.x*(I+J) + fx.y*(exp(-dot(o1,o1))+exp(-dot(o2,o2))) + fx.w*(exp(-dot(c1,c1))+exp(-dot(c2,c2))); d.y -= max(-bs,0.)*(.7*exp(-dot(e1,e1))+exp(-dot(o1,o1))) + max(bs,0.)*(.7*exp(-dot(e2,e2))+exp(-dot(o2,o2))); d.x += (max(fx.x,0.)*.22+fx.z*.7)*(I-J); d.y += fx.z*(I+J);
 vec2 s = (p+d-V0)/(V1-V0)*2.-1.; gl_Position = vec4(s.x, -s.y, 0., 1.); }`;
const FP = `#version 300 es
precision highp float; in vec2 q; uniform sampler2D F, A; uniform vec2 S; out vec4 o; void main(){ float a = texture(A, q/S).r; o = vec4(texture(F, vec2(q.x/S.x, q.y/S.y)).rgb, a); }`;
const VR = `#version 300 es
in vec2 p; out vec2 q; uniform vec2 S, V0, V1; void main(){ q = V0+p*(V1-V0); gl_Position = vec4(p.x*2.-1., 1.-p.y*2., 0., 1.); }`;

export async function createFace(canvas, base = 'face/') {
  const j = await (await fetch(base + 'face.json')).json(), W = j.W, H = j.H;
  const pic = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + n; });
  const [rest, room, mouths, faces, blink, mask, alpha, move] = await Promise.all(['rest.jpg', 'room.jpg', 'mouths2.jpg', 'faces2.jpg', 'blink.jpg', 'mask2.png', 'alpha.png', 'move.png'].map(pic));
  const mesh = new Float32Array(await (await fetch(base + 'mesh2.bin')).arrayBuffer());
  const gl = canvas.getContext('webgl2', {antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}); if (!gl) throw new Error('This browser has no WebGL2');
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return {p, u: (n) => u[n] ??= gl.getUniformLocation(p, n)}; };
  const tex = (src, o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (o.mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const tRest = tex(rest), tRoom = tex(room, {mip: true}), tBlink = tex(blink), tMask = tex(mask), tAlpha = tex(alpha, {mip: true}), tMove = tex(move);
  // fifteen mouths and seven faces as layers
  const layers = (img, w, h, n, per) => { const t = gl.createTexture(), cv = document.createElement('canvas'), cx = cv.getContext('2d', {willReadFrequently: true}); cv.width = w; cv.height = h; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, n);
    for (let i = 0; i < n; i++) { cx.drawImage(img, (i % per) * w, Math.floor(i / per) * h, w, h, 0, 0, w, h); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv); }
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); return t; };
  const tM = layers(mouths, 640, 640, 15, 4), tU = layers(faces, j.FW, j.FH, 7, 4);
  // how far every point of the skin moves in each picture: nine mouths, smiling corners, six expressions
  const tG = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tG); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RG16F, j.cols2, j.rows2, 16); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, j.cols2, j.rows2, 16, gl.RG, gl.FLOAT, mesh);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  // eyelid lines
  const el = new Float32Array(520 * 6), mid = 1344; for (let i = 0; i < 520; i++) { const x = 1090.5 + i, e = x < mid ? 0 : 1; ['up', 'fold', 'low', 'shut', 'sfold'].forEach((n, r) => { el[r * 520 + i] = cub(EYES[n][e], x); }); const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }; el[5 * 520 + i] = e ? ss(1392, 1412, x) * (1 - ss(1546, 1572, x)) : ss(1118, 1144, x) * (1 - ss(1276, 1296, x)); }
  const tE = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 520, 6, 0, gl.RED, gl.FLOAT, el); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  // the finished person is painted here first
  const tF = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tF); const LV = 3; gl.texStorage2D(gl.TEXTURE_2D, LV, gl.RGBA8, W, H); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tF, 0);
  const grid = (c, r, f) => { const v = new Float32Array(c * r * 2), ix = new Uint32Array((c - 1) * (r - 1) * 6); let n = 0; for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) { const q = f(x, y); v[(y * c + x) * 2] = q[0]; v[(y * c + x) * 2 + 1] = q[1]; if (x < c - 1 && y < r - 1) { const a = y * c + x; ix.set([a, a + 1, a + c, a + 1, a + c + 1, a + c], n); n += 6; } } const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); return {va, n}; };
  const quad = grid(2, 2, (x, y) => [x, y]), mg = grid(j.cols2, j.rows2, (x, y) => [x, y]), pg = grid(225, 127, (x, y) => [x * 12, y * 12]);
  const pC = prog(VQ, FC), pM = prog(VM, FM), pE = prog(VM, FE), pR = prog(VR, FC), pP = prog(VP, FP);
  const bind = (P, n, i, t, ar) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(ar ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t); gl.uniform1i(P.u(n), i); }, go = (m) => { gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
  return {names: [...j.names, ...j.feel], feel: j.feel, W, H, gl, draw(s) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
    gl.useProgram(pC.p); gl.uniform4f(pC.u('r'), 0, 0, W, H); gl.uniform2f(pC.u('S'), W, H); bind(pC, 'R', 0, tRest); go(quad);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    const g = new Float32Array(15), c = new Float32Array(15), e = new Float32Array(6); g.set(s.g); c.set(s.c || s.g); if (s.e) e.set(s.e);
    const net = (P) => { gl.useProgram(P.p); gl.uniform1fv(P.u('g[0]'), g); gl.uniform1fv(P.u('e[0]'), e); gl.uniform1f(P.u('cs'), s.lipSmile || 0); gl.uniform2f(P.u('S'), W, H); gl.uniform2f(P.u('A0'), j.FX, j.FY); gl.uniform2f(P.u('Z'), j.FW, j.FH); gl.uniform2f(P.u('GN'), j.cols2, j.rows2); gl.uniform1f(P.u('D'), j.ST); bind(P, 'M', 0, tG, 1); bind(P, 'K', 2, tMask); };
    net(pE); gl.uniform1f(pE.u('k'), s.blink || 0); gl.uniform1f(pE.u('wd'), (s.wide || 0) * .24); gl.uniform2f(pE.u('gz'), ...(s.gaze || [0, 0])); bind(pE, 'U', 1, tU, 1); bind(pE, 'B', 3, tBlink); bind(pE, 'E', 4, tE); go(mg);
    net(pM); gl.uniform1fv(pM.u('c[0]'), c); gl.uniform2f(pM.u('R0'), j.RX, j.RY); bind(pM, 'T', 1, tM, 1); go(mg);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tF); gl.generateMipmap(gl.TEXTURE_2D);
    const v = s.view || [0, 0, W, H]; gl.disable(gl.BLEND); gl.useProgram(pR.p); gl.uniform2f(pR.u('S'), W, H); gl.uniform2f(pR.u('V0'), v[0], v[1]); gl.uniform2f(pR.u('V1'), v[2], v[3]); bind(pR, 'R', 0, tRoom); go(quad);
    gl.enable(gl.BLEND); gl.useProgram(pP.p); gl.uniform2f(pP.u('S'), W, H); gl.uniform2f(pP.u('V0'), v[0], v[1]); gl.uniform2f(pP.u('V1'), v[2], v[3]); gl.uniform3f(pP.u('rot'), s.yaw || 0, s.pitch || 0, s.roll || 0); gl.uniform2f(pP.u('tr'), s.tx || 0, s.ty || 0); gl.uniform2f(pP.u('sway'), (s.tx || 0) * .4, (s.ty || 0) * .25); gl.uniform1f(pP.u('br'), s.breath || 0); gl.uniform1f(pP.u('brow'), s.brow || 0); gl.uniform1f(pP.u('bs'), s.browSide || 0); gl.uniform4f(pP.u('fx'), s.browIn || 0, s.browOut || 0, s.frown || 0, s.cheek || 0); gl.uniform1f(pP.u('zm'), j.zmax); bind(pP, 'C', 0, tMove); bind(pP, 'F', 1, tF); bind(pP, 'A', 2, tAlpha); go(pg);
  }};
}
