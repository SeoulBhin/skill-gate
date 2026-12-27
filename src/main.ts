import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './style.css';
import { fetchDocs, GitHubError, parseAddress } from './github';
import { readTextFile } from './ui/file';
import { gate } from './ui/gate';
import { renderReport, type Report } from './ui/render';
import { EXAMPLE } from './ui/samples';

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`#${id} 가 없습니다`);
  return node as T;
}

const homeView = byId('view-home');
const resultView = byId('view-result');
const ask = byId('ask');
const status = byId('status');
const repoInput = byId<HTMLInputElement>('repo-input');
const repoLoad = byId<HTMLButtonElement>('repo-load');
const paste = byId('paste');
const pasteToggle = byId<HTMLButtonElement>('paste-toggle');
const source = byId<HTMLTextAreaElement>('source');
const fileInput = byId<HTMLInputElement>('file-input');

byId('start-gate').append(gate(true));

/** 링크 입력칸은 하나다. 첫 화면에서는 카드 안에, 결과에서는 맨 위에 둔다 */
function show(view: 'home' | 'result'): void {
  document.body.dataset.view = view;
  homeView.hidden = view !== 'home';
  resultView.hidden = view !== 'result';
  byId(view === 'home' ? 'home-slot' : 'top-slot').append(ask);
  status.textContent = '';
}

function openReport(report: Report): void {
  const title = renderReport(resultView, report);
  if (document.body.dataset.view === 'home') history.pushState({ result: true }, '');
  show('result');
  window.scrollTo(0, 0);
  title.focus({ preventScroll: true });
}

function goHome(): void {
  loading?.abort();
  show('home');
  window.scrollTo(0, 0);
}
window.addEventListener('popstate', (e) => (e.state?.result && resultView.hasChildNodes() ? show('result') : goHome()));
byId('home').addEventListener('click', () => (history.state?.result ? history.back() : goHome()));

// GitHub 저장소. 이 버튼(또는 Enter)을 누를 때만 밖으로 요청이 나간다.
let loading: AbortController | undefined;

async function loadRepo(): Promise<void> {
  if (loading) return;
  const address = parseAddress(repoInput.value);
  if (!address) {
    status.textContent = 'GitHub 저장소나 폴더, 파일 링크를 넣어 주세요. 예: github.com/이름/저장소';
    repoInput.focus();
    return;
  }
  const mine = (loading = new AbortController());
  repoLoad.disabled = true;
  status.textContent = '문서를 찾고 있어요';
  try {
    const docs = await fetchDocs(address, mine.signal, (done, total) => {
      if (!mine.signal.aborted) status.textContent = `문서 ${total}개 중 ${done}개를 받았어요`;
    });
    if (mine.signal.aborted) return;
    if (docs.found === 0) throw new GitHubError('SKILL.md, CLAUDE.md, AGENTS.md를 찾지 못했어요. 스킬이 있는 저장소인지 확인해 주세요.');
    if (docs.files.length === 0) throw new GitHubError('문서를 하나도 받지 못했어요. 잠시 뒤에 다시 해 주세요.');
    const tried = docs.files.length + docs.failed;
    const notes: string[] = [];
    if (docs.found > tried) notes.push(`문서가 ${docs.found.toLocaleString()}개라 앞의 ${tried}개만 검사했어요. 폴더 링크를 넣으면 나눠서 볼 수 있어요.`);
    if (docs.failed) notes.push(`문서 ${docs.failed}개는 받지 못해서 검사하지 못했어요.`);
    if (docs.partial) notes.push('저장소가 커서 GitHub이 파일 목록을 일부만 줬어요. 빠진 문서가 있을 수 있어요.');
    openReport({ from: [address.repo, address.path].filter(Boolean).join('/'), docs: docs.files, notes });
  } catch (e) {
    if (!mine.signal.aborted) status.textContent = e instanceof GitHubError ? e.message : 'GitHub에서 받은 내용을 읽지 못했어요.';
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

/** 링크를 받는 중에 다른 걸 열면 받던 것은 그만둔다 */
function openLocal(report: Report): void {
  loading?.abort();
  openReport(report);
}

pasteToggle.addEventListener('click', () => {
  paste.hidden = !paste.hidden;
  pasteToggle.setAttribute('aria-expanded', String(!paste.hidden));
  if (!paste.hidden) source.focus();
});
byId('paste-check').addEventListener('click', () => {
  if (source.value.trim()) return openLocal({ from: '직접 넣은 글', docs: [{ path: '붙여넣은 글', text: source.value }], notes: [] });
  status.textContent = '검사할 글을 먼저 붙여넣어 주세요.';
  source.focus();
});
byId('example').addEventListener('click', () => openLocal({ from: '지어낸 예시 저장소', docs: EXAMPLE, notes: [] }));

async function openFile(file: File | undefined): Promise<void> {
  const r = await readTextFile(file);
  if (r.ok) openLocal({ from: '내 파일', docs: [{ path: r.name, text: r.text }], notes: [] });
  else status.textContent = r.message;
}
fileInput.addEventListener('change', async () => {
  await openFile(fileInput.files?.[0]);
  fileInput.value = '';
});

// 파일은 화면 어디에 놓아도 된다. 막지 않으면 브라우저가 그 파일을 열면서 페이지를 떠난다.
const hasFile = (e: DragEvent): boolean => !!e.dataTransfer?.types.includes('Files');
window.addEventListener('dragover', (e) => {
  if (!hasFile(e)) return;
  e.preventDefault();
  document.body.classList.add('is-over');
});
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('is-over');
});
window.addEventListener('drop', (e) => {
  document.body.classList.remove('is-over');
  if (!hasFile(e)) return;
  e.preventDefault();
  openFile(e.dataTransfer?.files[0]);
});

// 새로 고침하면 결과는 남아 있지 않다
if (history.state?.result) history.replaceState(null, '');
