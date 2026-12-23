#!/usr/bin/env node
/* فحص تكرار أسماء الدوال في index.html
   الاستخدام: node check-dupes.mjs [ملف]
   أي اسم متكرر: النسخة الأخيرة هي اللي بتشتغل في المتصفح، واللي قبلها كود ميت.
   ملاحظة: المكتبات الملفوفة (زي qrcode) بتعرّف اسم داخلي بنفس الاسم، فمستثناة. */
import { readFileSync } from 'node:fs';

const file = process.argv[2] || 'index.html';
const src = readFileSync(file, 'utf8');
// qrcode: مكتبة ملفوفة بتعرّف اسم داخلي بنفس الاسم
// g/go/pick/row: تعريفات محلية جوه دوال، مش على المستوى العام
const ALLOW = new Set(['qrcode', 'g', 'go', 'pick', 'row']);

const blocks = [];
const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
let m;
while ((m = re.exec(src))) {
  if (/^\s*src=/.test(m[1])) continue;
  blocks.push({ start: m.index + m[0].indexOf(m[2]), body: m[2] });
}
const lineAt = (pos) => src.slice(0, pos).split('\n').length;

const found = new Map();
const add = (name, pos, kind) => {
  if (ALLOW.has(name)) return;
  if (!found.has(name)) found.set(name, []);
  found.get(name).push({ line: lineAt(pos), kind });
};
for (const b of blocks) {
  let mm;
  const fn = /(?:^|[;\n}])\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g;
  while ((mm = fn.exec(b.body))) add(mm[1], b.start + mm.index, 'function');
  const as = /(?:^|[;\n}])\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\s*\(|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/g;
  while ((mm = as.exec(b.body))) add(mm[1], b.start + mm.index, 'assignment');
  const win = /window\.([A-Za-z_$][\w$]*)\s*=\s*function/g;
  while ((mm = win.exec(b.body))) add('window.' + mm[1], b.start + mm.index, 'window');
}

const dups = [...found.entries()].filter(([, v]) => v.length > 1).sort((a, b) => a[0].localeCompare(b[0]));
if (!dups.length) {
  console.log(`OK ${file}: no duplicate function names (${found.size} names checked).`);
  process.exit(0);
}
console.log(`FAIL ${file}: ${dups.length} names defined more than once (${found.size} checked):\n`);
for (const [name, list] of dups) {
  console.log(`  ${name}: ${list.map((x) => `L${x.line}`).join('  ')}`);
}
console.log('\nThe LAST definition wins. Edit that one, or delete the older copies.');
process.exit(1);
