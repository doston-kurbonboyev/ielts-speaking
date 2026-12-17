/* Records every question with the Kokoro neural voice into public/audio/. Run by .github/workflows/voice.yml */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { KokoroTTS } from 'kokoro-js';

const window = {};
for (const f of ['questions', 'phrases']) new Function('window', fs.readFileSync(`public/js/${f}.js`, 'utf8'))(window);
const voice = process.env.VOICE || 'af_heart', limit = Number(process.env.LIMIT) || Infinity;
const out = 'public/audio', index = `${out}/index.json`;
fs.mkdirSync(out, { recursive: true });
const old = fs.existsSync(index) ? JSON.parse(fs.readFileSync(index)) : {};
if (old.voice && old.voice !== voice) for (const f of fs.readdirSync(out)) fs.rmSync(`${out}/${f}`);

const texts = [...Object.values(window.PHRASES), ...Object.values(window.BANK).flat().map(q => q.text)];
const save = () => fs.writeFileSync(index, JSON.stringify({ voice, clips: fs.readdirSync(out).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)) }));
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
const stopAt = Date.now() + 5 * 3600e3;
let made = 0;
for (const text of texts) {
  const file = `${out}/${window.clipName(text)}.mp3`;
  if (fs.existsSync(file)) continue;
  if (made >= limit || Date.now() > stopAt) break;
  const audio = await tts.generate(text, { voice });
  await audio.save('clip.wav');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', 'clip.wav', '-ac', '1', '-b:a', '48k', file]);
  if (++made % 100 === 0) { save(); console.log(made, 'clips'); }
}
fs.rmSync('clip.wav', { force: true });
save();
console.log('done,', made, 'new clips of', texts.length);
