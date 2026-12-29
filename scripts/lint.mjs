/**
 * Zero-dependency static quality & security lint script for Loom.
 * Checks:
 *  1. Unsafe DOM/JS patterns (dangerouslySetInnerHTML, eval, new Function, innerHTML =)
 *  2. Stray console.log calls inside src/
 *  3. Symmetric Swedish (sv) / English (en) key parity in src/i18n/translations.js
 *  4. Node syntax check on all .mjs files (server/, tests/, scripts/)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { translations } from '../src/i18n/translations.js';
import { de } from '../src/i18n/locales/de.js';
import { es } from '../src/i18n/locales/es.js';
import { fr } from '../src/i18n/locales/fr.js';
import { nb } from '../src/i18n/locales/nb.js';
import { da } from '../src/i18n/locales/da.js';
import { fi } from '../src/i18n/locales/fi.js';

const ALL_LOCALES = { ...translations, de, es, fr, nb, da, fi };

const ROOT = process.cwd();
const errors = [];

function walk(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

// 1. Unsafe patterns & stray console.log in src/
const UNSAFE_RULES = [
  { name: 'dangerouslySetInnerHTML', re: /\bdangerouslySetInnerHTML\b/ },
  { name: 'eval()', re: /\beval\s*\(/ },
  { name: 'new Function', re: /\bnew\s+Function\s*\(/ },
  { name: 'innerHTML assignment', re: /\.innerHTML\s*=/ },
  { name: 'console.log in src', re: /\bconsole\.log\s*\(/ },
];

for (const file of walk(path.join(ROOT, 'src'), ['.js', '.jsx', '.ts', '.tsx'])) {
  const rel = path.relative(ROOT, file);
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
    for (const rule of UNSAFE_RULES) {
      if (rule.re.test(line)) {
        errors.push(`${rel}:${idx + 1}: disallowed pattern "${rule.name}"`);
      }
    }
  });
}

// 2. i18n key parity across ALL supported locales (reference: sv)
function collectKeys(obj, prefix = '') {
  const keys = new Set();
  if (!obj || typeof obj !== 'object') return keys;
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const sub of collectKeys(v, next)) keys.add(sub);
    } else {
      keys.add(next);
    }
  }
  return keys;
}

const localeCodes = Object.keys(ALL_LOCALES);
const svKeys = collectKeys(ALL_LOCALES.sv);
for (const code of localeCodes) {
  if (code === 'sv') continue;
  const keys = collectKeys(ALL_LOCALES[code]);
  for (const k of svKeys) {
    if (!keys.has(k)) errors.push(`i18n: key "${k}" exists in sv but is missing in ${code}`);
  }
  for (const k of keys) {
    if (!svKeys.has(k)) errors.push(`i18n: key "${k}" exists in ${code} but is missing in sv`);
  }
}

// 3. Syntax check on .mjs scripts/server/tests
for (const dir of ['server', 'tests', 'scripts']) {
  for (const file of walk(path.join(ROOT, dir), ['.mjs'])) {
    try {
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (err) {
      errors.push(`syntax error in ${path.relative(ROOT, file)}: ${err.stderr?.toString() || err.message}`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Lint failed with ${errors.length} issue(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`Lint passed (0 issues, ${svKeys.size} symmetric i18n keys verified across ${localeCodes.length} languages: ${localeCodes.join(', ')}).`);
