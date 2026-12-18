/* Extra free-speech moods and prompts. Loaded after questions.js and moods.js. */
(function(){
 const additions={
  'Hot Takes':{time:30,tip:'Take a clear position. Defend it with one strong reason.',c:['#ff725e','#b52c70'],art:'<path d="M50 105 95 28l45 77M88 83h60M185 35h75M185 58h58M185 81h68" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none"/>'},
  'Describe the Scene':{time:35,tip:'Build a vivid picture with precise details.',c:['#3d9bdc','#6548bf'],art:'<circle cx="245" cy="36" r="22" fill="#ffd76d"/><path d="M0 110 80 48l60 48 65-65 115 80v29H0Z" fill="#fff5"/><path d="M0 125 95 82l70 40 75-55 80 48v25H0Z" fill="#fff3"/>'},
  'The Interview':{time:40,tip:'Think on your feet. Answer like a confident guest.',c:['#178f89','#2862a7'],art:'<rect x="65" y="25" width="190" height="95" rx="18" fill="#fff"/><path d="M95 55h125M95 76h90" stroke="#367b9e" stroke-width="7" stroke-linecap="round"/><path d="m145 120-20 20 52-20" fill="#fff"/>'},
  'Persuasion Lab':{time:35,tip:'Convince a sceptical listener using logic and examples.',c:['#b66b32','#8e3e9d'],art:'<path d="M65 40h190v65H65z" fill="#fff"/><path d="M92 62h130M92 82h90" stroke="#a04b9a" stroke-width="7" stroke-linecap="round"/><path d="m205 112 25 25 25-25" fill="#ffd16b"/>'},
  'Future Worlds':{time:45,tip:'Speculate about tomorrow with imagination and nuance.',c:['#245b9d','#8b55d8'],art:'<circle cx="160" cy="70" r="40" fill="#ffd16b"/><ellipse cx="160" cy="70" rx="110" ry="30" fill="none" stroke="#fff" stroke-width="5" transform="rotate(-18 160 70)"/><circle cx="260" cy="38" r="7" fill="#fff"/><circle cx="55" cy="28" r="4" fill="#fff"/>'}
 };
 const prompts={
 'Hot Takes':['Talent matters more than hard work. Defend or challenge this claim.','People are too concerned with being productive. What is your take?','University degrees are becoming less valuable. Agree or disagree?','Being well-informed is not the same as being intelligent. Explain.','Convenience has made modern life worse in some ways. Discuss.','Young people should take more risks than older adults. What do you think?','Privacy is becoming a luxury. Is that acceptable?','A good leader should be liked rather than feared. Defend your view.'],
 'Describe the Scene':['Describe a city street just before a major storm.','Paint a picture of a place where people feel completely at ease.','Describe a crowded market using all five senses.','Imagine an abandoned building that tells a story.','Describe a landscape that changes dramatically through the seasons.','Picture a future classroom and explain what makes it different.','Describe a train station at the moment everyone receives surprising news.','Create a vivid picture of a celebration in your community.'],
 'The Interview':['What experience has changed the way you approach challenges?','What makes you a valuable member of a team?','Tell me about an opinion you changed after learning more.','How do you respond when someone strongly disagrees with you?','What issue deserves more attention from young people?','Which skill will matter most in the next decade, and why?','What does responsible ambition look like?','How would you explain your biggest strength without sounding boastful?'],
 'Persuasion Lab':['Persuade a school to introduce a weekly project day.','Convince a friend to spend less time scrolling and more time outdoors.','Make the case for protecting a local green space.','Persuade a company to offer flexible working hours.','Convince a city council to improve public transport.','Argue that every student should learn basic financial literacy.','Persuade someone that failure can be a useful teacher.','Make a case for reading long-form books in the digital age.'],
 'Future Worlds':['Imagine how people will communicate in fifty years.','Describe a future in which cities no longer need private cars.','How might artificial intelligence change the meaning of expertise?','Imagine a society where people work only three days a week.','What could education look like when every learner has a personal tutor?','Describe how climate adaptation might reshape daily life.','Imagine the first ordinary day after humans establish a settlement on Mars.','What traditions might disappear, and which might become more important?']
 };
 let n=1;
 for(const [name,meta] of Object.entries(additions)){
  if(window.MOODS && !MOODS[name]) MOODS[name]=meta;
  const exists=BANK['4'].some(q=>q.topic===name);
  if(!exists) prompts[name].forEach(text=>BANK['4'].push({id:'fx-'+(n++),part:4,topic:name,level:'Advanced',time:meta.time,text}));
 }
})();
