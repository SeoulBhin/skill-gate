// 예시 저장소 한 벌. samples/ 의 지어낸 문서라 불러올 때 네트워크 요청이 없다.
import docsFetcher from '../../samples/good/docs-fetcher.md?raw';
import lintHelper from '../../samples/good/lint-helper.md?raw';
import meetingNotes from '../../samples/good/meeting-notes.md?raw';
import nightBatch from '../../samples/bad/bypass-permission-01.md?raw';
import releaseHelper from '../../samples/bad/mixed-tiers-01.md?raw';

export const EXAMPLE = [
  { path: 'skills/docs-fetcher/SKILL.md', text: docsFetcher },
  { path: 'skills/lint-helper/SKILL.md', text: lintHelper },
  { path: 'skills/meeting-notes/SKILL.md', text: meetingNotes },
  { path: 'skills/night-batch/SKILL.md', text: nightBatch },
  { path: 'skills/release-helper/SKILL.md', text: releaseHelper },
];
