# 5만 달러의 조건 · ROAD TO $50K | databrew BREWMENTARY 001

한국이 5만 달러를 넘고 그 선을 지키려면 무엇이 필요할까? 14개국의 기록과 한국의 조건부 추산을 함께 살펴보는 4분 38초 인터랙티브 다큐멘터리다.

[작품](https://50k.databrew.co.kr/) · [심화 분석](https://50k.databrew.co.kr/analysis.html) · [시뮬레이터](https://50k.databrew.co.kr/simulator) · [버전과 복구 절차](docs/edition-001.md)

## 실행

Node 22.18 이상에서 저장소의 web 폴더로 이동한다. 완성본 복원에는 빌드 스크립트와 외부 미디어가 필요하다.

```sh
cd web
npm ci
npm test
npm run build
npm run preview
```

본편의 편집 원본은 web/index.html이다. 스타일, 타임라인, 계산식, 그래픽과 탐색 코드를 포함한다. web/approved.json은 이 판본의 SHA-256 목록이다. 빌드는 작업 중인 통계 갱신 결과와 분리돼 있으며 파일이 다르면 멈춘다. 미디어의 원본 위치와 복원 절차는 [제작 기록](docs/edition-001.md)에 있다.

## 취재와 분석

- 세계은행 WDI의 당해 달러 GNI를 인구로 나눴다. 아틀라스 방식의 1인당 GNI와 구별한다.
- 첫 진입 연도를 제외하고 이듬해부터 연속 10년을 관찰한다. 기준 금액과 같은 값도 포함한다.
- 스위스는 내재 환산율의 회계상 기여액을 계산한다. 인과관계로 해석하지 않는다.
- 2027년 숫자는 정부 성장률 전망 등을 토대로 한 databrew의 조건부 추산이다. 2028·2029년은 가정 실험이다.

## 데이터 갱신

저장소 루트에서 Python 3.12로 requirements.txt를 설치한다. python -m pipeline.update 는 조사 데이터를 갱신하고 python -m pytest -q tests 는 산식과 원자료를 검증한다. 이 명령은 별도 검토 브랜치에서 실행한다. 매월 15일 한국시간 정오의 정기 작업도 같은 방식으로 동작한다. 월간 갱신으로 작품이 바뀌지 않는다.
