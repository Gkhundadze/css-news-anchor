/* ==========================================================================
   FA News player.
   One clock (t, in seconds) drives everything: the opener, the subtitles,
   the anchor's face and lips, the studio monitor and the camera.
   render() draws the frame for any t, so seeking and speed changes just work.
   ========================================================================== */
(() => {
  'use strict';

  const E = window.EPISODE;
  const $ = (id) => document.getElementById(id);
  const player = $('player');
  const viewport = $('viewport');
  const stage = $('stage');
  const cam = $('cam');
  const anchor = $('anchor');
  const mouth = $('mouth');
  const screen = $('screen');
  const subs = $('subs');
  const lower = $('lower');
  const intro = $('intro');
  const endcard = $('endcard');
  const bigplay = $('bigplay');
  const seek = $('seek');
  const timeEl = $('time');
  const btnPlay = $('btnPlay');
  const speedIn = $('speed');
  const speedOut = $('speedOut');
  const btnCc = $('btnCc');
  const btnSound = $('btnSound');

  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- Timeline ---------------- */

  const fill = (s) => s.replaceAll('{project}', E.project);

  // Lip sync: each character gets a time slot; punctuation is a pause.
  const VOWEL = { ა: 'a', ე: 'e', ი: 'i', ო: 'o', უ: 'u', a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', y: 'i' };
  const LABIAL = new Set([...'ბპფმვbpmfvw']);
  const PAUSE = /[.,!?:;…—]/;
  function viseme(ch) {
    const c = ch.toLowerCase();
    if (VOWEL[c]) return VOWEL[c];
    if (LABIAL.has(c)) return 'm';
    if (/[\p{L}\p{N}]/u.test(c)) return 'c';
    return 'rest';
  }

  // The voice, if tools/voice.mjs generated one: per cue an MP3 and the time of every spoken
  // character. Audio whose text no longer matches the cue is ignored (it is out of date).
  const VOICE = window.EPISODE_VOICE?.episode === E.id ? window.EPISODE_VOICE.cues : [];
  const spokenText = (c) => fill([].concat(c.tag ?? []).map((x) => `[${x}] `).join('') + (c.say ?? c.text));

  let at = E.intro;
  const cues = E.cues.map((c, i) => {
    const text = fill(c.text);
    const v = VOICE[i]?.text === spokenText(c) ? VOICE[i] : null;
    if (VOICE[i] && !v) console.warn(`Cue ${i + 1}: the voice is out of date, run tools/voice.mjs again.`);
    if (v) {
      // Voiced: the length comes from the audio, the mouth from the character times
      const shapes = [...v.chars].map((ch) => (PAUSE.test(ch) || ch === ' ' ? 'rest' : viseme(ch)));
      const cue = { ...c, text, start: at, dur: v.duration + 0.1, talk: v.duration, voice: v, shapes, times: v.times };
      at += cue.dur + (c.gap ?? 0.45);
      return cue;
    }
    const chars = [...text];
    const dur = c.dur ?? Math.min(7.5, Math.max(2.4, 1.2 + chars.length * 0.066));
    const shapes = [];
    const ends = [];
    let total = 0;
    for (const ch of chars) {
      total += PAUSE.test(ch) ? 4 : ch === ' ' ? 0.6 : 1;
      shapes.push(PAUSE.test(ch) || ch === ' ' ? 'rest' : viseme(ch));
      ends.push(total);
    }
    const cue = { ...c, text, start: at, dur, talk: dur - 0.45, shapes, ends, total };
    at += dur + (c.gap ?? 0.45);
    return cue;
  });
  const OUTRO_AT = at + 0.3;
  const TOTAL = OUTRO_AT + E.outro;

  function shapeAt(cue, local) {
    if (local >= cue.talk) return 'rest';
    if (cue.times) {
      const i = cue.times.findIndex(([s, e]) => local >= s && local < e);
      return i < 0 ? 'rest' : cue.shapes[i];
    }
    const pos = (local / cue.talk) * cue.total;
    const i = cue.ends.findIndex((e) => e > pos);
    return i < 0 ? 'rest' : cue.shapes[i];
  }

  /* ---------------- Sound effects (synthesized, no files) ---------------- */

  let ac = null;
  let soundOn = true;
  function audio() {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, start, len, { type = 'sawtooth', gain = 0.1, cutoff = 1400 } = {}) {
    const a = audio();
    const t0 = a.currentTime + start;
    const o = a.createOscillator();
    const f = a.createBiquadFilter();
    const g = a.createGain();
    o.type = type;
    o.frequency.value = freq;
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    o.connect(f).connect(g).connect(a.destination);
    o.start(t0);
    o.stop(t0 + len + 0.05);
  }
  function whoosh(start, len, gain = 0.12) {
    const a = audio();
    const t0 = a.currentTime + start;
    const buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    const f = a.createBiquadFilter();
    const g = a.createGain();
    src.buffer = buf;
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t0);
    f.frequency.exponentialRampToValueAtTime(4000, t0 + len);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + len * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    src.connect(f).connect(g).connect(a.destination);
    src.start(t0);
  }
  const SFX = {
    sting() {
      whoosh(0, 0.45);
      for (const s of [0.1, 0.32]) {
        tone(146.8, s, 0.18, { gain: 0.11 });
        tone(73.4, s, 0.2, { gain: 0.1 });
      }
      for (const f of [58.3, 116.5, 146.8, 174.6]) tone(f, 0.6, 2.2, { gain: 0.07, cutoff: 1100 });
      whoosh(2.6, 0.5, 0.08);
    },
    hit() {
      tone(98, 0, 0.5, { gain: 0.12, cutoff: 900 });
      tone(49, 0, 0.7, { type: 'sine', gain: 0.22 });
    },
    chime() {
      [523.3, 659.3, 784].forEach((f, i) => tone(f, i * 0.13, 1, { type: 'triangle', gain: 0.07, cutoff: 4000 }));
    },
  };
  const EVENTS = [
    { t: 0.02, fx: 'sting' },
    ...cues.filter((c) => c.camera === 'punch').map((c) => ({ t: c.start, fx: 'hit' })),
    { t: OUTRO_AT, fx: 'chime' },
  ];
  function fireEvents(from, to) {
    if (!soundOn) return;
    for (const e of EVENTS) if (e.t > from && e.t <= to) SFX[e.fx]();
  }

  /* ---------------- The voice (one <audio> per voiced cue) ---------------- */

  // While a cue's audio plays, the audio leads the clock (see frame()), so the mouth and
  // the voice do not drift apart. Otherwise the audio follows t: it starts, seeks and
  // stops when render() says so.
  const voices = cues.map((c) => {
    if (!c.voice) return null;
    const a = new Audio(c.voice.file);
    a.preload = 'auto';
    a.preservesPitch = true;
    return a;
  });
  let voiceIdx = -1; // the cue whose audio should be playing now
  let lastHeard = null;

  function syncVoice(idx, local) {
    const cue = cues[idx];
    const want = playing && soundOn && cue?.voice && local >= 0 && local < cue.voice.duration ? idx : -1;
    if (voiceIdx >= 0 && voiceIdx !== want) voices[voiceIdx].pause();
    if (want >= 0) {
      const a = voices[want];
      if (a.playbackRate !== speed) a.playbackRate = speed;
      if (voiceIdx !== want || (!a.seeking && Math.abs(a.currentTime - local) > 0.3)) a.currentTime = local;
      if (a.paused) a.play().catch(() => {});
    }
    voiceIdx = want;
  }

  function voiceClock() {
    const a = voiceIdx >= 0 ? voices[voiceIdx] : null;
    return a && !a.paused && !a.seeking && a.readyState >= 3 ? cues[voiceIdx].start + a.currentTime : null;
  }

  /* ---------------- Studio monitor panels ---------------- */

  const PANELS = {
    breaking: '<div class="big lat">BREAKING</div><div class="cap">სასწრაფო ცნობა</div>',
    radar:
      '<div class="radar"><i class="dot" style="left:62%;top:28%"></i><i class="dot" style="left:28%;top:60%"></i></div><div class="cap">შემოსული ინფორმაცია</div>',
    update: () => `<div class="box">v2</div><div class="bar"><i></i></div><div class="cap">${E.project}: ახალი განახლება</div>`,
    media: '<div class="row"><div class="tile">🖼️</div><div class="tile">🎬</div><div class="tile">🔊</div></div><div class="cap">მედია ფაილები</div>',
    blocks: () =>
      `<div class="grid">${Array.from({ length: 15 }, (_, i) => `<i style="animation-delay:${(i * 0.08).toFixed(2)}s"></i>`).join('')}</div><div class="count">15</div><div class="cap">ინტერაქციული ბლოკი</div>`,
    lazy: '<div class="row"><div class="img"></div><div class="img"></div><div class="img"></div></div><div class="zzz">z z z</div><div class="cap lat">loading="lazy"</div>',
    click:
      '<div class="btn">დააჭირე</div><i class="ring" style="left:calc(50% - 35px);top:calc(50% - 55px)"></i><i class="cursor" style="left:50%;top:calc(50% - 20px)"></i><div class="cap">ღილაკებს დაჭერა შეიძლება</div>',
    speed:
      '<div class="ends"><span>🐢</span><span>🐇</span></div><div class="track"><i class="thumb"></i></div><div class="cap">სიჩქარის სლაიდერი</div>',
    lesson: '<div class="book">📘</div><div class="cap lat">Links, Images &amp; Media</div><div class="url">docs/html-links-media.html</div>',
    live: '<div class="dot"></div><div class="big">LIVE</div><div class="cap">პირდაპირი ეთერი</div>',
    logo: '<div class="logo">FA <b>NEWS</b></div>',
  };

  let curVisual = null;
  function setVisual(v) {
    if (v === curVisual) return;
    curVisual = v;
    for (const old of screen.querySelectorAll('.panel:not(.out)')) {
      old.classList.add('out');
      const drop = () => old.remove();
      old.addEventListener('animationend', (e) => e.target === old && drop());
      setTimeout(drop, 2000);
    }
    const el = document.createElement('div');
    el.className = `panel p-${v}`;
    const html = PANELS[v];
    el.innerHTML = typeof html === 'function' ? html() : html || '';
    screen.append(el);
    glance();
  }

  /* ---------------- The face: blinking and eye movement ---------------- */

  const later = (fn, ms) => setTimeout(fn, ms / speed);
  const rand = (a, b) => a + Math.random() * (b - a);

  function blink() {
    anchor.classList.add('blink');
    later(() => anchor.classList.remove('blink'), 130);
    const alarmed = anchor.classList.contains('ex-alarmed');
    later(blink, alarmed ? rand(3500, 6000) : rand(1800, 4500) * (Math.random() < 0.15 ? 0.15 : 1));
  }

  let glancing = false;
  function gaze(x, y) {
    anchor.style.setProperty('--gx', `${x}px`);
    anchor.style.setProperty('--gy', `${y}px`);
  }
  function saccade() {
    if (!glancing) gaze(rand(-1.5, 1.5), rand(-1, 1));
    later(saccade, rand(700, 2400));
  }
  function glance() {
    // A quick look at the monitor (to the viewer's right), then back to the camera
    glancing = true;
    gaze(6, -2);
    later(() => {
      glancing = false;
      gaze(0, 0);
    }, 650);
  }

  let curFace = null;
  function setFace(face) {
    if (face === curFace) return;
    if (curFace) anchor.classList.remove(`ex-${curFace}`);
    anchor.classList.add(`ex-${face}`);
    curFace = face;
  }

  /* ---------------- Opener (scrubbable Web Animations) ---------------- */

  const wipe = intro.querySelector('.intro-wipe');
  stage.append(wipe); // the wipe stays visible after the opener itself disappears
  const D = E.intro * 1000;
  const own = new Set();
  const track = (el, frames, opts = {}) => {
    const a = el.animate(frames, { duration: D, fill: 'both', ...opts });
    a.pause();
    own.add(a);
    return a;
  };
  const introAnims = [
    track(intro, [{ opacity: 1 }, { opacity: 1, offset: 0.86 }, { opacity: 0, offset: 0.861 }, { opacity: 0 }]),
    track(intro.querySelector('.intro-flash'), [{ opacity: 0 }, { opacity: 0.9, offset: 0.03 }, { opacity: 0, offset: 0.16 }, { opacity: 0 }]),
    ...[...intro.querySelectorAll('.intro-lines i')].map((el, i) =>
      track(el, [
        { transform: 'translateX(0)' },
        { transform: 'translateX(0)', offset: 0.05 + i * 0.05 },
        { transform: 'translateX(400%)', offset: 0.45 + i * 0.05 },
        { transform: 'translateX(400%)' },
      ]),
    ),
    track(intro.querySelector('.w1'), [
      { transform: 'scale(2.6)', opacity: 0 },
      { transform: 'scale(2.6)', opacity: 0, offset: 0.04 },
      { transform: 'scale(1)', opacity: 1, offset: 0.12, easing: 'ease-out' },
      { transform: 'translateX(-6px)', offset: 0.14 },
      { transform: 'translateX(5px)', offset: 0.16 },
      { transform: 'none', offset: 0.18 },
      { transform: 'scale(1.04)', opacity: 1, offset: 0.78 },
      { transform: 'scale(1.04)', opacity: 1 },
    ]),
    track(intro.querySelector('.w2'), [
      { transform: 'scale(2.6)', opacity: 0 },
      { transform: 'scale(2.6)', opacity: 0, offset: 0.1 },
      { transform: 'scale(1)', opacity: 1, offset: 0.18, easing: 'ease-out' },
      { transform: 'translateY(-6px)', offset: 0.2 },
      { transform: 'none', offset: 0.22 },
      { transform: 'scale(1.06)', opacity: 1, offset: 0.78 },
      { transform: 'scale(1.06)', opacity: 1 },
    ]),
    track(intro.querySelector('.intro-ka'), [
      { opacity: 0, letterSpacing: '0.6em' },
      { opacity: 0, letterSpacing: '0.6em', offset: 0.22 },
      { opacity: 1, letterSpacing: '0.1em', offset: 0.36 },
      { opacity: 1, letterSpacing: '0.1em' },
    ]),
    track(wipe, [
      { transform: 'translateX(-101%)' },
      { transform: 'translateX(-101%)', offset: 0.78 },
      { transform: 'translateX(0)', offset: 0.86, easing: 'ease-in' },
      { transform: 'translateX(101%)', easing: 'ease-out' },
    ]),
  ];

  /* ---------------- Ambient animations follow the speed slider ---------------- */

  let speed = 1;
  const rate = (a) => own.has(a) || (a.playbackRate = speed);
  const syncRates = () => document.getAnimations().forEach(rate);
  document.addEventListener('animationstart', syncRates, true);
  document.addEventListener('transitionrun', syncRates, true);

  /* ---------------- Render one frame for time t ---------------- */

  let t = 0;
  let playing = false;
  let last = null;
  let lastIdx = -2;
  let ccOn = true;
  let curShape = 'rest';
  let started = false; // before the first play the studio is the poster

  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function render() {
    const ms = Math.min(t, E.intro) * 1000;
    for (const a of introAnims) a.currentTime = ms;
    intro.style.visibility = t >= E.intro || !started ? 'hidden' : '';

    let idx = -1;
    for (let i = 0; i < cues.length; i++) if (cues[i].start <= t) idx = i;
    const cue = cues[Math.max(idx, 0)];
    const local = t - cue.start;
    const speaking = idx >= 0 && local < cue.dur;

    setFace(idx < 0 ? 'serious' : cue.face);
    setVisual(cue.visual);
    cam.className = `cam${speaking && cue.camera && !reduced ? ` ${cue.camera}` : ''}`;

    if (idx !== lastIdx) {
      if (playing && idx >= 0 && cue.sweat) {
        anchor.classList.remove('sweating');
        void anchor.offsetWidth; // restart the drip animation
        anchor.classList.add('sweating');
      }
      lastIdx = idx;
    }

    const shape = speaking ? shapeAt(cue, local) : 'rest';
    if (shape !== curShape) {
      mouth.classList.replace(`v-${curShape}`, `v-${shape}`);
      curShape = shape;
    }

    const showSub = speaking && ccOn;
    if (showSub && subs.textContent !== cue.text) subs.textContent = cue.text;
    subs.classList.toggle('on', showSub);

    lower.classList.toggle('on', t >= E.intro - 0.2 && t < OUTRO_AT);
    endcard.classList.toggle('on', t >= OUTRO_AT);

    syncVoice(idx, local);

    seek.value = String(t);
    timeEl.textContent = `${clock(t)} / ${clock(TOTAL)}`;
  }

  /* ---------------- Playback ---------------- */

  function frame(now) {
    if (!playing) return;
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    const prev = t;
    let next = t + dt * speed;
    // Follow the audio only while it really moves; if it stalls, the clock goes on and
    // syncVoice() puts the audio back in place.
    const heard = voiceClock();
    if (heard !== null && heard !== lastHeard && Math.abs(heard - next) < 0.5) next = Math.max(t, heard);
    lastHeard = heard;
    t = Math.min(TOTAL, next);
    fireEvents(prev, t);
    render();
    if (t >= TOTAL) pause();
    else requestAnimationFrame(frame);
  }

  function play() {
    if (playing) return;
    if (t >= TOTAL) t = 0;
    if (soundOn) audio();
    started = true;
    if (t === 0) fireEvents(-1, 0.05);
    playing = true;
    last = null;
    updateButtons();
    requestAnimationFrame(frame);
  }
  function pause() {
    playing = false;
    syncVoice(-1, 0);
    updateButtons();
  }
  const toggle = () => (playing ? pause() : play());
  function jump(to) {
    t = Math.max(0, Math.min(TOTAL, to));
    started = true;
    last = null;
    render();
    updateButtons();
  }
  function updateButtons() {
    btnPlay.textContent = playing ? '⏸' : t >= TOTAL ? '↺' : '▶';
    bigplay.hidden = playing || (t > 0 && t < TOTAL);
    bigplay.textContent = t >= TOTAL ? '↺' : '▶';
  }

  function setSpeed(i) {
    speed = SPEEDS[i];
    speedIn.value = String(i);
    speedOut.textContent = `${speed}×`;
    syncRates();
    for (const a of voices) if (a) a.playbackRate = speed;
  }

  /* ---------------- Controls ---------------- */

  seek.max = String(TOTAL);
  bigplay.addEventListener('click', play);
  btnPlay.addEventListener('click', toggle);
  $('btnRestart').addEventListener('click', () => {
    jump(0);
    play();
  });
  seek.addEventListener('input', () => jump(Number(seek.value)));
  speedIn.addEventListener('input', () => setSpeed(Number(speedIn.value)));
  btnCc.addEventListener('click', () => {
    ccOn = !ccOn;
    btnCc.setAttribute('aria-pressed', String(ccOn));
    render();
  });
  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    btnSound.setAttribute('aria-pressed', String(soundOn));
    btnSound.textContent = soundOn ? '🔊' : '🔇';
    render();
  });
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen());
  $('btnFull').addEventListener('click', fullscreen);
  stage.addEventListener('click', (e) => e.target !== bigplay && toggle());

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const onButton = e.target.closest('button');
    const key = e.key.toLowerCase();
    if ((key === ' ' && !onButton) || key === 'k') toggle();
    else if (key === 'arrowleft' && e.target !== seek) jump(t - 5);
    else if (key === 'arrowright' && e.target !== seek) jump(t + 5);
    else if (key === 'home') jump(0);
    else if (key === 'c') btnCc.click();
    else if (key === 'm') btnSound.click();
    else if (key === 'f') fullscreen();
    else if (key === 'h') player.classList.toggle('is-clean');
    else if (key === 'r') $('btnRestart').click();
    else return;
    e.preventDefault();
  });

  /* ---------------- Static parts ---------------- */

  $('headline').textContent = fill(E.headline);
  $('date').textContent = E.date;
  document.title = `FA News · ${E.title}`;
  const items = E.ticker.map(fill).map((s) => `<span>${s}</span>`).join('');
  $('ticker').innerHTML = items + items; // twice, so the crawl loops without a gap

  const tick = () => ($('clock').textContent = new Date().toLocaleTimeString('ka-GE', { hour12: false }));
  tick();
  setInterval(tick, 1000);

  // Scale the 1280 × 720 stage to the window
  new ResizeObserver(() => stage.style.setProperty('--scale', viewport.clientWidth / 1280)).observe(viewport);

  const params = new URLSearchParams(location.search);
  if (params.has('clean')) player.classList.add('is-clean');
  if (params.has('t')) t = Math.min(TOTAL, Number(params.get('t')) || 0);

  setSpeed(SPEEDS.indexOf(1));
  render();
  updateButtons();
  later(blink, 1200);
  later(saccade, 900);

  // For tests and screen recording scripts
  window.FANews = { play, pause, jump, total: TOTAL, cues, get t() { return t; } };
})();
