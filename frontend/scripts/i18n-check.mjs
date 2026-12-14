#!/usr/bin/env node
/**
 * i18n:check — valida que los 10 idiomas estén completos y coherentes.
 *  1. Diccionarios t(): mismas llaves y mismas variables {var} que es.json.
 *  2. Literales tl(): los 9 idiomas tienen exactamente las mismas entradas y ninguna vacía.
 *  3. Cobertura: toda llamada estática tl('texto') del código tiene traducción.
 * Sale con código 1 si encuentra algún problema (apto para CI).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DICT_DIR = path.join(SRC, 'data/locales/translations');
const LIT_DIR = path.join(SRC, 'data/locales/literals');
const LANGS = ['es', 'en', 'pt', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ru'];

const problems = [];
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}
const vars = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

// 1) Diccionarios t()
const base = flatten(readJson(path.join(DICT_DIR, 'es.json')));
const baseKeys = Object.keys(base);
for (const lang of LANGS.filter((l) => l !== 'es')) {
  const dict = flatten(readJson(path.join(DICT_DIR, `${lang}.json`)));
  const missing = baseKeys.filter((k) => !(k in dict));
  const extra = Object.keys(dict).filter((k) => !(k in base));
  const brokenVars = baseKeys.filter((k) => k in dict && typeof base[k] === 'string' && vars(base[k]) !== vars(dict[k]));
  if (missing.length) problems.push(`${lang}.json: faltan ${missing.length} llaves (ej. ${missing.slice(0, 3).join(', ')})`);
  if (extra.length) problems.push(`${lang}.json: sobran ${extra.length} llaves (ej. ${extra.slice(0, 3).join(', ')})`);
  if (brokenVars.length) problems.push(`${lang}.json: variables {var} distintas en ${brokenVars.length} llaves (ej. ${brokenVars.slice(0, 3).join(', ')})`);
}

// 2) Literales tl() por idioma
const literals = {};
for (const lang of LANGS.filter((l) => l !== 'es')) {
  literals[lang] = readJson(path.join(LIT_DIR, `${lang}.json`));
}
const litKeys = new Set(Object.keys(literals.en));
for (const [lang, map] of Object.entries(literals)) {
  const keys = new Set(Object.keys(map));
  const missing = [...litKeys].filter((k) => !keys.has(k));
  const extra = [...keys].filter((k) => !litKeys.has(k));
  const empty = Object.entries(map).filter(([, v]) => typeof v !== 'string' || !v.trim()).map(([k]) => k);
  if (missing.length) problems.push(`literals/${lang}.json: faltan ${missing.length} entradas (ej. ${missing.slice(0, 2).join(' | ')})`);
  if (extra.length) problems.push(`literals/${lang}.json: sobran ${extra.length} entradas (ej. ${extra.slice(0, 2).join(' | ')})`);
  if (empty.length) problems.push(`literals/${lang}.json: ${empty.length} traducciones vacías (ej. ${empty.slice(0, 2).join(' | ')})`);
}

// 3) Cobertura de llamadas tl('...') estáticas
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const esValues = new Set(baseKeys.map((k) => base[k]).filter((v) => typeof v === 'string').map(norm));
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(jsx?|tsx?)$/.test(e.name)) out.push(full);
  }
  return out;
}
const uncovered = new Map();
let totalCalls = 0;
for (const file of walk(SRC)) {
  const content = fs.readFileSync(file, 'utf8');
  const re = /\btl(?:Ref\.current)?\(\s*(['"])((?:\\.|(?!\1).)*)\1\s*\)/g;
  let m;
  while ((m = re.exec(content)) !== null) {
    totalCalls += 1;
    const text = norm(m[2].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, '\n'));
    if (!litKeys.has(text) && !esValues.has(text)) {
      if (!uncovered.has(text)) uncovered.set(text, path.relative(SRC, file).replace(/\\/g, '/'));
    }
  }
}
if (uncovered.size) {
  problems.push(`${uncovered.size} textos tl() sin traducción:`);
  for (const [text, file] of [...uncovered].slice(0, 25)) problems.push(`   - [${file}] ${text.slice(0, 90)}`);
  if (uncovered.size > 25) problems.push(`   ... y ${uncovered.size - 25} más`);
}

console.log(`i18n:check → ${baseKeys.length} llaves t() × ${LANGS.length} idiomas | ${litKeys.size} literales tl() × 9 idiomas | ${totalCalls} llamadas tl() estáticas`);
if (problems.length) {
  console.error('\nProblemas encontrados:\n' + problems.map((p) => `  ${p}`).join('\n'));
  process.exit(1);
}
console.log('OK: todos los idiomas están completos y coherentes.');
