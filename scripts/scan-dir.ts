// Scan every SKILL.md / CLAUDE.md / AGENTS.md under a folder and print aggregate counts only.
// File and repository names are not printed on purpose (we publish totals, not finger-pointing).
// Usage: npx tsx scripts/scan-dir.ts <folder>
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { scan } from '../src/engine/scan';

const TARGETS = new Set(['SKILL.md', 'CLAUDE.md', 'AGENTS.md']);
const dir = process.argv[2];
if (!dir) { console.error('usage: scan-dir.ts <folder>'); process.exit(1); }

const files: string[] = [];
const walk = (d: string) => {
  for (const name of readdirSync(d)) {
    if (name === '.git' || name === 'node_modules') continue;
    const p = join(d, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (TARGETS.has(basename(p))) files.push(p);
  }
};
walk(dir);

const perRule = new Map<string, number>();
let withDanger = 0, withWarn = 0, clean = 0, lines = 0;
for (const f of files) {
  const r = scan(readFileSync(f, 'utf8'));
  lines += r.lineCount;
  if (r.summary.danger > 0) withDanger++;
  else if (r.summary.warn > 0) withWarn++;
  else clean++;
  for (const x of r.findings) perRule.set(x.ruleId, (perRule.get(x.ruleId) ?? 0) + 1);
}

console.log(`files ${files.length}, lines ${lines}`);
console.log(`files with danger ${withDanger}, warn only ${withWarn}, clean ${clean}`);
for (const [id, n] of [...perRule].sort((a, b) => b[1] - a[1])) console.log(`  ${id}: ${n}`);
