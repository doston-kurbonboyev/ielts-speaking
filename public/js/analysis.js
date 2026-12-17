/* Text measures, the self-evaluation checklist, and the plug-in point for future AI assessment. */
(function () {
  const CRITERIA = [
    { key: 'fc', name: 'Fluency and Coherence', checks: ['I hesitated too much', 'I repeated words or restarted sentences', 'My answer was not organised logically', 'I used few linking words', 'My answer was too short or I ran out of ideas'] },
    { key: 'lr', name: 'Lexical Resource', checks: ['I repeated the same basic words', 'I could not find a word I needed', 'I did not paraphrase the question', 'I used a word or collocation wrongly'] },
    { key: 'gr', name: 'Grammatical Range and Accuracy', checks: ['I made tense mistakes', 'I made article or preposition mistakes', 'I made subject-verb agreement mistakes', 'I used mostly simple sentences'] },
    { key: 'pr', name: 'Pronunciation', checks: ['Some words were unclear', 'I put stress on the wrong syllable', 'My intonation was flat', 'I spoke too fast or too slowly'] }
  ];
  const words = t => (t || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
  const COMMON = new Set('the a an and or but so to of in on at for with is am are was were be been i you he she it we they my your his her its our their this that these those there have has had do does did not very would can could will as if me him them from about because when what which who how also just really some more'.split(' '));
  function measures(text, seconds) {
    const w = words(text), lower = (text || '').toLowerCase();
    const freq = {};
    w.map(x => x.toLowerCase()).filter(x => x.length > 2 && !COMMON.has(x)).forEach(x => freq[x] = (freq[x] || 0) + 1);
    return {
      words: w.length,
      wpm: w.length && seconds >= 3 ? Math.round(w.length / seconds * 60) : null,
      fillers: (lower.match(/\b(um+|uh+|er+|erm|you know|i mean|sort of|kind of)\b/g) || []).length,
      repeated: Object.entries(freq).filter(e => e[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 5)
    };
  }
  // Average of the self-ratings, rounded to the nearest half band. Needs all four.
  function selfBand(bands) {
    const v = CRITERIA.map(c => Number(bands && bands[c.key]));
    return v.every(n => n >= 1) ? Math.round(v.reduce((a, b) => a + b, 0) / 4 * 2) / 2 : null;
  }
  /* Future AI assessment: Analysis.register(async ({attempt, audio}) => ({summary, bands}))
     Call a server you control from the provider, so that no API key is shipped in the page. */
  let provider = null;
  const Analysis = {
    CRITERIA, words, measures, selfBand,
    register(fn) { provider = fn; },
    get available() { return !!provider; },
    async run(attempt, audio) { return provider ? provider({ attempt, audio }) : null; }
  };
  window.Analysis = Analysis;
})();
