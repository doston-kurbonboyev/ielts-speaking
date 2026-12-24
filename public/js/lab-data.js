/* Practice Lab content. Hand-written prompts; nothing here is produced by AI. */
window.LAB = {
  // Part 2 cue cards, five per type. Random card and 4-3-2 use all of them; One story, five cards uses one of each type.
  cards: [
    // Person
    { id: 'p1', type: 'Person', title: 'Describe a person who taught you something useful', bullets: ['who this person is', 'what they taught you', 'how they taught you', 'and explain why it was useful to you'] },
    { id: 'p2', type: 'Person', title: 'Describe a person you admire', bullets: ['who this person is', 'how you know them', 'what they do or have done', 'and explain why you admire them'] },
    { id: 'p3', type: 'Person', title: 'Describe a friend who is good at making others happy', bullets: ['who this friend is', 'how you met', 'what they do to cheer people up', 'and explain how you feel when you are with them'] },
    { id: 'p4', type: 'Person', title: 'Describe an older person who has influenced you', bullets: ['who this person is', 'how you know them', 'what they are like', 'and explain how they have influenced you'] },
    { id: 'p5', type: 'Person', title: 'Describe a person who helped you when you needed it', bullets: ['who this person is', 'what problem you had', 'how they helped', 'and explain how you felt afterwards'] },
    // Place
    { id: 'l1', type: 'Place', title: 'Describe a place where you like to relax', bullets: ['where it is', 'how often you go there', 'what you do there', 'and explain why it helps you relax'] },
    { id: 'l2', type: 'Place', title: 'Describe a place you visited that you would like to visit again', bullets: ['where it is', 'when you went there', 'what you did there', 'and explain why you want to go back'] },
    { id: 'l3', type: 'Place', title: 'Describe a quiet place you know', bullets: ['where it is', 'what it looks like', 'what people do there', 'and explain why you remember it'] },
    { id: 'l4', type: 'Place', title: 'Describe a place in your city that visitors should see', bullets: ['where it is', 'what it looks like', 'what visitors can do there', 'and explain why you would recommend it'] },
    { id: 'l5', type: 'Place', title: 'Describe a home you remember well', bullets: ['where it was', 'who lived there', 'what it looked like inside', 'and explain why you remember it'] },
    // Object
    { id: 'o1', type: 'Object', title: 'Describe an object that is important to you', bullets: ['what it is', 'how long you have had it', 'what you use it for', 'and explain why it is important to you'] },
    { id: 'o2', type: 'Object', title: 'Describe a gift you gave someone', bullets: ['what it was', 'who you gave it to', 'why you chose it', 'and explain how the person felt'] },
    { id: 'o3', type: 'Object', title: 'Describe something old that you still use', bullets: ['what it is', 'how you got it', 'how you use it', 'and explain why you have kept it'] },
    { id: 'o4', type: 'Object', title: 'Describe a piece of technology you could not live without', bullets: ['what it is', 'when you started using it', 'what you use it for', 'and explain why it matters to you'] },
    { id: 'o5', type: 'Object', title: 'Describe a book you enjoyed reading', bullets: ['what the book is', 'what it is about', 'why you decided to read it', 'and explain why you enjoyed it'] },
    // Event
    { id: 'e1', type: 'Event', title: 'Describe a special meal you remember', bullets: ['when and where it was', 'who you were with', 'what you ate', 'and explain why it was special'] },
    { id: 'e2', type: 'Event', title: 'Describe a time you helped someone', bullets: ['who you helped', 'what the problem was', 'how you helped', 'and explain how you felt about it'] },
    { id: 'e3', type: 'Event', title: 'Describe a celebration you enjoyed', bullets: ['what you celebrated', 'who was there', 'what happened', 'and explain why you enjoyed it'] },
    { id: 'e4', type: 'Event', title: 'Describe a time you were very busy', bullets: ['when it was', 'what you had to do', 'how you managed your time', 'and explain how you felt about it'] },
    { id: 'e5', type: 'Event', title: 'Describe a journey that you remember', bullets: ['where you went', 'who you travelled with', 'what happened on the way', 'and explain why you remember it'] },
    // Skill
    { id: 's1', type: 'Skill', title: 'Describe a skill you learned that you are proud of', bullets: ['what the skill is', 'when you learned it', 'how you learned it', 'and explain why you are proud of it'] },
    { id: 's2', type: 'Skill', title: 'Describe something you learned from a family member', bullets: ['what you learned', 'who taught you', 'how you learned it', 'and explain how it has helped you'] },
    { id: 's3', type: 'Skill', title: 'Describe a skill you would like to learn', bullets: ['what the skill is', 'why you want to learn it', 'how you would learn it', 'and explain how it would help you'] },
    { id: 's4', type: 'Skill', title: 'Describe a time you learned something difficult', bullets: ['what it was', 'why it was difficult', 'how you managed to learn it', 'and explain what you gained'] },
    { id: 's5', type: 'Skill', title: 'Describe a hobby you do in your free time', bullets: ['what it is', 'how you started', 'how often you do it', 'and explain why you enjoy it'] }
  ],

  // Part 3 starters for the Why ladder
  ladder: [
    { id: 'w1', topic: 'Health', q: 'Why do you think some people do not exercise regularly?' },
    { id: 'w2', topic: 'Education', q: 'What do you think makes a good teacher?' },
    { id: 'w3', topic: 'Technology', q: 'How has technology changed the way people communicate?' },
    { id: 'w4', topic: 'Work', q: 'Why do some people prefer to work for themselves?' },
    { id: 'w5', topic: 'Environment', q: 'What can ordinary people do to protect the environment?' },
    { id: 'w6', topic: 'Family', q: 'Why is family time becoming less common in some countries?' },
    { id: 'w7', topic: 'Travel', q: 'Why do people like to travel to other countries?' },
    { id: 'w8', topic: 'Reading', q: 'Do you think people read less than they used to? Why?' }
  ],
  // Used only if the AI cannot write a follow-up
  whyFallback: ['Why is that important?', 'Why does that matter to other people, not only to you?', 'How might this change in the future, and why?'],

  // Switch sides
  sides: [
    { id: 'u1', topic: 'School uniforms', statement: 'All school students should wear uniforms.', forHint: ['less pressure on poorer students', 'saves time in the morning', 'a sense of belonging'], againstHint: ['less self-expression', 'cost for parents', 'uncomfortable in hot weather'] },
    { id: 'u2', topic: 'Working from home', statement: 'Most office workers should be allowed to work from home.', forHint: ['no commute', 'better balance', 'wider choice of jobs'], againstHint: ['loneliness', 'harder teamwork', 'distractions at home'] },
    { id: 'u3', topic: 'Social media', statement: 'Children under 14 should not use social media.', forHint: ['protects mental health', 'less cyber-bullying', 'more time for study'], againstHint: ['they learn digital skills', 'staying in touch with friends', 'parents can supervise instead'] },
    { id: 'u4', topic: 'Public transport', statement: 'Public transport should be free for everyone.', forHint: ['fewer cars and less pollution', 'fairer for low earners', 'less traffic'], againstHint: ['someone must pay', 'lower quality of service', 'taxes would rise'] },
    { id: 'u5', topic: 'Homework', statement: 'Schools should give students less homework.', forHint: ['time for rest and hobbies', 'less stress', 'family time'], againstHint: ['practice builds skills', 'learning to manage time', 'parents see what children study'] },
    { id: 'u6', topic: 'Zoos', statement: 'Zoos should be closed.', forHint: ['animals need freedom', 'poor living conditions', 'better wildlife films now'], againstHint: ['protect endangered species', 'education for children', 'research and rescue work'] }
  ],

  // Five angles
  angleSet: [
    { key: 'money', name: 'Money', ask: 'How does this topic affect money, cost or income?' },
    { key: 'health', name: 'Health', ask: 'How does it affect people\'s physical or mental health?' },
    { key: 'education', name: 'Education', ask: 'What role does learning or schooling play?' },
    { key: 'technology', name: 'Technology', ask: 'How do apps, machines or the internet change it?' },
    { key: 'future', name: 'The future', ask: 'How might it look in twenty years?' }
  ],
  angleTopics: [
    { id: 'a1', topic: 'Big cities', example: 'higher salaries but higher rent; better hospitals but polluted air' },
    { id: 'a2', topic: 'Tourism', example: 'jobs for locals; damage to old places' },
    { id: 'a3', topic: 'Sport', example: '' },
    { id: 'a4', topic: 'Food and eating habits', example: '' },
    { id: 'a5', topic: 'Online shopping', example: '' },
    { id: 'a6', topic: 'Learning English', example: '' }
  ],

  // Learn screens
  learn: {
    random: {
      title: 'Random card', part: 2, time: '1 min notes, 2 min speaking', mic: true,
      what: 'You get a random cue card, one minute to make notes, then speak for two minutes. There is no restart, just like the real test.',
      why: 'The real Part 2 gives you a card you did not choose. Practising with surprise cards builds the habit of speaking about anything, and you learn to use all four bullet points.',
      steps: ['Draw a card and read the four bullet points.', 'Use the 60 seconds to write keywords, not sentences.', 'Speak for the full two minutes. If you stop, keep going with the last bullet point.', 'Click Feedback to see three things to fix, then try once more.'],
      example: [{ label: 'Weak', text: 'He give me a book. It was very very good.' }, { label: 'Better', text: 'He gave me a book that was really thoughtful.' }, { label: 'Pause fixed', text: 'Instead of a long silence: "What makes it special is..."' }]
    },
    r432: {
      title: '4-3-2', part: 2, time: '4 + 3 + 2 minutes', mic: true,
      what: 'You talk about the same cue card three times, with less time each round: 4 minutes, then 3, then 2.',
      why: 'Repeating the same topic frees your mind from "what shall I say?" so you can improve how you say it. Your speed goes up and the filler words go down.',
      steps: ['Round 1 (4 min): add as many ideas and details as you can.', 'Round 2 (3 min): say the same things without repeating yourself.', 'Round 3 (2 min): link your best ideas smoothly.', 'Compare the three rounds: length, pace and filler words.'],
      example: [{ label: 'Round 1', text: 'The park is... um... very nice. There are trees.' }, { label: 'Round 3', text: 'What I love about the park is its tall old trees, which keep it cool.' }]
    },
    fivecards: {
      title: 'One story, five cards', part: 2, time: 'about 12 minutes', mic: true,
      what: 'You write one true story. Then you tell it five times, adapting it to a Person, a Place, an Object, an Event and a Skill card.',
      why: 'In the exam you cannot choose the card, but you can choose the story. One well-prepared story can answer many cards if you change the opening and the focus.',
      steps: ['Write one personal story in 5 to 8 sentences.', 'Look at the Person card and answer every bullet point using your story.', 'Repeat for Place, Object, Event and Skill.', 'Feedback checks that every bullet point on every card was answered.'],
      example: [{ label: 'Story', text: 'My uncle taught me to cook plov.' }, { label: 'Person', text: 'I\'d like to talk about my uncle, the most patient man I know.' }, { label: 'Place', text: 'The place I have in mind is my uncle\'s courtyard.' }, { label: 'Object', text: 'I want to describe the huge pot my uncle cooks in.' }, { label: 'Event', text: 'I\'ll never forget the first time I cooked for the whole family.' }, { label: 'Skill', text: 'A skill I\'m proud of is making plov.' }]
    },
    why: {
      title: 'Why ladder', part: 3, time: 'about 5 minutes', mic: true,
      what: 'You answer a Part 3 question. Then you get three "why" follow-ups based on your own answer. At the end you see one joined answer.',
      why: 'Part 3 rewards reasons and consequences. Each "why" pushes you one step deeper than a short answer.',
      steps: ['Answer the first question in about a minute.', 'Click Ask my next why. The follow-up uses what you just said.', 'Answer three times, going deeper each time.', 'Feedback joins your ideas into one stronger answer.'],
      example: [{ label: 'Answer', text: 'Exercise keeps people healthy.' }, { label: 'Why 1', text: 'They have more energy.' }, { label: 'Why 2', text: 'They work better and enjoy family time.' }, { label: 'Joined', text: 'Exercise keeps people healthy, so they have more energy, and that helps them work better and enjoy time with their family.' }]
    },
    sides: {
      title: 'Switch sides', part: 3, time: 'about 4 minutes', mic: true,
      what: 'You argue FOR a statement for 40 seconds, then AGAINST it for 40 seconds, then give your own final opinion.',
      why: 'Part 3 asks for opinions and balance. Practising both sides gives you more ideas and shows the examiner you can think flexibly.',
      steps: ['Read the statement and the hint chips.', '40 seconds FOR, even if you disagree.', '40 seconds AGAINST.', 'Give a final opinion with a reason.'],
      example: [{ label: 'For', text: 'School uniforms put less pressure on poorer students.' }, { label: 'Against', text: 'They limit self-expression.' }, { label: 'Final', text: 'I support them, as long as they are affordable.' }]
    },
    angles: {
      title: 'Five angles', part: 3, time: 'about 6 minutes', mic: true,
      what: 'You look at one topic through five angles: money, health, education, technology and the future. Then you pick one or two and develop them.',
      why: 'When you freeze on a Part 3 question, the five angles give you something to say within seconds.',
      steps: ['Say one quick idea for each angle.', 'Choose the one or two best ideas.', 'Develop them with a reason, an example and a result.', 'Feedback shows how to extend your answer.'],
      example: [{ label: 'Topic', text: 'Big cities' }, { label: 'Money', text: 'Higher salaries but higher rent.' }, { label: 'Health', text: 'Better hospitals but polluted air.' }]
    }
  }
};
