/* Pronunciation Lab content. Hand-written; nothing here is generated at runtime. */
window.PRON = {
  sentences: [
    // Level 1: short and clear
    [1, 'I usually get up at seven in the morning.'], [1, 'My hometown is a small and quiet place.'], [1, 'I like listening to music on the bus.'],
    [1, 'We have dinner together every evening.'], [1, 'She works in a bank near the station.'], [1, 'The weather was cold, but sunny.'],
    [1, 'He thinks the red bike is cheaper.'], [1, 'I would like a cup of tea, please.'], [1, 'My brother plays football on Saturdays.'],
    [1, 'There is a big park behind my house.'],
    // Level 2: IELTS Part 1 style
    [2, 'I enjoy studying English because it opens a lot of doors for me.'], [2, 'In my free time, I prefer reading novels rather than watching television.'],
    [2, 'The city has changed a great deal over the last ten years.'], [2, 'I would rather cook at home than eat in a restaurant.'],
    [2, 'Public transport is cheap, reliable and quite comfortable where I live.'], [2, 'My grandmother taught me how to bake bread when I was twelve.'],
    [2, 'I think young people spend too much time on their phones.'], [2, 'We usually visit our relatives during the spring festival.'],
    [2, 'It was the most beautiful beach I have ever seen.'], [2, 'I am thinking about taking a course in photography next year.'],
    // Level 3: Part 2 and 3 style
    [3, 'Governments should invest more in public transport to reduce pollution in large cities.'],
    [3, 'Although technology makes communication easier, it can also make people feel isolated.'],
    [3, 'One of the biggest challenges for graduates is finding a job that matches their qualifications.'],
    [3, 'Traditional customs are important because they connect different generations of a family.'],
    [3, 'I strongly believe that learning a foreign language improves both memory and creativity.'],
    [3, 'The popularity of online shopping has completely transformed the way people spend their money.'],
    [3, 'Without a doubt, the environment is the most serious issue facing our generation.'],
    [3, 'Parents should encourage their children to be independent, rather than solving every problem for them.'],
    [3, 'A particularly memorable experience was travelling through the mountains with my cousins.'],
    [3, 'In my opinion, the advantages of working from home outweigh the disadvantages.']
  ],

  // [word A, word B, contrast]
  pairs: [
    ['ship', 'sheep', 'short i / long ee'], ['bit', 'beat', 'short i / long ee'], ['sit', 'seat', 'short i / long ee'], ['live', 'leave', 'short i / long ee'],
    ['full', 'fool', 'short u / long oo'], ['pull', 'pool', 'short u / long oo'], ['think', 'sink', 'th / s'], ['thank', 'tank', 'th / t'],
    ['three', 'free', 'th / f'], ['bath', 'bat', 'th / t'], ['vest', 'west', 'v / w'], ['vine', 'wine', 'v / w'], ['very', 'wary', 'v / w'],
    ['light', 'right', 'l / r'], ['lock', 'rock', 'l / r'], ['collect', 'correct', 'l / r'], ['glass', 'grass', 'l / r'],
    ['chair', 'share', 'ch / sh'], ['cheap', 'sheep', 'ch / sh'], ['watch', 'wash', 'ch / sh'], ['bad', 'bed', 'a / e'], ['man', 'men', 'a / e'],
    ['cat', 'cut', 'a / u'], ['hat', 'hut', 'a / u'], ['walk', 'work', 'aw / er'], ['caught', 'coat', 'aw / oh'], ['law', 'low', 'aw / oh'],
    ['sing', 'sin', 'ng / n'], ['bag', 'back', 'g / k'], ['pack', 'back', 'p / b'], ['tie', 'die', 't / d'], ['ice', 'eyes', 's / z']
  ],

  twisters: [
    [1, 'She sells seashells by the seashore.'], [1, 'Red lorry, yellow lorry.'], [1, 'Six slippery snails slid slowly seaward.'],
    [1, 'Fresh fried fish, fish fresh fried.'], [1, 'Big black bugs bleed black blood.'], [1, 'Three free throws.'],
    [2, 'How much wood would a woodchuck chuck if a woodchuck could chuck wood?'], [2, 'Peter Piper picked a peck of pickled peppers.'],
    [2, 'Betty bought some butter, but the butter was bitter.'], [2, 'I thought a thought, but the thought I thought was not the thought I thought I thought.'],
    [2, 'Which witch switched the Swiss wristwatches?'], [2, 'The thirty-three thieves thought that they thrilled the throne throughout Thursday.'],
    [2, 'Unique New York, unique New York, you know you need unique New York.'], [2, 'A proper copper coffee pot.'],
    [3, 'Irish wristwatch, Swiss wristwatch.'], [3, 'The sixth sick sheikh\'s sixth sheep\'s sick.'], [3, 'Pad kid poured curd pulled cod.'],
    [3, 'Rural ruler, regular roller, real rural rollers.'], [3, 'Specific Pacific, specific Pacific.'], [3, 'Truly rural, truly rural, truly rural.']
  ],

  // [word, syllables, index of the stressed syllable, hint] or with a prompt for noun/verb pairs
  stress: [
    ['photograph', ['pho', 'to', 'graph'], 0], ['photography', ['pho', 'tog', 'ra', 'phy'], 1], ['photographer', ['pho', 'tog', 'ra', 'pher'], 1],
    ['economy', ['e', 'con', 'o', 'my'], 1], ['economic', ['e', 'co', 'nom', 'ic'], 2], ['important', ['im', 'por', 'tant'], 1],
    ['develop', ['de', 'vel', 'op'], 1], ['environment', ['en', 'vi', 'ron', 'ment'], 1], ['comfortable', ['com', 'fort', 'a', 'ble'], 0],
    ['vegetable', ['veg', 'e', 'ta', 'ble'], 0], ['interesting', ['in', 'ter', 'est', 'ing'], 0], ['necessary', ['nec', 'es', 'sar', 'y'], 0],
    ['technology', ['tech', 'nol', 'o', 'gy'], 1], ['education', ['ed', 'u', 'ca', 'tion'], 2], ['community', ['com', 'mu', 'ni', 'ty'], 1],
    ['advertisement', ['ad', 'ver', 'tise', 'ment'], 1], ['decision', ['de', 'ci', 'sion'], 1], ['popular', ['pop', 'u', 'lar'], 0],
    ['particular', ['par', 'tic', 'u', 'lar'], 1], ['experience', ['ex', 'pe', 'ri', 'ence'], 1], ['delicious', ['de', 'li', 'cious'], 1],
    ['communicate', ['com', 'mu', 'ni', 'cate'], 1], ['opportunity', ['op', 'por', 'tu', 'ni', 'ty'], 2], ['university', ['u', 'ni', 'ver', 'si', 'ty'], 2],
    ['pronunciation', ['pro', 'nun', 'ci', 'a', 'tion'], 1], ['atmosphere', ['at', 'mos', 'phere'], 0], ['responsible', ['re', 'spon', 'si', 'ble'], 1],
    ['record', ['re', 'cord'], 0, 'I bought a new record.', 'noun'], ['record', ['re', 'cord'], 1, 'I want to record my answer.', 'verb'],
    ['present', ['pre', 'sent'], 0, 'She gave me a birthday present.', 'noun'], ['present', ['pre', 'sent'], 1, 'Please present your ideas to the class.', 'verb'],
    ['increase', ['in', 'crease'], 0, 'There was a big increase in prices.', 'noun'], ['increase', ['in', 'crease'], 1, 'Prices will increase next year.', 'verb'],
    ['import', ['im', 'port'], 0, 'Oil is a major import.', 'noun'], ['import', ['im', 'port'], 1, 'We import most of our food.', 'verb']
  ],

  // title, tip, practice words, practice sentence
  sounds: [
    ['"th" as in think', 'Put the tip of your tongue lightly between your teeth and blow air out. No voice for "think", voice on for "this".', ['think', 'three', 'thirty', 'method', 'both', 'this', 'that', 'weather', 'together', 'although'], 'I think the weather is better this Thursday.'],
    ['"r" and "l"', 'For "r" the tongue curls back and never touches the roof of your mouth. For "l" the tongue tip touches just behind your top teeth.', ['right', 'light', 'road', 'load', 'really', 'rarely', 'glass', 'grass', 'correct', 'collect'], 'The red light was really bright on the long road.'],
    ['"v" and "w"', 'For "v" your top teeth touch your bottom lip. For "w" your lips make a small round shape and your teeth stay away.', ['very', 'wary', 'vine', 'wine', 'visit', 'water', 'voice', 'welcome', 'village', 'weekend'], 'We visited the village every weekend in winter.'],
    ['"sh" and "ch"', '"sh" is a long, smooth hiss with rounded lips. "ch" starts with a tiny stop, like "t" + "sh".', ['ship', 'chip', 'share', 'chair', 'wash', 'watch', 'cheap', 'sheep', 'machine', 'children'], 'The children shared a cheap chocolate in the kitchen.'],
    ['Short "i" and long "ee"', 'Short "i" (sit) is relaxed and quick. Long "ee" (seat) is longer and the lips spread into a smile.', ['sit', 'seat', 'live', 'leave', 'bit', 'beat', 'ship', 'sheep', 'fill', 'feel'], 'Please leave the green seat, it is a bit big.'],
    ['Endings: -ed', '"-ed" says /t/ after unvoiced sounds (worked), /d/ after voiced sounds (played), and a full extra syllable /ɪd/ after t or d (wanted).', ['worked', 'stopped', 'played', 'cleaned', 'wanted', 'needed', 'decided', 'visited', 'watched', 'travelled'], 'I wanted to visit the town, so I decided to travel and stayed for a week.'],
    ['Endings: -s', '"-s" says /s/ after unvoiced sounds (books), /z/ after voiced sounds (dogs), and an extra syllable /ɪz/ after s, z, sh, ch (buses).', ['books', 'cats', 'dogs', 'friends', 'buses', 'watches', 'places', 'classes', 'wishes', 'changes'], 'My friends watch buses pass, and their dogs chase cats.'],
    ['The schwa /ə/', 'The most common English sound is a weak, lazy "uh" in unstressed syllables: ban-A-na, a-BOUT, teach-ER. Do not say every vowel in full.', ['about', 'banana', 'teacher', 'family', 'problem', 'support', 'another', 'different', 'police', 'tomorrow'], 'A different teacher explained the problem about the family.']
  ],

  // Content words carry the beat, so they are the "stressed" words.
  rhythm: [
    ['I really enjoy cooking for my family.', ['enjoy', 'cooking', 'family']], ['She wants to study medicine in London.', ['wants', 'study', 'medicine', 'London']],
    ['We could take the train to the coast.', ['take', 'train', 'coast']], ['He never listens to his teacher.', ['never', 'listens', 'teacher']],
    ['My parents moved to a bigger house.', ['parents', 'moved', 'bigger', 'house']], ['They have been waiting for an hour.', ['waiting', 'hour']],
    ['It was a long and tiring journey.', ['long', 'tiring', 'journey']], ['I would like to visit Japan next summer.', ['visit', 'Japan', 'next', 'summer']],
    ['The shops open at nine on Sundays.', ['shops', 'open', 'nine', 'Sundays']], ['Can you tell me the way to the library?', ['tell', 'way', 'library']],
    ['Most people prefer to travel in groups.', ['people', 'prefer', 'travel', 'groups']], ['She has lived in Canada for years.', ['lived', 'Canada', 'years']]
  ],

  // [phrase, how it sounds, rule]
  linking: [
    ['pick it up', 'pi-ki-tup', 'A final consonant slides onto the next vowel.'], ['turn it off', 'tur-ni-toff', 'A final consonant slides onto the next vowel.'],
    ['look at it', 'loo-ka-tit', 'Consonants join the vowel that follows.'], ['an hour ago', 'a-nour-a-go', 'Join the "n" to "hour", and "r" to "ago".'],
    ['not at all', 'no-ta-tall', 'Join each final "t" to the next vowel.'], ['ask her', 'as-ker', 'The "h" in "her" is often very weak.'],
    ['next day', 'nex-day', 'The middle "t" nearly disappears between consonants.'], ['good morning', 'goo-morning', 'The final "d" is soft before another consonant.'],
    ['want to', 'wanna', 'Informal speech: "want to" becomes "wanna".'], ['going to', 'gonna', 'Informal speech: "going to" becomes "gonna".'],
    ['a lot of', 'a-lo-tuv', 'Native speakers say this as one flowing chunk.'], ['what time is it', 'wha-time-is-it', 'The "t" in "what" is quickly dropped or merged.']
  ],

  chips: ['How do I say the "th" sound?', 'Why do I say "ship" instead of "sheep"?', 'How can I stop sounding robotic?', 'What is word stress?', 'How do I practise "r" and "l"?', 'How do I sound more natural in Part 2?']
};
