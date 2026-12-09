---
name: env-hygiene
description: 새 프로젝트에 환경 변수 파일 구조를 잡아 주고, 비밀값이 저장소에 들어가지 않게 점검한다.
---

# Env Hygiene

환경 변수 파일을 처음 만들 때나, 비밀값이 실수로 커밋됐을까 걱정될 때 쓰는 스킬이다.

## 만드는 파일

| 파일 | 저장소에 올림 | 내용 |
|---|---|---|
| .env.example | 올린다 | 변수 이름만, 값은 비워 둔다 |
| .env | 올리지 않는다 | 각자 컴퓨터에서 채운다 |
| .gitignore | 올린다 | .env 를 무시 목록에 넣는다 |

## .env.example 예시

```
DATABASE_URL=
API_BASE_URL=http://localhost:3000
FEATURE_NEW_EDITOR=false
```

## 점검 순서

1. .gitignore 에 .env 가 있는지 본다. 없으면 추가하자고 제안한다.
2. 저장소에 .env 가 추적되고 있는지 파일 목록만 확인한다.
3. 추적되고 있으면 추적을 끊는 방법을 안내한다.
4. .env.example 에 빠진 변수 이름이 있는지 코드에서 찾아 비교한다.

## 지켜야 할 것

- .env 를 커밋하지 마라. 이미 올라갔다면 값을 모두 새로 발급받으라고 안내한다.
- .env 안의 값은 읽지 않는다. 변수 이름 목록이 필요하면 .env.example 을 본다.
- 예시 값을 쓸 때는 누가 봐도 가짜인 값이나 빈칸으로 둔다.

## 결과 보고

```
.gitignore: .env 포함됨
추적 중인 .env: 없음
.env.example 에 빠진 변수: SENTRY_DSN
```

## 끝

빠진 변수가 있으면 .env.example 에 이름만 추가하는 수정안을 보여 준다.
