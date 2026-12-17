#!/usr/bin/env node
/**
 * Generates the anchor's voice for an episode with ElevenLabs.
 *
 * One MP3 per cue, plus a manifest with the exact time of every character
 * (from the "with-timestamps" endpoint), so the lip sync can follow the audio.
 * This is an offline tool: the API key stays on your computer and the page only
 * plays the generated files.
 *
 *   node tools/voice.mjs models                       list TTS models that speak Georgian
 *   node tools/voice.mjs voices                       list the voices in your account
 *   node tools/voice.mjs episodes/ep01-media-update.js --voice <id> --dry-run
 *   node tools/voice.mjs episodes/ep01-media-update.js --voice <id>
 *
 * Options:
 *   --voice <id>      voice id (or ELEVENLABS_VOICE_ID, or EPISODE.voice.id)
 *   --model <id>      model id (default eleven_v3; see `models`)
 *   --only 1,5,7      generate only these cues (1-based)
 *   --force           regenerate even if nothing changed
 *   --dry-run         show what would be generated and the cost; no API calls
 *   --stability 0.4   --similarity 0.75   --style 0.3   --speed 1   --seed 42
 *
 * The API key comes from ELEVENLABS_API_KEY or from a `.env` file next to index.html
 * (ELEVENLABS_API_KEY=...). `.env` is in .gitignore: never commit the key.
 *
 * A cue can have `tag` (v3 emotion tags: 'urgent' or ['gasps', 'excited']), spoken as
 * "[urgent] …" before the text, and `say`: what is spoken when it differs from the
 * subtitle (a phonetic spelling). Text in [brackets] is left out of the lip sync timing.
 * script.js builds the same spoken text (spokenText) to check the audio is current.
 *
 * Output, for episodes/ep01-media-update.js:
 *   episodes/ep01-media-update/voice/01.mp3, 02.mp3, …
 *   episodes/ep01-media-update.voice.js   (window.EPISODE_VOICE = {…})
 * A cue is only sent to the API again when its text, voice, model or settings changed,
 * so re-running the script costs nothing for the lines that are already done.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const API = 'https://api.elevenlabs.io/v1';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FORMAT = 'mp3_44100_128'; // constant bit rate, so the duration follows from the file size
const BITRATE = 128000;

/* ---------------- Arguments and key ---------------- */

const argv = process.argv.slice(2);
const flags = {};
const rest = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) rest.push(a);
  else if (['force', 'dry-run'].includes(a.slice(2))) flags[a.slice(2)] = true;
  else flags[a.slice(2)] = argv[++i];
}

function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnv();
const KEY = process.env.ELEVENLABS_API_KEY;

function die(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

/* ---------------- API ---------------- */

async function api(method, url, body, tries = 4) {
  if (!KEY) die('ELEVENLABS_API_KEY is missing. Put it in .env next to index.html or in the environment.');
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API + url, {
      method,
      headers: { 'xi-api-key': KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return res.json();
    const text = await res.text();
    const retry = res.status === 429 || res.status >= 500;
    if (!retry || attempt >= tries) throw new Error(`${method} ${url} → ${res.status}\n${text.slice(0, 800)}`);
    const wait = 2000 * attempt;
    console.warn(`  ${res.status}, retrying in ${wait / 1000} s…`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

/* ---------------- Commands: models, voices ---------------- */

async function listModels() {
  const models = await api('GET', '/models');
  const rows = models
    .filter((m) => m.can_do_text_to_speech)
    .map((m) => {
      const ka = (m.languages || []).some((l) => l.language_id === 'ka' || /georgian/i.test(l.name));
      return { ka, id: m.model_id, name: m.name, max: m.maximum_text_length_per_request ?? '' };
    })
    .sort((a, b) => b.ka - a.ka);
  console.log('\nGeorgian  model_id                      name');
  for (const r of rows) console.log(`${r.ka ? '   ✓     ' : '         '} ${r.id.padEnd(29)} ${r.name}`);
  console.log('');
}

async function listVoices() {
  const { voices } = await api('GET', '/voices');
  console.log('\nvoice_id                  name                          labels');
  for (const v of voices) {
    const labels = Object.values(v.labels || {}).join(', ');
    console.log(`${v.voice_id.padEnd(25)} ${String(v.name).slice(0, 29).padEnd(29)} ${labels}`);
  }
  console.log('\nA voice from the Voice Library has to be added to "My Voices" before it shows here.\n');
}

/* ---------------- Episode ---------------- */

function readWindowScript(file, name) {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
  return sandbox.window[name];
}

const sha = (obj) => crypto.createHash('sha1').update(JSON.stringify(obj)).digest('hex').slice(0, 12);
const round = (n) => Math.round(n * 1000) / 1000;

// Drops [audio tags] from the alignment, so only spoken characters drive the mouth.
function cleanAlignment(al) {
  const chars = [];
  const times = [];
  let depth = 0;
  al.characters.forEach((ch, i) => {
    if (ch === '[') depth++;
    if (depth === 0) {
      chars.push(ch);
      times.push([round(al.character_start_times_seconds[i]), round(al.character_end_times_seconds[i])]);
    }
    if (ch === ']' && depth > 0) depth--;
  });
  return { chars: chars.join(''), times };
}

// The TTS timestamps are sometimes broken for Georgian (all zeros, or squeezed into the
// first second). Good timing starts near 0, never goes back, and covers most of the audio.
function goodTiming(times, duration) {
  if (!times?.length) return false;
  const end = times.at(-1)[1];
  return times.every((t, i) => t[1] >= t[0] && (i === 0 || t[0] >= times[i - 1][0])) && end >= duration * 0.6;
}

// Forced alignment: the finished audio plus its text in, the time of every character out.
async function forcedAlign(file, text) {
  if (!KEY) die('ELEVENLABS_API_KEY is missing.');
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(file)], { type: 'audio/mpeg' }), path.basename(file));
  form.append('text', text.replace(/\[[^\]]*\]\s*/g, '').trim());
  const res = await fetch(`${API}/forced-alignment`, { method: 'POST', headers: { 'xi-api-key': KEY }, body: form });
  if (!res.ok) throw new Error(`POST /forced-alignment → ${res.status}\n${(await res.text()).slice(0, 800)}`);
  const { characters } = await res.json();
  return { chars: characters.map((c) => c.text).join(''), times: characters.map((c) => [round(c.start), round(c.end)]) };
}

async function generate(episodeArg) {
  const episodeFile = path.resolve(episodeArg);
  if (!fs.existsSync(episodeFile)) die(`Episode not found: ${episodeArg}`);
  const E = readWindowScript(episodeFile, 'EPISODE');
  if (!E?.cues) die(`${episodeArg} does not define window.EPISODE with cues.`);

  const base = path.basename(episodeFile, '.js');
  const epDir = path.dirname(episodeFile);
  const outDir = path.join(epDir, base, 'voice');
  const manifestFile = path.join(epDir, `${base}.voice.js`);
  const relFromRoot = (p) => path.relative(ROOT, p).split(path.sep).join('/');

  const voiceId = flags.voice || process.env.ELEVENLABS_VOICE_ID || E.voice?.id;
  const model = flags.model || E.voice?.model || 'eleven_v3';
  const num = (k, d) => (flags[k] !== undefined ? Number(flags[k]) : E.voice?.settings?.[k] ?? d);
  const settings = {
    stability: num('stability', 0.4),
    similarity_boost: num('similarity', 0.75),
    style: num('style', 0.3),
    speed: num('speed', 1),
    use_speaker_boost: true,
  };
  const seed = flags.seed !== undefined ? Number(flags.seed) : E.voice?.seed;
  if (!voiceId && !flags['dry-run']) die('No voice. Pass --voice <id> (see `node tools/voice.mjs voices`).');

  const only = flags.only ? new Set(flags.only.split(',').map((n) => Number(n.trim()))) : null;
  const old = fs.existsSync(manifestFile) ? readWindowScript(manifestFile, 'EPISODE_VOICE') : null;
  const fill = (s) => s.replaceAll('{project}', E.project);

  const jobs = E.cues.map((c, i) => {
    const n = i + 1;
    const tags = [].concat(c.tag ?? []).map((x) => `[${x}] `).join('');
    const say = fill(tags + (c.say ?? c.text));
    const hash = sha({ say, voiceId, model, settings, seed });
    const file = path.join(outDir, `${String(n).padStart(2, '0')}.mp3`);
    const prev = old?.cues?.[i];
    const fresh = prev && prev.hash === hash && fs.existsSync(file);
    const todo = (!only || only.has(n)) && (flags.force || !fresh);
    return { n, say, hash, file, prev, todo };
  });

  const todo = jobs.filter((j) => j.todo);
  const realign = jobs.filter((j) => !j.todo && j.prev && fs.existsSync(j.file) && !goodTiming(j.prev.times, j.prev.duration));
  const chars = todo.reduce((s, j) => s + [...j.say].length, 0);
  console.log(`\n${E.title}`);
  console.log(`voice ${voiceId || '(none)'} · model ${model} · ${todo.length} of ${jobs.length} cues · ${chars} characters`);
  for (const j of jobs) console.log(`  ${j.todo ? '●' : '·'} ${String(j.n).padStart(2)}  ${j.say}`);
  console.log('  ● will be generated  · already up to date\n');
  if (realign.length) console.log(`  timing will be fixed (forced alignment) for: ${realign.map((j) => j.n).join(', ')}\n`);
  if (flags['dry-run'] || todo.length + realign.length === 0) return;

  fs.mkdirSync(outDir, { recursive: true });
  const out = jobs.map((j) => (j.prev && !j.todo ? j.prev : null));
  for (const j of realign) {
    process.stdout.write(`  ${String(j.n).padStart(2)} timing … `);
    out[j.n - 1] = { ...j.prev, ...(await forcedAlign(j.file, j.say)) };
    console.log('fixed');
  }
  for (const j of todo) {
    process.stdout.write(`  ${String(j.n).padStart(2)} … `);
    const body = { text: j.say, model_id: model, voice_settings: settings };
    if (!model.startsWith('eleven_multilingual_v2')) body.language_code = 'ka';
    if (seed !== undefined) body.seed = seed;
    const res = await api('POST', `/text-to-speech/${voiceId}/with-timestamps?output_format=${FORMAT}`, body);
    const audio = Buffer.from(res.audio_base64, 'base64');
    fs.writeFileSync(j.file, audio);
    const duration = round((audio.length * 8) / BITRATE);
    let timing = cleanAlignment(res.alignment);
    let note = '';
    if (!goodTiming(timing.times, duration)) {
      timing = await forcedAlign(j.file, j.say);
      note = ' (timing from forced alignment)';
    }
    out[j.n - 1] = { file: relFromRoot(j.file), text: j.say, hash: j.hash, duration, ...timing };
    console.log(`${duration} s${note}`);
  }

  const manifest = { episode: E.id, voice: voiceId, model, cues: out };
  const header = `// Generated by tools/voice.mjs from ${relFromRoot(episodeFile)}. Do not edit by hand.\n`;
  fs.writeFileSync(manifestFile, `${header}window.EPISODE_VOICE = ${JSON.stringify(manifest)};\n`);
  console.log(`\n✓ ${relFromRoot(manifestFile)}`);

  try {
    const sub = await api('GET', '/user/subscription', null, 1);
    console.log(`  credits used this month: ${sub.character_count} / ${sub.character_limit}\n`);
  } catch {
    /* not important */
  }
}

/* ---------------- Main ---------------- */

const cmd = rest[0];
try {
  if (!cmd) die('Usage: node tools/voice.mjs <models | voices | episodes/epNN-….js> [options]');
  else if (cmd === 'models') await listModels();
  else if (cmd === 'voices') await listVoices();
  else await generate(cmd);
} catch (err) {
  die(err.message);
}
