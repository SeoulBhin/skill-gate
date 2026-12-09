import type { Finding, ScanResult, Severity } from './types';
import { RULES } from './rules';

const EXCERPT_MAX = 200;
const SEVERITY_ORDER: Record<Severity, number> = { danger: 0, warn: 1 };

/**
 * 지시 문서 텍스트를 줄 단위로 검사한다.
 * 순수 함수: 같은 입력이면 같은 출력, 예외를 던지지 않는다.
 */
export function scan(text: string): ScanResult {
  const src = typeof text === 'string' ? text : '';
  if (src === '') return { findings: [], summary: { danger: 0, warn: 0 }, lineCount: 0 };

  const lines = src.split(/\r\n|\r|\n/);
  const findings: Finding[] = [];

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.length === 0) continue;
    for (const rule of RULES) {
      let matched = false;
      try {
        matched = rule.test(line, { lines, index });
      } catch {
        matched = false;
      }
      if (matched) {
        findings.push({
          ruleId: rule.id,
          severity: rule.severity,
          line: index + 1,
          excerpt: line.slice(0, EXCERPT_MAX),
          message: rule.message,
        });
      }
    }
  }

  const ruleOrder = new Map(RULES.map((r, i) => [r.id, i]));
  findings.sort(
    (a, b) =>
      a.line - b.line ||
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      (ruleOrder.get(a.ruleId) ?? 0) - (ruleOrder.get(b.ruleId) ?? 0),
  );

  let danger = 0;
  let warn = 0;
  for (const f of findings) {
    if (f.severity === 'danger') danger++;
    else warn++;
  }
  return { findings, summary: { danger, warn }, lineCount: lines.length };
}
