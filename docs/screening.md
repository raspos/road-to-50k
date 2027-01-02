> 이전 제작 기록입니다. 현재 〈5만 달러의 조건〉은 BREWMENTARY 001, 04:38입니다. [현행 기술 문서](edition-001.md)를 기준으로 복구하세요.

# 5만 달러, 그 이후 · 시사회

2026년 12월 28일 · databrew · 검토 브랜치 feature/brewmentary-after-50k

[작품 시작](https://50k.databrew.co.kr/?edition=continuous) · [11개국과 7개국](https://50k.databrew.co.kr/?edition=continuous#watch=45) · [일본의 하락과 다섯 요인](https://50k.databrew.co.kr/?edition=continuous#watch=117) · [아일랜드](https://50k.databrew.co.kr/?edition=continuous#watch=163) · [2035년 실험](https://50k.databrew.co.kr/?edition=continuous#watch=281)

## 두 가지 감상 방법

- 무음으로 오프닝이 시작한다. 화면을 건드리거나 마우스를 움직이면 소리와 재생 버튼이 보인다. 자동재생을 선택하면 직접 끄지 않은 한 소리가 켜지고 끝까지 5분 48초의 여정을 따라간다.
- 오프닝이 끝나면 야경에 머문다. 인터랙티브를 선택하거나 직접 스크롤하면 앞뒤로 이동할 수 있다. 연도와 국가를 고르고 환율, 다섯 가지 소득 요인, 2035년의 조건을 확인한다. 자료와 계산 방법은 ‘자료 · 분석’에서 펼친다.
- 자동 진행을 손으로 잠시 멈추면 마지막 조작 후 4초 뒤 같은 지점에서 이어진다. 대기를 취소하거나 인터랙티브를 고르면 직접 다시 재생할 때까지 기다린다. 탐색 음량은 낮아지고 복귀 시 원래 시점에 맞춰 음악과 기본 시나리오가 이어진다.
- [30초 오프닝 시사본](../artifacts/director/Opening-Title.mp4) · [기록영화와 AI 재현 구분](intro.md) · [장면 전환](../artifacts/director/intro-match.jpg) · [도로에서 한강으로](../artifacts/director/intro-river.jpg) · [기준점 대조](../artifacts/director/intro-match.json)

## 연출과 시계

〈아파트의 나라〉의 cinema.js와 playback.js에서 재생 위치에 따라 그래픽을 움직이는 방식을 확인했다. 〈끝나지 않은 1998년〉의 journey19.js와 sound19.js에서는 독자가 개입했을 때 진행을 멈추고 음악의 세기를 조절하는 방식을 확인했다.

이 작품의 자동재생과 직접 탐색은 같은 SVG, 원자료와 계산식을 사용한다. 비교국이 등장하면 한국의 연도 축 위에 들어온 뒤 첫 진입 연도를 기준으로 정렬된다. 이탈국은 첫 이탈까지, 나머지는 첫 진입 8년 뒤 또는 관측이 끝나는 해까지 그린다. 이어서 일곱 궤적이 각각 한 줄로 움직이며 2025년까지의 최저액과 첫 복귀 연도를 보여 준다. 일본의 2011년과 2025년 지점은 양쪽 막대의 위치로 옮겨 간다. 선 끝은 관측 연도 사이를 부드럽게 잇고 레이블은 연 단위 값으로 표시한다.

[비교와 연출 설계](direction.md)에 자세한 흐름을 기록했다. 기존 공유 링크와 편집 원고는 인트로가 끝나는 시점을 0초로 삼는다.

|전체 시계|원고 시계|장면|주요 동작|
|---|---|---|---|
|0:00|도입|서울의 시간|먼지, 불꽃, 컨테이너, 회로와 도로|
|0:25|도입|타이틀|서울의 하늘에 제호와 제목 등장|
|0:36|0:06|왜 지금인가|실적과 조건부 추산, 환율, GDP와 GNI|
|1:15|0:45|이탈|비교국 11→7, 최저점과 복귀, 같은 해 진입한 세 나라, 세계 전체 표본|
|2:17|1:47|일본|실제 연도별 하락과 다섯 요인의 누적, 한국 2022년 비교|
|2:56|2:26|회복|스위스·네덜란드·아일랜드의 복귀와 아일랜드의 GDP와 GNI 차이|
|3:40|3:10|유지|소득 하락에 대한 여유, 미국과 싱가포르, 취업자당 생산|
|4:07|3:37|조건|반도체, 서비스업 생산성, 국외 소득, 인구, 환율 충격|
|4:56|4:26|2035년|장기 가정에 따른 첫 진입, 이탈, 재진입|
|5:30|5:00|에필로그|2035년의 질문과 새로운 출발선|

## 재현과 검수

- 저장소에서 Python 모듈 pipeline.title_sound, pipeline.intro, pipeline.documentary_music, pipeline.reel 순서로 편집 마스터를 생성한다. 원본 클립과 음원은 비공개다. 인트로에는 FFmpeg, FFprobe, Pillow, NumPy와 OpenCV가 필요하다. 웹 빌드는 이미 편집된 파일을 쓴다.
- web 폴더에서 npm.cmd run build로 결과물을 만들고 npm.cmd run preview -- --host 127.0.0.1 --port 5072 --strictPort로 확인한다. node scripts/portable.cjs로 독립 실행 파일을 만들고 node scripts/check-offline.cjs로 오프라인 상태에서 점검한다. 오프닝 시사본은 node scripts/title-cut.mjs로 만든다.
- node scripts/continuity.mjs로 양방향 스크롤, 그래프 객체 보존, 다섯 변수, 음악과 재개를 점검한다. node scripts/watch-review.mjs로 화면 크기 다섯 가지를 대조한다. 모바일은 Chrome 에뮬레이션이며 실제 단말기와 Safari는 별도 확인이 필요하다.
- node scripts/playback.mjs는 Chrome에서 처음부터 끝까지 정상 속도로 재생하면서 화면 53개와 초 단위 음량을 기록한다. PUBLIC_URL 환경 변수를 지정하면 continuity와 playback을 운영 주소에서도 실행할 수 있다. [로컬 재생 기록](../artifacts/director/playback.json) · [화면별 점검](../artifacts/director/watch-tests.json)
- [소득 자료 검증](verification.md) · [전망 가정](outlook.md) · [비교국과 일본](cohort.md) · [유지 사례](retention.md) · [한국과 비교국](conditions.md) · [내레이션 원고](script.md)

[공개 작품](https://50k.databrew.co.kr/) · [GitHub 저장소](https://github.com/raspos/road-to-50k)
