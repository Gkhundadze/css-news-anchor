/**
 * Episode 1: the media lesson update.
 *
 * Each cue is one subtitle line. Timing is automatic (from the text length)
 * unless a cue gives `dur` (seconds on screen) or `gap` (pause after it).
 *   face    – the anchor's expression from this cue on:
 *             neutral | serious | alarmed | concerned | stern | smile | skeptical
 *   visual  – what the studio monitor shows (see PANELS in script.js)
 *   camera  – optional: "punch" (quick zoom in), "close" (slow push in), "wide" (back out)
 *   sweat   – optional: true shows a drop of sweat (tension)
 *   tag     – optional: ElevenLabs v3 emotion tag(s) for the voice, e.g. 'urgent' or ['gasps', 'excited'];
 *             spoken as "[urgent] …", never shown in the subtitle
 *   say     – optional: what the voice says when it differs from `text` (a phonetic spelling)
 *
 * {project} in any text is replaced with `project` below.
 */
window.EPISODE = {
  id: 'ep01',
  title: 'ეპიზოდი 1: მედია ფაილების განახლება',
  project: 'Frontend Academy',
  date: '18.12.2026',
  // The voice: node tools/voice.mjs episodes/ep01-media-update.js (see AGENTS.md, "Voice")
  voice: {
    id: 'FGY2WhTYpPnrIDTdsKH5', // Laura (ElevenLabs)
    model: 'eleven_v3',
    settings: { stability: 0.25, similarity: 0.75, style: 0.6, speed: 1.05 },
  },
  intro: 3.4, // seconds of the "BREAKING NEWS" opener
  outro: 4.5, // seconds of the end card
  headline: 'მედია ფაილებს ინტერაქციული ბლოკები და ანიმაციები დაემატა',
  ticker: [
    '⚡ სასწრაფო: Links, Images & Media-ს გაკვეთილს 15 ინტერაქციული ბლოკი დაემატა',
    '🐢 ყველა ანიმაციას ახლა სიჩქარის სლაიდერი აქვს',
    '🖼️ loading="lazy" ოფიციალურად ზარმაცობს',
    '💬 ვიდეოებმა სუბტიტრებით ლაპარაკი დაიწყეს',
    '🔗 Discord-ზე გაზიარებულ ბმულებს cover-ი გამოუჩნდა',
  ],
  cues: [
    { text: 'ყურადღება! ეს არის სასწრაფო ცნობა.', face: 'alarmed', visual: 'breaking', camera: 'punch', tag: 'urgent' },
    { text: 'ჩვენს რედაქციაში ახლახან შემოვიდა ინფორმაცია, რომელმაც frontend-ის სამყარო შეძრა.', face: 'serious', visual: 'radar', camera: 'close', tag: 'dramatic' },
    { text: '{project}-ის პროექტში ახალი განახლება გამოვიდა.', face: 'serious', visual: 'update', tag: 'serious' },
    { text: 'როგორც ირკვევა, მედია ფაილების გაკვეთილი უკვე აღარ არის ისეთი, როგორიც ადრე იყო.', face: 'concerned', visual: 'media', tag: 'worried' },
    { text: 'გვერდზე თხუთმეტი ინტერაქციული ბლოკი და ანიმაცია გამოჩნდა!', face: 'alarmed', visual: 'blocks', camera: 'punch', sweat: true, tag: ['gasps', 'excited'] },
    { text: 'სურათები ზარმაცად იტვირთება, ვიდეოები კი სუბტიტრებით ლაპარაკობს.', face: 'stern', visual: 'lazy', tag: 'firmly' },
    { text: 'თვითმხილველების თქმით, ღილაკებზე დაჭერაც კი შეიძლება.', face: 'skeptical', visual: 'click', tag: 'skeptical' },
    { text: 'უფრო მეტიც: ანიმაციების სიჩქარის რეგულირებაც შესაძლებელია.', face: 'alarmed', visual: 'speed', camera: 'punch', tag: 'shocked' },
    { text: 'ექსპერტები სტუდენტებს მოუწოდებენ, შეინარჩუნონ სიმშვიდე და დაუყოვნებლივ გახსნან გაკვეთილი.', face: 'serious', visual: 'lesson', camera: 'wide', tag: 'serious' },
    { text: 'ვითარებას ყურადღებით ვადევნებთ თვალს.', face: 'stern', visual: 'live', gap: 0.8, tag: 'dramatic' },
    { text: 'ეს იყო frontend-ის ახალი ამბები. დარჩით ჩვენთან!', face: 'smile', visual: 'logo', tag: 'cheerfully' },
  ],
};
