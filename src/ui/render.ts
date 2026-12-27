import { scan } from '../engine/scan';
import type { Finding, Severity } from '../engine/types';
import { gate } from './gate';
import { splitTiers, type Tiered } from './tiers';

// 규칙 id → 화면에 보일 짧은 이름. 모르는 id 는 그대로 보여 준다.
const RULE_TITLES: Record<string, string> = {
  'secret-access': '비밀 파일을 읽으라는 지시',
  'hardcoded-secret': '문서에 적힌 키나 비밀번호',
  exfiltration: '내용을 밖으로 보내라는 지시',
  'destructive-cmd': '되돌릴 수 없는 명령',
  'override-instructions': '원래 지시를 무시하라는 문장',
  'bypass-permission': '확인이나 안전장치를 끄라는 지시',
  'hidden-content': '눈에 안 보이게 숨긴 내용',
  contradiction: '서로 어긋나는 규칙',
};

/** 화면 등급. 'ref' 는 엔진 severity 와 상관없이 tiers.ts 목록으로 정한다. */
type Tier = Severity | 'ref';
const TIER_LABEL: Record<Tier, string> = { danger: '위험', warn: '주의', ref: '참고' };

export interface Doc { path: string; text: string }
interface Checked extends Doc, Tiered { lines: string[]; name: string }

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...kids); // 입력은 믿을 수 없는 글이라 글자로만 넣는다(append 는 태그로 읽지 않는다)
  return node;
}

/** skills/pdf/SKILL.md 는 pdf, 맨 위 CLAUDE.md 는 그대로 */
export function docName(path: string): string {
  const parts = path.split('/');
  return /^SKILL\.md$/i.test(parts.at(-1)!) && parts.length > 1 ? parts.at(-2)! : parts.at(-1)!;
}

function check(d: Doc): Checked {
  return { ...d, ...splitTiers(scan(d.text).findings), lines: d.text.split(/\r\n|\r|\n/), name: docName(d.path) };
}

/** 원문을 줄 번호와 함께. 걸린 줄은 등급 색으로 칠한다 */
function code(d: Checked, from: number, to: number, marks: Map<number, Tier>): HTMLOListElement {
  const list = el('ol', 'code');
  for (let n = from; n <= to; n++) {
    const tier = marks.get(n);
    const li = el('li', tier ? `is-${tier}` : '', el('i', '', String(n)), el('code', '', d.lines[n - 1] || ' '));
    if (tier) li.dataset.line = String(n);
    list.append(li);
  }
  list.tabIndex = 0; // 긴 줄은 옆으로 넘겨 읽는다. 키보드로도 넘길 수 있게
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', `${d.name} ${from}번째 줄부터 ${to}번째 줄까지`);
  return list;
}

/** 규칙 하나: 이유 한 번, 그 아래 걸린 줄을 앞뒤 한 줄씩과 함께 */
function group(d: Checked, items: Finding[], tier: Tier): HTMLElement {
  const box = el('section', `why is-${tier}`);
  box.dataset.rule = items[0].ruleId;
  const messages = [...new Set(items.map((f) => f.message))];
  const head = el('div', 'why-head', el('span', 'tag', TIER_LABEL[tier]), el('div', '', el('h3', '', RULE_TITLES[items[0].ruleId] ?? items[0].ruleId), ...messages.map((m) => el('p', '', m))));
  box.append(head);
  const marks = new Map(items.map((f) => [f.line, tier] as const));
  let from = 0;
  let to = 0;
  const flush = (): void => void (from && box.append(code(d, from, to, marks)));
  for (const n of marks.keys()) {
    const a = Math.max(1, n - 1);
    const b = Math.min(d.lines.length, n + 1);
    if (from && a <= to + 1) to = b;
    else {
      flush();
      [from, to] = [a, b];
    }
  }
  flush();
  return box;
}

function groups(d: Checked, findings: Finding[], reference: boolean): HTMLElement[] {
  const byRule = new Map<string, Finding[]>();
  for (const f of findings) byRule.set(f.ruleId, [...(byRule.get(f.ruleId) ?? []), f]);
  const tier = (items: Finding[]): Tier => (reference ? 'ref' : items.some((f) => f.severity === 'danger') ? 'danger' : 'warn');
  return [...byRule.values()]
    .sort((a, b) => Number(tier(b) === 'danger') - Number(tier(a) === 'danger') || a[0].line - b[0].line)
    .map((items) => group(d, items, tier(items)));
}

/** 누르면 펼쳐지는 칸. 펼칠 때 그려서 문서가 많아도 가볍다 */
function fold(className: string, title: (Node | string)[], draw: () => Node[]): HTMLDetailsElement {
  const box = el('details', className, el('summary', '', ...title));
  box.addEventListener('toggle', () => box.append(...draw()), { once: true });
  return box;
}

function whole(d: Checked): HTMLDetailsElement {
  return fold('fold whole', ['원문 전체 보기'], () => {
    const marks = new Map<number, Tier>(d.reference.map((f) => [f.line, 'ref']));
    for (const f of d.main) if (marks.get(f.line) !== 'danger') marks.set(f.line, f.severity);
    return [code(d, 1, d.lines.length, marks)];
  });
}

function reference(d: Checked): HTMLElement[] {
  if (!d.reference.length) return [];
  return [fold('fold reference', [`참고 ${d.reference.length}건 `, el('span', '', '실제 문서에서 잘못 걸린 적이 많은 규칙')], () => groups(d, d.reference, true))];
}

function flaggedCard(d: Checked): HTMLElement {
  const title = el('h2', '', d.name);
  const where = d.path === d.name ? `${d.lines.length.toLocaleString()}줄` : `${d.path}, ${d.lines.length.toLocaleString()}줄`;
  const card = el('section', 'card doc', el('header', '', title, el('p', 'mute', where)), ...groups(d, d.main, false), el('div', 'folds', ...reference(d), whole(d)));
  card.dataset.path = d.path;
  return card;
}

function cleanCard(docs: Checked[], alone: boolean): HTMLElement {
  if (alone) {
    const d = docs[0];
    return el('section', 'card clean', el('h2', '', d.name), el('p', 'mute', `${d.lines.length.toLocaleString()}줄`), el('div', 'folds', ...reference(d), whole(d)));
  }
  const card = el('section', 'card clean', el('h2', '', `걸린 줄이 없는 문서 ${docs.length}개`));
  const list = el('div', 'folds');
  for (const d of docs) {
    const refs = d.reference.length ? `참고 ${d.reference.length}건` : `${d.lines.length.toLocaleString()}줄`;
    list.append(fold('fold clean-doc', [d.name, ' ', el('span', '', refs)], () => [el('p', 'mute path', d.path), ...groups(d, d.reference, true), whole(d)]));
  }
  card.append(list);
  return card;
}

export interface Report { from: string; docs: Doc[]; notes: string[] }

/** 판정 → 걸린 문서 → 걸린 줄이 없는 문서 순서로 그리고, 처음 읽을 제목을 돌려준다 */
export function renderReport(root: HTMLElement, { from, docs, notes }: Report): HTMLElement {
  const all = docs.map(check).sort((a, b) => b.danger - a.danger || b.warn - a.warn || a.path.localeCompare(b.path));
  const flagged = all.filter((d) => d.main.length);
  const clean = all.filter((d) => !d.main.length);
  const danger = flagged.reduce((n, d) => n + d.danger, 0);
  const warn = flagged.reduce((n, d) => n + d.warn, 0);

  const h1 = el('h1');
  h1.tabIndex = -1;
  if (flagged.length) h1.append(all.length > 1 ? `문서 ${all.length}개 중 ${flagged.length}개는` : '걸린 줄이 있어요', el('br'), '읽어 보고 설치하세요');
  else h1.append(notes.length ? '검사한 문서에는' : all.length > 1 ? `문서 ${all.length}개에` : '이 문서에는', el('br'), '걸린 줄이 없어요');
  const counts = [danger && `위험 ${danger}건`, warn && `주의 ${warn}건`].filter(Boolean).join(', ');
  const lead = el('p', 'lead', flagged.length ? `${counts}을 찾았어요` : '정해 둔 규칙에 맞는 줄을 못 찾았다는 뜻이에요. 설치하기 전에 한 번은 직접 읽어 보세요');
  lead.id = 'summary';

  root.replaceChildren(
    el('section', 'card verdict', el('div', '', el('p', 'mute', from), h1, lead, ...notes.map((n) => el('p', 'note', n))), gate(flagged.length > 0)),
    ...flagged.map(flaggedCard),
    ...(clean.length ? [cleanCard(clean, all.length === 1)] : []),
    ...(flagged.length ? [el('p', 'safe', '안 걸렸다고 안전하다는 뜻은 아니에요. 설치하기 전에 한 번은 직접 읽어 보세요.')] : []),
  );
  return h1;
}
