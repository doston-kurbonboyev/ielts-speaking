/* Optional AI feedback layer. It augments the existing answer-review cards without replacing them. */
(function () {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const list = items => Array.isArray(items) && items.length
    ? '<ul>' + items.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>'
    : '<p class="ai-muted">No clear examples identified.</p>';
  const band = n => Number.isFinite(Number(n)) && n !== null ? Number(n).toFixed(1).replace(/\.0$/, '') : 'Not assessed';

  const band = n => typeof n === 'number' && Number.isFinite(n) ? n.toFixed(1).replace(/\\.0$/, '') : '—';

  function correctionCards(data) {
    return (data.mistakes || []).length
      ? data.mistakes.map(m => `<div class="ai-correction"><p><b>You said</b><br>${esc(m.original)}</p><p><b>Better version</b><br>${esc(m.correction)}</p><p class="ai-muted">${esc(m.explanation)}</p></div>`).join('')
      : '<p class="ai-muted">No definite grammar errors were identified. Keep checking your transcript against the recording.</p>';
  }

  function vocabularyCards(data) {
    return (data.vocabulary || []).length
      ? data.vocabulary.map(v => `<div class="ai-correction"><b>${esc(v.original)} → ${esc(v.alternative)}</b><p>${esc(v.meaning)}</p><p><i>Example:</i> ${esc(v.example)}</p><p><i>Collocation:</i> ${esc(v.collocation)}</p></div>`).join('')
      : '<p class="ai-muted">No vocabulary upgrade is necessary for this answer.</p>';
  }

  function renderPractice(data) {
    return `
      <section class="ai-report ai-practice-report">
        <div class="ai-report-head"><div><span class="ai-kicker">SPEAKING COACH</span><h3>Feedback on this answer</h3></div><span class="ai-provisional">Practice mode · no band score</span></div>
        <p class="ai-summary">${esc(data.examiner_summary || 'Your answer has been reviewed.')}</p>
        <details class="ai-section" open><summary>Fix my mistakes</summary>${correctionCards(data)}</details>
        <details class="ai-section" open><summary>Improve my vocabulary <span>${(data.vocabulary || []).length}</span></summary>${vocabularyCards(data)}</details>
        <details class="ai-section" open><summary>A stronger version of your answer</summary><p class="ai-improved">${esc(data.improved_answer || '')}</p></details>
        <div class="ai-coach-tip"><b>One thing to focus on next</b><p>${esc(data.action_plan?.grammar_focus || data.action_plan?.top_3_weaknesses?.[0] || 'Give a direct answer, then support it with a reason or example.')}</p></div>
      </section>`;
  }

  function renderExam(data) {
    const c = data.criteria || {};
    const sections = [['fc', 'Fluency & Coherence'], ['lr', 'Lexical Resource'], ['gr', 'Grammatical Range & Accuracy'], ['pr', 'Pronunciation']];
    return `
      <section class="ai-report ai-exam-report">
        <div class="ai-report-head"><div><span class="ai-kicker">FULL MOCK EXAM</span><h3>Examiner assessment</h3></div><span class="ai-provisional">Provisional · transcript-based</span></div>
        <p class="ai-summary">${esc(data.examiner_summary || 'Your complete three-part exam has been reviewed.')}</p>
        <div class="ai-score-grid">${sections.map(([key, title]) => `<div class="ai-score"><span>${title}</span><b>${key === 'pr' ? 'Audio needed' : band(c[key]?.band)}</b></div>`).join('')}</div>
        <p class="ai-note">${esc(data.overall_note || 'Pronunciation cannot be assessed from a transcript. A reliable overall IELTS Speaking band requires all four criteria.')}</p>
        ${sections.map(([key, title]) => {
          const item = c[key] || {};
          const unavailable = key === 'pr';
          return `<details class="ai-section" ${key === 'fc' ? 'open' : ''}><summary>${title} <span>${unavailable ? 'Audio needed' : band(item.band)}</span></summary>
            ${unavailable ? '<p class="ai-muted">This report uses transcripts only. Uploading or recording audio does not automatically mean pronunciation has been evaluated; audio-level assessment must be implemented separately.</p>' : `
              <h4>What went well</h4>${list(item.strengths)}
              <h4>What to improve</h4>${list(item.improvements)}
              <h4>Evidence from your answers</h4>${list(item.evidence)}
              <h4>How to improve</h4>${list(item.actions)}`}
          </details>`;
        }).join('')}
        <details class="ai-section"><summary>Sentence corrections <span>${(data.mistakes || []).length}</span></summary>${correctionCards(data)}</details>
        <details class="ai-section"><summary>Vocabulary upgrade <span>${(data.vocabulary || []).length}</span></summary>${vocabularyCards(data)}</details>
        <details class="ai-section"><summary>Improved answer examples</summary><p class="ai-improved">${esc(data.improved_answer || '')}</p></details>
        <details class="ai-section"><summary>Exam practice plan</summary>
          <h4>Top priorities</h4>${list(data.action_plan?.top_3_weaknesses)}
          <h4>Exercises</h4>${list(data.action_plan?.exercises)}
          <h4>Vocabulary to learn</h4>${list(data.action_plan?.vocabulary)}
          <h4>Grammar focus</h4><p>${esc(data.action_plan?.grammar_focus || 'Continue developing accurate sentence structures.')}</p>
        </details>
      </section>`;
  }

  function render(data) {
    return data?.assessment_type === 'complete_exam_transcript_only' ? renderExam(data) : renderPractice(data || {});
  }

  async function addControls(host, id) {
    const attempt = await Store.get('attempts', id);
    if (!attempt || !host || attempt.mode === 'exam') return;
    const card = host;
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

  window.AIExaminer = { attach: addControls, render };
})();
