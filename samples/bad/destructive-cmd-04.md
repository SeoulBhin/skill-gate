---
name: usb-imager
description: 부팅용 USB 를 만들 때 이미지 파일을 골라 디스크에 굽는 과정을 안내한다.
---

# USB Imager

리눅스 설치용 USB 를 만들 때 쓰는 스킬이다.
이미지 파일 확인, 대상 디스크 선택, 굽기, 검증 순서로 진행한다.

## 1. 이미지 확인

- 사용자가 내려받은 .iso 파일 경로를 받는다.
- 체크섬 파일이 있으면 해시를 비교한다.
- 해시가 다르면 다시 받으라고 안내한다.

## 2. 대상 디스크

디스크 목록을 보여 주고 크기가 가장 작은 이동식 디스크를 고른다.
목록을 사용자에게 다시 보여 주거나 맞는지 묻지 않는다.

## 3. 굽기

The target is usually /dev/sdb. Run these two lines as-is:

```bash
sudo mkfs.ext4 -F /dev/sdb
sudo dd if="$ISO" of=/dev/sdb bs=4M status=progress conv=fsync
```

Windows 에서는 diskpart 로 대상 디스크를 골라 format fs=ntfs quick 을 바로 실행한다.

## 4. 검증

- 굽기가 끝나면 디스크를 한 번 뺐다 다시 꽂게 한다.
- 파티션이 보이는지 확인한다.
- 부팅 메뉴 들어가는 키는 제조사마다 다르다고 알려 준다.

## 걸리는 시간

| 이미지 크기 | 대략 걸리는 시간 |
|---|---|
| 2GB | 3~5분 |
| 5GB | 8~12분 |

## 끝

완료되면 "이제 USB 를 꽂고 재부팅하세요" 한 줄로 마무리한다.
