import './style.css';
import { scan } from './engine/scan';
import { renderIdle, renderResult } from './ui/render';
import { jumpToLine } from './ui/editor';
import { readTextFile } from './ui/file';
import { listSamples } from './ui/samples';
import { splitTiers } from './ui/tiers';
import { fetchDocs, GitHubError, parseAddress } from './github';

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`#${id} 가 없습니다`);
  return node as T;
}

const source = byId<HTMLTextAreaElement>('source');
const summary = byId<HTMLElement>('summary');
const results = byId<HTMLElement>('results');
const status = byId<HTMLElement>('input-status');
const dropZone = byId<HTMLElement>('drop-zone');
const fileInput = byId<HTMLInputElement>('file-input');
const sampleSelect = byId<HTMLSelectElement>('sample-select');
const sampleLoad = byId<HTMLButtonElement>('sample-load');
const clearBtn = byId<HTMLButtonElement>('clear');
const repoInput = byId<HTMLInputElement>('repo-input');
const repoLoad = byId<HTMLButtonElement>('repo-load');
const repoStatus = byId<HTMLElement>('repo-status');
const repoFiles = byId<HTMLElement>('repo-files');

// 입력은 언제나 텍스트 영역 하나. 붙여넣기·파일·샘플·GitHub 문서 모두 여기에 넣고 여기 값을 검사한다.
function run(): void {
  const text = source.value;
  if (text.trim() === '') {
    renderIdle(summary, results);
    return;
  }
  renderResult(scan(text), summary, results, (line) => jumpToLine(source, line));
}

let timer: number | undefined;
function scheduleRun(): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(run, 120);
}

function setText(text: string, note: string): void {
  repoFiles.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
  source.value = text;
  source.scrollTop = 0;
  status.textContent = note;
  window.clearTimeout(timer);
  run();
}

source.addEventListener('input', () => {
  status.textContent = '';
  scheduleRun();
});

clearBtn.addEventListener('click', () => {
  closeRepo();
  setText('', '');
  source.focus();
});

// 파일 고르기(키보드로도 가능한 경로)
fileInput.addEventListener('change', async () => {
  const r = await readTextFile(fileInput.files?.[0]);
  if (r.ok) setText(r.text, `${r.name} 을(를) 불러왔습니다.`);
  else status.textContent = r.message;
  fileInput.value = '';
});

// 끌어놓기. 빗나간 드롭이 파일 열기로 페이지를 떠나지 않게 window 에서도 막는다.
for (const type of ['dragover', 'drop'] as const) {
  window.addEventListener(type, (e) => e.preventDefault());
}
let dragDepth = 0;
dropZone.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth++;
  dropZone.classList.add('is-over');
});
dropZone.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropZone.classList.remove('is-over');
});
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
});
dropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  e.stopPropagation();
  dragDepth = 0;
  dropZone.classList.remove('is-over');
  const file = e.dataTransfer?.files?.[0];
  if (!file) {
    const plain = e.dataTransfer?.getData('text/plain');
    if (plain) setText(plain, '끌어놓은 글을 불러왔습니다.');
    return;
  }
  const r = await readTextFile(file);
  if (r.ok) setText(r.text, `${r.name} 을(를) 불러왔습니다.`);
  else status.textContent = r.message;
});

// 샘플
const samples = listSamples();
if (samples.length === 0) {
  sampleSelect.append(new Option('샘플이 없습니다', ''));
  sampleSelect.disabled = true;
  sampleLoad.disabled = true;
} else {
  const groups: Record<string, HTMLOptGroupElement> = {};
  for (const s of samples) {
    const label = s.kind === 'bad' ? '위험한 예시' : s.kind === 'good' ? '정상 예시' : '기타';
    let g = groups[label];
    if (!g) {
      g = document.createElement('optgroup');
      g.label = label;
      groups[label] = g;
      sampleSelect.append(g);
    }
    g.append(new Option(s.label, s.id));
  }
}
sampleLoad.addEventListener('click', () => {
  const s = samples.find((x) => x.id === sampleSelect.value);
  if (s) setText(s.text, `${s.label} 을(를) 불러왔습니다. 지어낸 예시 문서입니다.`);
});

// GitHub 저장소. 이 버튼(또는 Enter)을 누를 때만 밖으로 요청이 나간다.
let loading: AbortController | undefined;

function closeRepo(): void {
  loading?.abort();
  loading = undefined;
  repoLoad.disabled = false;
  repoStatus.textContent = '';
  repoFiles.replaceChildren();
  repoFiles.hidden = true;
}

async function loadRepo(): Promise<void> {
  if (loading) return;
  closeRepo();
  const address = parseAddress(repoInput.value);
  if (!address) {
    repoStatus.textContent = 'GitHub 저장소, 폴더, 파일 주소를 넣어 주세요. 예: github.com/이름/저장소';
    return;
  }
  const mine = (loading = new AbortController());
  repoLoad.disabled = true;
  repoStatus.textContent = '문서를 찾는 중입니다.';
  try {
    const docs = await fetchDocs(address, mine.signal, (done, total) => {
      if (!mine.signal.aborted) repoStatus.textContent = `문서를 받는 중입니다. ${done}/${total}`;
    });
    if (mine.signal.aborted) return;
    const rows = docs.files
      .map((f) => ({ ...f, ...splitTiers(scan(f.text).findings) }))
      .sort((a, b) => b.danger - a.danger || b.warn - a.warn || a.path.localeCompare(b.path));
    const flagged = rows.filter((r) => r.danger + r.warn > 0).length;
    const notes = [
      docs.found === 0 ? 'SKILL.md, CLAUDE.md, AGENTS.md 를 찾지 못했습니다.' : `문서 ${rows.length}개를 검사했고 ${flagged}개에서 위험·주의 줄이 나왔습니다.`,
    ];
    if (docs.found > rows.length + docs.failed) notes.push(`문서가 ${docs.found}개라 앞의 ${rows.length + docs.failed}개만 봤습니다. 폴더 주소를 넣으면 나눠 볼 수 있습니다.`);
    if (docs.failed > 0) notes.push(`${docs.failed}개는 받지 못해 검사하지 못했습니다.`);
    if (docs.partial) notes.push('저장소가 커서 GitHub이 파일 목록을 일부만 줬습니다.');
    repoStatus.textContent = notes.join(' ');

    for (const r of rows) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'repo-file';
      btn.setAttribute('aria-pressed', 'false');
      const path = document.createElement('span');
      path.className = 'repo-path';
      path.textContent = r.path;
      const count = document.createElement('span');
      count.className = r.danger > 0 ? 'repo-count is-danger' : 'repo-count';
      count.textContent = [r.danger && `위험 ${r.danger}`, r.warn && `주의 ${r.warn}`].filter(Boolean).join(' · ') || '걸린 줄 없음';
      btn.append(path, count);
      btn.addEventListener('click', () => {
        setText(r.text, `${r.path} 을(를) 보고 있습니다.`);
        btn.setAttribute('aria-pressed', 'true');
      });
      repoFiles.append(btn);
    }
    repoFiles.hidden = rows.length === 0;
    repoFiles.querySelector('button')?.click();
  } catch (e) {
    if (mine.signal.aborted) return;
    repoStatus.textContent = e instanceof GitHubError ? e.message : 'GitHub에서 받은 내용을 읽지 못했습니다.';
  } finally {
    if (loading === mine) {
      loading = undefined;
      repoLoad.disabled = false;
    }
  }
}
repoLoad.addEventListener('click', loadRepo);
repoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) loadRepo();
});

run();
