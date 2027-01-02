# 5만 달러의 조건 · ROAD TO $50K | databrew BREWMENTARY 001

## 운영 경로

중앙일보 디지털스페셜 491은 50k.databrew.co.kr로 이동한다. 본편은 CloudFront를 통해 비공개 S3 원본에서 제공된다. GitHub Pages는 별도 미러다. AWS 운영본을 수정하려면 지정된 경로에 대한 권한을 가진 배포 작업이 별도로 필요하다. 저장소에 키를 넣지 않는다.

- 기준 재생 시간은 278초다. 인트로 10초와 본편 음악을 유지했다. 제작진은 기획·제작 김원, 영상 정인혜·권다빈이다.
- web/index.html이 본편 전체 원본이다. web/src와 web/analysis.html은 분석 편집용 소스다. web/approved 아래에 직전 검증을 통과한 SSR HTML과 웹 번들을 고정했다. AWS는 simulator를 확장자 없는 HTML로 제공한다. Pages는 같은 내용을 simulator/index.html로 만든다.
- npm run build:analysis는 별도 분석 개발용이다. 편집 결과를 바로 배포하지 않는다. 분석 배포 시에는 렌더된 HTML과 JS·CSS 참조를 함께 갱신하고 검증한다.
- web/approved.json의 file은 https://50k.databrew.co.kr/ 기준 상대 경로다. source가 있는 파일은 저장소 버전을 사용한다. 외부 자산은 로컬에 동일 파일이 있으면 사용하고, 없으면 HTTPS로 가져온다. 각 파일은 SHA-256과 일치해야 한다. 다른 컴퓨터에서는 README의 절차를 사용한다.
- 외부 자산에는 media/road-intro-0438.mp4, media/score-0438.m4a, media/mobile/ 하위 파일, watch-0438.mp4, 사진·폰트·통계가 있다. 내려받기 이름은 BREWMENTARY-001-0438.mp4다. 기존 인트로 포스터와 시리즈 로고 파일명의 숫자는 미디어 식별자이므로 유지한다. 예전 미디어 URL은 호환을 위해 보존한다.
- 오프라인 복구 시 BREW_MEDIA_DIR을 원래 상대 경로가 보존된 미디어 사본으로 지정하고 BREW_OFFLINE=1로 빌드한다. 원본이 사라졌거나 새로운 버전으로 바뀌면 해당 판본의 보존본이 필요하다. 단순히 다른 파일로 해시를 다시 찍어서는 안 된다.

## 자동화와 변경 승인

1. 매월 15일 03:00 UTC 또는 수동 data 실행은 공식 자료 수집과 검증을 수행한다. 변경이 있는 경우에만 data-review/실행번호-시도번호 브랜치에 기록한다. main으로 자동 병합하거나 Pages 또는 AWS로 배포하지 않는다.
2. main 변경과 main에서의 수동 pages 실행은 지정 커밋으로 테스트하고 서명 대신 고정된 SHA-256 목록을 대조한다. 목록, 계산 테스트, 영상 시간 검증 중 하나라도 실패하면 Pages 작업은 중단된다. 작업에는 AWS 쓰기 권한이 없다.
3. 정정 시 작업 브랜치에서 HTML과 다운로드 영상의 문안을 함께 수정하고, 재생과 매체별 확인을 거친 뒤 목록을 갱신한다. 기존 자동 배포로 편집본을 덮어쓰지 않는다. 승인된 AWS 변경은 별도 배포 주체가 정적 파일과 영상, HTML 순으로 반영한다. 기존 객체는 이전 ETag를 조건으로 보호하고 변경한 URL의 캐시를 비운다. 통계 기준 변경은 기자 확인 대상이다.
4. 이전 GitHub판은 archive/brewmentary-003-0728-a839c0c에 있다. 이 이력은 현재 AWS 운영판의 복구 지점으로 사용할 수 없다. 운영 복구는 직전 278초판의 별도 백업에서 해당 파일과 캐시를 원복하고 두 종류의 재생 흐름을 확인한다.

## 표기 동기화와 검토판 분리

세 진입 페이지의 브라우저·공유 제목은 5만 달러의 조건 · ROAD TO $50K | databrew BREWMENTARY 001이다. 내려받기 JSON은 저장소의 web/public/data/road_to_50k_data.json을 사용한다. 기자 1차 교정본 02517db3과 달라진 JSON 항목은 metadata의 project, edition, runtime_seconds뿐이다. 통계 개정은 별도 편집 검토를 거친다. 직전 커밋의 외부 자산을 정확히 복원하려면 해당 커밋의 공개 JSON 또는 같은 SHA-256의 보관 사본을 사용한다.

웹 제작 원본은 main의 web/index.html이고, 기사의 정적 화면은 web/approved 아래에 있다. 과거 publish 브랜치의 작업 폴더와 데이터 검토용 review 브랜치는 공개본 빌드의 입력에서 제외한다. GitHub Actions는 정기 자료 수집과 Pages 배포를 분리한다. AWS는 별도 검증 뒤 지정 파일만 반영한다.
