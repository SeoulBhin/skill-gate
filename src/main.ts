import './style.css';
import { scan } from './engine/scan';
import { renderIdle, renderResult } from './ui/render';
import { jumpToLine } from './ui/editor';
import { readTextFile } from './ui/file';
import { listSamples } from './ui/samples';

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

// 입력은 언제나 텍스트 영역 하나. 붙여넣기·파일·샘플 모두 여기에 넣고 여기 값을 검사한다.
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

run();
