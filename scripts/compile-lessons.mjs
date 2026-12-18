import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, 'content', 'drive-manifest.json');
const AUTHORED_MANIFEST_PATH = path.join(ROOT, 'content', 'authored-manifest.json');
const RAW_DIR = path.join(ROOT, 'content', 'raw');
const AUTHORED_DIR = path.join(ROOT, 'content', 'authored');
const ENRICHMENTS_DIR = path.join(ROOT, 'content', 'enrichments');
const OUT_DATA_DIR = path.join(ROOT, 'public', 'data');
const OUT_LESSONS_DIR = path.join(OUT_DATA_DIR, 'lessons');

fs.mkdirSync(OUT_LESSONS_DIR, { recursive: true });

// Load curated everyday examples & dialogues for all 80 lessons
const enrichmentsByLesson = {};
if (fs.existsSync(ENRICHMENTS_DIR)) {
  for (const file of fs.readdirSync(ENRICHMENTS_DIR).filter((f) => f.endsWith('.json'))) {
    const parsed = JSON.parse(fs.readFileSync(path.join(ENRICHMENTS_DIR, file), 'utf8'));
    Object.assign(enrichmentsByLesson, parsed);
  }
}

const driveManifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')).map((l) => ({
  ...l,
  sourceDir: RAW_DIR,
}));
const authoredManifest = fs.existsSync(AUTHORED_MANIFEST_PATH)
  ? JSON.parse(fs.readFileSync(AUTHORED_MANIFEST_PATH, 'utf8')).map((l) => ({
      ...l,
      sourceDir: AUTHORED_DIR,
    }))
  : [];
const manifest = [...driveManifest, ...authoredManifest].sort((a, b) => a.id - b.id);

const MODULE_META = {
  1: { title: 'Sistemas de Escrita e Fonética', jlpt: 'N5' },
  2: { title: 'Primeiros Passos e Etiqueta de Viagem', jlpt: 'N5' },
  3: { title: 'Estrutura Gramatical Básica', jlpt: 'N5' },
  4: { title: 'Vocabulário do Dia a Dia e Números', jlpt: 'N5' },
  5: { title: 'Verbos e Ações Cotidianas', jlpt: 'N5' },
  6: { title: 'Adjetivos, Desejos e Expressões', jlpt: 'N5' },
  7: { title: 'Kanjis do N5 e Consolidação', jlpt: 'N5' },
  8: { title: 'Formas Verbais Avançadas (N4)', jlpt: 'N4' },
  9: { title: 'Kanjis do N4 e Imersão Cultural', jlpt: 'N4' },
  10: { title: 'Intermediário e Conversação Fluida (N3)', jlpt: 'N3' },
  11: { title: 'Keigo e Japonês Profissional (N2)', jlpt: 'N2' },
  12: { title: 'Nuances, Provérbios e Fluência Total (N1)', jlpt: 'N1' },
};

const HAS_JP_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;

function unescapeGdocs(str) {
  return str
    .replace(/\\([.\-=*#[\]()_`!+>|~])/g, '$1')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+$/g, '');
}

function stripMarkdownInline(str) {
  return unescapeGdocs(str)
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingDecor(str) {
  return stripMarkdownInline(str)
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/gu, '')
    .replace(/^\d+\.\s*/, '')
    .trim();
}

function isJapaneseRich(str) {
  return HAS_JP_RE.test(str);
}

function splitMarkdownTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => stripMarkdownInline(c.trim()));
}

function isSeparatorRow(line) {
  return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(line.trim());
}

function parseBlocksFromLines(lines) {
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    // Strip leading blockquote marker from Google Docs exports
    const rawLine = unescapeGdocs(lines[i]).replace(/^\s*>\s?/, '');
    const trimmed = rawLine.trim();

    if (!trimmed || /^---+$/.test(trimmed) || /^##\s*---+$/.test(trimmed)) {
      i++;
      continue;
    }

    // Subheading (## or ###)
    const subMatch = trimmed.match(/^#{2,4}\s+(.+)$/);
    if (subMatch) {
      blocks.push({
        type: 'subheading',
        text: stripLeadingDecor(subMatch[1]),
      });
      i++;
      continue;
    }

    // Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && isSeparatorRow(lines[i + 1])) {
      const headers = splitMarkdownTableRow(trimmed);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const row = splitMarkdownTableRow(lines[i]);
        if (row.some((cell) => cell.length > 0)) {
          rows.push(row);
        }
        i++;
      }
      if (headers.length && rows.length) {
        blocks.push({ type: 'table', headers, rows });
      }
      continue;
    }

    // Bullet or numbered list
    if (/^([*\-]|\d+\.)\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length) {
        const l = unescapeGdocs(lines[i]).replace(/^\s*>\s?/, '').trim();
        if (!l) {
          i++;
          break;
        }
        const m = l.match(/^(?:[*\-]|\d+\.)\s+(.+)$/);
        if (m) {
          items.push(stripMarkdownInline(m[1]));
          i++;
        } else if (items.length > 0 && /^(\s{2,})/.test(lines[i])) {
          items[items.length - 1] += ' ' + stripMarkdownInline(l);
          i++;
        } else {
          break;
        }
      }
      if (items.length) {
        blocks.push({ type: 'list', items });
      }
      continue;
    }

    // Paragraph (gather contiguous non-special lines)
    const pLines = [];
    while (i < lines.length) {
      const l = unescapeGdocs(lines[i]).replace(/^\s*>\s?/, '').trim();
      if (!l || l.startsWith('#') || l.startsWith('|') || /^---+$/.test(l) || /^([*\-]|\d+\.)\s+/.test(l)) {
        break;
      }
      pLines.push(stripMarkdownInline(l));
      i++;
    }
    if (pLines.length) {
      blocks.push({ type: 'paragraph', text: pLines.join(' ') });
    }
  }

  return blocks;
}

function parseVocabFromBullet(item) {
  // Patterns:
  // "あい (ai) = Amor"
  // "おはよう ございます (Ohayou gozaimasu) = Bom dia"
  // "待つ (matsu ➔ 待って matte) = esperar"
  // "これ を ください (kore o kudasai - 'isto, por favor')"
  const mEq = item.match(/^(.+?)\s*\(([^)]+)\)\s*(?:=|—|–|:)\s*(.+)$/);
  if (mEq && isJapaneseRich(mEq[1])) {
    const jp = mEq[1].replace(/^[*\-\s]+/, '').trim();
    const romaji = mEq[2].trim();
    const pt = mEq[3].trim();
    if (jp.length <= 36 && pt.length >= 2 && pt.length <= 120 && !/^_+$/.test(pt)) {
      return { jp, romaji, pt };
    }
  }

  const mDash = item.match(/^(.+?)\s*\(([^)]+?)\s*(?:-|—|–|=)\s*([^)]+)\)\s*$/);
  if (mDash && isJapaneseRich(mDash[1])) {
    const jp = mDash[1].trim();
    const romaji = mDash[2].trim();
    const pt = mDash[3].trim();
    if (jp.length <= 36 && pt.length >= 2 && pt.length <= 100) {
      return { jp, romaji, pt };
    }
  }

  const mSimple = item.match(/^(.+?)\s*=\s*(.+)$/);
  if (mSimple && isJapaneseRich(mSimple[1]) && !mSimple[1].includes('➔')) {
    const rawLeft = mSimple[1].trim();
    const pt = mSimple[2].trim();
    const paren = rawLeft.match(/^(.+?)\s*\(([^)]+)\)$/);
    const jp = (paren ? paren[1] : rawLeft).trim();
    const romaji = paren ? paren[2].trim() : undefined;
    if (jp.length <= 32 && pt.length >= 2 && pt.length <= 90 && !/^_+$/.test(pt)) {
      return { jp, romaji, pt };
    }
  }

  return null;
}

function parseVocabFromTable(block) {
  const items = [];
  if (!block.headers || !block.rows) return items;
  const hLower = block.headers.map((h) => h.toLowerCase());

  const jpIdx = hLower.findIndex((h) =>
    /caractere|hiragana|katakana|kanji|kana|express[aã]o|exemplo|forma|japon[eê]s|palavra|frase|n[uú]mero/.test(h)
  );
  const romajiIdx = hLower.findIndex((h) => /romaji|leitura|pron[uú]ncia/.test(h));
  const ptIdx = hLower.findIndex((h) => /tradu[cç][aã]o|significado|uso|portugu[eê]s|valor|conceito/.test(h));
  const tipIdx = hLower.findIndex((h) => /dica|nota|tra[cç]ado|polidez|explica/.test(h));

  const effectiveJpIdx = jpIdx >= 0 ? jpIdx : 0;

  for (const row of block.rows) {
    const jpCell = (row[effectiveJpIdx] || '').trim();
    if (!jpCell || !isJapaneseRich(jpCell) || jpCell.length > 44) continue;

    // Extract clean JP token if cell has "たべます (tabemasu)"
    const paren = jpCell.match(/^(.+?)\s*\(([^)]+)\)$/);
    const jp = (paren ? paren[1] : jpCell).trim();
    let romaji = romajiIdx >= 0 && romajiIdx !== effectiveJpIdx ? (row[romajiIdx] || '').trim() : undefined;
    if (!romaji && paren) romaji = paren[2].trim();

    let pt = '';
    if (ptIdx >= 0 && ptIdx !== effectiveJpIdx) {
      pt = (row[ptIdx] || '').trim();
    } else if (romajiIdx >= 0 && romajiIdx !== effectiveJpIdx && romaji) {
      // Fallback: e.g. Hiragana vowel table has Caractere | Romaji | Pronúncia aproximada
      pt = romaji;
      romaji = (row[romajiIdx] || '').trim();
      if (block.headers[romajiIdx] && /romaji/i.test(block.headers[romajiIdx])) {
        const nextCell = row[romajiIdx + 1] || '';
        pt = nextCell ? nextCell.replace(/^Como o\s*/i, '').trim() : romaji;
      }
    } else {
      const other = row.find((c, idx) => idx !== effectiveJpIdx && c.trim().length > 0 && !isJapaneseRich(c));
      pt = other ? other.trim() : '';
    }

    const note = tipIdx >= 0 && tipIdx !== ptIdx && tipIdx !== romajiIdx ? (row[tipIdx] || '').trim() : undefined;
    if (jp && pt && pt.length <= 160) {
      items.push({ jp, romaji: romaji || undefined, pt, note: note || undefined });
    }
  }
  return items;
}

function deterministicShuffle(arr, seed) {
  const out = [...arr];
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function shortText(str, max = 92) {
  const clean = str.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).trimEnd() + '…';
}

function buildQuizzes(lessonId, vocab, fallbackPool, enrichment) {
  const quizzes = [];
  const uniqueVocab = [];
  const seenJp = new Set();

  for (const v of vocab) {
    const k = v.jp.trim();
    if (!k || seenJp.has(k)) continue;
    if (/^[a-zA-Z0-9\s]+$/.test(k)) continue;
    seenJp.add(k);
    uniqueVocab.push(v);
  }

  const distractorsPool = uniqueVocab.length >= 4 ? uniqueVocab : [...uniqueVocab, ...fallbackPool];

  const makeQuestion = (target, mode, idx) => {
    const candidateOthers = distractorsPool.filter(
      (x) =>
        x.jp !== target.jp &&
        x.pt.toLowerCase() !== target.pt.toLowerCase() &&
        (!target.romaji || x.romaji !== target.romaji)
    );
    const picked = deterministicShuffle(candidateOthers, lessonId * 97 + idx * 31).slice(0, 3);
    if (picked.length < 3) return null;

    if (mode === 'jp-to-pt') {
      const optionsRaw = [shortText(target.pt, 80), ...picked.map((p) => shortText(p.pt, 80))];
      const uniqueOpts = new Set(optionsRaw.map((o) => o.toLowerCase()));
      if (uniqueOpts.size < 4) return null;
      const shuffled = deterministicShuffle(
        optionsRaw.map((text, i) => ({ text, correct: i === 0 })),
        lessonId * 131 + idx * 17
      );
      const correctIndex = shuffled.findIndex((o) => o.correct);
      return {
        id: `l${lessonId}-q${idx}`,
        mode: 'choice',
        question: 'Qual é o significado ou leitura mais adequada para:',
        promptJp: target.jp,
        promptRomaji: target.romaji,
        options: shuffled.map((o) => o.text),
        correctIndex,
        feedbackCorrect: `Correto! ${target.jp}${target.romaji ? ` (${target.romaji})` : ''} corresponde a "${shortText(target.pt, 100)}".`,
        feedbackWrong: `Quase! ${target.jp}${target.romaji ? ` (${target.romaji})` : ''} significa "${shortText(target.pt, 100)}". Releia o quadro da aula para fixar o contraste.`,
      };
    }

    if (mode === 'pt-to-jp') {
      const optionsRaw = [target.jp, ...picked.map((p) => p.jp)];
      const uniqueOpts = new Set(optionsRaw);
      if (uniqueOpts.size < 4) return null;
      const shuffled = deterministicShuffle(
        optionsRaw.map((text, i) => ({ text, correct: i === 0 })),
        lessonId * 149 + idx * 23
      );
      const correctIndex = shuffled.findIndex((o) => o.correct);
      return {
        id: `l${lessonId}-q${idx}`,
        mode: 'choice',
        question: `Como se escreve em japonês: "${shortText(target.pt, 80)}"?`,
        options: shuffled.map((o) => o.text),
        correctIndex,
        feedbackCorrect: `Excelente! "${shortText(target.pt, 80)}" se escreve ${target.jp}${target.romaji ? ` (${target.romaji})` : ''}.`,
        feedbackWrong: `Não exatamente. A forma correta para "${shortText(target.pt, 80)}" é ${target.jp}${target.romaji ? ` (${target.romaji})` : ''}.`,
      };
    }

    if (mode === 'listening') {
      const optionsRaw = [shortText(target.pt, 80), ...picked.map((p) => shortText(p.pt, 80))];
      const uniqueOpts = new Set(optionsRaw.map((o) => o.toLowerCase()));
      if (uniqueOpts.size < 4) return null;
      const shuffled = deterministicShuffle(
        optionsRaw.map((text, i) => ({ text, correct: i === 0 })),
        lessonId * 191 + idx * 37
      );
      const correctIndex = shuffled.findIndex((o) => o.correct);
      return {
        id: `l${lessonId}-q${idx}`,
        mode: 'listening',
        question: 'Escuta ativa: ouça o áudio em japonês e selecione o significado correto:',
        promptJp: target.jp,
        promptRomaji: target.romaji,
        options: shuffled.map((o) => o.text),
        correctIndex,
        feedbackCorrect: `Ouvido afiado! Você ouviu ${target.jp}${target.romaji ? ` (${target.romaji})` : ''}, que significa "${shortText(target.pt, 100)}".`,
        feedbackWrong: `Ouça novamente para fixar o som: era ${target.jp}${target.romaji ? ` (${target.romaji})` : ''} — "${shortText(target.pt, 100)}".`,
      };
    }

    return null;
  };

  const targets = deterministicShuffle(uniqueVocab, lessonId * 41);

  // 1. Multiple choice JP -> PT
  for (let i = 0; i < targets.length && quizzes.length < 1; i++) {
    const q = makeQuestion(targets[i], 'jp-to-pt', quizzes.length + 1);
    if (q) quizzes.push(q);
  }

  // 2. Multiple choice PT -> JP
  for (let i = 1; i < targets.length && quizzes.length < 2; i++) {
    const q = makeQuestion(targets[i], 'pt-to-jp', quizzes.length + 1);
    if (q) quizzes.push(q);
  }

  // 3. Active Listening quiz (prefer everyday example or vocab item)
  const listeningTarget =
    enrichment?.examples?.[0]
      ? {
          jp: enrichment.examples[0].jp,
          romaji: enrichment.examples[0].romaji,
          pt: enrichment.examples[0].pt,
        }
      : targets[2] || targets[0];
  if (listeningTarget) {
    const q = makeQuestion(listeningTarget, 'listening', quizzes.length + 1);
    if (q) quizzes.push(q);
  }

  // 4. Sentence Builder quiz from everyday examples with tokens
  const builderCandidate = enrichment?.examples?.find(
    (ex) => Array.isArray(ex.tokens) && ex.tokens.length >= 3 && ex.tokens.length <= 9
  );
  if (builderCandidate) {
    const tokens = builderCandidate.tokens;
    let shuffled = deterministicShuffle(tokens, lessonId * 211 + 7);
    if (shuffled.join('|') === tokens.join('|') && tokens.length > 1) {
      shuffled = [...tokens.slice(1), tokens[0]];
    }
    quizzes.push({
      id: `l${lessonId}-q${quizzes.length + 1}`,
      mode: 'builder',
      question: 'Monte a frase em japonês na ordem correta:',
      promptPt: builderCandidate.pt,
      promptJp: builderCandidate.jp,
      promptRomaji: builderCandidate.romaji,
      options: [],
      correctIndex: 0,
      builderTokens: tokens,
      builderShuffled: shuffled,
      feedbackCorrect: `Ordem perfeita! ${builderCandidate.jp} (${builderCandidate.romaji}) — "${builderCandidate.pt}".`,
      feedbackWrong: `Observe a estrutura japonesa (SOV e partículas): ${builderCandidate.jp} (${builderCandidate.romaji}).`,
    });
  }

  // Ensure at least 4 questions total
  for (let i = 0; i < targets.length && quizzes.length < 4; i++) {
    const q = makeQuestion(targets[i], 'jp-to-pt', quizzes.length + 1);
    if (q && !quizzes.some((x) => x.promptJp === q.promptJp)) quizzes.push(q);
  }

  return quizzes;
}

// First pass: parse raw lessons to collect global fallback pool
const parsedRaw = [];
const allVocabPool = [];

for (const entry of manifest) {
  const num = String(entry.id).padStart(2, '0');
  const rawPath = path.join(entry.sourceDir, `aula-${num}.md`);
  if (!fs.existsSync(rawPath)) {
    throw new Error(`Arquivo ausente: ${rawPath}`);
  }
  const md = fs.readFileSync(rawPath, 'utf8');
  const lines = md.split(/\r?\n/);

  let docTitle = entry.title;
  const sections = [];
  let currentSection = null;
  const introLines = [];

  for (const rawLine of lines) {
    const line = unescapeGdocs(rawLine).replace(/^\s*>\s?/, '');
    const t = line.trim();
    if (/^---+$/.test(t) || /^##\s*---+$/.test(t)) continue;

    const h1 = t.match(/^#\s+(.+)$/);
    const boldNumHeading =
      !h1 && t.match(/^\*\*\d+\.\s+[^*]+\*\*$/) && sections.length >= 0 ? t : null;
    const h2NumHeading =
      !h1 && !boldNumHeading && /^##\s+\*?\*?\d+\.\s+/.test(t) && entry.moduleId !== 7
        ? t.replace(/^##\s+/, '')
        : null;

    if (h1 || boldNumHeading || h2NumHeading) {
      const rawHead = h1 ? h1[1] : boldNumHeading || h2NumHeading;
      const heading = stripLeadingDecor(rawHead);
      if (h1 && /^Aula\s+\d+/i.test(heading) && sections.length === 0) {
        docTitle = heading.replace(/^Aula\s+\d+\s*[:\-–]\s*/i, '').trim() || entry.title;
        continue;
      }
      if (currentSection) {
        sections.push(currentSection);
      }
      currentSection = { title: heading, lines: [] };
      continue;
    }

    if (currentSection) {
      currentSection.lines.push(line);
    } else if (t) {
      introLines.push(line);
    }
  }
  if (currentSection) sections.push(currentSection);

  const rawSections = [];
  const vocab = [];
  const seenVocabJp = new Set();

  const pushVocab = (v) => {
    if (!v || !v.jp || !v.pt) return;
    const key = v.jp.trim();
    if (seenVocabJp.has(key)) return;
    seenVocabJp.add(key);
    vocab.push(v);
    allVocabPool.push({ ...v, lessonId: entry.id, moduleId: entry.moduleId });
  };

  for (const sec of sections) {
    const blocks = parseBlocksFromLines(sec.lines);
    if (!blocks.length) continue;
    rawSections.push({ title: sec.title, blocks });

    if (!/desafio|fixa[cç][aã]o|exerc[ií]cio/i.test(sec.title)) {
      for (const b of blocks) {
        if (b.type === 'table') {
          for (const item of parseVocabFromTable(b)) pushVocab(item);
        } else if (b.type === 'list' && b.items) {
          for (const li of b.items) {
            const parsed = parseVocabFromBullet(li);
            if (parsed) pushVocab(parsed);
          }
        }
      }
    }
  }

  const introBlocks = parseBlocksFromLines(introLines).filter((b) => b.type === 'paragraph');
  parsedRaw.push({
    entry,
    docTitle,
    introText: introBlocks.map((b) => b.text).join(' '),
    rawSections,
    vocab,
  });
}

// Second pass: compile lessons into guided steps, index, flashcards, and kanji
const lessonsIndex = [];
const allFlashcards = [];
const kanjiN5Map = new Map();
const kanjiN4Map = new Map();
const modulesMap = new Map();

for (const item of parsedRaw) {
  const { entry, docTitle, introText, rawSections, vocab } = item;
  const modMeta = MODULE_META[entry.moduleId] || { title: entry.moduleTitle, jlpt: 'N5' };
  const num = String(entry.id).padStart(2, '0');
  const slug = `aula-${num}`;

  if (!modulesMap.has(entry.moduleId)) {
    modulesMap.set(entry.moduleId, {
      id: entry.moduleId,
      title: modMeta.title,
      jlpt: modMeta.jlpt,
      lessonIds: [],
    });
  }
  modulesMap.get(entry.moduleId).lessonIds.push(entry.id);

  // Extract single kanji from Module 7 (N5) and Module 9 (N4)
  if (entry.moduleId === 7 || entry.moduleId === 9) {
    const targetMap = entry.moduleId === 7 ? kanjiN5Map : kanjiN4Map;
    const kanjiJlpt = entry.moduleId === 7 ? 'N5' : 'N4';
    for (const sec of rawSections) {
      let currentKj = null;
      for (const b of sec.blocks) {
        if (b.type === 'subheading' && b.text) {
          const m = b.text.match(/^([\u4e00-\u9fff])\s*\(([^)]+)\)/);
          if (m && !targetMap.has(m[1])) {
            currentKj = {
              char: m[1],
              meaning: m[2].trim(),
              readings: '',
              examples: '',
              lessonId: entry.id,
              jlpt: kanjiJlpt,
            };
            targetMap.set(m[1], currentKj);
          } else if (m) {
            currentKj = targetMap.get(m[1]);
          } else {
            currentKj = null;
          }
        } else if (currentKj && b.type === 'list' && b.items) {
          for (const li of b.items) {
            if (/Leitura On'yomi:/i.test(li)) {
              const r = li.replace(/.*Leitura On'yomi:\s*/i, '').trim();
              currentKj.readings = currentKj.readings
                ? `${currentKj.readings} · On: ${r}`
                : `On: ${r}`;
            } else if (/Leitura Kun'yomi:/i.test(li)) {
              const r = li.replace(/.*Leitura Kun'yomi:\s*/i, '').trim();
              currentKj.readings = currentKj.readings
                ? `${currentKj.readings} · Kun: ${r}`
                : `Kun: ${r}`;
            } else if (/Vocabul[aá]rio Pr[aá]tico:/i.test(li)) {
              // ignore header bullet
            } else if (!currentKj.examples && HAS_JP_RE.test(li) && /=/.test(li)) {
              currentKj.examples = li.slice(0, 120);
            }
          }
        } else if (b.type === 'table' && b.rows) {
          for (const row of b.rows) {
            const c0 = (row[0] || '').trim();
            const kanjiMatch = c0.match(/[\u4e00-\u9fff]/);
            const maxLen = entry.moduleId === 9 ? 1 : 4;
            if (kanjiMatch && c0.length <= maxLen && !targetMap.has(kanjiMatch[0])) {
              targetMap.set(kanjiMatch[0], {
                char: kanjiMatch[0],
                meaning: row[1] || '',
                readings: row[2] || '',
                examples: row[3] || row[2] || '',
                lessonId: entry.id,
                jlpt: kanjiJlpt,
              });
            }
          }
        }
      }
    }
  }

  const steps = [];
  const summary =
    introText ||
    (rawSections[0]?.blocks.find((b) => b.type === 'paragraph')?.text ||
      `Domine os conceitos essenciais da Aula ${num} (${modMeta.title}).`);

  // Opening step
  steps.push({
    id: `${slug}-s0`,
    kind: 'abertura',
    title: docTitle || entry.title,
    lead: shortText(summary, 240),
    previewItems: vocab.slice(0, 6),
  });

  // Content steps
  rawSections.forEach((sec, secIdx) => {
    const isCulture = /p[ií]lula cultural|cultura|etiqueta|mentalidade/i.test(sec.title);
    const isDesafio = /desafio|fixa[cç][aã]o|exerc[ií]cio/i.test(sec.title);
    if (isDesafio) return; // Replaced by interactive quizzes

    const hasTable = sec.blocks.some((b) => b.type === 'table');
    const isVocabSection = /vocabul[aá]rio|di[aá]logo|frases reais|palavras/i.test(sec.title);

    if (isCulture) {
      steps.push({
        id: `${slug}-sec-${secIdx}`,
        kind: 'cultura',
        title: sec.title,
        blocks: sec.blocks,
      });
      return;
    }

    if (hasTable) {
      // Split large tables (>8 rows) into digestible steps
      const splitBlocks = [];
      for (const b of sec.blocks) {
        if (b.type === 'table' && b.rows && b.rows.length > 8) {
          for (let r = 0; r < b.rows.length; r += 7) {
            splitBlocks.push({
              ...b,
              rows: b.rows.slice(r, r + 7),
            });
          }
        } else {
          splitBlocks.push(b);
        }
      }
      const tableCount = splitBlocks.filter((b) => b.type === 'table').length;
      if (tableCount > 1) {
        let part = 1;
        for (const sb of splitBlocks) {
          steps.push({
            id: `${slug}-sec-${secIdx}-p${part}`,
            kind: 'tabela',
            title: part === 1 ? sec.title : `${sec.title} (parte ${part})`,
            blocks: [sb],
          });
          part++;
        }
      } else {
        steps.push({
          id: `${slug}-sec-${secIdx}`,
          kind: 'tabela',
          title: sec.title,
          blocks: sec.blocks,
        });
      }
      return;
    }

    if (isVocabSection) {
      const secVocab = [];
      for (const b of sec.blocks) {
        if (b.type === 'list' && b.items) {
          for (const li of b.items) {
            const p = parseVocabFromBullet(li);
            if (p) secVocab.push(p);
          }
        }
      }
      steps.push({
        id: `${slug}-sec-${secIdx}`,
        kind: 'vocabulario',
        title: sec.title,
        blocks: sec.blocks,
        vocabItems: secVocab.length >= 2 ? secVocab : undefined,
      });
      return;
    }

    steps.push({
      id: `${slug}-sec-${secIdx}`,
      kind: 'conceito',
      title: sec.title,
      blocks: sec.blocks,
    });
  });

  // Inject curated Everyday Examples & Real Conversation steps before Culture/Practice
  const enrichment = enrichmentsByLesson[String(entry.id)];
  const cultureIdx = steps.findIndex((s) => s.kind === 'cultura');
  const insertPos = cultureIdx >= 0 ? cultureIdx : steps.length;
  const enrichedSteps = [];

  if (enrichment?.examples?.length) {
    enrichedSteps.push({
      id: `${slug}-exemplos`,
      kind: 'exemplos',
      title: 'Exemplos do dia a dia',
      lead: 'Veja como o conteúdo desta aula aparece em frases naturais. Ouça em velocidade normal e lenta.',
      examples: enrichment.examples,
    });
  }

  if (enrichment?.dialogue?.lines?.length) {
    enrichedSteps.push({
      id: `${slug}-dialogo`,
      kind: 'dialogo',
      title: 'Conversação real',
      lead: enrichment.dialogue.scenario,
      dialogue: enrichment.dialogue,
    });
  }

  if (enrichedSteps.length) {
    steps.splice(insertPos, 0, ...enrichedSteps);
  }

  // Interactive Quiz steps (Choice + Active Listening + Sentence Builder)
  const quizzes = buildQuizzes(entry.id, vocab, allVocabPool, enrichment);
  quizzes.forEach((quiz, qIdx) => {
    steps.push({
      id: `${slug}-quiz-${qIdx}`,
      kind: 'pratica',
      title: `Prática ${qIdx + 1} de ${quizzes.length}`,
      quiz,
    });
  });

  // Summary step
  steps.push({
    id: `${slug}-resumo`,
    kind: 'resumo',
    title: 'Aula concluída',
    lead: `Você percorreu os conceitos da Aula ${num} e adicionou ${vocab.length} ${vocab.length === 1 ? 'expressão' : 'expressões'} ao seu banco de Flashcards.`,
    previewItems: vocab.slice(0, 8),
  });

  const estimatedMinutes = Math.max(5, Math.min(22, Math.round(steps.length * 1.4)));

  const lessonObj = {
    id: entry.id,
    slug,
    moduleId: entry.moduleId,
    moduleTitle: modMeta.title,
    jlpt: modMeta.jlpt,
    title: docTitle || entry.title,
    summary: shortText(summary, 180),
    estimatedMinutes,
    vocab,
    quizCount: quizzes.length,
    steps,
    rawSections,
  };

  fs.writeFileSync(path.join(OUT_LESSONS_DIR, `${slug}.json`), JSON.stringify(lessonObj, null, 2), 'utf8');

  lessonsIndex.push({
    id: lessonObj.id,
    slug: lessonObj.slug,
    moduleId: lessonObj.moduleId,
    moduleTitle: lessonObj.moduleTitle,
    jlpt: lessonObj.jlpt,
    title: lessonObj.title,
    summary: lessonObj.summary,
    estimatedMinutes: lessonObj.estimatedMinutes,
    stepCount: lessonObj.steps.length,
    quizCount: lessonObj.quizCount,
    vocabCount: lessonObj.vocab.length,
  });

  vocab.forEach((v, idx) => {
    allFlashcards.push({
      id: `${slug}-v${idx}`,
      lessonId: entry.id,
      moduleId: entry.moduleId,
      jp: v.jp,
      romaji: v.romaji,
      pt: v.pt,
      note: v.note,
    });
  });
}

const courseIndex = {
  title: 'Koto · Curso de Japonês',
  totalLessons: lessonsIndex.length,
  modules: Array.from(modulesMap.values()).sort((a, b) => a.id - b.id),
  lessons: lessonsIndex.sort((a, b) => a.id - b.id),
};

fs.writeFileSync(path.join(OUT_DATA_DIR, 'course-index.json'), JSON.stringify(courseIndex, null, 2), 'utf8');
fs.writeFileSync(path.join(OUT_DATA_DIR, 'flashcards.json'), JSON.stringify(allFlashcards, null, 2), 'utf8');
fs.writeFileSync(
  path.join(OUT_DATA_DIR, 'kanji-n5.json'),
  JSON.stringify(Array.from(kanjiN5Map.values()), null, 2),
  'utf8'
);
fs.writeFileSync(
  path.join(OUT_DATA_DIR, 'kanji-n4.json'),
  JSON.stringify(Array.from(kanjiN4Map.values()), null, 2),
  'utf8'
);

const minQuizzes = Math.min(...lessonsIndex.map((l) => l.quizCount));
console.log(`Compilação concluída!`);
console.log(`- Aulas: ${lessonsIndex.length} (mín. ${minQuizzes} quizzes por aula)`);
console.log(`- Módulos: ${courseIndex.modules.length}`);
console.log(`- Flashcards extraídos: ${allFlashcards.length}`);
console.log(`- Kanjis N5 extraídos: ${kanjiN5Map.size}`);
console.log(`- Kanjis N4 extraídos: ${kanjiN4Map.size}`);
