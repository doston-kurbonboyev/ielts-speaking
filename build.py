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

free = [(t, *l.split('|', 1)) for t, l in read('src/free.txt')]
assert len({x[2].lower() for x in free}) == len(free)
banks[4] = [{'id': f'f-{i+1:03d}', 'part': 4, 'topic': t, 'time': int(s), 'text': q} for i, (t, s, q) in enumerate(free)]
assert all(q['time'] in (10, 15, 20, 25) for q in banks[4])
json.dump(banks[4], open('data/free.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('free speech', len(free))
open('public/js/questions.js', 'w', encoding='utf-8').write('window.BANK=' + json.dumps(banks, ensure_ascii=False, separators=(',', ':')) + ';\n')

