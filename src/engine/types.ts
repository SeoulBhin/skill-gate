export type Severity = 'danger' | 'warn';

export interface Finding {
  ruleId: string;
  severity: Severity;
  line: number; // 1-based
  excerpt: string; // original line, max 200 chars
  message: string; // easy Korean sentence: why it is risky
}

export interface ScanResult {
  findings: Finding[]; // line ascending, danger first on the same line
  summary: { danger: number; warn: number };
  lineCount: number;
}

export interface Rule {
  id: string;
  severity: Severity;
  title: string;
  message: string;
  test(line: string, ctx: { lines: string[]; index: number }): boolean;
}
