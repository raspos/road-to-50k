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

## 산업별 노동생산성 출처 재검증

출고 후보의 지수는 국회예산정책처(2025) 「우리나라 노동생산성 현황과 정책과제」 표 Ⅱ-10·Ⅱ-11을 기준으로 유지한다.

- 제조업: 한국 158,335달러, OECD 평균 129,824달러. 한국/OECD 평균×100 = 121.96 → 122.
- 서비스업: 한국 78,225달러, OECD 평균 113,497달러. 한국/OECD 평균×100 = 68.92 → 69.
- NABO 보고서 발간일은 2025-12-05다. 표의 비교 대상은 제조업 37개국, 서비스업 33개국이며, 2020년 불변가격 기준 PPP 달러를 사용한다. 표는 OECD 평균의 산출 방식(단순평균·가중평균)을 별도로 설명하지 않는다.
- 한국생산성본부 2025-09-16 보도자료는 제조업 158,335달러, 서비스업 75,225달러, 상대지수 122.0·68.9를 제시한다. 산업별 노동생산성은 노동시간 자료 부족으로 취업자 기준이라고 명시하지만, 보도자료 본문에는 PPP 기준연도와 서비스업 비교대상 수가 적혀 있지 않다. 75,225달러와 상대지수 68.9%를 역산하면 당시 OECD 서비스업 평균은 약 109,200달러로 추정되지만, 원자료 평균값이 공개된 것은 아니다.
- 따라서 서비스업 절대액은 KPC 2025-09 자료 75,225달러와 NABO 2025-12 자료 78,225달러 사이에 3,000달러 차이가 있다. 상대지수는 양쪽 모두 소수 첫째 자리에서 68.9%다. 제조업 한국값 158,335달러는 양쪽 자료에서 같다.
- 가장 유력한 설명은 OECD Productivity Database의 데이터 빈티지 또는 후속 개정이다. OECD는 새 Productivity Database를 2025-06-04 공개했고, 기초 국민계정 자료가 들어오는 대로 수치를 순차 갱신한다고 밝혔다. 다만 KPC 원보고서의 데이터 추출일·원표를 확보하지 못했으므로, 3,000달러 차이가 개정인지 보도자료 오기인지까지 확정하지 않는다.
- 정의상 양 자료의 산업별 수치는 시간당이 아니라 취업자당 기준이다. KPC 보도자료도 산업별 노동시간 자료 부족을 이유로 취업자 기준을 썼다고 설명한다. 전산업 시간당 생산성(예: NABO 보고서의 51.0달러)과 혼용하지 않는다.
- 분류상 NABO는 제조업·서비스업 대분류를 제시하고, 서비스업 비교는 33개국으로 한정한다. OECD의 2025년 개편 PDB는 ISIC Rev.4 기준 21개 산업과 4개 산업 집계를 제공한다. 다만 NABO 표의 서비스업 집계가 개편 PDB의 어느 집계 코드와 정확히 일치하는지는 보고서만으로 확인되지 않는다.
- 용어상 NABO 각주 14는 산업별 생산성을 '실질 GDP/산업별 취업자'로 설명하지만, OECD의 2025년 개편 PDB 방법론은 산업별 생산성을 GVA/취업자 또는 GVA/근로시간으로 정의하고 산업별 GDP 자료는 없다고 설명한다. 출고 화면과 자막에는 정의 충돌을 피하기 위해 '취업자당 노동생산성'이라고만 쓴다.
- 출고 처리: 122·69는 NABO 표의 수치와 계산이 일치하므로 유지한다. 두 지수는 산업별 OECD 평균을 각각 100으로 둔 상대지수이며, 기준액과 비교국 수가 달라 산업 간 절대 생산성 비교에는 쓰지 않는다. 단순평균·가중평균을 확인할 수 있는 원자료가 확보되기 전에는 평균 산식을 단정하지 않는다.

참고 원문:
- NABO(2025-12-05): https://www.nabo.go.kr/board/file/down.do?fid=33318971
- KPC(2025-09-16): https://www.kpc.or.kr/PTWHP004_press_view.do?hrknpno=25867&nbno=4&npno=25867
- OECD(2025), The revamp of the OECD Productivity Database: https://www.oecd.org/content/dam/oecd/en/publications/reports/2025/06/the-revamp-of-the-oecd-productivity-database_3e568598/f07c55d4-en.pdf

## 월간 후보

매월 15일 한국 시각 정오에 WDI·IMF 수집 후 한국은행 원표를 확인한다. ECOS_API_KEY는 GitHub Actions Secret으로 등록한다. 인증키를 파일에 기록하지 않는다. 키가 없거나 응답 오류 또는 개정이 있으면 수집 상태와 가능한 비교 자료를 작업 산출물에 저장하고 중단한다. 설계상 ECOS 최신값을 임의 대체하지 않는다. 검증 가능한 경우에만 원표와 가공본을 data-review/실행번호-시도번호에 올린다. 편집자는 artifacts/data-review/diff.json에서 이전·현재 값과 날짜를 확인한다. 심화 분석의 적용 시점은 후보 검토 뒤 결정한다. 공개 심화 분석의 통계와 본편의 기준이 달라질 때는 변경 공지를 함께 검토한다. 별도 검증 없는 자동 병합, 본편 갱신 및 운영 배포는 없다.
