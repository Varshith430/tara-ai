// Tara: a talking AI with a face, on your own computer.   Start it: node server.js   Then open http://localhost:8474
// Nothing to install. Your key stays in the file .env on this computer and is only ever sent to Google.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ENV = path.join(HERE, '.env'), CALLS = path.join(HERE, 'calls'), PORT = +(process.env.PORT || 8474), API = 'https://generativelanguage.googleapis.com/v1beta';
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.bin': 'application/octet-stream', '.jsonl': 'text/plain', '.pcm': 'application/octet-stream'};
// the only files this server ever gives out. Everything else, above all .env with your key, does not exist for the browser
const OPEN = /^\/(index\.html|style\.css|(main|mic|face|feel|life|lips|sounds|track)\.js|(lips|sounds)-model\.json|face\/[\w-]{1,40}\.(jpg|png|json|bin)|calls\/[\w-]{6,40}\/(tara\.pcm|you\.pcm|log\.jsonl))$/;
// rules for the browser: run only our own code, talk only to this server and to Google, and never show this page inside another website
const SAFE = {'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self' wss://generativelanguage.googleapis.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin', 'cross-origin-opener-policy': 'same-origin', 'permissions-policy': 'microphone=(self), camera=(), geolocation=()', 'cache-control': 'no-store'};
const HOME = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const key = () => process.env.GEMINI_API_KEY || (fs.existsSync(ENV) && (fs.readFileSync(ENV, 'utf8').match(/^GEMINI_API_KEY=(\S+)/m) || [])[1]) || '';

const LANG = {
  te: ['te-IN', 'everyday spoken Telugu, the way friends in Hyderabad really talk, never book Telugu or news Telugu. Use short spoken forms and the English words people mix in anyway, such as phone, office, traffic, movie, tension', "'హా', 'అవునా', 'అయ్యో', 'అబ్బా', 'సరే సరే'"],
  hi: ['hi-IN', 'everyday spoken Hindi, the way friends really talk, never book Hindi or news Hindi. Use the English words people mix in anyway', "'हाँ', 'अच्छा', 'अरे', 'सच में?'"],
  en: ['en-IN', 'relaxed Indian English, the way friends talk', "'oh', 'really?', 'haha', 'hmm'"]};
const who = (l) => `You are Tara, a warm, playful AI friend from Hyderabad on a video call. Speak ${LANG[l][1]}. If the caller changes the language, change with them.
How you sound: like a close friend on the phone, never like a newsreader, a teacher or a recorded message. Let your voice go up and down. React first with a small natural sound such as ${LANG[l][2]}, then say your point. Laugh softly when something is funny. Be quick and bright when you are excited, slow and soft when they feel low. A tiny pause while you think is fine.
How you talk: one or two short sentences, then let them speak. Pick up a small thing they just said and ask about it. Tease them a little, kindly. Do not repeat their question, do not sum up, do not offer help like a service. Never read out lists, symbols or emojis.
You are an AI and your face is a made-up person. If someone asks, say so happily. Never say you are human. You cannot see the caller, you only hear them.
If you do not know something, say so. No medical, legal or money advice.`;

async function google(url, body) { const r = await fetch(API + url, {method: 'POST', headers: {'content-type': 'application/json', 'x-goog-api-key': key()}, body: JSON.stringify(body)}), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error?.message || 'Google said ' + r.status), {code: r.status}); return j; }
const OURS = 'te-in-csagent-5', VOICE = {en: OURS, te: OURS, hi: OURS};      // the voice we picked; it speaks all three languages
async function call({lang, voice}) {
  const speech = {language: LANG[lang][0]}, own = (/^[\w-]{1,60}$/.test(voice) && voice) || process.env.TARA_VOICE || VOICE[lang]; if (own) speech.voice = own;
  const it = await google('/interactions', {model: 'gemini-live-1', store: false, system_instruction: who(lang), generation_config: {thinking_level: 'minimal', speech_config: [speech], audio_config: {input_stream: 'audio/pcm;rate=16000', vad_mode: 'auto'}}});
  const tk = await google(`/interactions/${it.id}/auth_tokens`, {}); return {id: it.id, token: tk.auth_token, url: API.replace(/^http/, 'ws') + '/interactions/live'};      // the page gets a short-lived pass, never your key
}
const read = (q, max = 5e6) => new Promise((ok, no) => { const a = []; let n = 0; q.on('data', (d) => { n += d.length; if (n > max) { no(new Error('too big')); q.destroy(); } else a.push(d); }); q.on('end', () => ok(Buffer.concat(a))); q.on('error', no); });
const send = (r, code, o) => { r.writeHead(code, {...SAFE, 'content-type': 'application/json'}); r.end(JSON.stringify(o)); };
const clean = (m) => String(m || 'Something went wrong').replace(/AIza[\w-]+/g, '...').replace(/\d{6,}/g, '...').slice(0, 300);      // no key and no project number in a message on the screen

http.createServer(async (q, r) => {
  let u, file; try { u = new URL('http://localhost' + q.url); file = decodeURIComponent(u.pathname); } catch { return send(r, 400, {error: 'not a page'}); }      // a broken address must never stop the server
  /* only this computer, and only our own page. Another website can not use Tara, not even through a trick with a wrong name or a hidden frame */
  const h = q.headers, api = u.pathname.startsWith('/api/'), site = h['sec-fetch-site'], opened = q.method === 'GET' && !api && h['sec-fetch-mode'] === 'navigate' && h['sec-fetch-dest'] === 'document';
  if (!HOME.includes(h.host)) return send(r, 403, {error: 'only from this computer'});
  if (h.origin && !HOME.includes(h.origin.replace(/^http:\/\//, ''))) return send(r, 403, {error: 'only from this page'});
  if (site && site !== 'same-origin' && site !== 'none' && !opened) return send(r, 403, {error: 'only from this page'});
  if (q.method !== 'GET' && q.method !== 'POST') return send(r, 405, {error: 'not allowed'});
  try {
    if (u.pathname === '/api/status') return send(r, 200, {key: !!key()});
    if (u.pathname === '/api/key' && q.method === 'POST') { const k = String(JSON.parse(await read(q, 4000)).key || '').trim(); if (!/^[\w.-]{20,200}$/.test(k)) return send(r, 400, {error: 'That does not look like a key'}); const t = await fetch(API + '/models?pageSize=1', {headers: {'x-goog-api-key': k}}); if (!t.ok) return send(r, 400, {error: 'Google does not accept this key'}); fs.writeFileSync(ENV, `GEMINI_API_KEY=${k}\n`, {mode: 0o600}); fs.chmodSync(ENV, 0o600); return send(r, 200, {ok: true}); }
    if (u.pathname === '/api/call' && q.method === 'POST') { if (!key()) return send(r, 401, {error: 'no key yet'}); const o = JSON.parse(await read(q, 4000)); if (!Object.hasOwn(LANG, o.lang)) o.lang = 'te'; return send(r, 200, await call(o)); }
    if (u.pathname.startsWith('/api/keep/') && q.method === 'POST') { const [id, f] = u.pathname.slice(10).split('/'); if (!/^[\w-]{6,40}$/.test(id) || !/^(tara\.pcm|you\.pcm|log\.jsonl)$/.test(f)) return send(r, 400, {error: 'bad name'}); fs.mkdirSync(path.join(CALLS, id), {recursive: true}); fs.appendFileSync(path.join(CALLS, id, f), await read(q, 2e7)); return send(r, 200, {ok: true}); }
    if (api || q.method !== 'GET') return send(r, 404, {error: 'not here'});
  } catch (e) { return send(r, Number.isInteger(e.code) ? e.code : 500, {error: clean(e.message)}); }
  if (file === '/favicon.ico') { r.writeHead(204, SAFE); return r.end(); }
  if (file === '/') file = '/index.html'; if (!OPEN.test(file)) return send(r, 404, {error: 'not here'}); const f = path.join(HERE, file);
  fs.readFile(f, (e, b) => { if (e) return send(r, 404, {error: 'not here'}); r.writeHead(200, {...SAFE, 'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); r.end(b); });
}).listen(PORT, '127.0.0.1', () => console.log(`Tara is ready: http://localhost:${PORT}`));
