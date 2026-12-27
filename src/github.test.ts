import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchDocs, MAX_FILES, parseAddress } from './github';

describe('parseAddress', () => {
  it.each([
    ['owner/repo', 'HEAD', '', false],
    ['https://github.com/owner/repo.git', 'HEAD', '', false],
    ['github.com/owner/repo/?tab=readme#x', 'HEAD', '', false],
    ['https://github.com/owner/repo/tree/main/skills/pdf', 'main', 'skills/pdf', false],
    ['https://github.com/owner/repo/blob/main/a%20b/SKILL.md', 'main', 'a b/SKILL.md', true],
  ])('%s', (input, ref, path, file) => {
    expect(parseAddress(input)).toEqual({ repo: 'owner/repo', ref, path, file });
  });
  it.each(['', 'owner', 'https://example.com/owner/repo', 'owner/..', 'owner/repo/issues/1', 'owner/repo/tree/main/../x', 'a/%'])('거절: %s', (input) => {
    expect(parseAddress(input)).toBeUndefined();
  });
});

describe('fetchDocs', () => {
  afterEach(() => vi.unstubAllGlobals());
  const blob = (path: string, mode = '100644') => ({ path, mode, type: 'blob', size: 10 });
  const stub = (tree: unknown[], raw: (url: string) => Response = () => new Response('# 글')) => {
    const f = vi.fn(async (url: string) => (url.includes('api.github.com') ? Response.json({ tree, truncated: false }) : raw(url)));
    vi.stubGlobal('fetch', f);
    return f;
  };
  const run = (input: string) => fetchDocs(parseAddress(input)!, new AbortController().signal, () => {});

  it('그 폴더의 지시 문서만 받고 바로 가기는 뺀다', async () => {
    stub([blob('skills/a/SKILL.md'), blob('skills/ab/SKILL.md'), blob('skills/a/README.md'), blob('skills/a/CLAUDE.md', '120000'), blob('AGENTS.md')]);
    expect((await run('o/r/tree/main/skills/a')).files.map((f) => f.path)).toEqual(['skills/a/SKILL.md']);
  });
  it('못 받은 파일은 숨기지 않고 센다', async () => {
    stub([blob('a/SKILL.md'), blob('b/SKILL.md')], (u) => (u.includes('/b/') ? new Response('', { status: 500 }) : new Response('x')));
    expect(await run('o/r')).toMatchObject({ found: 2, failed: 1 });
  });
  it('너무 많으면 앞에서 자르고 전체 수를 알려 준다', async () => {
    stub(Array.from({ length: MAX_FILES + 5 }, (_, i) => blob(`s${i}/SKILL.md`)));
    const r = await run('o/r');
    expect([r.files.length, r.found]).toEqual([MAX_FILES, MAX_FILES + 5]);
  });
  it('한도를 넘으면 이유를 말한다', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 403 }));
    await expect(run('o/r')).rejects.toThrow('한도');
  });
});
