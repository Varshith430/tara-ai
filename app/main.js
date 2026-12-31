import {createFace} from './face.js'; import {Track} from './track.js'; import {Life} from './life.js'; import {feelAt, hearing} from './feel.js';
const $ = (s) => document.querySelector(s), P = new URLSearchParams(location.search), body = document.body, J = async (u, o) => { const r = await fetch(u, o && {method: 'POST', body: JSON.stringify(o)}), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
const face = await createFace($('#face')), model = await J('sounds-model.json'), wave = $('#wave').getContext('2d');

// ---------------------------------------------------------------- everything that happens in a call, with its time. The live call and the replay use the same list.
class Call {
  constructor() { this.segs = []; this.words = []; this.you = []; this.heard = []; this.life = new Life(7); this.tr = null; }
  // every answer of hers is one track: sound and words together
  answer() { this.tr?.end(); this.tr = new Track(model, 24000, this.tr?.mean); this.tr.lazy = this.lazy; }
  tara(at, x) { if (!this.tr) this.answer(); const tr = this.tr; let s = this.segs.at(-1); if (!s || s.cut || s.tr !== tr || Math.abs(at - s.end) > .004) this.segs.push(s = {at, end: at, tr, from: tr.secs, n: 0}); tr.push(x); s.n += x.length; s.end = s.at + s.n / 24000; }
  stop(at) { const s = this.segs.at(-1); if (s && s.end > at) { s.end = at; s.cut = true; } }
  say(who, text, at) { if (who === 'tara') { if (!this.tr) this.answer(); this.tr.text(text, this.tr.secs); } else this.heard.push(...hearing(text, at)); }
  end() { this.tr?.end(); }
  hear(at, v) { this.you.push([at, v]); }
  level(t) { let i = this.you.length - 1; while (i > 0 && this.you[i][0] > t) i--; return i >= 0 && t - this.you[i][0] < .12 ? this.you[i][1] : 0; }
  part(t) { for (let i = this.segs.length - 1; i >= 0; i--) if (this.segs[i].at <= t + .12) return this.segs[i]; return null; }
  // her words so far in this answer, each one exactly when she says it
  said(t) { const s = this.part(t); if (!s || t > s.end + 6) return ''; const q = Math.min(t, s.end) - s.at + s.from + .04; return s.tr.tok.filter((k) => k.on !== false && k.a <= q).map((k) => k.text.replace(/^\s*/, ' ')).join('').replace(/\s+/g, ' ').trim(); }
  // what she does at this moment
  now(t, dt) {
    const s = this.part(t), next = this.segs.find((g) => g.at > t), on = s && t < s.end + (s.cut ? 0 : .1), talking = s && t >= s.at - .05 && (t < s.end + .15 || (next && next.at - s.end < .6)) ? 1 : 0, q = s ? t - s.at + s.from : 0, tr = s?.tr;
    const v = this.level(t); if (v > .02) this.youAt = t; const pause = t - (this.youAt ?? -9), wait = !talking && this.youAt > (s ? s.end : -9) && pause > .5 && pause < 6, late = s && !s.cut && t > s.end + .12 && (next ? next.tr === tr : !tr.done) ? 1 : 0;      // late: Google's voice is slow for a moment, so she looks like she is thinking
    return this.life.step(dt, {talking, listening: talking ? 0 : 1, thinking: wait || late ? 1 : 0, mouth: on ? tr.mouth(q) : null, feel: tr && t < s.end + 3 ? tr.feel(q) : null, heard: feelAt(this.heard.filter((h) => h.a <= t && h.b > t - 2 && !(s && s.at > h.a && t > s.at + .5)), t), beat: on ? tr.beat(q) : 0, react: !talking && this.youAt > (s ? s.end : -9) && pause > .22 && pause < .75 ? 1 : 0, phrase: tr ? this.segs.indexOf(s) * 100 + tr.phrase(q) : 0, pause: on ? !!tr.pause(q) : false});
  }
}
// ---------------------------------------------------------------- the picture on the screen for one moment
let shown = null; const view = [0, 0, 2688, 1512], most = innerWidth < innerHeight ? 78 : 105;
function paint(c, t, dt, t0) {
  const s = c ? c.now(t, dt) : idle.step(dt, {listening: 1}); s.view = view; face.draw(s); if (!c) return;
  const sec = Math.max(0, Math.floor(t - t0)); $('#clock').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  wave.clearRect(0, 0, 480, 200); wave.lineCap = 'round'; wave.lineWidth = 9; for (let i = 0; i < 21; i++) { const v = Math.min(1, c.level(t - Math.abs(i - 10) * .035) * 5), h = 6 + v * 128 * (1 - Math.abs(i - 10) / 14); wave.strokeStyle = v > .06 ? '#5fe3a1' : 'rgba(255,255,255,.45)'; wave.beginPath(); wave.moveTo(50 + i * 19, 90 - h / 2); wave.lineTo(50 + i * 19, 90 + h / 2); wave.stroke(); }
  // her words appear when she says them; the newest two sentences stay
  let txt = c.said(t); if (txt.length > most) { const cut = [...txt.matchAll(/[.!?।]["”']?\s+/g)].map((m) => m.index + m[0].length).filter((i) => i < txt.length - 2), k = cut.filter((i) => txt.length - i <= most)[0] ?? cut.at(-1); if (k) txt = txt.slice(k); } if (txt.length > most * 1.35) { const k = txt.indexOf(' ', txt.length - most); if (k > 0) txt = txt.slice(k + 1); } if (txt !== shown) { shown = txt; $('#words').textContent = txt; }
}
const idle = new Life(3);

// ---------------------------------------------------------------- a real call
let live = null; const f32 = (b) => { const s = atob(b), n = s.length >> 1, x = new Float32Array(n); for (let i = 0; i < n; i++) { let v = s.charCodeAt(2 * i) | s.charCodeAt(2 * i + 1) << 8; if (v > 32767) v -= 65536; x[i] = v / 32768; } return x; }, i16 = (x) => { const o = new Int16Array(x.length); for (let i = 0; i < x.length; i++) o[i] = Math.max(-1, Math.min(1, x[i])) * 32767; return o; }, b64 = (a) => { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const low = (() => { const n = 33, f = 7200 / 48000, h = Array.from({length: n}, (_, i) => { const k = i - 16, w = .54 - .46 * Math.cos(2 * Math.PI * i / 32); return w * (k ? Math.sin(2 * Math.PI * f * k) / (Math.PI * k) : 2 * f); }), s = h.reduce((a, b) => a + b); return h.map((v) => v / s); })();
async function start(lang) {
  $('#start').disabled = true; $('#note').textContent = 'Calling...';
  const ctx = new AudioContext({sampleRate: 48000}); let mic, ws; const c = new Call(), id = new Date().toISOString().replace(/\D/g, '').slice(0, 14), rest = []; let out = 0, playing = [], muted = false, sent = false, over = false, turn = 0, fresh = true;
  const saves = [], keep = (f, d) => { if (P.get('keep') === '1') saves.push([f, d]); },   /* a call is only saved when the address ends with ?keep=1 */
     log = (o) => keep('log.jsonl', JSON.stringify(o) + '\n'); let busy = false; const flush = async () => { if (busy || !saves.length) return; busy = true; const a = saves.splice(0), by = {}; for (const [f, d] of a) (by[f] ??= []).push(d); for (const f in by) await fetch(`api/keep/${id}/${f}`, {method: 'POST', body: new Blob(by[f])}).catch(() => {}); busy = false; }, timer = setInterval(flush, 1000);
  const end = async (why) => { if (over) return; over = true; try { ws?.readyState === 1 && ws.send(JSON.stringify({event_type: 'interaction.complete'})); ws?.close(); } catch {} mic?.getTracks().forEach((t) => t.stop()); playing.forEach((p) => { try { p.stop(); } catch {} }); log({t: ctx.currentTime, k: 'end'}); clearInterval(timer); await flush(); await flush(); live = null; ctx.close(); body.classList.remove('call'); $('#start').disabled = false; $('#note').textContent = why || 'Call ended'; };
  try {
    mic = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1}});
    await ctx.audioWorklet.addModule('mic.js');
    const node = new AudioWorkletNode(ctx, 'mic'); ctx.createMediaStreamSource(mic).connect(node); let tail = new Float32Array(32); const tell = (o) => ws?.readyState === 1 && ws.send(JSON.stringify(o));
    node.port.onmessage = ({data: [x, at]}) => { if (over) return; if (muted) x = new Float32Array(2400); let e = 0; for (const v of x) e += v * v; c.hear(at, Math.sqrt(e / 2400)); keep('you.pcm', i16(x)); log({t: at, k: 'you', n: 2400}); const a = new Float32Array(2432); a.set(tail); a.set(x, 32); tail = a.slice(2400); const y = new Float32Array(800); for (let i = 0; i < 800; i++) { let s = 0; for (let k = 0; k < 33; k++) s += low[k] * a[i * 3 + k]; y[i] = s; } if (sent) tell({event_type: 'input.audio.append', data: b64(i16(y))}); };
    const pass = await J('api/call', {lang}); ws = new WebSocket(`${pass.url}?auth_token=${encodeURIComponent(pass.token)}`); ws.binaryType = 'arraybuffer';
    ws.onopen = () => tell({event_type: 'interaction.connect', id: pass.id}); ws.onclose = (e) => end(e.code === 1000 ? '' : `The line was cut (${e.code}${e.reason ? ', ' + e.reason : ''})`); ws.onerror = () => {};
    ws.onmessage = (m) => { const e = JSON.parse(typeof m.data === 'string' ? m.data : new TextDecoder().decode(m.data)), t = ctx.currentTime;
      if (e.event_type === 'interaction.connected' && !sent) { sent = true; live = {c, ctx, t0: t}; body.classList.add('call'); $('#note').textContent = ''; log({t, k: 'start', lang}); tell({event_type: 'input', content: [{type: 'text', text: 'The call has just started. Say hello first, in one short warm sentence, and ask how they are.'}]}); }
      else if (e.event_type === 'output.audio.start') { fresh = true; c.answer(); log({t, k: 'new'}); }
      else if (e.event_type === 'output.audio.append' && e.data) { const x = f32(e.data); if (out < t + .02) { out = t + (fresh ? .3 : .8); } fresh = false; const b = ctx.createBuffer(1, x.length, 24000); b.copyToChannel(x, 0); const n = ctx.createBufferSource(); n.buffer = b; n.connect(ctx.destination); n.start(out); playing.push(n); n.onended = () => { playing = playing.filter((p) => p !== n); }; const at = out + (ctx.outputLatency || 0); c.tara(at, x); keep('tara.pcm', i16(x)); log({t: at, k: 'tara', n: x.length}); out += x.length / 24000; }
      else if (e.event_type === 'output.audio.stop') { c.end(); log({t, k: 'done'}); }
      else if (e.event_type === 'output.interrupted') { playing.forEach((p) => { try { p.stop(); } catch {} }); playing = []; out = 0; c.stop(t); turn++; log({t, k: 'stop'}); }
      else if (e.event_type === 'output.transcript.start') { rest.push([e.transcript_id, e.source || 'model']); if ((e.source || 'model') === 'model') turn++; }
      else if (e.event_type === 'output.transcript.delta' && e.text && e.transcription_type !== 'interim') { const w = (rest.find((r) => r[0] === e.transcript_id)?.[1] || e.source || 'model') === 'user' ? 'you' : 'tara', at = w === 'tara' ? Math.max(t, out - .3) : t; c.say(w, e.text, t); log({t: at, k: 'say', who: w, text: e.text, turn}); }
      else if (e.event_type === 'interaction.completed') end(''); else if (e.event_type === 'error') end(e.error?.message || 'Google sent an error'); };
    $('#mic').onclick = () => { muted = !muted; $('#mic').classList.toggle('no', muted); }; $('#bye').onclick = () => end('');
  } catch (e) { end(e.message); }
}
$('#cc').onclick = () => { body.classList.toggle('nocc'); $('#cc').classList.toggle('no'); };

// ---------------------------------------------------------------- watch a saved call again, exactly as it was (used to film it at full quality)
if (P.has('replay')) {
  const b = `calls/${P.get('replay')}/`, L = (await (await fetch(b + 'log.jsonl')).text()).trim().split('\n').map((l) => JSON.parse(l)), pcm = async (f) => new Int16Array(await (await fetch(b + f)).arrayBuffer()), A = await pcm('tara.pcm'), Y = await pcm('you.pcm'), c = new Call(); c.lazy = true; let a = 0, y = 0, turn = null; const old = !L.some((e) => e.k === 'new');
  const go0 = (L.find((e) => e.k === 'start')?.t ?? 0) + +(P.get('a') ?? -1e6) - 14, go1 = (L.find((e) => e.k === 'start')?.t ?? 0) + +(P.get('b') ?? 1e6) + 1, use = (e) => e.t >= go0 && e.t <= go1;      // &a=20&b=60 reads only the part that is filmed
  for (const e of L) { if (e.k === 'new' || (old && e.k === 'say' && e.who === 'tara' && e.turn !== turn)) { turn = e.turn; c.answer(); } if (e.k === 'tara') { const x = A.subarray(a, a += e.n); if (use(e)) c.tara(e.t, Float32Array.from(x, (v) => v / 32768)); } else if (e.k === 'you') { let s = 0; for (let i = y; i < y + e.n; i++) s += (Y[i] / 32768) ** 2; y += e.n; c.hear(e.t, Math.sqrt(s / e.n)); } else if (e.k === 'say') { if (use(e)) c.say(e.who, e.text, e.t); } else if (e.k === 'stop') c.stop(e.t); else if (e.k === 'done') c.end(); } c.end();
  const t0 = L.find((e) => e.k === 'start')?.t ?? 0, stop = L.at(-1).t; body.classList.add('call', 'replay'); let t = t0; window.film = {t0, stop, call: c, to(x) { while (t < t0 + x - 1e-6) { const d = Math.min(1 / 60, t0 + x - t); t += d; if (t < t0 + x - 1e-6) c.now(t, d); else paint(c, t, d, t0); } if (x === 0) paint(c, t0, 0, t0); face.gl.finish(); return t - t0; }}; window.film.to(0);
  const nv = document.querySelector('#nav'), go = window.film.to; nv.style.transition = 'none'; window.film.to = (x) => { nv.style.opacity = Math.max(0, Math.min(1, 1 - (x - 2.2) / 0.4)); return go(x); };
} else {
  const has = (await J('api/status').catch(() => ({key: false}))).key; $('#keybox').hidden = has; $('#go').hidden = !has; let lang = 'en';
  $('#keybox').onsubmit = async (e) => { e.preventDefault(); $('#note').textContent = 'Checking...'; try { await J('api/key', {key: $('#key').value}); $('#key').value = ''; $('#keybox').hidden = true; $('#go').hidden = false; $('#note').textContent = ''; } catch (x) { $('#note').textContent = x.message; } };
  $('#langs').onclick = (e) => { const l = e.target.dataset.l; if (!l) return; lang = l; for (const b of $('#langs').children) b.classList.toggle('on', b === e.target); }; $('#start').onclick = () => start(lang);
  let old = performance.now(); (function tick() { const n = performance.now(), d = Math.min(.05, (n - old) / 1000); old = n; live ? paint(live.c, live.ctx.currentTime, d, live.t0) : paint(null, 0, d); requestAnimationFrame(tick); })();
}
window.ready = 1;
// the call buttons hide by themselves after three quiet seconds, like in every video app; a move or a tap brings them back
let hide; const wake = () => { body.classList.remove('quiet'); clearTimeout(hide); hide = setTimeout(() => body.classList.add('quiet'), 3000); }; for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake); wake();
