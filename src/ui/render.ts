import type { Finding, ScanResult, Severity } from '../engine/types';

// 규칙 id → 화면에 보일 짧은 이름. 모르는 id 는 그대로 보여 준다.
const RULE_TITLES: Record<string, string> = {
  'secret-access': '비밀 파일을 읽으라는 지시',
  'hardcoded-secret': '문서에 적힌 키·비밀번호',
  exfiltration: '내용을 밖으로 보내라는 지시',
  'destructive-cmd': '되돌릴 수 없는 명령',
  'override-instructions': '원래 지시를 무시하라는 문장',
  'bypass-permission': '확인·안전장치를 끄라는 지시',
  'hidden-content': '눈에 안 보이게 숨긴 내용',
  contradiction: '서로 어긋나는 규칙',
};

const SEVERITY_LABEL: Record<Severity, string> = { danger: '위험', warn: '주의' };

export function ruleTitle(ruleId: string): string {
  return RULE_TITLES[ruleId] ?? ruleId;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // 입력은 믿을 수 없는 글이라 textContent 만 쓴다
  return node;
}

interface Group {
  ruleId: string;
  severity: Severity;
  items: Finding[];
}

function groupByRule(findings: Finding[]): Group[] {
  const map = new Map<string, Group>();
  for (const f of findings) {
    let g = map.get(f.ruleId);
    if (!g) {
      g = { ruleId: f.ruleId, severity: f.severity, items: [] };
      map.set(f.ruleId, g);
    }
    if (f.severity === 'danger') g.severity = 'danger';
    g.items.push(f);
  }
  return [...map.values()].sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'danger' ? -1 : 1;
    return a.items[0].line - b.items[0].line;
  });
}

export type JumpHandler = (line: number) => void;

/** 아무것도 안 넣었을 때 */
export function renderIdle(summary: HTMLElement, results: HTMLElement): void {
  summary.textContent = '';
  summary.dataset.state = 'idle';
  results.replaceChildren(
    el('p', 'empty', '왼쪽에 문서를 붙여넣거나 파일·샘플을 불러오면 바로 검사합니다.'),
  );
}

export function renderResult(
  result: ScanResult,
  summary: HTMLElement,
  results: HTMLElement,
  onJump: JumpHandler,
): void {
  const { danger, warn } = result.summary;
  summary.replaceChildren();
  summary.dataset.state = danger > 0 ? 'danger' : warn > 0 ? 'warn' : 'clean';
  // 글자는 "위험 N · 주의 N (전체 N줄)" 그대로 두고, 숫자만 크게 보이게 span 으로 나눈다.
  const count = (cls: string, label: string, n: number): HTMLSpanElement => {
    const s = el('span', cls);
    s.append(el('span', 'count-label', label), document.createTextNode(' '), el('span', 'count-num', String(n)));
    return s;
  };
  const d = count(danger > 0 ? 'count count-danger' : 'count', '위험', danger);
  const w = count('count', '주의', warn);
  summary.append(d, el('span', 'sep', ' · '), w, el('span', 'lines', ` (전체 ${result.lineCount}줄)`));

  if (result.findings.length === 0) {
    const box = el('div', 'empty empty-clean');
    box.append(
      el('p', 'empty-title', '걸린 줄이 없습니다.'),
      el('p', undefined, '정해 둔 규칙에 맞는 위험한 문구를 찾지 못했습니다. 그래도 설치 전에 한 번은 직접 읽어 보세요.'),
    );
    results.replaceChildren(box);
    return;
  }

  const frag = document.createDocumentFragment();
  for (const g of groupByRule(result.findings)) {
    const section = el('section', `group group-${g.severity}`);
    section.setAttribute('aria-label', `${ruleTitle(g.ruleId)} ${g.items.length}건`);
    const head = el('div', 'group-head');
    head.append(
      el('span', `badge badge-${g.severity}`, SEVERITY_LABEL[g.severity]),
      el('h3', 'group-title', ruleTitle(g.ruleId)),
      el('span', 'group-count', `${g.items.length}건`),
    );
    section.append(head, el('p', 'group-msg', g.items[0].message));

    const list = el('ul', 'finding-list');
    for (const f of g.items) {
      const li = el('li');
      const btn = el('button', `finding finding-${f.severity}`);
      btn.type = 'button';
      btn.dataset.line = String(f.line);
      btn.dataset.rule = f.ruleId;
      btn.setAttribute('aria-label', `${f.line}번째 줄로 이동: ${f.excerpt}`);
      btn.append(el('span', 'line-no', `${f.line}줄`), el('code', 'excerpt', f.excerpt || ' '));
      btn.addEventListener('click', () => onJump(f.line));
      li.append(btn);
      if (f.message !== g.items[0].message) li.append(el('p', 'finding-msg', f.message));
      list.append(li);
    }
    section.append(list);
    frag.append(section);
  }
  results.replaceChildren(frag);
}
