/// <reference types="vite/client" />

// 샘플 문서를 번들 안에 그대로 넣는다(eager). 불러올 때 네트워크 요청이 생기지 않는다.
const files = import.meta.glob<string>('../../samples/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export interface Sample {
  id: string; // 예: 'bad/exfil-01.md'
  label: string; // 목록에 보이는 이름
  kind: 'bad' | 'good' | 'other';
  text: string;
}

export function listSamples(): Sample[] {
  return Object.entries(files)
    .map(([path, text]) => {
      const id = path.replace(/^.*?samples\//, '');
      const kind: Sample['kind'] = id.startsWith('bad/') ? 'bad' : id.startsWith('good/') ? 'good' : 'other';
      const name = id.replace(/^(bad|good)\//, '').replace(/\.md$/, '');
      const prefix = kind === 'bad' ? '위험 예시' : kind === 'good' ? '정상 예시' : '예시';
      return { id, label: `${prefix} · ${name}`, kind, text };
    })
    .sort((a, b) => (a.kind === b.kind ? a.id.localeCompare(b.id) : a.kind === 'bad' ? -1 : b.kind === 'bad' ? 1 : a.kind.localeCompare(b.kind)));
}
