// Sound -> mouth. Works on the sound itself, so it does not care about the language.
// 100 times a second: 26 frequency bands -> 13 numbers -> which vowel is it (A E I O U)? plus hiss, hum and loudness.
const N = 1024, WIN = 0.032, HOP = 0.01, B = 26, C = 13;
const re = new Float64Array(N), im = new Float64Array(N), rev = new Uint16Array(N), tw = []; for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 10; b++) r |= ((i >> b) & 1) << (9 - b); rev[i] = r; } for (let s = 2; s <= N; s *= 2) tw.push(Array.from({length: s / 2}, (_, k) => [Math.cos(2 * Math.PI * k / s), -Math.sin(2 * Math.PI * k / s)]));
function fft() { for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } let q = 0; for (let s = 2; s <= N; s *= 2, q++) for (let i = 0; i < N; i += s) for (let k = 0, h = s / 2; k < h; k++) { const w = tw[q][k], a = i + k, b = a + h, x = re[b] * w[0] - im[b] * w[1], y = re[b] * w[1] + im[b] * w[0]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
const mel = (f) => 1127 * Math.log(1 + f / 700), hz = (m) => 700 * (Math.exp(m / 1127) - 1), banks = {};
function bank(sr) { if (banks[sr]) return banks[sr]; const a = mel(120), b = mel(Math.min(7500, sr / 2 - 100)), p = Array.from({length: B + 2}, (_, i) => hz(a + (b - a) * i / (B + 1)) * N / sr), w = Math.round(WIN * sr), hann = Float64Array.from({length: w}, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (w - 1))); return banks[sr] = {p, w, hann}; }
const DCT = Array.from({length: C}, (_, c) => Array.from({length: B}, (_, b) => Math.sqrt(2 / B) * Math.cos(Math.PI * (c + 1) * (b + 0.5) / B)));
// one moment of sound -> {db, f: 13 numbers, hiss, hum}
export function look(x, at, sr) {
  const {p, w, hann} = bank(sr); let e = 0; im.fill(0); re.fill(0); const s0 = at - (w >> 1); let last = 0;
  for (let i = 0; i < w; i++) { const v = x[s0 + i] || 0; re[i] = (v - 0.9 * last) * hann[i]; last = v; e += v * v; } fft();
  const P = (k) => re[k] * re[k] + im[k] * im[k], L = new Float64Array(B); let m = 0;
  for (let b = 0; b < B; b++) { let s = 1e-9; for (let k = Math.ceil(p[b]); k < p[b + 2]; k++) s += P(k) * (k < p[b + 1] ? (k - p[b]) / (p[b + 1] - p[b]) : (p[b + 2] - k) / (p[b + 2] - p[b + 1])); L[b] = Math.log(s); m += L[b] / B; }
  const f = new Float64Array(C); for (let c = 0; c < C; c++) { let s = 0; for (let b = 0; b < B; b++) s += DCT[c][b] * (L[b] - m); f[c] = s; }
  const r = (a, b) => { let s = 1e-9; for (let k = Math.round(a * N / sr); k < b * N / sr; k++) s += P(k); return 10 * Math.log10(s); };
  return {db: 10 * Math.log10(e / w + 1e-10), f, hiss: r(3600, 7600) - r(200, 1800), hum: r(150, 520) - r(900, 3200)};
}
const sm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
//            rest  mm   aa   uh   ee   oh   oo   ff   smile
const SHAPE = {A: [0, 0, .74, .26, 0, 0, 0, 0, 0], E: [0, 0, .16, .34, .5, 0, 0, 0, 0], I: [.12, 0, 0, .1, .78, 0, 0, 0, 0], O: [0, 0, .1, .1, 0, .8, 0, 0, 0], U: [0, 0, 0, 0, 0, .2, .8, 0, 0], HISS: [.1, 0, 0, 0, .5, 0, 0, .4, 0], HUM: [.25, .6, 0, .15, 0, 0, 0, 0, 0]};
// keeps listening: push(new sound) as it arrives, mouth(time) gives the shape for that moment
export class Lips {
  constructor(model, sr = 24000) { this.m = model; this.sr = sr; this.reset(); this.mean = Float64Array.from(model.mean); this.n = 200; this.top = -24; }
  reset() { this.x = new Float32Array(0); this.t0 = 0; this.fr = []; this.done = 0; }
  push(y) { const a = new Float32Array(this.x.length + y.length); a.set(this.x); a.set(y, this.x.length); this.x = a; this.run(false); }
  end() { this.run(true); }
  run(all) { const h = this.sr * HOP, half = bank(this.sr).w >> 1; for (;;) { const at = Math.round(this.done * h); if (at + (all ? 0 : half) > this.x.length) break; this.fr.push(this.one(look(this.x, at, this.sr))); this.done++; } }
  one(k) {
    this.top = Math.max(this.top - 0.004, k.db); const loud = sm(this.top - 36, this.top - 11, k.db), hiss = sm(2, 11, k.hiss) * sm(this.top - 46, this.top - 34, k.db), hum = sm(17, 27, k.hum) * (1 - hiss);
    if (loud > .5 && hiss < .3) { this.n = Math.min(600, this.n + 1); for (let c = 0; c < C; c++) this.mean[c] += (k.f[c] - this.mean[c]) / this.n; }
    const s = this.m.w.map((w, i) => { let v = this.m.b[i]; for (let c = 0; c < C; c++) v += w[c] * (k.f[c] - this.mean[c]); return v * .8; }), M = Math.max(...s), q = s.map((v) => Math.exp(v - M)), Z = q.reduce((a, b) => a + b, 0), g = new Float64Array(9);
    this.m.names.forEach((n, i) => { for (let j = 0; j < 9; j++) g[j] += SHAPE[n][j] * q[i] / Z * (1 - hiss) * (1 - hum); }); for (let j = 0; j < 9; j++) g[j] += SHAPE.HISS[j] * hiss + SHAPE.HUM[j] * hum;
    const o = Math.max(loud * (.55 + .45 * sm(this.top - 20, this.top - 3, k.db)), hiss * .75); for (let j = 0; j < 9; j++) g[j] *= o; g[0] += 1 - o; return {g, loud, v: this.m.names[q.indexOf(Math.max(...q))], hiss, hum, db: k.db};
  }
  // smooth over about 9 hundredths of a second and a little ahead of the sound, like real mouths
  mouth(t, ahead = .035, wide = .034) { const c = (t + ahead) / HOP, r = Math.ceil(2.2 * wide / HOP), g = new Float64Array(9); let W = 0, loud = 0; for (let i = Math.floor(c) - r; i <= c + r; i++) { const f = this.fr[i], w = Math.exp(-(((i - c) * HOP / wide) ** 2) / 2); W += w; if (!f) { g[0] += w; continue; } for (let j = 0; j < 9; j++) g[j] += w * f.g[j]; loud += w * f.loud; } for (let j = 0; j < 9; j++) g[j] /= W; return {g, loud: loud / W}; }
}
// the picture switches faster than the skin moves, so two rows of teeth never mix for long
export const sharp = (g) => { let s = 0; const c = g.map((v) => { const x = v ** 2.6; s += x; return x; }); return Float32Array.from(c, (v) => v / s); };
