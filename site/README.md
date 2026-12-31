# MOVENT 화면

[movent.kr](https://movent.kr)의 화면 코드입니다. 한국과 미국 주식의 거래대금이 그 종목의 평소보다 얼마나 늘었는지 보여줍니다.

## 어떻게 돌아가나
1. 저장소의 수집 작업이 장 마감 뒤 `data/`를 갱신합니다.
2. 수집이 끝나면 `Publish MOVENT site` 작업이 모든 페이지를 HTML 파일로 미리 만듭니다.
3. 만든 파일을 GitHub Pages에 올립니다. 방문할 때 계산하는 서버는 없습니다.

한 번 만들 때는 자료 커밋 하나만 사용합니다. 페이지 하나라도 만들지 못하거나 자료 버전이 다르면 올리지 않고, 기존 화면을 그대로 둡니다.

## 직접 실행하기
```bash
pnpm install
pnpm dev
```

`pnpm build`는 전체 페이지를 `out/`에 만듭니다. 종목 몇 개만 만들려면 `MOVENT_PAGES=20 pnpm build`를 사용하세요.
