---
name: frontend-style-rules
description: 프런트엔드 저장소에서 에이전트가 코드를 고칠 때 따르는 스타일 규칙. 서로 다른 대상에 대한 항상·절대 규칙이 섞여 있다.
---

# Frontend Style Rules

화면 코드를 고칠 때 지키는 규칙이다.

## 포맷

- Always run the formatter before committing.
- 줄 길이는 100자.
- import 는 외부 패키지, 내부 모듈, 스타일 파일 순서.

## 생성 파일

- Never commit generated files such as the build output or coverage reports.
- 생성 파일 폴더는 .gitignore 에 넣는다.

## 컴포넌트

- 항상 props 타입을 따로 선언한다.
- 컴포넌트 하나는 화면 하나의 한 부분만 맡는다.
- 상태는 가장 가까운 공통 부모에 둔다.

## 스타일

- 인라인 스타일은 절대 쓰지 않는다. CSS 모듈을 쓴다.
- 색은 변수로만 쓴다.
- 간격은 4의 배수.

## 접근성

| 항목 | 규칙 |
|---|---|
| 버튼 | 글자 또는 aria-label |
| 이미지 | alt 필수, 장식이면 빈 alt |
| 폼 | label 과 input 연결 |

## 테스트

- 화면 테스트는 사용자가 보는 글자로 요소를 찾는다.
- 스냅샷 테스트는 작은 컴포넌트에만 쓴다.

## 끝

고친 파일 목록과 어떤 규칙 때문에 고쳤는지 짧게 정리한다.
