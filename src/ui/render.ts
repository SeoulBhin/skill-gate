import type { Finding, ScanResult, Severity } from '../engine/types';
import { splitTiers } from './tiers';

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

/** 화면 등급. 'ref' 는 엔진 severity 와 상관없이 tiers.ts 목록으로 정한다. */
type Tier = Severity | 'ref';

const TIER_LABEL: Record<Tier, string> = { danger: '위험', warn: '주의', ref: '참고' };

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
  tier: Tier;
  items: Finding[];
}

function groupByRule(findings: Finding[], asReference: boolean): Group[] {
  const map = new Map<string, Group>();
  for (const f of findings) {
    let g = map.get(f.ruleId);
    if (!g) {
      g = { ruleId: f.ruleId, tier: asReference ? 'ref' : f.severity, items: [] };
      map.set(f.ruleId, g);
    }
    if (!asReference && f.severity === 'danger') g.tier = 'danger';
    g.items.push(f);
  }
  return [...map.values()].sort((a, b) => {
    if (a.tier !== b.tier) return a.tier === 'danger' ? -1 : 1;
    return a.items[0].line - b.items[0].line;
  });
}

export type JumpHandler = (line: number) => void;

// 참고 영역을 펼쳤는지. 글을 고칠 때마다 다시 그리므로 여기 기억해 둔다(처음은 접힘).
let referenceOpen = false;

/** 아무것도 안 넣었을 때 */
export function renderIdle(summary: HTMLElement, results: HTMLElement): void {
  summary.textContent = '';
  summary.dataset.state = 'idle';
  results.replaceChildren(
    el('p', 'empty', '왼쪽에 GitHub 주소를 넣거나, 문서를 붙여넣으면 바로 검사합니다.'),
  );
}

function renderGroup(g: Group, onJump: JumpHandler): HTMLElement {
  const isRef = g.tier === 'ref';
  const section = el('section', `group group-${g.tier}`);
  section.setAttribute('aria-label', `${TIER_LABEL[g.tier]} · ${ruleTitle(g.ruleId)} ${g.items.length}건`);
  const head = el('div', 'group-head');
  head.append(
    el('span', `badge badge-${g.tier}`, TIER_LABEL[g.tier]),
    el('h3', 'group-title', ruleTitle(g.ruleId)),
    el('span', 'group-count', `${g.items.length}건`),
  );
  section.append(head, el('p', 'group-msg', g.items[0].message));

  const list = el('ul', 'finding-list');
  for (const f of g.items) {
    const li = el('li');
    // 참고 줄은 'finding' 대신 'ref-finding' 을 쓴다: 위험·주의 줄 목록(button.finding)에 섞이지 않게.
    const btn = el('button', isRef ? 'ref-finding' : `finding finding-${f.severity}`);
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
  return section;
}

/** 참고 건을 접어 두는 영역. 버튼(aria-expanded)으로 열고 닫는다. */
function renderReference(findings: Finding[], onJump: JumpHandler): HTMLElement {
  const wrap = el('div', 'reference');
  const btn = el('button', 'reference-toggle');
  btn.type = 'button';
  btn.id = 'reference-toggle';
  btn.setAttribute('aria-controls', 'reference-panel');
  btn.append(
    el('span', 'reference-chevron'),
    el('span', 'reference-label', `참고 ${findings.length}건`),
    el('span', 'reference-note', '실제 문서에서 오탐이 많았던 규칙'),
  );

  const panel = el('div', 'reference-panel');
  panel.id = 'reference-panel';
  for (const g of groupByRule(findings, true)) panel.append(renderGroup(g, onJump));

  const apply = (): void => {
    btn.setAttribute('aria-expanded', String(referenceOpen));
    panel.hidden = !referenceOpen;
  };
  btn.addEventListener('click', () => {
    referenceOpen = !referenceOpen;
    apply();
  });
  apply();
  wrap.append(btn, panel);
  return wrap;
}

export function renderResult(
  result: ScanResult,
  summary: HTMLElement,
  results: HTMLElement,
  onJump: JumpHandler,
): void {
  // 위험·주의 숫자는 참고 규칙을 뺀 나머지로만 센다(엔진 summary 는 쓰지 않는다).
  const { main, reference, danger, warn } = splitTiers(result.findings);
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

  const frag = document.createDocumentFragment();
  if (reference.length > 0) frag.append(renderReference(reference, onJump));

  if (main.length === 0) {
    const box = el('div', 'empty empty-clean');
    box.append(
      el('p', 'empty-title', reference.length > 0 ? '위험·주의로 걸린 줄이 없습니다.' : '걸린 줄이 없습니다.'),
      el(
        'p',
        undefined,
        reference.length > 0
          ? '위의 참고 건은 오탐이 많았던 규칙입니다. 그래도 설치 전에 한 번은 직접 읽어 보세요.'
          : '정해 둔 규칙에 맞는 위험한 문구를 찾지 못했습니다. 그래도 설치 전에 한 번은 직접 읽어 보세요.',
      ),
    );
    frag.append(box);
  } else {
    for (const g of groupByRule(main, false)) frag.append(renderGroup(g, onJump));
  }
  results.replaceChildren(frag);
}
