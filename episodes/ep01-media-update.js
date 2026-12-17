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
 *
 * {project} in any text is replaced with `project` below.
 */
window.EPISODE = {
  id: 'ep01',
  title: 'ეპიზოდი 1: მედია ფაილების განახლება',
  project: 'Frontend Mentor',
  date: '18.12.2026',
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
    { text: 'ყურადღება! ეს არის სასწრაფო ცნობა.', face: 'alarmed', visual: 'breaking', camera: 'punch' },
    { text: 'ჩვენს რედაქციაში ახლახან შემოვიდა ინფორმაცია, რომელმაც frontend-ის სამყარო შეძრა.', face: 'serious', visual: 'radar', camera: 'close' },
    { text: '{project}-ის პროექტში ახალი განახლება გამოვიდა.', face: 'serious', visual: 'update' },
    { text: 'როგორც ირკვევა, მედია ფაილების გაკვეთილი უკვე აღარ არის ისეთი, როგორიც ადრე იყო.', face: 'concerned', visual: 'media' },
    { text: 'გვერდზე თხუთმეტი ინტერაქციული ბლოკი და ანიმაცია გამოჩნდა!', face: 'alarmed', visual: 'blocks', camera: 'punch', sweat: true },
    { text: 'სურათები ზარმაცად იტვირთება, ვიდეოები კი სუბტიტრებით ლაპარაკობს.', face: 'stern', visual: 'lazy' },
    { text: 'თვითმხილველების თქმით, ღილაკებზე დაჭერაც კი შეიძლება.', face: 'skeptical', visual: 'click' },
    { text: 'უფრო მეტიც: ანიმაციების სიჩქარის რეგულირებაც შესაძლებელია.', face: 'alarmed', visual: 'speed', camera: 'punch' },
    { text: 'ექსპერტები სტუდენტებს მოუწოდებენ, შეინარჩუნონ სიმშვიდე და დაუყოვნებლივ გახსნან გაკვეთილი.', face: 'serious', visual: 'lesson', camera: 'wide' },
    { text: 'ვითარებას ყურადღებით ვადევნებთ თვალს.', face: 'stern', visual: 'live', gap: 0.8 },
    { text: 'ეს იყო frontend-ის ახალი ამბები. დარჩით ჩვენთან!', face: 'smile', visual: 'logo' },
  ],
};
