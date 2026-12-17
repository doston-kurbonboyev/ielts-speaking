/* Fixed examiner sentences. tools/make-voice.mjs records these and every question. */
window.PHRASES = {
  part1: "Let's begin with some questions about you.",
  part2: 'Now we move on to part two.',
  part3: "Now let's discuss some more general questions.",
  cue: 'Here is your topic. You have some time to prepare.',
  hello: 'Hello, and welcome. Let us talk about your hometown. What do you like most about it?'
};
window.clipName = text => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
