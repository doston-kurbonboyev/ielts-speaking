/* Owner and teacher workspace. All data is fetched through role-checked Worker endpoints. */
(function () {
  const app = document.getElementById('app');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = value => value ? new Date(Number(value)).toLocaleString() : 'No activity yet';
  const duration = seconds => { const n = Math.max(0, Number(seconds) || 0); return Math.floor(n / 60) + ' min'; };
  const card = (value, label) => '<article class="card"><b data-count="' + Number(value || 0) + '">' + Number(value || 0) + '</b><p class="soft">' + label + '</p></article>';
  async function request(path, options) { const response = await Cloud.api(path, options); return response.json(); }
  async function page() {
    if (!Cloud.user) { app.innerHTML = '<section class="card alert"><h2>Sign in required</h2><p>Sign in with your authorised teacher or owner account.</p><a class="btn" href="#/account">Sign in</a></section>'; return; }
    if (!['owner','teacher'].includes(Cloud.role)) { app.innerHTML = '<section class="card alert">This area is restricted to authorised staff accounts.</section>'; return; }
    app.innerHTML = '<section class="ph c2"><div><p class="tag">SECURE WORKSPACE</p><h1>' + (Cloud.role === 'owner' ? 'Platform command centre' : 'Teacher workspace') + '</h1><p>Student progress, speaking activity and learning support in one place.</p></div></section><div class="card">Loading live platform data…</div>';
    try {
      if (Cloud.role === 'owner') await ownerPage(); else await teacherPage();
    } catch (error) {
      app.innerHTML = '<section class="card alert"><h2>Dashboard could not load</h2><p>' + esc(error.message) + '</p><button id="retry">Try again</button></section>';
      document.getElementById('retry').onclick = page;
    }
  }

  function passwordPanel() {
    app.insertAdjacentHTML('beforeend','<section class="card"><h2>Account security</h2><p class="soft">Change your password. Other active sessions will be signed out.</p><button id="change-password-toggle" class="ghost">Change password</button><div id="password-form-host"></div></section>');
    document.getElementById('change-password-toggle').onclick=()=>{
      const host=document.getElementById('password-form-host');
      host.innerHTML='<form id="change-password-form"><label>Current password<input id="current-password" type="password" autocomplete="current-password" required></label><label>New password<input id="new-password" type="password" minlength="8" autocomplete="new-password" required></label><label>Confirm new password<input id="confirm-password" type="password" minlength="8" autocomplete="new-password" required></label><button>Update password</button><p id="password-status" class="soft" role="status"></p></form>';
      document.getElementById('change-password-form').onsubmit=async e=>{
        e.preventDefault(); const status=document.getElementById('password-status'), current=document.getElementById('current-password').value, next=document.getElementById('new-password').value;
        if(next!==document.getElementById('confirm-password').value){status.textContent='The new passwords do not match.';return;}
        if(next.length<8){status.textContent='Use at least 8 characters.';return;}
        status.textContent='Updating password…';
        try { await request('password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({currentKey:await Cloud.deriveKey(Cloud.user,current),newKey:await Cloud.deriveKey(Cloud.user,next)})}); status.textContent='Password updated. Other sessions have been signed out.'; document.getElementById('change-password-form').reset(); }
        catch(err){status.textContent=err.message;}
      };
    };
  }

  function studentReport(data) {
    const attempts=data.attempts||[], sessions=data.sessions||[], p=(data.learning||[]).find(x=>x.id==='profile')||{};
    const learning= '<p class="soft">'+attempts.length+' answers · '+sessions.length+' sessions · '+(p.learned?.length||0)+' phrases learned · '+(p.saved?.length||0)+' starred phrases · '+(p.reading?.length||0)+' articles read</p>';
    const sessionRows=sessions.slice().sort((a,b)=>(Number(b.at)||0)-(Number(a.at)||0)).slice(0,12).map(s=>'<p>'+esc(s.title||'Practice session')+' <span class="soft">· '+esc(date(s.at))+'</span></p>').join('');
    const answerRows=attempts.map(a=>'<article class="card"><b>'+esc(a.question||'Speaking answer')+'</b><p class="soft">'+esc(a.part===4?'Free speech':'Part '+a.part)+' · '+esc(date(a.at))+' · '+duration(a.duration)+'</p><p>'+esc(a.transcript||'No transcript saved.')+'</p></article>').join('');
    return '<div class="card"><h3>'+esc(data.student.displayName)+'</h3>'+learning+'<h4>Recent sessions</h4>'+(sessionRows||'<p class="soft">No sessions recorded.</p>')+'<h4>Speaking answers</h4>'+(answerRows||'<p class="soft">No speaking answers yet.</p>')+'</div>';
  }
  async function ownerPage() {
    const [stats, studentsData, teachersData] = await Promise.all([request('admin/overview'),request('admin/students'),request('admin/teachers')]);
    const students = studentsData.students || [], teachers = teachersData.teachers || [];
    app.innerHTML = '<section class="ph c2"><div><p class="tag">SUPER ADMIN · DOSTON MAIN</p><h1>Platform overview</h1><p>Full visibility and control over every student and teacher account.</p></div></section>' +
      '<div class="grid">' + card(stats.totalUsers,'Total accounts') + card(stats.students,'Students') + card(stats.teachers,'Teachers') + card(stats.activeToday,'Active in last 24 hours') + card(stats.answers,'Answers recorded') + card(duration(stats.secondsSpoken),'Total speaking time') + '</div>' +
      '<section class="card"><div class="row" style="justify-content:space-between;align-items:center"><div><h2>Teacher accounts</h2><p class="soft">Create staff logins and assign students.</p></div><button id="add-teacher">Add teacher</button></div><div id="teacher-list">' + (teachers.length ? teachers.map(t=>'<p><b>'+esc(t.display_name)+'</b> · '+esc(t.name)+' · '+Number(t.student_count||0)+' students</p>').join('') : '<p class="soft">No teacher accounts yet.</p>') + '</div><div id="teacher-form"></div></section>' +
      '<section class="card"><h2>Student directory</h2><p class="soft">All registered student accounts and their activity. Assign each student to a teacher where needed.</p><div class="table-wrap"><table><thead><tr><th>Student</th><th>Answers</th><th>Speaking</th><th>Last active</th><th>Assigned teacher</th><th>Activity</th></tr></thead><tbody>' +
      (students.length ? students.map(s=>'<tr><td><b>'+esc(s.display_name||s.name)+'</b><br><small>'+esc(s.name)+'</small></td><td>'+Number(s.answers||0)+'</td><td>'+duration(s.seconds_spoken)+'</td><td>'+esc(date(s.last_active))+'</td><td><select data-student="'+s.id+'"><option value="">Unassigned</option>'+teachers.map(t=>'<option value="'+t.id+'" '+(Number(s.teacher_id)===Number(t.id)?'selected':'')+'>'+esc(t.display_name)+'</option>').join('')+'</select></td><td><button class="ghost" data-owner-student="'+s.id+'">View activity</button></td></tr>').join('') : '<tr><td colspan="6">No student accounts found.</td></tr>') + '</tbody></table></div><p id="assignment-status" class="soft" role="status"></p><div id="owner-student-detail"></div></section>';
    document.getElementById('add-teacher').onclick = () => {
      const host=document.getElementById('teacher-form');
      host.innerHTML='<form id="new-teacher" class="card"><h3>Create teacher login</h3><label>Teacher full name<input id="teacher-name" required minlength="2" maxlength="60"></label><label>Username or email<input id="teacher-user" required autocomplete="off"></label><label>Temporary password<input id="teacher-pass" type="password" required minlength="8" autocomplete="new-password"></label><p class="soft">Share the temporary password privately. The teacher should change it after signing in using the Account security section below.</p><button>Create teacher</button><p id="teacher-status" role="status"></p></form>';
      document.getElementById('new-teacher').onsubmit = async e => {
        e.preventDefault(); const status=document.getElementById('teacher-status'), username=document.getElementById('teacher-user').value.trim().toLowerCase(), password=document.getElementById('teacher-pass').value;
        status.textContent='Creating account…';
        try { const key=await Cloud.deriveKey(username,password); await request('admin/teachers',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:username,displayName:document.getElementById('teacher-name').value.trim(),key})}); await ownerPage(); }
        catch(err){status.textContent=err.message;}
      };
    };
    passwordPanel();
    document.querySelectorAll('[data-owner-student]').forEach(button=>button.onclick=async()=>{
      const host=document.getElementById('owner-student-detail'); host.innerHTML='<p class="soft">Loading student activity…</p>';
      try { const data=await request('admin/student/'+button.dataset.ownerStudent); host.innerHTML=studentReport(data); }
      catch(err){host.textContent=err.message;}
    });
    document.querySelectorAll('[data-student]').forEach(select=>select.onchange=async()=>{
      const status=document.getElementById('assignment-status'); status.textContent='Saving assignment…';
      try { await request('admin/assign',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({studentId:Number(select.dataset.student),teacherId:select.value||null})}); status.textContent='Assignment saved.'; }
      catch(err){status.textContent=err.message;}
    });
  }
  async function teacherPage() {
    const data=await request('teacher/students'), students=data.students||[];
    const answers=students.reduce((n,s)=>n+Number(s.answers||0),0), seconds=students.reduce((n,s)=>n+Number(s.seconds_spoken||0),0);
    app.innerHTML='<section class="ph c2"><div><p class="tag">TEACHER WORKSPACE</p><h1>My students</h1><p>Monitor your assigned students and open their speaking activity.</p></div></section><div class="grid">'+card(students.length,'Assigned students')+card(answers,'Answers recorded')+card(duration(seconds),'Speaking time')+'</div><section class="card"><h2>Assign P–P–F Story Builder task</h2><p class="soft">Choose a student, set a cue card, select the target difficulty and grammar focus. Students will see this task inside Story Builder.</p><form id="ppf-assignment-form"><label>Student<select id="ppf-assign-student" required><option value="">Choose a student</option>'+students.map(s=>'<option value="'+Number(s.id)+'">'+esc(s.display_name||s.name)+'</option>').join('')+'</select></label><label>Task title<input id="ppf-assign-title" required minlength="3" maxlength="120" value="Part 2 P–P–F Story Practice"></label><label>Cue card<textarea id="ppf-assign-cue" required minlength="10" maxlength="1200" rows="3" placeholder="Describe a difficult decision that taught you something valuable."></textarea></label><label>Difficulty<select id="ppf-assign-level"><option>Upper-intermediate</option><option>Advanced</option><option>Highly challenging</option></select></label><label>Required grammar structures<input id="ppf-assign-grammar" placeholder="e.g. Past Perfect; Second Conditional"></label><label>Deadline<input id="ppf-assign-due" type="date"></label><label><input id="ppf-assign-recording" type="checkbox" checked> Require a speaking recording</label><label><input id="ppf-assign-notes" type="checkbox" checked> Require P–P–F brainstorming notes</label><button type="submit">Assign story task</button><p id="ppf-assign-status" class="soft" role="status"></p></form><div id="ppf-assignment-list"></div></section><section class="card"><h2>Student progress</h2><div class="table-wrap"><table><thead><tr><th>Student</th><th>Answers</th><th>Speaking</th><th>Last active</th><th>Details</th></tr></thead><tbody>'+(students.length?students.map(s=>'<tr><td><b>'+esc(s.display_name||s.name)+'</b><br><small>'+esc(s.name)+'</small></td><td>'+Number(s.answers||0)+'</td><td>'+duration(s.seconds_spoken)+'</td><td>'+esc(date(s.last_active))+'</td><td><button class="ghost" data-open-student="'+s.id+'">View activity</button></td></tr>').join(''):'<tr><td colspan="5">No students have been assigned to this teacher yet.</td></tr>')+'</tbody></table></div><div id="student-detail"></div></section>';
    try {
      const assignmentData=await request('advanced/assignments');
      const assigned=assignmentData.assignments||[];
      const feedbackHost=document.getElementById('ppf-assignment-list');
      if(feedbackHost) feedbackHost.innerHTML='<h3>Assigned P–P–F work and feedback</h3>'+(assigned.length?assigned.map(a=>{
        let meta={},student={};try{meta=JSON.parse(a.instructions)}catch{}try{student=JSON.parse(a.student_note||'{}')}catch{}
        let old={};try{old=JSON.parse(a.teacher_feedback||'{}')}catch{old={general:a.teacher_feedback||''}}
        return '<article class="card"><b>'+esc(a.title)+'</b><p class="soft">'+esc(a.student_name||'Student')+' · '+esc(a.status)+' · '+esc(a.due||'No deadline')+'</p><p>'+esc(meta.cue||a.instructions)+'</p><p class="soft">Student notes: '+esc(student.notes||a.student_note||'Not submitted')+'</p><form data-ppf-feedback="'+esc(a.id)+'"><label>Past feedback<textarea name="past" rows="2">'+esc(old.past||'')+'</textarea></label><label>Present feedback<textarea name="present" rows="2">'+esc(old.present||'')+'</textarea></label><label>Future feedback<textarea name="future" rows="2">'+esc(old.future||'')+'</textarea></label><label>General feedback<textarea name="general" rows="2">'+esc(old.general||'')+'</textarea></label><button>Save feedback</button><span class="soft" role="status"></span></form></article>';
      }).join(''):'<p class="soft">No P–P–F assignments yet.</p>');
      document.querySelectorAll('[data-ppf-feedback]').forEach(form=>form.onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,status=f.querySelector('[role=status]');status.textContent='Saving…';const fields=new FormData(f);try{await request('advanced/assignments/'+f.dataset.ppfFeedback,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({teacherFeedback:JSON.stringify({past:fields.get('past'),present:fields.get('present'),future:fields.get('future'),general:fields.get('general')})})});status.textContent='Feedback saved.'}catch(err){status.textContent=err.message}});
    } catch(e) { const host=document.getElementById('ppf-assignment-list');if(host)host.textContent='Could not load assignment feedback: '+e.message; }
    passwordPanel();
    const af=document.getElementById('ppf-assignment-form'); if(af) af.onsubmit=async e=>{e.preventDefault();const st=document.getElementById('ppf-assign-status');st.textContent='Assigning task…';try{const cue=document.getElementById('ppf-assign-cue').value.trim(),meta={kind:'ppf-story',cue,level:document.getElementById('ppf-assign-level').value,grammar:document.getElementById('ppf-assign-grammar').value.split(';').map(x=>x.trim()).filter(Boolean),requireRecording:document.getElementById('ppf-assign-recording').checked,requireNotes:document.getElementById('ppf-assign-notes').checked};await request('advanced/assignments',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({studentId:Number(document.getElementById('ppf-assign-student').value),title:document.getElementById('ppf-assign-title').value.trim(),instructions:JSON.stringify(meta),due:document.getElementById('ppf-assign-due').value})});st.textContent='P–P–F task assigned. The student can find it in Story Builder.';af.reset();}catch(err){st.textContent=err.message}};
    document.querySelectorAll('[data-open-student]').forEach(button=>button.onclick=async()=>{
      const host=document.getElementById('student-detail'); host.innerHTML='<p class="soft">Loading student activity…</p>';
      try { const data=await request('teacher/student/'+button.dataset.openStudent); host.innerHTML=studentReport(data); }
      catch(err){host.textContent=err.message;}
    });
  }
  async function teacherLogin() {
    app.innerHTML='<section class="ph c2"><div><p class="tag">STAFF ACCESS</p><h1>Teacher sign in</h1><p>Use the username and password provided by the platform owner.</p></div></section><form class="card" id="teacher-login" style="max-width:460px"><label>Teacher username<input id="tl-user" autocomplete="username" required autocapitalize="none"></label><label>Password<input id="tl-pass" type="password" autocomplete="current-password" required minlength="6"></label><button>Sign in to teacher workspace</button><p id="tl-status" class="soft" role="status"></p><p class="soft">Student accounts cannot access the teacher workspace. Contact the platform owner if you need an account.</p></form><details class="card" id="owner-setup" style="max-width:460px;margin-top:16px"><summary><b>Platform owner? First-time setup or lost password</b></summary><form id="os-form"><p class="soft">Use the setup secret from your Cloudflare settings (OWNER_SETUP_SECRET). This creates your owner account, or resets its password, with the username set in Cloudflare.</p><label>Owner username<input id="os-user" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Your name<input id="os-name" autocomplete="name" required minlength="2" maxlength="60"></label><label>New password (8 or more characters)<input id="os-pass" type="password" autocomplete="new-password" required minlength="8"></label><label>Setup secret<input id="os-secret" type="password" autocomplete="off" required></label><button>Create or reset owner account</button><p id="os-status" class="soft" role="status"></p></form></details>';
    document.getElementById('os-form').onsubmit=async e=>{
      e.preventDefault(); const st=document.getElementById('os-status'); st.textContent='Setting up…';
      try { await Cloud.ownerSetup(document.getElementById('os-secret').value,document.getElementById('os-user').value,document.getElementById('os-pass').value,document.getElementById('os-name').value); document.getElementById('os-secret').value=''; location.hash='#/management'; }
      catch(err){ st.textContent=err.status===404?'The setup secret is wrong, shorter than 32 characters, or the owner username is not set in Cloudflare.':err.message; }
    };
    document.getElementById('teacher-login').onsubmit=async e=>{
      e.preventDefault(); const status=document.getElementById('tl-status'), name=document.getElementById('tl-user').value, password=document.getElementById('tl-pass').value;
      status.textContent='Checking account…';
      try { await Cloud.signIn('login',name,password,''); if(Cloud.role==='teacher'||Cloud.role==='owner') location.hash='#/management'; else status.textContent='This account is not a teacher account. Your student account remains signed in; use the regular account area instead.'; }
      catch(err){status.textContent=err.message;}
    };
  }
  window.Management={page,teacherLogin};
})();