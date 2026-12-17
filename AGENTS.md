# FA News: brief for an agent working on this project

## The idea

The author teaches a frontend course (Frontend Academy) and is starting a short **news segment** for students: a
cartoon news anchor reads "breaking news" about course updates. The joke is the tone: small, friendly course
updates are announced like a dramatic TV emergency ("ATTENTION! This is breaking news…").

Hard rules for every episode:

- **Everything is built with HTML, CSS and plain JavaScript.** No images, no video files, no canvas, no libraries,
  no build step. The anchor, the studio and every graphic are divs and CSS. (Emoji are allowed as icons.)
- **The anchor only moves their face.** Body and head stay still, like a real anchor at a desk. All the life is in
  facial expressions: eyebrows, eyelids, blinking, eye movement, mouth shapes, blush, forehead wrinkles, sweat.
- **Georgian subtitles carry the speech.** There is no voice. Subtitles are always on by default (CC button).
- **The script is written in a tense, dramatic news style** (short sentences, "eyewitnesses report…",
  "experts urge…", "we are following the situation closely").
- The page is a **player**: play/pause, scrubbing, a speed slider, fullscreen. Any moment can be scrubbed to and
  looks right, because the whole frame is computed from one time value.

This folder is a prototype. It lives inside the course repo for now and will be moved to its own repository.

## Files

| File | What it is |
|---|---|
| `index.html` | The stage (1280 × 720 scene) and the player controls. Every visual part of the anchor is a div here. |
| `style.css` | The studio, the anchor, the expressions, the mouth shapes, the monitor panels, the opener and end card. |
| `script.js` | The player: timeline, lip sync, expressions, blinking, eye movement, panels, camera, sound effects, controls. |
| `episodes/ep01-media-update.js` | Episode 1 data: script lines and what happens on each. **New episodes are new files like this.** |

Open `index.html` directly in a browser (no server needed). Fonts come from Google Fonts (Noto Sans Georgian,
Inter); without a connection the system fonts are used.

## How it works

### One clock

`script.js` keeps a single time `t` in seconds. `render()` draws the whole frame for any `t`: which subtitle is on,
the expression, the mouth shape, the monitor panel, the camera, the lower third, the opener and the end card.
Playback just advances `t` with `requestAnimationFrame` (multiplied by the speed). Seeking sets `t` and calls
`render()`. Keep it that way: **state must be derived from `t`, not accumulated**, or scrubbing breaks.

Exceptions that are allowed to run on their own (they are "alive" even when paused): blinking, small eye
movements, the background sweep, the ticker crawl and the looping animations inside monitor panels.

### Timeline

`window.EPISODE` (from the episode file) is turned into a timeline:

1. Opener: `EPISODE.intro` seconds of "BREAKING NEWS". It is built with the Web Animations API and kept paused;
   `render()` sets each animation's `currentTime`, so it can be scrubbed.
2. The cues, one after another. A cue's length is computed from its text length (or `dur`), followed by a pause
   (`gap`, default 0.45 s).
3. End card: `EPISODE.outro` seconds.

### Cue fields

```js
{ text: '…', face: 'alarmed', visual: 'blocks', camera: 'punch', sweat: true, dur: 5, gap: 0.8 }
```

- `text`: the subtitle (Georgian). `{project}` is replaced with `EPISODE.project`.
- `face`: `neutral | serious | alarmed | concerned | stern | smile | skeptical`. It stays until a later cue changes it.
- `visual`: the panel on the studio monitor; a key of `PANELS` in `script.js`.
- `camera` (optional): `punch` (fast zoom in, with a sound hit), `close` (slow push in), `wide` (ease back out).
  Only during that cue.
- `sweat` (optional): a drop of sweat runs down the forehead when the cue starts.

### Expressions

Each expression is a class `ex-*` on `.anchor` that only sets CSS custom properties: `--lid` (upper eyelid
height), `--lidb` (lower lid, for smiling eyes), `--by` / `--byr` (brow height, right brow extra), `--bl` / `--br`
(brow angles), `--wrinkle`, `--blush`, `--eye-scale`. Transitions on the face parts make the change smooth.
To add an expression: add one `.ex-name { … }` rule and use the name in a cue.

Blinking is the class `.blink` (sets `--lid: 100%`), toggled on random timers. Eye direction is `--gx` / `--gy`
on the iris; the anchor glances at the monitor whenever its panel changes.

### Lip sync

Every character of the subtitle gets a time slot inside the cue (punctuation gets a longer slot and closes the
mouth, spaces a short one). Each character maps to a mouth shape class on `.mouth`:

| Class | Used for |
|---|---|
| `v-a` `v-e` `v-i` `v-o` `v-u` | Georgian vowels ა ე ი ო უ (and Latin a e i o u) |
| `v-m` | Lips closed: ბ პ ფ მ ვ (and b p m f v w) |
| `v-c` | Any other consonant: slightly open, teeth showing |
| `v-rest` | Silence, spaces and punctuation |

Each shape only sets `--mw`, `--mh`, `--mr`, `--teeth`, `--tongue`. Some expressions override `v-rest`
(a smile, a stern flat line).

### Studio monitor panels

`PANELS` in `script.js` maps a name to a small block of HTML; its CSS is in `style.css` under
"Monitor with the story visuals" (`.p-name`). Current panels: `breaking, radar, update, media, blocks, lazy, click,
speed, lesson, live, logo`. A new panel slides in and the old one slides out.

### Sound

There are no audio files. Short effects are synthesized with the Web Audio API: a dramatic sting on the opener,
a low hit on every `punch` cue, a chime on the end card. The 🔊 button turns them off.

### Speed

The speed slider (0.5× to 2×) scales the clock and sets `playbackRate` on every CSS animation and transition on
the page, so the whole scene speeds up or slows down together.

## Controls

Space or K: play/pause · ← →: 5 seconds · Home: start · C: subtitles · M: sound · F: fullscreen ·
H: hide the controls (for screen recording) · R: restart.

URL options: `?clean` hides the controls, `?t=12` starts at second 12.
`window.FANews` exposes `play()`, `pause()`, `jump(seconds)`, `total`, `cues` and `t` for test or recording scripts.

## Making a new episode

1. Copy `episodes/ep01-media-update.js` to `episodes/ep02-….js` and write new cues, headline and ticker lines.
2. Change the `<script src="episodes/…">` line in `index.html` (or add an episode picker).
3. If a story needs a new monitor graphic, add it to `PANELS` and style it as `.p-name`.
4. Check every expression and panel by scrubbing through the timeline.

## Ideas not done yet

- An episode picker (`?ep=ep02`) and a list of past episodes.
- Exporting a video: record the page with `?clean` in fullscreen (for example OBS), or drive `FANews.jump()` frame by
  frame from a headless browser and assemble the screenshots.
- More face detail: eye squint when stressing a word, a quick eyebrow raise on question marks, nostril flare.
- A second character (a field reporter in a picture-in-picture box).
- An optional Georgian voice; there is no good free browser voice for Georgian yet, so it would need recorded audio.
