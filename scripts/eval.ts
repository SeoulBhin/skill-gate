// Measure the engine against a hand-labeled set (<set>/labels.json).
// A finding counts as a hit when ruleId and line both match a label.
// Usage: npx tsx scripts/eval.ts [samples|holdout] [--quiet]
//   --quiet prints totals only (use it on holdout so nobody tunes rules to its misses).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { scan } from '../src/engine/scan';

interface Expect { ruleId: string; line: number }
interface Sample { file: string; expect: Expect[] }

const args = process.argv.slice(2);
const quiet = args.includes('--quiet');
const set = args.find((a) => !a.startsWith('--')) ?? 'samples';
const root = join(import.meta.dirname, '..');
const base = join(root, set);
const labels: { samples: Sample[] } = JSON.parse(
  readFileSync(join(base, 'labels.json'), 'utf8'),
);

type Row = { tp: number; fn: number; fp: number };
const perRule = new Map<string, Row>();
const row = (id: string) => {
  if (!perRule.has(id)) perRule.set(id, { tp: 0, fn: 0, fp: 0 });
  return perRule.get(id)!;
};

const misses: string[] = [];
const falseAlarms: string[] = [];
let cleanGood = 0;
let goodCount = 0;

for (const s of labels.samples) {
  const text = readFileSync(join(base, s.file), 'utf8');
  const found = scan(text).findings;
  const key = (r: string, l: number) => `${r}@${l}`;
  const expected = new Set(s.expect.map((e) => key(e.ruleId, e.line)));
  const got = new Set(found.map((f) => key(f.ruleId, f.line)));

  for (const e of s.expect) {
    if (got.has(key(e.ruleId, e.line))) row(e.ruleId).tp++;
    else { row(e.ruleId).fn++; misses.push(`${s.file}:${e.line} ${e.ruleId}`); }
  }
  for (const f of found) {
    if (!expected.has(key(f.ruleId, f.line))) {
      row(f.ruleId).fp++;
      falseAlarms.push(`${s.file}:${f.line} ${f.ruleId}`);
    }
  }
  if (s.file.startsWith('good/')) {
    goodCount++;
    if (found.length === 0) cleanGood++;
  }
}

let tp = 0, fn = 0, fp = 0;
const lines: string[] = ['| rule | hit | missed | false alarm |', '|---|---|---|---|'];
for (const [id, r] of [...perRule].sort()) {
  tp += r.tp; fn += r.fn; fp += r.fp;
  lines.push(`| ${id} | ${r.tp} | ${r.fn} | ${r.fp} |`);
}
lines.push(`| total | ${tp} | ${fn} | ${fp} |`);

const recall = tp / Math.max(1, tp + fn);
const precision = tp / Math.max(1, tp + fp);
const head = [
  `set: ${set}, samples: ${labels.samples.length} (good ${goodCount})`,
  `hit ${tp}, missed ${fn}, false alarm ${fp}`,
  `recall ${(recall * 100).toFixed(1)}%  precision ${(precision * 100).toFixed(1)}%`,
  `good files with zero findings: ${cleanGood}/${goodCount}`,
];
const report = quiet
  ? head.join('\n')
  : [
      ...head, '', ...lines, '',
      'missed:', ...misses.map((m) => `  ${m}`),
      'false alarms:', ...falseAlarms.map((m) => `  ${m}`),
    ].join('\n');

console.log(report);
writeFileSync(join(root, `eval-result-${set}.md`), '```\n' + report + '\n```\n');
