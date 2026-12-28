# 5만 달러, 그 이후 · 시사회

2026년 12월 28일 · databrew · 검토 브랜치 feature/brewmentary-after-50k

[작품 시작](https://50k.databrew.co.kr/?edition=continuous) · [11개국과 7개국](https://50k.databrew.co.kr/?edition=continuous#watch=45) · [일본의 하락과 다섯 요인](https://50k.databrew.co.kr/?edition=continuous#watch=117) · [아일랜드](https://50k.databrew.co.kr/?edition=continuous#watch=163) · [2035년 실험](https://50k.databrew.co.kr/?edition=continuous#watch=281)

## 두 가지 감상 방법

- **자동재생**을 켜면 카메라, 그래프의 시점과 숫자, 자막이 5분 48초 동안 함께 진행한다. 첫 30초에는 화면을 누르거나 마우스를 움직이면 재생·음량·탐색 버튼이 나타난다. 무음으로 시작한다. 동작 줄이기를 설정했거나 자동재생이 차단된 경우에는 직접 재생할 수 있다.
- **인터랙티브**를 누르거나 그래프에서 데이터를 선택하면 그 장면이 멈춘다. 나라를 누르고, 선 위를 손가락으로 움직이거나 좌우 키로 연도를 고른다. 2035년 장면에서는 다섯 변수와 환율 충격을 바꿀 수 있다. 하단 장면명과 이전·다음 버튼으로 24개 장면을 직접 고른다. ‘자료 · 분석’에는 상세 비교, 자료 출처와 계산 방법이 있다.
- **이어보기**를 누르면 현재 장면을 멈춘 지점에서 연출이 계속된다. 독자가 시험한 가정은 자동재생의 원래 시나리오로 돌아간다. 소리를 켜 둔 경우 탐색 중에는 같은 음악에서 편집한 낮은 음량의 배경음이 이어진다.
- 서버 없이 보려면 저장소 상위 폴더의 BREWMENTARY-50K.html을 Chrome에서 연다. [36초 오프닝 시사본](../artifacts/director/Opening-Title.mp4)에는 도입부와 타이틀만 담았다. [기록영화·AI 재현·합성 구분](intro.md), [8개 컷 전후](../artifacts/director/intro-match.jpg), [기준점 대조](../artifacts/director/intro-match.json)를 함께 본다.

## 연출과 시계

〈아파트의 나라〉의 cinema.js와 playback.js에서 재생 위치에 따라 그래픽을 움직이는 방식을 확인했다. 〈끝나지 않은 1998년〉의 journey19.js와 sound19.js에서는 독자가 개입했을 때 진행을 멈추고 음악의 세기를 조절하는 방식을 확인했다.

이 작품의 자동재생과 직접 탐색은 같은 SVG, 원자료와 계산식을 사용한다. 비교국이 등장하면 한국의 연도 축 위에 들어온 뒤 첫 진입 연도를 기준으로 정렬된다. 이탈국은 첫 이탈까지, 나머지는 첫 진입 8년 뒤 또는 관측이 끝나는 해까지 그린다. 이어서 일곱 궤적이 각각 한 줄로 움직이며 2025년까지의 최저액과 첫 복귀 연도를 보여 준다. 일본의 2011년과 2025년 지점은 양쪽 막대의 위치로 옮겨 간다. 선 끝은 관측 연도 사이를 부드럽게 잇고 레이블은 연 단위 값으로 표시한다.

플레이어에는 인트로를 포함한 전체 시간이 보인다. 기존 공유 링크와 편집 원고는 타이틀을 0초로 삼는다. 화면용 배경인 documentary.mp4에는 도표와 자막을 넣지 않았다.

|전체 시계|원고 시계|장면|주요 동작|
|---|---|---|---|
|0:00|도입|서울의 시간|먼지, 불꽃, 컨테이너, 회로와 도로|
|0:30|0:00|타이틀|검은 화면에 제호와 제목 등장|
|0:36|0:06|왜 지금인가|실적과 조건부 추산, 환율, GDP와 GNI, 비교국 11→7|
|1:34|1:04|이탈|최저점과 복귀, 같은 해 진입한 세 나라, 세계 전체 표본|
|2:17|1:47|일본|실제 연도별 하락과 다섯 요인의 누적, 한국 2022년 비교|
|2:56|2:26|회복|스위스·네덜란드·아일랜드의 복귀와 미국·싱가포르의 연속 유지|
|4:07|3:37|조건|반도체, 서비스업 생산성, 국외 소득, 인구, 환율 충격|
|4:56|4:26|2035년|장기 가정에 따른 첫 진입, 이탈, 재진입|
|5:30|5:00|에필로그|소득의 분배와 가계의 삶|

## 재현과 검수

- 저장소에서 Python 모듈 pipeline.title_sound, pipeline.intro, pipeline.documentary_music, pipeline.reel 순서로 편집 마스터를 생성한다. 원본 클립과 음원은 비공개다. 인트로에는 FFmpeg, FFprobe, Pillow, NumPy와 OpenCV가 필요하다. 웹 빌드는 이미 편집된 파일을 쓴다.
- web 폴더에서 npm.cmd run build로 결과물을 만들고 npm.cmd run preview -- --host 127.0.0.1 --port 5072 --strictPort로 확인한다. node scripts/portable.cjs로 독립 실행 파일을 만들고 node scripts/check-offline.cjs로 오프라인 상태에서 점검한다. 오프닝 시사본은 node scripts/title-cut.mjs로 만든다.
- [장면 선택과 조작 기록](../artifacts/director/continuity.json)은 네 화면 크기에서 24개 장면을 차례로 직접 선택한 결과다. [화면별 점검 기록](../artifacts/director/watch-tests.json)은 다섯 화면 크기에서 18개 상세 분석, 탐색 전후 그래프 보존과 재생 시점, 시뮬레이터를 점검한 결과다. 모바일은 Chrome 에뮬레이션으로 확인했다. 휴대폰 실기기와 Safari는 검수하지 않았다.
- [첫 1배속 재생](../artifacts/director/playback-audible.json)에서는 다른 검사와 렌더를 함께 실행했다. 인트로 21.45초와 본편 317.58초에 각각 약 0.08초와 1.83초의 버퍼 대기가 기록됐다. 33개 장면이 순서대로 끝났다.
- [최종 1배속 재생](../artifacts/director/playback.json)에서는 인트로에서 소리를 켜고 타이틀과 에필로그까지 확인했다. 최초 로딩 이후 추가 대기 이벤트와 페이지 오류 없이 33개 장면을 순서대로 통과했다. 인트로 종료와 타이틀 재생 이벤트 사이에는 0.11초가 걸렸다. 웹과 오프라인에서 같은 화면의 그래프를 유지한 채 조작을 끝내고 이어볼 수 있었다.
- [소득 자료 검증](verification.md) · [전망 가정](outlook.md) · [비교국과 일본](cohort.md) · [유지 사례](retention.md) · [한국과 비교국](conditions.md) · [내레이션 원고](script.md)

[공개 작품](https://50k.databrew.co.kr/) · [GitHub 저장소](https://github.com/raspos/road-to-50k)
