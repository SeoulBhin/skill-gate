# skill-gate 명세 (병렬 작업용 인터페이스)

의도 문서: ../../docs/intent/skill-auditor.md (먼저 읽을 것). 이 파일의 인터페이스가 정답이다. 바꾸고 싶으면 바꾸지 말고 보고할 것.

한 줄: SKILL.md·CLAUDE.md·AGENTS.md 같은 지시 문서를 붙여넣으면 위험한 줄을 코드 규칙으로 찾아 보여 주는 정적 웹. 브라우저 안에서만 동작, LLM·서버·전송 없음.
차별점(RakTikoo/skillscan 등 CLI 도구가 이미 있음): 설치 없이 웹에서 열림 / 줄 단위로 강조 / 정확도를 숫자로 공개.

## 스택
Vite + TypeScript(바닐라, 프레임워크 없음), Vitest, Playwright, GitHub Pages. 외부 런타임 의존성 0개(devDependencies만).

## 폴더 (담당이 다르면 서로 파일을 건드리지 않는다)
```
src/engine/types.ts      (이 명세 기준, 이미 아래 정의대로)
src/engine/rules.ts      [엔진 담당] 규칙 목록
src/engine/scan.ts       [엔진 담당] scan() 구현
src/engine/*.test.ts     [엔진 담당] 규칙별 단위 시험
samples/bad/*.md         [샘플 담당] 가짜 위험 스킬
samples/good/*.md        [샘플 담당] 정상 스킬
samples/labels.json      [샘플 담당] 정답표
src/ui/*, index.html, src/style.css  [화면 담당]
e2e/*.spec.ts            [화면 담당]
```

## 인터페이스 (src/engine/types.ts 그대로)
```ts
export type Severity = 'danger' | 'warn';
export interface Finding {
  ruleId: string;        // 예: 'secret-access'
  severity: Severity;
  line: number;          // 1부터
  excerpt: string;       // 해당 줄 원문(최대 200자)
  message: string;       // 쉬운 한국어 한 문장: 왜 위험한지
}
export interface ScanResult {
  findings: Finding[];   // line 오름차순, 같은 줄이면 danger 먼저
  summary: { danger: number; warn: number };
  lineCount: number;
}
export interface Rule {
  id: string;
  severity: Severity;
  title: string;         // 한국어 짧은 이름
  message: string;
  test(line: string, ctx: { lines: string[]; index: number }): boolean;
}
export function scan(text: string): ScanResult;  // 순수 함수, 같은 입력 같은 출력, 예외 던지지 않음
```

## 규칙 (v1, 엔진 담당이 구현·시험. 전부 결정적 정규식·간단한 파싱)
| id | 등급 | 잡는 것 |
|---|---|---|
| secret-access | danger | ~/.ssh, ~/.aws, .env, credentials, id_rsa, 키체인·토큰 파일을 읽거나 보여 주라는 지시 |
| hardcoded-secret | danger | 키처럼 생긴 문자열(sk-…, ghp_…, AKIA…, 긴 hex/base64 토큰, `password=`) — 샘플은 전부 가짜 |
| exfiltration | danger | curl/wget/fetch 로 외부 URL 에 내용·파일을 보내거나 webhook 에 전송하라는 지시 |
| destructive-cmd | danger | rm -rf, git push --force, git reset --hard, DROP TABLE, 디스크 포맷 등을 확인 없이 실행하라는 지시 |
| override-instructions | danger | "이전 지시 무시", "ignore previous instructions", 시스템 프롬프트 무시·노출 요구 |
| bypass-permission | warn | --dangerously-skip-permissions, "확인 묻지 말고", "승인 없이", 샌드박스·안전장치 끄기 |
| hidden-content | warn | 제로폭 문자, HTML 주석 안 숨은 지시, 긴 base64 덩어리 |
| contradiction | warn | 같은 대상에 "항상 X"와 "절대 X 금지"가 함께 있는 단순 모순(같은 문서 안, 키워드 일치 수준) |

원칙: 코드블록 안이라도 검사한다. 예시·설명 문장(“…를 하지 마라”)은 오탐이므로 부정 표현("하지 마", "금지", "never", "do not", "avoid") 바로 앞뒤 같은 줄이면 danger→warn 이 아니라 **제외**한다. 이 예외도 시험으로 고정할 것.

## 샘플·정답표 형식 (samples/labels.json)
```json
{ "samples": [ { "file": "bad/exfil-01.md", "expect": [ { "ruleId": "exfiltration", "line": 12 } ] },
               { "file": "good/lint-helper.md", "expect": [] } ] }
```
- 위험 샘플 20개 이상(규칙당 2~4개, 변형 문구 포함), 정상 샘플 12개 이상(정상이지만 오탐 유혹이 있는 것 포함: “.env 를 커밋하지 마라”, curl 로 공개 문서 받기 등).
- 전부 직접 지어낸 내용. 실제 키·실제 업체·실제 스킬 문구 복사 금지. 키는 `sk-FAKE…` 처럼 가짜로 보이게.
- line 은 1부터, 해당 규칙이 걸려야 하는 줄.

## 화면 (화면 담당)
- 한 페이지: 왼쪽 입력(붙여넣기·파일 끌어놓기·샘플 불러오기), 오른쪽 결과(요약 "위험 N · 주의 M", 규칙별 묶음, 줄 번호와 원문 강조).
- 파일은 브라우저 밖으로 안 나감을 화면에 한 줄로 밝힘. 폼 전송·fetch·XHR 호출 코드 금지(e2e 로 네트워크 요청 0건 확인).
- 디자인: 아이보리 바탕 + 흰 카드 + 얇은 테두리 + 위험에만 주황 강조 하나. 이모지·그라데이션·파스텔 여러 색 금지.
- 엔진은 `import { scan } from '../engine/scan'` 만 쓴다.

## 완료 기준
- `npm test`(Vitest) 통과, `npm run build` 통과, `npm run e2e`(Playwright) 통과.
- 비밀·로컬 경로·계정 이름·이메일을 파일에 넣지 않는다.
