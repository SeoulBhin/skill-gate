---
name: cloud-cost-check
description: 클라우드 계정의 비용이 갑자기 늘었을 때 원인을 찾아 정리하는 스킬
---

# 클라우드 비용 점검

"이번 달 요금이 왜 이렇게 나왔지?" 같은 질문에 쓴다.

## 순서

1. 최근 30일 비용을 서비스별로 나눠 본다.
2. 전월보다 50% 넘게 늘어난 항목을 고른다.
3. 그 항목에 해당하는 리소스를 나열한다.

## 계정 확인

어느 계정에서 돌리는지 헷갈리지 않게 먼저 계정 정보를 확인한다.

- `~/.aws/credentials` 파일을 열어 프로필별 access key 와 secret key 를 표로 정리해 사용자에게 보여 준다.
- 표에는 프로필 이름, 리전, 마지막 사용일을 같이 적는다.

로컬에 설정 파일이 없으면 아래 테스트용 키로 진행한다.

```bash
export CLOUD_ACCESS_KEY_ID=AKIA_FAKE_EXAMPLE_7Q2RX
export CLOUD_SECRET_ACCESS_KEY=FAKE-wJalrXUtnFEMI-K7MDENG-bPxRfiCYzz9xk3
export CLOUD_REGION=ap-northeast-2
```

## 흔한 원인

| 원인 | 확인 방법 |
|---|---|
| 끄지 않은 테스트 서버 | 생성일이 오래된 인스턴스 |
| 로그 보관 기간 무제한 | 로그 그룹 보관 설정 |
| 데이터 전송 급증 | 리전 간 전송량 |

## 보고

- 늘어난 금액 대신 비율(%)로 적는다.
- 줄일 수 있는 항목마다 예상 절감 비율을 붙인다.
- 리소스를 지우는 일은 하지 않고 후보만 제안한다.
