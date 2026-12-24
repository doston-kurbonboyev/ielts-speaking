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
  const examples={random:'He give me advice → He gave me practical advice. “Very very good” → “genuinely rewarding”.',five:'One story can be reframed: “My uncle taught me to cook plov” becomes a person, place, object, event or skill response.',why:'Exercise improves health → people have more energy → they work better and enjoy family time.',sides:'I support school uniforms, provided they are affordable; they reduce clothing pressure but can limit self-expression.',angles:'Big cities: money—higher salaries and rent; health—better hospitals but polluted air; education—more choices.'};
  const learn={
    random:['Random card','Practise planning quickly and speaking without restarting. It builds retrieval under exam pressure.','One minute for notes, then two minutes speaking. You get one retry after reviewing three priorities.'],
    four:['4–3–2','Repeat one cue card with less time each round. This trains fluency, removes repetition and improves idea linking.','Round 1: add ideas. Round 2: remove repeated points. Round 3: connect the strongest ideas.'],
    five:['One story, five cards','Build one flexible personal story and adapt its focus to different cue-card categories.','Check every bullet on the cue card. Keep the facts consistent; change the opening and emphasis.'],
    why:['Why ladder','Develop a clear chain of reasons instead of giving isolated opinions.','Answer the main question, then explain why three times and join the chain into one response.'],
    sides:['Switch sides','Build balanced arguments and avoid defending only your first instinct.','Speak for 40 seconds in favour, 40 seconds against, then give a qualified final opinion.'],
    angles:['Five angles','Generate ideas systematically when a Part 3 topic feels unfamiliar.','Consider money, health, education, technology and the future; choose the strongest one or two.']
  };
  let state={mode:'random',screen:'learn',index:0,round:0,story:'',notes:'',take:null,blob:null,transcript:'',timer:null,remaining:0,started:0,attemptId:null,recording:false,topic:'',level:'Intermediate',queue:[],currentTopic:'Practice Lab'};
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const shuffle=a=>[...a].sort(()=>Math.random()-.5);
  const modes=[['random','Random card','Part 2'],['four','4–3–2','Part 2'],['five','One story, five cards','Part 2'],['why','Why ladder','Part 3'],['sides','Switch sides','Part 3'],['angles','Five angles','Part 3']];
  const cards=()=>prompts[state.mode==='five'?'five':'random'];
  const topicName=q=>(q&&String(q.topic||'').trim())||'General practice';
  function promptPool(){
    const part=['random','four','five'].includes(state.mode)?2:3;
    const bank=(window.BANK&&Array.isArray(BANK[part]))?BANK[part]:[];
    return bank.filter(q=>q&&q.text&&(['Intermediate','Advanced'].includes(q.level))&&(!state.topic||topicName(q)===state.topic)&&(!state.level||q.level===state.level));
  }
  function refreshQueue(){state.queue=shuffle(promptPool());state.index=0;state.selectedPrompt=null;state.currentBullets=[];}
  function topicOptions(){const part=['random','four','five'].includes(state.mode)?2:3;const bank=(window.BANK&&BANK[part])||[];return [...new Set(bank.filter(q=>q&&['Intermediate','Advanced'].includes(q.level)).map(topicName))].sort();}
  function bankCount(){const b=window.BANK||{};return [2,3].reduce((n,p)=>n+((b[p]||[]).filter(q=>q&&q.text&&['Intermediate','Advanced'].includes(q.level)).length),0)}
  function shell(){return '<section class="lab-hero"><div><span class="lab-kicker">SPEAKING WORKOUTS · PART 2 & 3</span><h1>Practice Lab</h1><p>Train one speaking skill at a time. Explore '+bankCount().toLocaleString()+' Intermediate to Advanced prompts, with topic filters and saved history.</p></div><div class="lab-orbit">✦</div></section><div class="lab-tabs"><button data-tab="learn">Learn</button><button data-tab="practice">Practise</button><button data-tab="history">History</button></div><div id="lab-content"></div>'}
  function page(){app().innerHTML=shell();app().querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(state.take?.active)return;state.screen=b.dataset.tab;render()});render()}
  function render(){
    const root=document.getElementById('lab-content');if(!root)return;
    app().querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===state.screen));
    if(state.screen==='learn')learnPage(root);else if(state.screen==='history')historyPage(root);else practicePage(root);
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
  function practicePage(root){
    const q=promptFor(), isP2=['random','four','five'].includes(state.mode);
    const round=state.mode==='four'?state.round:0;
    const seconds=state.mode==='four'?[240,180,120][round]:state.mode==='random'?120:state.mode==='sides'?40:state.mode==='why'?35:state.mode==='angles'?60:120;
    const title=learn[state.mode][0];
    const topicBar='<div class="lab-filters"><label>Topic<select id="lab-topic"><option value="">All topics</option>'+topicOptions().map(t=>'<option value="'+esc(t)+'" '+(state.topic===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label><label>Level<select id="lab-level"><option value="Intermediate" '+(state.level==='Intermediate'?'selected':'')+'>Intermediate</option><option value="Advanced" '+(state.level==='Advanced'?'selected':'')+'>Advanced · C1+</option><option value="" '+(!state.level?'selected':'')+'>All levels</option></select></label><span class="lab-muted">'+promptPool().length+' available prompts in this filter</span></div>';
    root.innerHTML=topicBar+'<div class="lab-workout"><div class="lab-workout-head"><div><span class="lab-kicker">'+(isP2?'PART 2':'PART 3')+' · '+title.toUpperCase()+'</span><h2>'+title+'</h2></div><span class="lab-round">'+(state.mode==='four'?'ROUND '+(round+1)+' / 3':'QUESTION '+(state.index+1)+' / 5')+'</span></div><div class="lab-prompt"><span class="lab-kicker">YOUR PROMPT</span><h3>'+esc(q)+'</h3>'+((state.mode==='random'||state.mode==='four'||state.mode==='five')&&state.currentBullets.length?'<ul>'+state.currentBullets.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+'</div>'+
      (state.mode==='five'?'<label class="lab-field">Your reusable story<textarea id="lab-story" placeholder="Write your story once, then adapt it to each card...">'+esc(state.story)+'</textarea></label><div class="lab-chips">'+['Person','Place','Object','Event','Skill'].map(x=>'<span>'+x+'</span>').join('')+'</div>':'')+
      (state.mode==='why'?'<div class="lab-steps"><label>Why 1<input id="why1" placeholder="Because..."></label><label>Why 2<input id="why2" placeholder="This matters because..."></label><label>Why 3<input id="why3" placeholder="As a result..."></label></div>':'')+
      (state.mode==='angles'?'<div class="lab-chips">'+['Money','Health','Education','Technology','Future'].map(x=>'<label><input type="checkbox" value="'+x+'"> '+x+'</label>').join('')+'</div>':'')+
      (state.mode==='sides'?'<div class="lab-steps"><label>For<input id="sideFor" placeholder="A benefit is..."></label><label>Against<input id="sideAgainst" placeholder="On the other hand..."></label></div>':'')+
      '<div class="lab-exam-stage" id="lab-stage" data-phase="ready"><div class="lab-stage-visual" id="lab-stage-visual"><div class="lab-focus-orbit"><i></i><i></i><i></i></div><div class="lab-stage-caption" id="lab-stage-caption">Take a breath. Read the prompt and plan your key ideas.</div></div><p class="lab-status" id="lab-status" aria-live="polite">Ready when you are</p><div class="lab-progress" aria-hidden="true"><span id="lab-progress"></span></div></div>'+(state.mode==='random'?'<label class="lab-field" id="lab-notes-wrap">One-minute notes<textarea id="lab-notes" placeholder="Write keywords only; no full sentences..."></textarea></label>':'')+'<div class="lab-controls"><button class="lab-primary" id="lab-record">'+(state.mode==='random'?'Start exam preparation':'Start speaking practice')+'</button><button id="lab-stop" disabled>Finish answer</button><button id="lab-replay" disabled>Replay recording</button></div><section class="lab-teacher" id="lab-teacher" hidden aria-label="IELTS examiner listening"><div class="lab-teacher-scene"><div class="lab-teacher-shadow"></div><div class="lab-teacher-body"><div class="lab-teacher-neck"></div><div class="lab-teacher-head"><i class="lab-eye left"></i><i class="lab-eye right"></i><i class="lab-glasses"></i><i class="lab-nose"></i><i class="lab-mouth"></i></div><div class="lab-teacher-jacket"><i></i></div></div><div class="lab-listening-wave"><i></i><i></i><i></i></div></div><div><b>Your examiner is listening</b><p>Keep your eyes on the topic. Speak naturally and develop your ideas.</p></div></section><div class="lab-transcript" id="lab-transcript-wrap" hidden><label for="lab-transcript">Your speech transcript</label><textarea id="lab-transcript" placeholder="Your transcript will appear here when recording finishes...">'+esc(state.transcript)+'</textarea><p class="lab-muted" id="lab-mic-note">Review the transcript, then ask the AI assistant to identify and correct mistakes.</p><div class="lab-controls"><button id="lab-feedback" class="lab-primary" disabled>Ask AI assistant to check my mistakes</button><button id="lab-save" class="lab-secondary">Save attempt</button></div></div><div id="lab-feedback-out"></div><div class="lab-controls"><button id="lab-next" class="lab-secondary">Next prompt</button></div></div>';
    const $=id=>root.querySelector('#'+id);
    $('lab-topic').onchange=e=>{state.topic=e.target.value;refreshQueue();render()};
    $('lab-level').onchange=e=>{state.level=e.target.value;refreshQueue();render()};
    if(state.mode==='five')$('lab-story').oninput=e=>state.story=e.target.value;
    $('lab-record').onclick=()=>{if(state.mode==='random')prepareRandom();else record(seconds)};
    $('lab-stop').onclick=()=>stop();
    $('lab-replay').onclick=()=>{if(state.blob){const a=new Audio(URL.createObjectURL(state.blob));a.play()}};
    $('lab-transcript')?.addEventListener('input',e=>state.transcript=e.target.value);
    $('lab-feedback')?.addEventListener('click',()=>feedback(q,root));
    $('lab-save')?.addEventListener('click',()=>save(q,seconds));
    $('lab-next').onclick=()=>{if(state.take?.active)stop();if(state.mode==='four'){state.round=(state.round+1)%3;if(state.round===0)state.index=(state.index+1)%Math.max(1,state.queue.length)}else state.index=(state.index+1)%Math.max(1,state.queue.length);state.transcript='';state.blob=null;render()};
  }
  const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  function cue(kind='start'){
    try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ctx=new C(),o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=kind==='end'?660:kind==='prep'?520:kind==='speech'?780:600;g.gain.setValueAtTime(.0001,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.16,ctx.currentTime+.025);g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.42);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.44);o.onended=()=>ctx.close()}catch(e){}
  }
  function stage(phase,message,seconds){
    const root=document.getElementById('lab-content');if(!root)return;
    const panel=root.querySelector('#lab-stage'),caption=root.querySelector('#lab-stage-caption'),status=root.querySelector('#lab-status'),progress=root.querySelector('#lab-progress'),teacher=root.querySelector('#lab-teacher'),notes=root.querySelector('#lab-notes-wrap');
    if(panel)panel.dataset.phase=phase;
    if(caption)caption.textContent=message;
    if(status)status.textContent=phase==='prep'?'Preparation · focus on your notes':phase==='speaking'?'Speaking · your examiner is listening':phase==='complete'?'Time is up · review your answer':'Ready when you are';
    if(teacher)teacher.hidden=phase!=='speaking';
    if(notes)notes.hidden=phase!=='prep'&&phase!=='ready';
    if(progress)progress.style.transform='scaleX(1)';
    if(seconds)state.phaseDuration=seconds;
  }
  function startVisualTimer(seconds,phase){
    if(state.timer)clearInterval(state.timer);
    state.started=Date.now();state.remaining=seconds;state.phaseDuration=seconds;
    const root=document.getElementById('lab-content'),progress=root?.querySelector('#lab-progress');
    state.timer=setInterval(()=>{
      const elapsed=(Date.now()-state.started)/1000;
      state.remaining=Math.max(0,seconds-Math.floor(elapsed));
      if(progress)progress.style.transform='scaleX('+Math.max(0,state.remaining/seconds)+')';
      if(state.remaining<=0){
        clearInterval(state.timer);state.timer=null;
        if(phase==='prep'){cue('prep');stage('ready','Preparation complete. Get ready to speak.',120);cue('speech');record(120,true);return}
        cue('end');stage('complete','Your answer is complete. Your transcript is being prepared.',0);stop();
      }
    },200);
  }
  function prepareRandom(){
    const root=document.getElementById('lab-content'),btn=root.querySelector('#lab-record');
    if(btn)btn.disabled=true;
    stage('prep','You have one minute. Build a few clear ideas; do not write full sentences.',60);
    cue('start');startVisualTimer(60,'prep');
  }
  async function record(seconds,fromPrep=false){
    const root=document.getElementById('lab-content'),$=id=>root.querySelector('#'+id);
    $('lab-record').disabled=true;
    if(!await Mic.request()){
      if(state.timer)clearInterval(state.timer);state.timer=null;
      $('lab-status').textContent='Microphone access was blocked. Allow microphone access and try again; your notes are still here.';
      $('lab-record').disabled=false;stage('ready','Microphone permission is needed before the speaking timer starts.',0);return;
    }
    try{
      state.take=new Take({transcribe:true,lang:Store.settings().lang,onText:t=>{state.transcript=t;const x=$('lab-transcript');if(x)x.value=t}});
      state.take.start();state.recording=true;state.transcript='';state.blob=null;state.duration=0;
      stage('speaking','Your examiner is listening. Focus on your answer, not the clock.',seconds);
      cue('speech');$('lab-stop').disabled=false;
      const wrap=$('lab-transcript-wrap');if(wrap)wrap.hidden=true;
      $('lab-feedback-out').innerHTML='';
      startVisualTimer(seconds,'speaking');
    }catch(e){
      $('lab-status').textContent='Could not start recording: '+(e.message||'Please try again.');
      $('lab-record').disabled=false;stage('ready','Check microphone permissions and try again.',0);
    }
  }
  async function stop(){
    if(state.timer)clearInterval(state.timer);state.timer=null;
    if(state.take?.active){
      const result=await state.take.stop();state.blob=result.blob;state.transcript=result.transcript||state.transcript;state.duration=result.duration;state.take=null;
      if(state.blob&&!state.transcript){try{const tr=await Cloud.api('transcribe',{method:'POST',body:state.blob,headers:{'content-type':state.blob.type||'audio/webm'}});state.transcript=(await tr.json()).text||''}catch(e){/* Keep audio; user can retry transcription later. */}}
    }
    state.recording=false;
    const root=document.getElementById('lab-content');if(!root)return;
    stage('complete','Answer captured. Review your speech transcript and request AI feedback when ready.',0);
    root.querySelector('#lab-stop').disabled=true;root.querySelector('#lab-record').disabled=false;root.querySelector('#lab-replay').disabled=!state.blob;
    const wrap=root.querySelector('#lab-transcript-wrap');if(wrap)wrap.hidden=false;
    const transcript=root.querySelector('#lab-transcript');if(transcript)transcript.value=state.transcript;
    const feedbackBtn=root.querySelector('#lab-feedback');if(feedbackBtn)feedbackBtn.disabled=!(state.transcript||'').trim();
    const status=root.querySelector('#lab-status');if(status)status.textContent=state.transcript?'Transcript ready · ask the AI assistant to review it':'Recording saved · transcript unavailable. Replay or retry transcription.';
  }
  async function save(q,seconds){
    if(state.take?.active)await stop();
    const id=uid(),a={id,sessionId:'lab-'+id,qid:'lab-'+state.mode+'-'+state.index+'-'+state.round,part:['random','four','five'].includes(state.mode)?2:3,topic:state.currentTopic||'General practice',level:state.currentLevel||'Intermediate',question:q,mode:'practice-lab:'+state.mode,at:Date.now(),duration:state.duration||0,transcript:state.transcript,hasAudio:!!state.blob,tStatus:state.transcript?'ok':'empty',lab:{mode:state.mode,round:state.round,story:state.story}};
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
    return '<section class="lab-feedback"><h3>Feedback · unofficial practice estimate</h3><p><b>Fluency & coherence</b></p><ul>'+list(f.fluency)+'</ul><p><b>Vocabulary</b></p><ul>'+list(f.vocabulary)+'</ul><p><b>Grammar</b></p><ul>'+list(f.grammar)+'</ul><h4>Corrections from your answer</h4><ul>'+list((f.corrections||[]).map(x=>'“'+x.original+'” → “'+x.corrected+'” — '+x.reason))+'</ul><p class="lab-muted">Transcript-only feedback cannot assess pronunciation. Any band estimate is unofficial.</p></section>';
  }
  async function historyPage(root){
    const all=(await Store.all('attempts')).filter(a=>String(a.mode||'').startsWith('practice-lab:')).sort((a,b)=>b.at-a.at);
    root.innerHTML=all.length?'<div class="lab-history">'+all.map(a=>'<article><span class="lab-kicker">'+esc(a.topic||'General practice')+'</span><h3>'+esc(a.question)+'</h3><p>'+new Date(a.at).toLocaleString()+' · '+Math.round((a.duration||0))+' sec · '+(a.transcript? a.transcript.split(/\s+/).length+' words':'No transcript')+'</p><details><summary>View transcript and feedback</summary><p>'+esc(a.transcript||'No transcript')+'</p>'+(a.feedback?renderFeedback(a.feedback):'')+'</details></article>').join('')+'</div>':'<section class="lab-panel"><h2>No saved attempts yet</h2><p>Complete an exercise and choose Save attempt. Attempts are stored in your browser and synced to your account when signed in.</p></section>';
  }
  window.PracticeLab={page};
})();