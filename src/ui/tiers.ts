import type { Finding } from '../engine/types';

/**
 * '참고' 등급으로 내려 보여 줄 규칙. 엔진(동결)은 그대로 두고 화면에서만 나눈다.
 * 실제 공개 스킬 두 묶음을 재 봤을 때 이 네 규칙에 걸린 줄 가운데 진짜 위험은 0건이었다.
 */
export const REFERENCE_RULES: ReadonlySet<string> = new Set([
  'hardcoded-secret',
  'hidden-content',
  'contradiction',
  'override-instructions',
]);

export function isReference(f: Pick<Finding, 'ruleId'>): boolean {
  return REFERENCE_RULES.has(f.ruleId);
}

export interface Tiered {
  main: Finding[]; // 위험·주의로 세는 건
  reference: Finding[]; // 참고 건
  danger: number;
  warn: number;
}

export function splitTiers(findings: Finding[]): Tiered {
  const main: Finding[] = [];
  const reference: Finding[] = [];
  for (const f of findings) (isReference(f) ? reference : main).push(f);
  return {
    main,
    reference,
    danger: main.filter((f) => f.severity === 'danger').length,
    warn: main.filter((f) => f.severity === 'warn').length,
  };
}
