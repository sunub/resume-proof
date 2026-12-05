# career-ops 기능 분석 — resume / portfolio skill 개발용 레퍼런스

> 조사 방식: herdr + agy(Antigravity) 에이전트 6개를 영역별로 병렬 구동해 `career-ops/`를 읽기 전용으로 분석했다.
> 상세 보고서는 `docs/research/01~06-*.md`. 이 문서는 그 종합본이다.
> 주의: 보고서는 agy 에이전트가 작성했고, 이 문서 작성 시 인용 경로 일부만 샘플 검증했다(검증 중 `skill-entrypoints.mjs`가 `scaffolder/bin/`에 있음을 확인해 정정). 구현 전에 실제 파일을 한 번 더 열어 확인할 것.

## 1. 상세 보고서 인덱스

| # | 영역 | 파일 | resume 연관 | portfolio 연관 |
|---|---|---|---|---|
| 01 | 아키텍처 / skill·mode 라우팅 / 데이터 계약 | [01-architecture.md](research/01-architecture.md) | 높음 | 높음 |
| 02 | CV 생성 파이프라인 (HTML/LaTeX/PDF) | [02-resume.md](research/02-resume.md) | **핵심** | 높음 |
| 03 | JD 평가 · 매칭 · ATS 검증 | [03-evaluation-ats.md](research/03-evaluation-ats.md) | **핵심** | 낮음 |
| 04 | 증거(GitHub 등) · 사실 검증 · 보이스 · 쇼케이스 | [04-portfolio-evidence.md](research/04-portfolio-evidence.md) | 높음 | **핵심** |
| 05 | 파이프라인 · 트래커 · 락 · 배치 | [05-pipeline-tracker.md](research/05-pipeline-tracker.md) | 중간 | 중간 |
| 06 | 멀티 하네스 패키징 · 테스트 · i18n | [06-packaging-testing.md](research/06-packaging-testing.md) | 높음 | 높음 |

## 2. career-ops가 기능을 만드는 방식 (핵심 구조)

1. **정본 라우터 + 모드 파일**: `AGENTS.md`(상시 로드, ≤40K자 테스트로 고정) + `.agents/skills/<name>/SKILL.md`가 정본. 기능별 프롬프트는 `modes/*.md`에 두고 필요할 때만 로드. CLI별(Claude/Codex/Gemini/…) 진입점은 래퍼·심볼릭 링크이며 `scaffolder/bin/skill-entrypoints.mjs`가 실체화한다.
2. **2-Layer 데이터 계약**: System Layer(모드·스크립트·템플릿, 자동 업데이트)와 User Layer(`cv.md`, `config/*`, `data/*`, `output/*` 등, 업데이트 금지)를 분리. 경로는 `path-resolver.mjs` 하나로만 해석(스크립트마다 `__dirname` 금지).
3. **사용자 컨텍스트 3분할**: `_profile.md`(WHO: 타깃·프레이밍) / `_custom.md`(HOW: 절차·형식 규칙, 사실 추가 금지) / `voice-dna.md`(문체). 사실의 정본은 `cv.md`·`article-digest.md`·`config/profile.yml`.
4. **LLM은 JSON만 만들고 결정론 코드가 렌더**: LLM → 스키마 강제 JSON payload → `build-cv-html.mjs` / `build-cv-latex.mjs` → `generate-pdf.mjs`. 스키마는 `lib/cv-payload-schema.mjs`, 섹션 파셜은 `templates/sections/*` + `lib/template-manifest.mjs`, 테마는 CSS 변수 주입(`theme-style.mjs`).
5. **프롬프트 + zero-LLM 게이트 스크립트**: 사실(`verify-cv-facts.mjs`), 구조(`verify-cv-structure.mjs`), 직함(`cv-title-check.mjs`), 문체(`cv-voice.mjs`), ATS(`ats-payload.mjs`→`verify-ats.mjs`), 마커 정리(`clean-markers.mjs`)를 통과해야 산출물이 된다.
6. **출처 계층(Provenance)**: Primary(사용자 작성) vs Derived(AI 생성) 분리, `story-provenance-check.mjs`, `<!-- visibility: hidden|ask -->` 마커. AI가 쓴 문장이 다시 "사실"로 역류하는 것을 차단.
7. **상태는 파일 + 락 + 원자적 쓰기**: `data/applications.md` 트래커, `batch/tracker-additions/*.tsv` 드롭박스 → `merge-tracker.mjs` 병합·중복 제거, `pipeline-lock.mjs`(realpath 정규화 락).
8. **계약을 테스트로 고정**: AGENTS.md 크기, 라우터↔문서 정합, `_custom.md`가 모든 실행 경로에서 로드되는지, 골든셋 replay(`eval-golden.mjs`), `doctor.mjs` 진단.

## 3. 우리 스킬에 가져갈 것 (권고)

판단 기준: career-ops는 "구직 전체 파이프라인"이라 규모가 크다. resume/portfolio에는 아래 **코어만** 가져가고 나머지는 보류하는 편이 맞다.

### 반드시 채택
| 패턴 | 근거 | 참고 |
|---|---|---|
| 단일 정본 `cv.md` + 파생물 분리 | 환각 수치 세탁 방지(#2947) | 01, 04 |
| LLM→JSON→결정론 빌더 | 포맷 깨짐·이스케이프 보호. 모든 실행 경로가 같은 파이프라인을 거쳐야 함 | 02 |
| 사실/구조/직함 게이트 스크립트 | 창작·유실은 서로 다른 버그 클래스 | 02, 04 |
| ATS 3단계 검증(템플릿/페이로드/PDF 텍스트) | HTML 통과 ≠ PDF 텍스트 안전 | 02, 03 |
| 시스템/사용자 레이어 분리 + 단일 path resolver | 플러그인 업데이트 시 사용자 데이터 보호 | 01, 05 |
| 2-pass 평가(JD 중요도 먼저 고정) | 앵커링 차단 | 03 |
| 갭 3분류 `existing/supportedByResume/gap` | 재배치 가능 vs 지어내면 안 되는 갭 구분 | 03 |

### 선택 채택 (초기엔 보류 가능)
- 독립 서브에이전트 감사 패스(`modes/pdf/hm-audit.md`) — 품질 향상 확실, 비용 있음.
- LaTeX 경로(`extract→edit→patch`) — 기존 템플릿 유지가 필요할 때만.
- 다국어 모드·i18n drift 검사, 멀티 하네스 패키징(`.codex-plugin` 등) — 배포 요구가 생길 때.
- 평가 캐시·golden replay — 프롬프트를 자주 바꾸기 시작할 때.

### 가져오지 않음
스캐너(`scan-*.mjs`), 지원 트래커 상태머신, 후속 조치, 대시보드, 협상/급여 도구 — 구직 파이프라인 전용.

### portfolio 특화
career-ops에는 "포트폴리오" 기능이 없다. 가장 가까운 것은 증거 계층(`github-evidence.mjs`, `skill-proof*.mjs`, `article-digest.md`)과 공개 쇼케이스(`hired-wall-build.mjs`, `web/`)다. 따라서 portfolio skill은 **resume의 사실 정본·게이트·JSON→빌더 구조를 재사용하고, 프로젝트 단위 증거 스키마와 비공개(NDA) 마커 정책은 새로 설계**해야 한다.

## 4. 피해야 할 함정 (career-ops 실제 이슈에서 도출)

1. 상시 컨텍스트(`AGENTS.md`)에 규칙을 계속 덧붙여 104K자까지 비대화 → 처음부터 크기 상한 테스트 + 온디맨드 모드 파일.
2. 라우터/문서/메뉴 간 드리프트 → 정합성 테스트.
3. 사용자 하우스 룰이 다국어·배치·독립 스크립트 경로에서 누락 → 모든 경로 로드 테스트.
4. 포맷별 payload 스키마 분열(HTML vs LaTeX) → **정규 JSON 스키마 하나 + 렌더러 어댑터**.
5. 헤드리스 경로가 빌더·게이트를 우회해 완성 HTML을 직접 생성 → 경로 단일화.
6. PDF 텍스트 레이어 문제: 가변 웹폰트 단어 분절, 리가처 `fi`→`U+FB01`, `letter-spacing`/`small-caps`, CSS `gap` 전용 구분 → `pdftotext` 회귀 테스트.
7. JS `String.replace`의 `$'`/`$&` 치환 — `$2M` 같은 이력서 문구가 문서를 손상 → 항상 `() => value` 콜백.
8. 영어 중심 정규식의 CJK 사각지대(`\b` 실패) — **한국어 이력서를 1급 지원할 계획이면 초기부터 설계에 포함**(조사·성과 동사·폰트 스택).
9. 병렬 처리 시 임시 파일 경합·read-modify-write 덮어쓰기 → 실행 ID 격리 + 락 + 원자적 쓰기.
10. 외부 텍스트(JD 등)의 쉘/프롬프트 인젝션 → 인자 배열 spawn, 파서 헤더 위조 방어.
11. 미편집 템플릿의 기본값이 조용히 결과를 오염 → 미개인화 감지.
12. 대화형 체크포인트가 있는 모드를 서브에이전트에 위임 금지.
13. 침묵 통과(0건 추출을 "문제 없음"으로 처리) → 스킵/미평가를 일급 상태로 노출.

## 5. 제안하는 시작 구조 (초안, 확정 아님)

```
resume-ops/
├─ .agents/skills/resume/SKILL.md        # 정본 라우터
├─ .agents/skills/portfolio/SKILL.md
├─ modes/ (_shared, _profile.template, _custom.template, resume/*, portfolio/*)
├─ lib/ (path-resolver, payload-schema, template-manifest)
├─ scripts/ (build-resume, build-portfolio, verify-facts, verify-structure, verify-ats)
├─ templates/ (sections/*, theme)
├─ tests/ (router-size, docs-router-sync, custom-rule-every-path, pdf-text)
└─ docs/
```

다음 단계로 정해야 할 것: ① 출력 포맷(HTML→PDF만 / LaTeX 포함), ② 한국어 1급 지원 여부, ③ portfolio 산출물 형태(정적 웹 / PDF / 둘 다), ④ 배포 대상 하네스(Claude만 / 다중). 이 네 가지에 따라 §3의 "선택 채택" 범위가 달라진다.
