import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const MASTER_PATH = path.join(ROOT, 'content', 'curso_japones.md');
const RAW_DIR = path.join(ROOT, 'content', 'raw');

fs.mkdirSync(RAW_DIR, { recursive: true });

const masterMd = fs.readFileSync(MASTER_PATH, 'utf8');
const lines = masterMd.split(/\r?\n/);

const lessons = [];
let currentModuleId = 0;
let currentModuleTitle = '';

for (const line of lines) {
  const modMatch = line.match(/^\*\s+\*\*Módulo\s+(\d+)(?:\s*\([^)]*\))?:\*\*\s*\[([^\]]+)\]/);
  if (modMatch) {
    currentModuleId = Number(modMatch[1]);
    currentModuleTitle = modMatch[2]
      .replace(/\\-/g, '-')
      .replace(/^Módulo\s+\d+\s*-\s*/, '')
      .trim();
    continue;
  }

  const lessonMatch = line.match(/^\s+\*\s+\[Aula\s+(\d+)\s*\\?-\s*([^\]]+)\]\(https:\/\/docs\.google\.com\/document\/d\/([^/]+)\/edit\)/);
  if (lessonMatch && currentModuleId > 0) {
    const id = Number(lessonMatch[1]);
    const title = lessonMatch[2].replace(/\\-/g, '-').trim();
    const docId = lessonMatch[3].trim();
    lessons.push({
      id,
      moduleId: currentModuleId,
      moduleTitle: currentModuleTitle,
      title,
      docId,
    });
  }
}

console.log(`Encontradas ${lessons.length} aulas em ${new Set(lessons.map((l) => l.moduleId)).size} módulos.`);
if (lessons.length !== 54) {
  console.error(`ERRO: Esperadas 54 aulas, encontradas ${lessons.length}.`);
  process.exit(1);
}

const manifestPath = path.join(ROOT, 'content', 'drive-manifest.json');
fs.writeFileSync(manifestPath, JSON.stringify(lessons, null, 2), 'utf8');

let exported = 0;
let skipped = 0;
let failed = 0;

for (const lesson of lessons) {
  const num = String(lesson.id).padStart(2, '0');
  const outPath = path.join(RAW_DIR, `aula-${num}.md`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
    skipped++;
    continue;
  }

  try {
    console.log(`[${num}/54] Exportando: ${lesson.title}...`);
    execFileSync('gdrive', ['readonly', 'export', lesson.docId, outPath, '--format', 'md'], {
      stdio: 'pipe',
      timeout: 60000,
    });
    const size = fs.statSync(outPath).size;
    if (size < 100) {
      throw new Error(`Arquivo muito pequeno (${size} bytes)`);
    }
    exported++;
  } catch (err) {
    failed++;
    console.error(`[${num}/54] FALHA ao exportar ${lesson.docId}:`, err.message);
  }
}

console.log(`Resumo: ${exported} exportadas, ${skipped} já existentes, ${failed} falhas.`);
if (failed > 0) process.exit(1);
