/* Additional advanced free-speech modes. Loaded after questions.js and moods.js. */
(function(){
 const additions = [
  {name:'Hot Takes',time:30,tip:'Take a clear position and defend it.',colors:['#f06b5b','#8e3ed0'],icon:'🔥',qs:[
   'University degrees are becoming less valuable than practical experience. Do you agree?',
   'Social media has made people more informed but less thoughtful. Discuss.',
   'Convenience is making modern life worse in unexpected ways. What is your view?',
   'A society should be judged by how it treats its least advantaged members. Explain.',
   'People are too quick to turn personal preferences into public debates. Do you agree?',
   'Artificial intelligence will make creativity more important, not less. Why?',
   'The pressure to be productive has damaged people’s ability to enjoy life. Discuss.',
   'Public figures should be held to higher moral standards than ordinary citizens. To what extent?'
  ]},
  {name:'Memory Lane',time:40,tip:'Reconstruct a moment with detail and reflection.',colors:['#e5a64d','#b64b87'],icon:'📸',qs:[
   'Describe a moment when you changed your mind about someone.',
   'Talk about a time when a small decision had a surprisingly big consequence.',
   'Recall a place that felt different when you returned to it years later.',
   'Describe a conversation that stayed with you long after it ended.',
   'Talk about a time you had to adapt when your original plan failed.',
   'Recall an experience that taught you to be more patient.',
   'Describe something you once took for granted but now appreciate.',
   'Talk about a time when you felt proud of someone else.'
  ]},
  {name:'Future Self',time:40,tip:'Imagine a future, then explain the choices behind it.',colors:['#3d9fd2','#6651c9'],icon:'🚀',qs:[
   'Imagine your life ten years from now. What will matter most to you?',
   'Which skill will become essential for young adults in the next decade?',
   'How might cities change if private cars became uncommon?',
   'What could education look like if every student had a personal AI tutor?',
   'Imagine a world where people work only four days a week. What might change?',
   'Which current technology do you think future generations will find strange?',
   'What kind of legacy would you like your generation to leave?',
   'How might human relationships change as virtual experiences become more realistic?'
  ]},
  {name:'Mini Pitch',time:25,tip:'Persuade an audience with a focused argument.',colors:['#22b99b','#2878c9'],icon:'🎤',qs:[
   'Convince your school to introduce a weekly discussion club.',
   'Pitch a public campaign that would make your city more liveable.',
   'Persuade a friend to learn a skill that has no immediate financial reward.',
   'Propose one change that would make public transport more attractive.',
   'Convince an employer to invest in staff development rather than office perks.',
   'Pitch a book, film or podcast that genuinely changed your perspective.',
   'Persuade your community to protect a local green space.',
   'Propose a realistic way to reduce food waste in your neighbourhood.'
  ]},
  {name:'Ethical Dilemmas',time:45,tip:'Explore competing values before reaching a conclusion.',colors:['#bf6bb5','#d58a58'],icon:'⚖️',qs:[
   'Should governments prioritise public safety even if it limits personal privacy?',
   'Is it ethical for companies to use customer data to improve their services?',
   'Should wealthy countries be expected to do more to address climate change?',
   'When, if ever, is it acceptable to break a rule for a good reason?',
   'Should parents have the right to choose every aspect of a child’s education?',
   'Is it fair to judge historical figures by modern moral standards?',
   'Should access to the internet be treated as a basic public service?',
   'Do individuals have a responsibility to challenge misinformation shared by friends?'
  ]}
 ];
 additions.forEach((m,mi)=>{
  MOODS[m.name]={time:m.time,tip:m.tip,c:m.colors,art:`<text x="160" y="91" text-anchor="middle" font-size="76" font-weight="800" fill="#fff" font-family="system-ui">${m.icon}</text><circle cx="160" cy="70" r="57" fill="none" stroke="#ffffff44" stroke-width="2"/><circle cx="160" cy="70" r="72" fill="none" stroke="#ffffff22" stroke-width="2" stroke-dasharray="5 9"/>`};
  m.qs.forEach((text,i)=>BANK[4].push({id:`studio-${mi+1}-${i+1}`,part:4,topic:m.name,time:m.time,text,level:'Advanced'}));
 });
})();
