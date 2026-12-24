import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const LESSONS_DIR = path.join(ROOT, 'public', 'data', 'lessons');
const VOICES_DIR = path.join(ROOT, 'content', 'voices');
const OUT_DIR = path.join(ROOT, 'public', 'audio', 'dialogues');
const BASE_URL = 'http://127.0.0.1:3900';

fs.mkdirSync(VOICES_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const limitArg = process.argv.indexOf('--limit');
const LIMIT = limitArg >= 0 ? Number(process.argv[limitArg + 1]) : 999;

const FEMALE_SPEAKERS = /^(yuki|hana|mika|vendedora|recepcionista|bibliotec[aá]ria|anfitri[aã]|recep[cç][aã]o)$/i;

const YUKI_REF_TEXT = 'こんにちは。わたしはゆきです。きょうもいっしょににほんごをべんきょうしましょう。';
const KENJI_REF_TEXT = 'こんにちは。けんじです。にほんごのかいわをたのしくれんしゅうしましょう。';

function cleanJpText(raw) {
  return raw
    .replace(/\([^)]*\)/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/「|」/g, '')
    .replace(/\s+/g, '')
    .trim();
}

async function generateWav({ text, instruct, seed, refAudioPath, refText }) {
  const fd = new FormData();
  fd.append('text', text);
  fd.append('language', 'Japanese');
  fd.append('trim_engine_silence', 'true');
  fd.append('denoise', 'true');
  if (refAudioPath && refText) {
    const buf = fs.readFileSync(refAudioPath);
    fd.append('ref_audio', new Blob([buf], { type: 'audio/wav' }), path.basename(refAudioPath));
    fd.append('ref_text', refText);
  } else if (instruct) {
    fd.append('instruct', instruct);
  }
  if (seed) fd.append('seed', String(seed));

  const res = await fetch(`${BASE_URL}/generate`, { method: 'POST', body: fd });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  const arrBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrBuf);
  if (buf.length < 1000 || buf.subarray(0, 4).toString('ascii') !== 'RIFF') {
    throw new Error(`Invalid WAV response (${buf.length} bytes): ${buf.subarray(0, 80).toString('utf8')}`);
  }
  return buf;
}

function encodeMp3(wavBuf, outMp3Path) {
  const tmpWav = outMp3Path.replace(/\.mp3$/, '.tmp.wav');
  fs.writeFileSync(tmpWav, wavBuf);
  try {
    execFileSync(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-i', tmpWav, '-ac', '1', '-ar', '24000', '-b:a', '48k', outMp3Path],
      { stdio: 'pipe' }
    );
  } finally {
    if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
  }
}

async function ensureReferenceVoices() {
  const yukiPath = path.join(VOICES_DIR, 'yuki_ref.wav');
  const kenjiPath = path.join(VOICES_DIR, 'kenji_ref.wav');

  if (!fs.existsSync(yukiPath) || fs.statSync(yukiPath).size < 10000) {
    console.log('Gerando voz de referência feminina (Yuki)...');
    const wav = await generateWav({
      text: YUKI_REF_TEXT,
      instruct: 'female, young adult, warm, clear, polite standard Tokyo Japanese',
      seed: 1042,
    });
    fs.writeFileSync(yukiPath, wav);
    console.log(`Yuki ref salva (${wav.length} bytes).`);
  }

  if (!fs.existsSync(kenjiPath) || fs.statSync(kenjiPath).size < 10000) {
    console.log('Gerando voz de referência masculina (Kenji)...');
    const wav = await generateWav({
      text: KENJI_REF_TEXT,
      instruct: 'male, young adult, calm, clear, natural standard Tokyo Japanese',
      seed: 2084,
    });
    fs.writeFileSync(kenjiPath, wav);
    console.log(`Kenji ref salva (${wav.length} bytes).`);
  }

  return { yukiPath, kenjiPath };
}

async function main() {
  const health = await (await fetch(`${BASE_URL}/health`)).json();
  console.log('VoiceStudio conectado:', JSON.stringify(health));

  const { yukiPath, kenjiPath } = await ensureReferenceVoices();

  const files = fs
    .readdirSync(LESSONS_DIR)
    .filter((f) => /^aula-\d+\.json$/.test(f))
    .sort()
    .slice(0, LIMIT);

  let generated = 0;
  let skipped = 0;
  let failed = 0;
  const tStart = Date.now();

  for (const file of files) {
    const lesson = JSON.parse(fs.readFileSync(path.join(LESSONS_DIR, file), 'utf8'));
    const dialogueStep = lesson.steps.find((s) => s.kind === 'dialogo' && s.dialogue?.lines?.length);
    if (!dialogueStep) continue;

    const num = String(lesson.id).padStart(2, '0');
    const lines = dialogueStep.dialogue.lines;

    // Assign consistent gender voice per distinct speaker in this dialogue
    const speakerVoiceMap = new Map();
    const uniqueSpeakers = [...new Set(lines.map((l) => l.speaker))];
    if (uniqueSpeakers.length >= 2) {
      const s0Female = FEMALE_SPEAKERS.test(uniqueSpeakers[0]);
      const s1Female = FEMALE_SPEAKERS.test(uniqueSpeakers[1]);
      if (s0Female && !s1Female) {
        speakerVoiceMap.set(uniqueSpeakers[0], 'yuki');
        speakerVoiceMap.set(uniqueSpeakers[1], 'kenji');
      } else if (!s0Female && s1Female) {
        speakerVoiceMap.set(uniqueSpeakers[0], 'kenji');
        speakerVoiceMap.set(uniqueSpeakers[1], 'yuki');
      } else {
        // Alternate to ensure two distinct voices
        speakerVoiceMap.set(uniqueSpeakers[0], lesson.id % 2 === 0 ? 'yuki' : 'kenji');
        speakerVoiceMap.set(uniqueSpeakers[1], lesson.id % 2 === 0 ? 'kenji' : 'yuki');
      }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const outPath = path.join(OUT_DIR, `aula-${num}-line-${i}.mp3`);
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1500) {
        skipped++;
        continue;
      }

      const voiceKey =
        speakerVoiceMap.get(line.speaker) || (i % 2 === 0 ? 'yuki' : 'kenji');
      const refAudioPath = voiceKey === 'yuki' ? yukiPath : kenjiPath;
      const refText = voiceKey === 'yuki' ? YUKI_REF_TEXT : KENJI_REF_TEXT;
      const jpText = cleanJpText(line.jp);

      try {
        const wav = await generateWav({
          text: jpText,
          refAudioPath,
          refText,
          seed: lesson.id * 100 + i * 13 + (voiceKey === 'yuki' ? 1 : 2),
        });
        encodeMp3(wav, outPath);
        generated++;
      } catch (err) {
        failed++;
        console.error(`[Aula ${num} L${i}] ERRO:`, err.message);
      }
    }

    if (lesson.id % 10 === 0 || LIMIT <= 5) {
      const elapsedSec = Math.round((Date.now() - tStart) / 1000);
      console.log(`Progresso: até Aula ${num} | geradas=${generated}, puladas=${skipped}, falhas=${failed} (${elapsedSec}s)`);
    }
  }

  const totalSec = Math.round((Date.now() - tStart) / 1000);
  console.log(`CONCLUÍDO em ${totalSec}s: geradas=${generated}, puladas=${skipped}, falhas=${failed}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
