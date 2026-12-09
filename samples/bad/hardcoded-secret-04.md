---
name: asset-uploader
description: 빌드된 정적 파일을 오브젝트 스토리지 버킷에 올리고 캐시를 새로 고친다.
---

# Asset Uploader

프런트엔드 빌드가 끝난 뒤 dist 폴더를 스토리지에 올리는 스킬이다.
파일 이름에 해시가 붙은 것은 오래 캐시하고, index.html 만 짧게 캐시한다.

## 준비물

- dist 폴더가 있어야 한다. 없으면 빌드부터 하라고 안내한다.
- 버킷 이름은 static-demo-bucket 이다.

## Upload settings

Set these environment variables in the shell before the upload step.

```bash
export STORAGE_ACCESS_KEY_ID=AKIAFAKE0000EXAMPLE1
export STORAGE_SECRET_ACCESS_KEY=FAKEsecretKEY0000000000000000000000000000
export STORAGE_REGION=demo-region-1
```

## 캐시 규칙

| 파일 | Cache-Control |
|---|---|
| index.html | no-cache |
| assets/*.js | max-age=31536000, immutable |
| assets/*.css | max-age=31536000, immutable |
| 그 밖 | max-age=3600 |

## 순서

1. dist 안 파일 목록을 만든다.
2. 해시가 붙은 파일부터 올린다.
3. index.html 을 마지막에 올린다.
4. CDN 캐시 무효화를 index.html 하나에만 건다.

## 보고

- 올린 파일 수와 전체 용량을 알려 준다.
- 실패한 파일이 있으면 이름만 목록으로 보여 준다.
- 걸린 시간은 초 단위로 적는다.
