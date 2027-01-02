# 5만 달러의 조건 · ROAD TO $50K | databrew BREWMENTARY 001

## 검토판과 운영판

기자 1차 교정본은 02517db3ab9968f27cc720041554f5ce2240515e이다. 데이터 검토 기준은 review/001-gpt-data이며, 출고 후보 review/001-p1은 이 브랜치에서 분기했다. 2027년 1월 2일 환율 실험의 자막·그래프 설명을 보완하고, web/tests/film-scene.test.mjs에 판정 분기 회귀 테스트를 추가했다. web/approved.json의 index.html SHA-256 목록도 갱신했다. 출고 승인 전에는 main에 병합하지 않는다. 4분 38초 영상과 음원은 수정하지 않았다. AWS 운영본도 변경하지 않았다.

## 독립 재검증

Python 3.12와 Node 22.18 이상에서 저장소 루트 기준으로 실행한다. GitHub Pages의 경로와 서비스 도메인은 다르다. 외부 자산의 복원은 [제작 기록](edition-001.md)을 따른다.

```sh
python -m pip install -r requirements.txt
python -m pytest -q tests
python -m pipeline.edition_guard verify
python -m pipeline.documentary_models
cd web
npm ci
npm test
npm run build
```

마지막 명령은 web/approved.json의 전체 파일과 SHA-256을 확인한다. 113개 중 일부 영상·사진은 기존 주소에서 가져온다. web/scripts/audit-001.mjs는 빌드한 페이지와 14개국 원표, 실제 내려받기 JSON, 심화 분석용 두 데이터 모듈, 시뮬레이터를 대조한다. AUDIT_RESULT에 기록할 파일 경로를 지정할 수 있다. 검증 대상과 부동소수점 허용오차는 소스에서 확인할 수 있다. LMDI 잔차 한도는 0.000001달러다.

## 원자료와 가공

- 세계은행 WDI는 data/raw/wb_지표명.json의 records에서 국가·연도를 묶는다. NY.GNP.MKTP.CD를 SP.POP.TOTL로 나눈 값을 쓴다. 1970~2025년 기존 소득 비교표의 14개국을 추적했다. 이 표를 처음 구성한 별도 선발 규칙은 기록에서 확인하지 못했다. 전체 경제권의 독립적인 경로 분석은 web/public/edition/paths.json에 있다.
- pipeline/peer_review.py는 최초 진입 이듬해부터 10년을 확인한다. 결측 기간은 제외한다. pipeline/narratives.py는 data/raw/dna_country_narratives.json의 문장과 WDI 원표를 결합한다. 같은 기간에 측정되지 않은 지표는 구분한다. 근거를 잃은 과거 품목별 비중·순위는 인용하지 않는다.
- data/raw/bok_ecos_reference.json은 수집 시각, 공표 시점, 공표 상태, 지표별 자료와 단위를 구분한다. 한국은행 국내 공표값과 WDI 비교값을 별도 보관한다. 한국은행 200Y101의 2021~2025년 명목 GNI/GDP 산술평균을 2027년 조건부 GDP에 한 번 적용한다. 두 환율 충격은 같은 소득에 한 번씩 적용한다.
- 공식 자료는 data/edition-001.lock.json과 web/approved.json으로 고정한다. 내부 시험에서는 임시 폴더에 가공 결과를 재생성하고 수집 시각과 구별되는 처리 시각을 제외한 필드를 전수 대조한다. 검토 브랜치에서 가공본이 필요하면 python -m pipeline.process_data를 실행한다. 자동 작업은 고정 목록을 갱신하지 않는다.
- 편집 단계에서만 web 폴더의 npm run build:analysis, node scripts/prepare-review.mjs로 확정 후보를 만든다. 과거 번들은 Git에 보관하며 새 빌드의 목록에는 포함하지 않는다. 기준 자료와 후보 차이를 검토한 뒤 명시적으로 python -m pipeline.edition_guard prepare-editorial-review를 루트에서 실행해 새 기준 목록을 만든다. 변경 전후, 공표 근거와 범위, 기자 승인 기록 없이 운영판을 갱신하지 않는다.

## 월간 후보

매월 15일 한국 시각 정오에 WDI·IMF 수집 후 한국은행 원표를 확인한다. ECOS_API_KEY는 GitHub Actions Secret으로 등록한다. 인증키를 파일에 기록하지 않는다. 키가 없거나 응답 오류 또는 개정이 있으면 수집 상태와 가능한 비교 자료를 작업 산출물에 저장하고 중단한다. 설계상 ECOS 최신값을 임의 대체하지 않는다. 검증 가능한 경우에만 원표와 가공본을 data-review/실행번호-시도번호에 올린다. 편집자는 artifacts/data-review/diff.json에서 이전·현재 값과 날짜를 확인한다. 심화 분석의 적용 시점은 후보 검토 뒤 결정한다. 공개 심화 분석의 통계와 본편의 기준이 달라질 때는 변경 공지를 함께 검토한다. 별도 검증 없는 자동 병합, 본편 갱신 및 운영 배포는 없다.
