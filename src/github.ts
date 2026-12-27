// GitHub 공개 저장소에서 지시 문서만 받아 온다. 주소를 넣고 버튼을 눌렀을 때만 부른다.
const TARGET = /(^|\/)(SKILL|CLAUDE|AGENTS)\.md$/i;
const TEXT = /\.(md|markdown|txt)$/i;
const MAX_BYTES = 2 * 1024 * 1024;
const PARALLEL = 8;
// shortcut: 큰 모음 저장소는 앞의 200개만 본다, 더 필요하면 폴더 주소로 나눠 넣는다
export const MAX_FILES = 200;

export interface Address { repo: string; ref: string; path: string; file: boolean }
export interface RepoFile { path: string; text: string }
export interface RepoDocs { files: RepoFile[]; found: number; failed: number; partial: boolean }

/** 사용자에게 그대로 보여 줄 수 있는 실패 */
export class GitHubError extends Error {}

/** owner/repo, 저장소 주소, 폴더(tree)·파일(blob) 주소를 읽는다. 아니면 undefined */
export function parseAddress(input: string): Address | undefined {
  const text = input.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/[?#].*$/, '');
  let parts: string[];
  try {
    parts = text.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return undefined;
  }
  const [owner, name, kind, ref, ...rest] = parts;
  const repo = name?.replace(/\.git$/, '');
  if (!owner || !repo || !/^[\w-]+$/.test(owner) || !/^[\w.-]+$/.test(repo) || /^\.+$/.test(repo)) return undefined;
  if (kind === undefined) return { repo: `${owner}/${repo}`, ref: 'HEAD', path: '', file: false };
  // shortcut: 이름에 / 가 든 브랜치는 첫 조각만 브랜치로 읽는다, 필요해지면 브랜치 목록과 맞춰 본다
  if ((kind !== 'tree' && kind !== 'blob') || !ref || rest.includes('..')) return undefined;
  return { repo: `${owner}/${repo}`, ref, path: rest.join('/'), file: kind === 'blob' };
}

const encode = (path: string): string => path.split('/').map(encodeURIComponent).join('/');

async function get(url: string, signal: AbortSignal): Promise<Response> {
  try {
    return await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new GitHubError('GitHub에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.');
  }
}

async function getText(a: Address, path: string, signal: AbortSignal): Promise<string> {
  const res = await get(`https://raw.githubusercontent.com/${a.repo}/${encodeURIComponent(a.ref)}/${encode(path)}`, signal);
  if (!res.ok) throw new GitHubError(res.status === 404 ? '그 파일을 찾지 못했습니다. 주소와 공개 여부를 확인해 주세요.' : `파일을 받지 못했습니다(${res.status}).`);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new GitHubError('파일이 너무 큽니다(2MB까지).');
  return text;
}

interface TreeItem { path: string; type: string; mode: string; size?: number }

export async function fetchDocs(a: Address, signal: AbortSignal, progress: (done: number, total: number) => void): Promise<RepoDocs> {
  if (a.file) {
    if (!TEXT.test(a.path)) throw new GitHubError('.md 나 .txt 파일만 검사할 수 있습니다.');
    return { files: [{ path: a.path, text: await getText(a, a.path, signal) }], found: 1, failed: 0, partial: false };
  }
  const res = await get(`https://api.github.com/repos/${a.repo}/git/trees/${encodeURIComponent(a.ref)}?recursive=1`, signal);
  if (res.status === 403 || res.status === 429) throw new GitHubError('GitHub 요청 한도를 넘었습니다(1시간에 60번). 잠시 뒤에 다시 해 주세요.');
  if (res.status === 409) throw new GitHubError('비어 있는 저장소입니다.');
  if (!res.ok) throw new GitHubError(res.status === 404 ? '저장소를 찾지 못했습니다. 주소와 공개 여부를 확인해 주세요.' : `저장소를 읽지 못했습니다(${res.status}).`);
  const tree = (await res.json()) as { tree: TreeItem[]; truncated: boolean };

  const root = a.path ? `${a.path}/` : '';
  // 바로 가기(120000)는 내용이 다른 파일의 경로뿐이라 뺀다
  const all = tree.tree.filter((t) => t.type === 'blob' && t.mode !== '120000' && t.path.startsWith(root) && TARGET.test(t.path));
  const wanted = all.slice(0, MAX_FILES);
  const files: RepoFile[] = [];
  let next = 0;
  let failed = 0;
  let done = 0;
  const worker = async (): Promise<void> => {
    while (next < wanted.length) {
      const item = wanted[next++];
      try {
        if ((item.size ?? 0) > MAX_BYTES) throw new GitHubError('큰 파일');
        files.push({ path: item.path, text: await getText(a, item.path, signal) });
      } catch (e) {
        if (signal.aborted) throw e;
        failed++;
      }
      progress(++done, wanted.length);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return { files, found: all.length, failed, partial: tree.truncated };
}
