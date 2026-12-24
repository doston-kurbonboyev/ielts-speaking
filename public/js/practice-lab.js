/* IELTS Practice Lab: six guided Part 2/3 drills, using the app's Mic, Take, Store and Cloud services. */
(function(){
  const app=()=>document.getElementById('app'), esc=Session.esc;
  const prompts={
    random:[
      {t:'Describe a person who has positively influenced you.',b:['Who the person is','How you know them','What they did','Why their influence matters']},
      {t:'Describe a place where you feel relaxed.',b:['Where it is','How often you go there','What it looks like','Why it relaxes you']},
      {t:'Describe an object you use every day.',b:['What it is','When you got it','How you use it','Why it is important']},
      {t:'Describe an event you will never forget.',b:['When it happened','Who was there','What happened','Why you remember it']},
      {t:'Describe a skill you would like to learn.',b:['What it is','Why you want it','How you would learn it','How it could help you']}
    ],
    five:[
      {t:'Describe a person who taught you something useful.',b:['Who they are','What they taught you','How they taught you','Why it was useful']},
      {t:'Describe a place you would recommend to visitors.',b:['Where it is','What visitors can do','What makes it special','Why you recommend it']},
      {t:'Describe an object that has sentimental value.',b:['What it is','Who gave it to you','How long you have had it','Why it matters']},
      {t:'Describe an event that made you feel proud.',b:['What the event was','When it happened','Who was involved','Why you felt proud']},
      {t:'Describe a skill you learned from someone.',b:['What the skill is','Who taught you','How you practised','How you use it now']}
    ],
    why:[
      'Why do some people prefer learning practical skills?','Why is public transport important in large cities?','Why do people enjoy travelling to unfamiliar places?','Why should children learn to work in teams?','Why do some people find it difficult to change habits?'
    ],
    sides:[
      'Should schools make students wear uniforms?','Is working from home better than working in an office?','Should cities spend more on public transport than roads?','Do the advantages of social media outweigh the disadvantages?','Should university education be free?'
    ],
    angles:[
      'How are large cities changing?','What role should technology play in education?','How can governments improve public health?','Why is lifelong learning becoming more important?','How might jobs change in the next twenty years?'
    ],
    stories:[
      'My uncle taught me to cook plov. It took several attempts, but I eventually cooked it for the whole family.',
      'A weekend trip to the mountains helped me understand how much I value quiet places.',
      'I saved for months to buy a camera and began taking photographs on my walks.',
      'I once organised a small football tournament with friends in my neighbourhood.',
      'I learned to speak confidently by practising short talks every day.'
    ]
  };
  const examples={story:'A strong story has a clear setting, a turning point, specific details, a result and a reflection. The goal is natural development, not memorised wording.',random:'He give me advice → He gave me practical advice. “Very very good” → “genuinely rewarding”.',five:'One story can be reframed: “My uncle taught me to cook plov” becomes a person, place, object, event or skill response.',why:'Exercise improves health → people have more energy → they work better and enjoy family time.',sides:'I support school uniforms, provided they are affordable; they reduce clothing pressure but can limit self-expression.',angles:'Big cities: money—higher salaries and rent; health—better hospitals but polluted air; education—more choices.'};
  const learn={
    story:['Story-driven cue cards','Practise complete, scene-rich stories with a clear beginning, turning point, outcome and reflection. Prompts range from Intermediate to C1.','Use the one-minute preparation period for keywords, then speak for up to two minutes. Build a vivid but truthful story; do not memorise a script.'],
    random:['Random card','Practise planning quickly and speaking without restarting. It builds retrieval under exam pressure.','One minute for notes, then two minutes speaking. You get one retry after reviewing three priorities.'],
    four:['4–3–2','Repeat one cue card with less time each round. This trains fluency, removes repetition and improves idea linking.','Round 1: add ideas. Round 2: remove repeated points. Round 3: connect the strongest ideas.'],
    five:['One story, five cards','Build one flexible personal story and adapt its focus to different cue-card categories.','Check every bullet on the cue card. Keep the facts consistent; change the opening and emphasis.'],
    why:['Why ladder','Develop a clear chain of reasons instead of giving isolated opinions.','Answer the main question, then explain why three times and join the chain into one response.'],
    sides:['Switch sides','Build balanced arguments and avoid defending only your first instinct.','Speak for 40 seconds in favour, 40 seconds against, then give a qualified final opinion.'],
    angles:['Five angles','Generate ideas systematically when a Part 3 topic feels unfamiliar.','Consider money, health, education, technology and the future; choose the strongest one or two.']
  };
  let state={mode:'story',screen:'learn',index:0,round:0,story:'',notes:'',take:null,blob:null,transcript:'',timer:null,remaining:0,started:0,attemptId:null,recording:false,topic:'',level:'',queue:[],currentTopic:'Practice Lab'};
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const shuffle=a=>[...a].sort(()=>Math.random()-.5);
  const modes=[['story','Story-driven cue cards','Part 2']];
  const cards=()=>prompts[state.mode==='five'?'five':'random'];
  const topicName=q=>(q&&String(q.topic||'').trim())||'General practice';
  function promptPool(){
    const part=['random','four','five','story'].includes(state.mode)?2:3;
    const bank=state.mode==='story'?(window.STORY_BANK||[]):((window.BANK&&Array.isArray(BANK[part]))?BANK[part]:[]);
    return bank.filter(q=>q&&q.text&&(!state.level||q.level===state.level)&&(!state.topic||topicName(q)===state.topic));
  }
  function refreshQueue(){state.queue=shuffle(promptPool());state.index=0;state.selectedPrompt=null;state.currentBullets=[];}
  function topicOptions(){const part=['random','four','five','story'].includes(state.mode)?2:3;const bank=state.mode==='story'?(window.STORY_BANK||[]):((window.BANK&&BANK[part])||[]);return [...new Set(bank.filter(q=>q&&q.text).map(topicName))].sort();}
  function bankCount(){return (window.STORY_BANK||[]).length}
  function shell(){return '<section class="lab-hero"><div><span class="lab-kicker">STORY TRAINING · HIGH-BAND SPEAKING</span><h1>Practice Lab</h1><p>500 original story-led cue cards, from Intermediate to C1, plus a dedicated Band 8–9 mastery track.</p></div><div class="lab-orbit">✦</div></section><div class="lab-tabs"><button data-tab="learn">Learn</button><button data-tab="practice">Story practice</button><button data-tab="elite">Band 8–9</button><button data-tab="history">History</button></div><div id="lab-content"></div>'}
  function page(){app().innerHTML=shell();app().querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(state.take?.active)return;state.screen=b.dataset.tab;render()});render()}
  function render(){
    const root=document.getElementById('lab-content');if(!root)return;
    app().querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===state.screen));
    if(state.screen==='learn')learnPage(root);else if(state.screen==='history')historyPage(root);else if(state.screen==='elite')elitePage(root);else practicePage(root);
  }
  function learnPage(root){
    root.innerHTML='<div class="lab-grid">'+modes.map(([id,n,p])=>'<button class="lab-mode '+(id===state.mode?'chosen':'')+'" data-mode="'+id+'"><span>'+p+'</span><b>'+n+'</b><small>'+learn[id][1]+'</small></button>').join('')+'</div><section class="lab-panel"><span class="lab-kicker">LEARN THE METHOD</span><h2>'+learn[state.mode][0]+'</h2><p>'+learn[state.mode][1]+'</p><h3>How to do it</h3><p>'+learn[state.mode][2]+'</p><div class="lab-example"><b>Worked example</b><p>'+examples[state.mode]+'</p></div><button class="lab-primary" id="lab-start">Start practising <span>→</span></button></section>';
    root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{state.mode=b.dataset.mode;state.topic='';refreshQueue();render()});root.querySelector('#lab-start').onclick=()=>{state.screen='practice';state.index=0;state.round=0;refreshQueue();render()};
  }
  function promptFor(){
    if(state.mode==='five') { const q=prompts.five[state.index%5]; state.currentTopic=['People','Places','Objects','Events','Skills'][state.index%5];state.currentBullets=q.b;state.currentLevel='Intermediate'; return q.t; }
    if(!state.queue.length)refreshQueue();
    const q=state.queue[state.index%state.queue.length];
    if(q){state.currentTopic=topicName(q);state.currentLevel=q.level||'Intermediate';state.currentBullets=[...(q.bullets||[]),...(q.closing?[q.closing]:[])];return q.text;}
    state.currentTopic='General practice';state.currentLevel='Intermediate';state.currentBullets=[];
    const fallback=state.mode==='why'?prompts.why:state.mode==='sides'?prompts.sides:prompts.angles;
    return fallback[state.index%fallback.length];
  }
  function elitePage(root){
    const bank=((window.BANK&&BANK[3])||[]).filter(q=>q&&q.text&&q.level==='Advanced');
    const q=bank[Math.floor(Math.random()*Math.max(1,bank.length))];
    root.innerHTML='<section class="lab-elite-hero"><span class="lab-kicker">THE MASTERY TRACK</span><h2>Band 8–9: precision under pressure</h2><p><a class="lab-primary" href="#/advanced-speaking-lab">Enter Advanced Speaking Lab →</a><a class="lab-primary" href="#/ppf-story-builder">Open P–P–F Story Builder →</a></p><p>Train the qualities described in the official IELTS speaking descriptors. No memorised scripts, fake “advanced” vocabulary or guaranteed scores.</p><div class="lab-elite-grid"><article><b>Fluency & coherence</b><p>Develop ideas fully, stay coherent, and make hesitation content-led rather than language-search-led.</p></article><article><b>Lexical resource</b><p>Choose precise words and collocations, paraphrase flexibly, and use idiomatic language naturally.</p></article><article><b>Grammar range & accuracy</b><p>Use varied structures because the meaning requires them; prioritise control and accuracy.</p></article><article><b>Pronunciation</b><p>Control stress, rhythm, intonation and connected speech so meaning is effortless to follow.</p></article></div></section>'+
    '<section class="lab-panel"><span class="lab-kicker">TODAY’S C1 CHALLENGE · PART 3</span><h3>'+esc(q?q.text:'How should societies balance innovation with individual responsibility?')+'</h3><p>Give a clear position, qualify it, examine a counterargument and support your reasoning with a concrete example. Be ready for an unexpected follow-up.</p><button class="lab-primary" id="elite-start">Start this challenge →</button><button class="lab-secondary" id="elite-next">Give me another challenge</button></section>'+
    '<section class="lab-panel"><span class="lab-kicker">ADVANCED TRAINING TOOLKIT</span><div class="lab-elite-grid"><article><b>Precision drill</b><p>Replace vague claims with a precise claim, a boundary and a real-world consequence.</p></article><article><b>Counterargument drill</b><p>State the strongest opposing view fairly, concede what is valid, then explain why your position still holds.</p></article><article><b>Topic extension drill</b><p>Move from personal experience to community effects, institutional incentives and long-term consequences.</p></article><article><b>Fluency repair</b><p>Record a 90-second answer. Mark repeated ideas, filler phrases and abandoned sentences; re-record once.</p></article><article><b>Grammar control</b><p>Practise concession, conditionals, relative clauses and hedging. Do not force complex grammar into every sentence.</p></article><article><b>Pronunciation control</b><p>Shadow a short authentic clip, mark thought groups, underline contrastive stress and record your own version.</p></article></div></section>'+
    '<section class="lab-panel"><span class="lab-kicker">OFFICIAL & TRUSTWORTHY RESOURCES</span><ul class="lab-resource-list"><li><a href="https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf" target="_blank" rel="noopener">Official IELTS Speaking Band Descriptors (PDF)</a><small>The actual criteria for Bands 8 and 9.</small></li><li><a href="https://ielts.org/organisations/ielts-for-organisations/understanding-ielts-scoring/resources-for-setting-your-ielts-scores" target="_blank" rel="noopener">IELTS official Band 9 speaking sample and examiner comments</a><small>A real candidate example with examiner commentary.</small></li><li><a href="https://ielts.idp.com/prepare/article-understanding-the-ielts-speaking-band-descriptors" target="_blank" rel="noopener">IDP: Understanding the Speaking descriptors</a><small>Practical explanation of each assessment criterion.</small></li><li><a href="https://takeielts.britishcouncil.org/results/how-is-ielts-assessed" target="_blank" rel="noopener">British Council: How IELTS is assessed</a><small>How the four criteria are used in scoring.</small></li></ul><p class="lab-muted">Feedback is educational and unofficial; it cannot promise or certify a score.</p></section>';
    root.querySelector('#elite-start').onclick=()=>{if(!q)return;state.mode='angles';state.level='Advanced';state.topic=topicName(q);state.screen='practice';refreshQueue();state.queue=[q,...state.queue.filter(x=>x.id!==q.id)];render()};
    root.querySelector('#elite-next').onclick=()=>elitePage(root);
  }
  function practicePage(root){
    const q=promptFor(), isP2=['random','four','five','story'].includes(state.mode);
    const round=state.mode==='four'?state.round:0;
    const seconds=state.mode==='four'?[240,180,120][round]:state.mode==='random'||state.mode==='story'?120:state.mode==='sides'?40:state.mode==='why'?35:state.mode==='angles'?60:120;
    const title=learn[state.mode][0];
    const topicBar='<div class="lab-filters"><label>Topic<select id="lab-topic"><option value="">All topics</option>'+topicOptions().map(t=>'<option value="'+esc(t)+'" '+(state.topic===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label><label>Level<select id="lab-level"><option value="" '+(!state.level?'selected':'')+'>All levels</option><option value="Intermediate" '+(state.level==='Intermediate'?'selected':'')+'>Intermediate</option><option value="Upper-intermediate" '+(state.level==='Upper-intermediate'?'selected':'')+'>Upper-intermediate</option><option value="C1" '+(state.level==='C1'?'selected':'')+'>C1 challenge</option></select></label><span class="lab-muted">'+promptPool().length+' available prompts in this filter</span></div>';
    root.innerHTML=topicBar+'<div class="lab-workout"><div class="lab-workout-head"><div><span class="lab-kicker">'+(isP2?'PART 2':'PART 3')+' · '+title.toUpperCase()+'</span><h2>'+title+'</h2></div><span class="lab-round">'+(state.mode==='four'?'ROUND '+(round+1)+' / 3':'QUESTION '+(state.index+1)+' / 5')+'</span></div><div class="lab-prompt"><span class="lab-kicker">YOUR STORY CHALLENGE</span><h3>'+esc(q)+'</h3>'+(state.mode==='story'&&state.queue[state.index%Math.max(1,state.queue.length)]?.scene?'<p class="lab-scene">'+esc(state.queue[state.index%Math.max(1,state.queue.length)].scene)+'</p>':'')+((state.mode==='random'||state.mode==='four'||state.mode==='five'||state.mode==='story')&&state.currentBullets.length?'<ul>'+state.currentBullets.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+'</div>'+
      (state.mode==='five'?'<label class="lab-field">Your reusable story<textarea id="lab-story" placeholder="Write your story once, then adapt it to each card...">'+esc(state.story)+'</textarea></label><div class="lab-chips">'+['Person','Place','Object','Event','Skill'].map(x=>'<span>'+x+'</span>').join('')+'</div>':'')+
      (state.mode==='why'?'<div class="lab-steps"><label>Why 1<input id="why1" placeholder="Because..."></label><label>Why 2<input id="why2" placeholder="This matters because..."></label><label>Why 3<input id="why3" placeholder="As a result..."></label></div>':'')+
      (state.mode==='angles'?'<div class="lab-chips">'+['Money','Health','Education','Technology','Future'].map(x=>'<label><input type="checkbox" value="'+x+'"> '+x+'</label>').join('')+'</div>':'')+
      (state.mode==='sides'?'<div class="lab-steps"><label>For<input id="sideFor" placeholder="A benefit is..."></label><label>Against<input id="sideAgainst" placeholder="On the other hand..."></label></div>':'')+
      '<div class="lab-timer lab-exam-stage" id="lab-exam-stage"><div class="lab-focus-orbit" aria-hidden="true"><span></span><span></span><span></span></div><div class="lab-stage-label" id="lab-stage-label">'+(state.mode==='random'?'PREPARATION · 1 MINUTE':'READY TO BEGIN')+'</div><p id="lab-status">'+(state.mode==='random'?'Read the cue card. Choose your strongest ideas.':'Start when you are ready.')+'</p><div class="lab-countdown" id="lab-countdown" aria-live="assertive" hidden></div><div class="lab-stage-visual" aria-hidden="true"><span class="lab-focus-ring"></span><span class="lab-focus-ring"></span><span class="lab-focus-ring"></span><div class="lab-stage-core">FOCUS</div></div><div class="lab-wave-wrap" id="lab-wave-wrap"><span class="lab-rec-dot"></span><span class="lab-wave-label">MICROPHONE LEVEL</span><div class="lab-wave" id="lab-wave">'+Array.from({length:32},()=>'<i></i>').join('')+'</div><span class="lab-wave-hint">Your voice will animate these bars</span></div></div>'+(state.mode==='random'||state.mode==='story'?'<label class="lab-field">One-minute notes<textarea id="lab-notes" placeholder="Write keywords only; no full sentences..."></textarea></label>':'')+'<div class="lab-controls"><button class="lab-primary" id="lab-record">'+(state.mode==='random'||state.mode==='story'?'Start 1-minute preparation':'Start recording & timer')+'</button><button id="lab-stop" disabled>Stop</button><button id="lab-replay" disabled>Replay</button></div><div class="lab-transcript" id="lab-transcript-panel" hidden><label for="lab-transcript">Your speech transcript · edit if needed</label><textarea id="lab-transcript" placeholder="Your transcript will appear here after speaking...">'+esc(state.transcript)+'</textarea><p class="lab-muted" id="lab-mic-note">Your recording stays on this device until saved.</p></div><div class="lab-controls lab-review-controls" id="lab-review-controls" hidden><button id="lab-feedback" disabled>Analyse with AI assistant</button><button id="lab-save" class="lab-secondary">Save attempt</button></div><div id="lab-feedback-out"></div><div class="lab-controls"><button id="lab-next" class="lab-secondary">Next prompt</button></div></div>';
    const $=id=>root.querySelector('#'+id);
    $('lab-topic').onchange=e=>{state.topic=e.target.value;refreshQueue();render()};
    $('lab-level').onchange=e=>{state.level=e.target.value;refreshQueue();render()};
    if(state.mode==='five')$('lab-story').oninput=e=>state.story=e.target.value;
    $('lab-record').onclick=()=>{Voice.unlock();if(state.mode==='random'||state.mode==='story')prepareRandom();else record(seconds)};
    $('lab-stop').onclick=()=>stop();
    $('lab-replay').onclick=()=>{if(state.blob){const a=new Audio(URL.createObjectURL(state.blob));a.play()}};
    $('lab-transcript').oninput=e=>state.transcript=e.target.value;
    $('lab-feedback').onclick=()=>feedback(q,root);
    $('lab-save').onclick=()=>save(q,seconds);
    $('lab-next').onclick=()=>{if(state.take?.active)stop();if(state.mode==='four'){state.round=(state.round+1)%3;if(state.round===0)state.index=(state.index+1)%Math.max(1,state.queue.length)}else state.index=(state.index+1)%Math.max(1,state.queue.length);state.transcript='';state.blob=null;state.duration=0;state.take=null;render()};
  }
  const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  function playExamCue(kind='start'){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=new AC();const now=ctx.currentTime;[0,.22].forEach((offset,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=kind==='warning'?660:(i?880:740);gain.gain.setValueAtTime(.0001,now+offset);gain.gain.exponentialRampToValueAtTime(.16,now+offset+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+offset+.19);osc.connect(gain);gain.connect(ctx.destination);osc.start(now+offset);osc.stop(now+offset+.2)});setTimeout(()=>ctx.close(),800)}catch(e){/* Audio cues are optional when the device blocks sound. */}}
  function setCountdown(value, visible){const el=document.getElementById('lab-countdown');if(!el)return;el.hidden=!visible;el.textContent=visible?String(value):'';el.classList.toggle('urgent',visible);}
  function setExamStage(stage){
    const root=document.getElementById('lab-content');if(!root)return;
    const panel=root.querySelector('#lab-exam-stage'),label=root.querySelector('#lab-stage-label'),status=root.querySelector('#lab-status');
    if(panel){panel.classList.toggle('is-preparing',stage==='prepare');panel.classList.toggle('is-speaking',stage==='speaking');panel.classList.toggle('is-review',stage==='review')}
    if(label)label.textContent=stage==='prepare'?'PREPARATION · FOCUS ON YOUR NOTES':stage==='speaking'?'SPEAKING · EXAM IN PROGRESS':'RECORDING COMPLETE';
    if(status)status.textContent=stage==='prepare'?'Build a clear route through your ideas. Avoid writing full sentences.':stage==='speaking'?'Your examiner is listening. Keep speaking naturally.':'Your answer is ready. Replay it or review the transcript.';
    const wave=root.querySelector('#lab-wave-wrap');if(wave)wave.classList.toggle('active',stage==='speaking');
    const transcript=root.querySelector('#lab-transcript-panel'),controls=root.querySelector('#lab-review-controls');if(transcript)transcript.hidden=stage!=='review';if(controls)controls.hidden=stage!=='review';
    if(stage==='prepare'||stage==='speaking')setCountdown('',false);
  }
  async function prepareRandom(){const root=document.getElementById('lab-content'),btn=root.querySelector('#lab-record'),notes=root.querySelector('#lab-notes');btn.disabled=true;if(!await Mic.request()){root.querySelector('#lab-status').textContent='Microphone unavailable: '+Mic.status+'. Allow microphone access, then start preparation again.';btn.disabled=false;return;}setExamStage('prepare');let left=60;setCountdown('',false);const tick=()=>{if(left<=0){clearInterval(state.timer);state.timer=null;if(notes){notes.disabled=true;notes.placeholder='Preparation has ended. Your notes are now locked.';notes.setAttribute('aria-label','Preparation notes locked');}setExamStage('speaking');record(120);return}if(left<=10){setCountdown(left,true);if(left===10)playExamCue('warning');}left--;};tick();state.timer=setInterval(tick,1000)}
  async function record(seconds){
    const root=document.getElementById('lab-content'),$=id=>root.querySelector('#'+id);
    $('lab-record').disabled=true;
    if(!await Mic.request()){$('lab-status').textContent='Microphone unavailable: '+Mic.status;$('lab-record').disabled=false;return}
    state.take=new Take({transcribe:true,lang:Store.settings().lang,onText:t=>{state.transcript=t;const x=$('lab-transcript');if(x)x.value=t}});
    playExamCue('start');state.take.start();state.started=Date.now();state.remaining=seconds;state.recording=true;state.warningPlayed=false;setExamStage('speaking');$('lab-stop').disabled=false;const wave=$('lab-wave');if(wave)Mic.meter(wave,()=>state.recording);
    state.timer=setInterval(()=>{state.remaining=Math.max(0,seconds-Math.floor((Date.now()-state.started)/1000));if(state.remaining<=15&&state.remaining>0){setCountdown(state.remaining,true);if(state.remaining===15&&!state.warningPlayed){state.warningPlayed=true;playExamCue('warning');}}else if(state.remaining>15)setCountdown('',false);if(state.remaining<=0){setCountdown('',false);stop()}},200);
    $('lab-feedback').disabled=true;
  }
  async function stop(){
    if(state.timer)clearInterval(state.timer);state.timer=null;
    if(state.take?.active){const result=await state.take.stop();state.blob=result.blob;state.transcript=result.transcript||state.transcript;state.duration=result.duration;state.take=null;if(state.blob&&!state.transcript){try{const tr=await Cloud.api('transcribe',{method:'POST',body:state.blob,headers:{'content-type':state.blob.type||'audio/webm'}});state.transcript=(await tr.json()).text||''}catch(e){/* Keep the audio; transcript can be edited or retried. */}}}
    state.recording=false;
    const root=document.getElementById('lab-content');if(!root)return;
    setExamStage('review');setCountdown('',false);const wave=root.querySelector('#lab-wave');if(wave)Mic.meter(wave,()=>false);
    root.querySelector('#lab-stop').disabled=true;root.querySelector('#lab-record').disabled=false;root.querySelector('#lab-replay').disabled=!state.blob;root.querySelector('#lab-feedback').disabled=!(state.transcript||'').trim();
    root.querySelector('#lab-transcript').value=state.transcript;
  }
  async function save(q,seconds){
    if(state.take?.active)await stop();
    const id=uid(),a={id,sessionId:'lab-'+id,qid:'lab-'+state.mode+'-'+state.index+'-'+state.round,part:['random','four','five','story'].includes(state.mode)?2:3,topic:state.currentTopic||'General practice',level:state.currentLevel||'Intermediate',question:q,mode:'practice-lab:'+state.mode,at:Date.now(),duration:state.duration||0,transcript:state.transcript,hasAudio:!!state.blob,tStatus:state.transcript?'ok':'empty',lab:{mode:state.mode,round:state.round,story:state.story}};
    await Store.put('attempts',a);await Store.put('sessions',{id:a.sessionId,mode:'practice-lab',title:'Practice Lab · '+learn[state.mode][0],at:a.at});
    if(state.blob)await Store.put('audio',{id,blob:state.blob});
    state.attemptId=id;const out=document.querySelector('#lab-feedback-out');if(out)out.innerHTML='<p class="lab-success">Attempt saved to your history.</p>';
  }
  async function feedback(q,root){
    const btn=root.querySelector('#lab-feedback'),out=root.querySelector('#lab-feedback-out');const transcript=root.querySelector('#lab-transcript').value.trim();if(transcript.length<15){out.textContent='Add a fuller transcript before requesting feedback.';return}
    state.transcript=transcript;btn.disabled=true;btn.textContent='Analysing…';
    try{const res=await Cloud.api('practice-lab/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({part:['random','four','five'].includes(state.mode)?2:3,mode:state.mode,question:q,transcript,duration:state.duration||0})});const data=await res.json();out.innerHTML=renderFeedback(data.feedback);if(state.attemptId){const a=await Store.get('attempts',state.attemptId);a.feedback=data.feedback;await Store.put('attempts',a)}}
    catch(e){out.textContent=e.message+' Your transcript and recording are still available; try again later.'}
    finally{btn.disabled=false;btn.textContent='Analyse my answer'}
  }
  function renderFeedback(f){
    const list=a=>(a||[]).map(x=>'<li>'+esc(x)+'</li>').join('');
    return '<section class="lab-feedback"><h3>Feedback · unofficial practice estimate</h3><p><b>Fluency & coherence</b></p><ul>'+list(f.fluency)+'</ul><p><b>Vocabulary & lexical precision</b></p><ul>'+list(f.vocabulary)+'</ul><p><b>Grammar range & accuracy</b></p><ul>'+list(f.grammar)+'</ul><h4>Corrections from your answer</h4><ul>'+list((f.corrections||[]).map(x=>'“'+x.original+'” → “'+x.corrected+'” — '+x.reason))+'</ul>'+(f.unofficial_estimates?'<h4>Provisional criterion estimates</h4><p>'+esc(JSON.stringify(f.unofficial_estimates))+'</p>':'')+(f.band8_gap?.length?'<h4>What is keeping this below Band 8?</h4><ul>'+list(f.band8_gap)+'</ul>':'')+(f.evidence?.length?'<h4>Evidence from your transcript</h4><ul>'+list(f.evidence.map(x=>x.criterion+': “'+x.quote+'” — '+x.comment))+'</ul>':'')+(f.upgraded_excerpt?'<h4>Upgraded version of your ideas</h4><p>'+esc(f.upgraded_excerpt)+'</p>':'')+(f.micro_drills?.length?'<h4>Targeted drills</h4><ul>'+list(f.micro_drills.map(x=>x.name+': '+x.instruction+(x.example?' Example: '+x.example:'')))+'</ul>':'')+(f.next_steps?.length?'<h4>Your next steps</h4><ul>'+list(f.next_steps)+'</ul>':'')+(f.follow_up_question?'<h4>Examiner follow-up</h4><p>'+esc(f.follow_up_question)+'</p>':'')+'<p class="lab-muted">Transcript-only feedback cannot assess pronunciation. Any band estimate is unofficial.</p></section>';
  }
  async function historyPage(root){
    const all=(await Store.all('attempts')).filter(a=>String(a.mode||'').startsWith('practice-lab:')).sort((a,b)=>b.at-a.at);
    root.innerHTML=all.length?'<div class="lab-history">'+all.map(a=>'<article><span class="lab-kicker">'+esc(a.topic||'General practice')+'</span><h3>'+esc(a.question)+'</h3><p>'+new Date(a.at).toLocaleString()+' · '+Math.round((a.duration||0))+' sec · '+(a.transcript? a.transcript.split(/\s+/).length+' words':'No transcript')+'</p><details><summary>View transcript and feedback</summary><p>'+esc(a.transcript||'No transcript')+'</p>'+(a.feedback?renderFeedback(a.feedback):'')+'</details></article>').join('')+'</div>':'<section class="lab-panel"><h2>No saved attempts yet</h2><p>Complete an exercise and choose Save attempt. Attempts are stored in your browser and synced to your account when signed in.</p></section>';
  }
  window.PracticeLab={page};
})();