"""Rebuild data/*.json and js/questions.js from src/*.txt.  Run: python3 build.py
Part 1/3: one question per line.  Part 2: title|bullet;bullet;bullet|closing  ('~' = 'and explain ').
'#Name' starts a topic. IDs come from position, so add new lines at the END of a topic."""
import json, collections

def read(path):
    topic = None
    for line in open(path, encoding='utf-8').read().split('\n'):
        if not line: continue
        if line[0] == '#': topic = line[1:]; continue
        yield topic, line

def level(i, n):
    return 'Easy' if i < n*.35 else 'Intermediate' if i < n*.7 else 'Advanced'

banks = {}
for part, files in ((1, ['p1']), (2, ['p2a', 'p2b', 'p2c']), (3, ['p3'])):
    groups = collections.OrderedDict()
    for f in files:
        for t, line in read(f'src/{f}.txt'): groups.setdefault(t, []).append(line)
    items = []
    for gi, (topic, lines) in enumerate(groups.items()):
        for i, line in enumerate(lines):
            q = {'id': f'p{part}-{gi+1:02d}-{i+1:02d}', 'part': part, 'topic': topic, 'level': level(i, len(lines))}
            if part == 2:
                title, bullets, closing = line.split('|')
                q.update(text='Describe ' + title, bullets=bullets.split(';'), closing=closing.replace('~', 'and explain ', 1))
                assert len(q['bullets']) == 3, line
            else:
                q['text'] = line
            items.append(q)
    dup = [t for t, n in collections.Counter(q['text'].lower() for q in items).items() if n > 1]
    assert not dup, dup
    assert len(items) >= 500, (part, len(items))
    print('part', part, len(items), 'questions,', len(groups), 'topics')
    banks[part] = items
    json.dump(items, open(f'data/part{part}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# Seconds per answer for each mood. Short moods are about speed; long ones give time to build an answer.
MOOD_TIME = {'Quick Fire': 10, 'Would You Rather': 15, 'Role Play': 20, 'What If': 25, 'Debate': 30, 'Story Time': 40, 'Deep Thinking': 45}
free = [(t, *l.split('|', 1)) for t, l in read('src/free.txt')]
assert len({x[2].lower() for x in free}) == len(free)
banks[4] = [{'id': f'f-{i+1:03d}', 'part': 4, 'topic': t, 'time': MOOD_TIME[t], 'text': q} for i, (t, s, q) in enumerate(free)]
assert all(t in MOOD_TIME for t, _, _ in free)
json.dump(banks[4], open('data/free.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('free speech', len(free))
open('public/js/questions.js', 'w', encoding='utf-8').write('window.BANK=' + json.dumps(banks, ensure_ascii=False, separators=(',', ':')) + ';\n')

# vocabulary + grammar for the learning pages
vocab=[];top=None;seen=set()
for l in open('src/vocab.txt',encoding='utf-8'):
    l=l.rstrip('\n')
    if not l: continue
    if l[0]=='#': top=l[1:]; continue
    t,m,e=l.split('|'); k=(top,t.lower()); assert k not in seen,k; seen.add(k)
    vocab.append({'topic':top,'term':t,'meaning':m,'example':e})
assert len(vocab)>=500
gram=[]
for l in open('src/grammar.txt',encoding='utf-8'):
    l=l.rstrip('\n')
    if not l: continue
    n,p,e,w=l.split('|'); gram.append({'name':n,'pattern':p,'example':e,'use':w})
open('public/js/vocab.js','w',encoding='utf-8').write('window.VOCAB='+json.dumps(vocab,ensure_ascii=False,separators=(',',':'))+';window.GRAMMAR='+json.dumps(gram,ensure_ascii=False,separators=(',',':'))+';\n')
print('vocab',len(vocab),'grammar',len(gram))
