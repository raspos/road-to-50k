# ROAD TO $50K | 대한민국 소득 5만 달러의 조건

**한국은 어떻게 5만 달러 국가가 될 수 있을까.** — databrew 독립 데이터저널리즘 프로젝트

## 구성 및 아키텍처

- `pipeline/fetch_data.py`: World Bank WDI (16개 거시·구조 지표, 1970–2025), IMF WEO DataMapper (2026–2031 전망), 한국은행 ECOS 국민계정 기준치 수집 (`data/raw/` 원본 보존)
- `pipeline/process_data.py`: 시장환율 기준 1인당 명목 GNI 산출(`NY.GNP.MKTP.CD / SP.POP.TOTL`), 소득 구간 도달 연도 및 체류 기간 계산, 5만 달러 진입 전 10년 구조 DNA 집계, 로그 평균 디비지아(LMDI) 5대 요인 분해 (`data/processed/` 및 `web/public/data/` 저장)
- `pipeline/update.py`: 월간 데이터 자동 갱신 엔트리포인트
- `tests/test_data_and_math.py`: 원본-화면 수치 일치, 도달 연도, 체류 기간, 로그 분해 정합성(잔차 0), 시뮬레이터 산식 자동 검증
- `web/`은 React, TypeScript와 Vite로 빌드한다. 표지 HTML은 빌드 시 생성하고, 챕터는 공식 JSON에서 뽑은 데이터로 그린다. SVG 시계열과 표 기반 차트가 GitHub Pages 하위 경로에서 작동한다.
- `.github/workflows/site.yml`: 매월 15일 데이터 자동 갱신·검증 및 GitHub Pages 배포

## 실행 및 검증

```powershell
# 1. 데이터 수집 및 가공
python -m pipeline.update

# 2. 데이터 및 산식 검증 테스트
python -m pytest -v tests

# 3. 프론트엔드 빌드
cd web
npm ci
npm run build
```

편집 개편 내역과 배포 검토 절차는 [릴리스 검토 문서](docs/editorial-redesign.md)에 있다. [개선 전후 화면 비교](artifacts/redesign/compare.html)에서 해상도와 챕터를 고를 수 있다.
