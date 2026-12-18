/* Optional AI feedback layer. It augments the existing answer-review cards without replacing them. */
(function () {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const list = items => Array.isArray(items) && items.length
    ? '<ul>' + items.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>'
    : '<p class="ai-muted">No clear examples identified.</p>';
  const band = n => Number.isFinite(Number(n)) && n !== null ? Number(n).toFixed(1).replace(/\.0$/, '') : 'Not assessed';

  function render(data) {
    const c = data.criteria || {};
    const sections = [['fc', 'Fluency & Coherence'], ['lr', 'Lexical Resource'], ['gr', 'Grammar'], ['pr', 'Pronunciation']];
    return `
      <section class="ai-report">
        <div class="ai-report-head"><div><span class="ai-kicker">AI SPEAKING REVIEW</span><h3>Examiner feedback</h3></div><span class="ai-provisional">Provisional · transcript-based</span></div>
        <p class="ai-summary">${esc(data.examiner_summary || 'Your answer has been reviewed.')}</p>
        <div class="ai-score-grid">${sections.map(([key, title]) => `<div class="ai-score"><span>${title}</span><b>${band(c[key]?.band)}</b></div>`).join('')}</div>
        <p class="ai-note">${esc(data.overall_note || 'An overall IELTS Speaking band is not provided because pronunciation cannot be assessed from a transcript.')}</p>
        ${sections.map(([key, title]) => {
          const item = c[key] || {};
          return `<details class="ai-section" ${key === 'fc' ? 'open' : ''}><summary>${title} <span>${band(item.band)}</span></summary>
            <h4>What went well</h4>${list(item.strengths)}
            <h4>What to improve</h4>${list(item.improvements)}
            <h4>Evidence from your answer</h4>${list(item.evidence)}
            <h4>How to improve</h4>${list(item.actions)}
          </details>`;
        }).join('')}
        <details class="ai-section"><summary>Sentence corrections <span>${(data.mistakes || []).length}</span></summary>
          ${(data.mistakes || []).length ? data.mistakes.map(m => `<div class="ai-correction"><p><b>You said</b><br>${esc(m.original)}</p><p><b>Better version</b><br>${esc(m.correction)}</p><p class="ai-muted">${esc(m.explanation)}</p></div>`).join('') : '<p class="ai-muted">No definite grammar corrections were identified.</p>'}
        </details>
        <details class="ai-section"><summary>Vocabulary upgrade <span>${(data.vocabulary || []).length}</span></summary>
          ${(data.vocabulary || []).map(v => `<div class="ai-correction"><b>${esc(v.original)} → ${esc(v.alternative)}</b><p>${esc(v.meaning)}</p><p><i>Example:</i> ${esc(v.example)}</p><p><i>Collocation:</i> ${esc(v.collocation)}</p></div>`).join('') || '<p class="ai-muted">No vocabulary changes are necessary.</p>'}
        </details>
        <details class="ai-section" open><summary>Improved version of your answer</summary><p class="ai-improved">${esc(data.improved_answer || '')}</p></details>
        <details class="ai-section" open><summary>Your personal practice plan</summary>
          <h4>Top three priorities</h4>${list(data.action_plan?.top_3_weaknesses)}
          <h4>Exercises</h4>${list(data.action_plan?.exercises)}
          <h4>Vocabulary to learn</h4>${list(data.action_plan?.vocabulary)}
          <h4>Grammar focus</h4><p>${esc(data.action_plan?.grammar_focus || 'Continue developing accurate sentence structures.')}</p>
          <h4>Next speaking task</h4><p>${esc(data.action_plan?.next_speaking_task || 'Repeat this question and apply the feedback.')}</p>
        </details>
      </section>`;
  }

  async function addControls(host, id) {
    const attempt = await Store.get('attempts', id);
    if (!attempt || !host) return;
    const card = host.lastElementChild;
    if (!card || card.querySelector('.ai-launch')) return;
    const tools = document.createElement('div');
    tools.className = 'ai-tools';
    tools.innerHTML = `<div><b>AI examiner</b><p class="ai-muted">Get detailed feedback on your answer. Transcript-only analysis cannot score pronunciation.</p></div><button class="ai-launch" type="button">${attempt.aiAssessment ? 'View AI feedback' : 'Analyse my answer'}</button><p class="ai-error" role="status" hidden></p><div class="ai-result"></div>`;
    card.appendChild(tools);
    const button = tools.querySelector('button'), error = tools.querySelector('.ai-error'), result = tools.querySelector('.ai-result');
    const show = () => { if (attempt.aiAssessment) result.innerHTML = render(attempt.aiAssessment); };
    show();
    button.onclick = async () => {
      if (attempt.aiAssessment) { result.hidden = !result.hidden; return; }
      if (!Cloud.user) {
        error.hidden = false; error.textContent = 'Sign in to use AI feedback and save your assessment.';
        return;
      }
      const transcript = card.querySelector('.tr')?.value?.trim() || attempt.transcript || '';
      if (transcript.length < 15) {
        error.hidden = false; error.textContent = 'Add or correct your transcript first. At least a short spoken answer is required.';
        return;
      }
      button.disabled = true; button.textContent = 'Analyzing…'; error.hidden = true;
      result.innerHTML = '<div class="ai-loading"><span></span> Reviewing your answer against IELTS Speaking criteria…</div>';
      try {
        const response = await Cloud.api('assess', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ part: attempt.part, question: attempt.question, transcript, duration: attempt.duration })
        });
        const payload = await response.json();
        if (!payload.assessment) throw new Error('The assessment response was incomplete.');
        attempt.transcript = transcript;
        attempt.aiAssessment = payload.assessment;
        attempt.aiAssessedAt = Date.now();
        await Store.put('attempts', attempt);
        result.innerHTML = render(attempt.aiAssessment);
        button.textContent = 'View AI feedback';
      } catch (e) {
        result.innerHTML = '';
        error.hidden = false; error.textContent = e.message || 'AI feedback is temporarily unavailable. Please try again.';
      } finally {
        button.disabled = false;
        if (!attempt.aiAssessment) button.textContent = 'Try analysis again';
      }
    };
  }

  const original = window.Views?.attemptCard;
  if (typeof original === 'function') {
    window.Views.attemptCard = async function (host, id, open) {
      const before = host.children.length;
      await original(host, id, open);
      if (host.children.length > before) await addControls(host, id);
    };
  }
})();
