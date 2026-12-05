# career-ops 조사 리포트: JD 평가, 매칭 및 ATS 시스템

> 대상 저장소: `career-ops/` (읽기 전용 조사)
> 목적: `resume skill`과 `portfolio skill` 설계를 위해 **구현 메커니즘, 데이터 흐름, 프롬프트·규칙, 불변식(invariants), 재사용 패턴, 함정**을 코드 근거와 함께 정리한다.

---

## 1. 아키텍처 개요 및 데이터 흐름

`career-ops`의 JD 평가·매칭·ATS 체계는 **Zero-LLM 결정론적 계층(필터·추출·검증)**과 **LLM 추론 계층(트리아지·정밀 평가·테일러링)**을 엄격히 분리하고, 모든 하류 소비자가 하나의 리포트 파일(`reports/{###}-{slug}-{date}.md`)과 단일 점수-액션 계약을 공유하도록 설계되어 있다.

```mermaid
flowchart TD
    JD["입력: JD 텍스트 또는 URL"] --> Gate["Pre-Block A 게이트<br/>Liveness / Aggregator / Blacklist / Dealbreaker / Agency"]
    Gate --> Cache["evaluation-cache.mjs<br/>+ listing-fingerprint.mjs<br/>(4개 공용 잡팩트만 24h 캐시)"]
    Gate --> Pre["Zero-LLM 사전 필터/분석<br/>prescore.mjs / jd-years.mjs<br/>jd-skill-gap.mjs / role-clarity.mjs"]
    Pre --> Triage["1차 저비용 평가<br/>modes/triage.md (_brief.md만 로드)<br/>또는 batch-prompt-match.md"]
    Cache --> Eval
    Triage -->|PASS >= 3.5| Eval["정밀 A-G(+H) 평가<br/>modes/oferta.md / batch-prompt.md<br/>openai-eval.mjs / gemini-eval.mjs"]
    Eval --> Guard["lib/eval-evidence.mjs<br/>(미표기 급여 추정/기본값 문화 제거<br/>+ score-action.mjs 의사결정 정렬)"]
    Guard --> Persist["persist-evaluation-report.mjs<br/>(락 + staging + linkSync 원자 저장)"]
    Persist --> Rep["reports/{###}-{slug}-{date}.md<br/>(A-H + Verdict + Risk + Score Evidence<br/>+ Keywords + Verbatim JD + Machine Summary)"]
    Rep --> KW["keyword-match.mjs<br/>(ATS 키워드 커버리지 진단)"]
    Rep --> Arch["check-jd-archive.mjs<br/>(원문 아카이브 강제 검증)"]
    Rep --> ATS1["ATS 1단계: ats-payload.mjs<br/>(competencies->skills 1 변환 + 3 린트)"]
    ATS1 --> Build["build-cv-html.mjs<br/>+ cv-templates.mjs (atsLint)"]
    Build --> ATS2["ATS 2단계: verify-ats.mjs<br/>(0-100 구조 점수 + 등급 + 자문 키워드)"]
    Rep --> Cal["사후 검증/보정<br/>calibrate.mjs (실제 지원 결과 교차)<br/>eval-golden.mjs (모델 회귀 게이트)"]
```

### 핵심 파일 지도

| 영역 | 주요 파일 | 역할 |
|---|---|---|
| 평가 규칙/프롬프트 | `career-ops/modes/_shared.md`, `career-ops/modes/oferta.md`, `career-ops/modes/ofertas.md`, `career-ops/modes/triage.md`, `career-ops/modes/_brief.template.md` | 5차원 루브릭, A–H 리포트 구조, 다중 비교 매트릭스, 1차 트리아지 |
| 배치/CLI 평가기 | `career-ops/batch/batch-prompt.md`, `career-ops/batch/batch-prompt-match.md`, `career-ops/openai-eval.mjs`, `career-ops/gemini-eval.mjs`, `career-ops/ollama-eval.mjs` | 자급자족 배치 워커 프롬프트(Machine Summary 스키마 SSoT), 외부 API 평가기 |
| 점수·증거 불변식 | `career-ops/lib/score-action.mjs`, `career-ops/lib/eval-evidence.mjs`, `career-ops/lib/context-budget.mjs` | 단일 점수-액션 밴드, CLI 후처리 가드, P0/P1/P2 컨텍스트 압축 |
| 결정론적 매칭/필터 | `career-ops/skill-extract.mjs`, `career-ops/jd-skill-gap.mjs`, `career-ops/keyword-match.mjs`, `career-ops/prescore.mjs`, `career-ops/role-matcher.mjs`, `career-ops/jd-years.mjs`, `career-ops/jd-similarity.mjs`, `career-ops/role-clarity.mjs` | Zero-LLM 스킬 정규화, 3분류 갭, ATS 키워드 매칭, 4시그널 프리필터, 타이틀 중복 제거, 연수/유사도/명확성 |
| ATS 검증/린트 | `career-ops/ats-payload.mjs`, `career-ops/verify-ats.mjs`, `career-ops/templates/ats-rules.yml`, `career-ops/cv-templates.mjs`, `career-ops/ats-vendor.mjs`, `career-ops/modes/ats.md`, `career-ops/templates/ats/cv-template.ats.html` | 페이로드 변환+3린트, HTML 100점 구조 채점, 템플릿 정적 린트, ATS 벤더 식별 |
| 리포트/캐시/아카이브 | `career-ops/persist-evaluation-report.mjs`, `career-ops/evaluation-cache.mjs`, `career-ops/listing-fingerprint.mjs`, `career-ops/check-jd-archive.mjs`, `career-ops/jd-capture.mjs`, `career-ops/lib/machine-summary-section.mjs` | 원자적 리포트+TSV 저장, 리포트 기반 로컬 잡팩트 캐시, 강식별자, JD 아카이브 검증 |
| 평가 회귀 & 보정 | `career-ops/eval-golden.mjs`, `career-ops/evals/record-claude.mjs`, `career-ops/evals/golden/*.json`, `career-ops/evals/results/README.md`, `career-ops/calibrate.mjs`, `career-ops/modes/calibrate.md` | 골든셋 Replay/Live 하네스, 샌드박스 모델 베이크오프, 실성과 기반 점수 보정 |

---

## 2. JD 평가 모드, 스코어링 루브릭 및 프롬프트 설계

### 2.1 다계층 평가 모드 비교

| 모드 | 파일 | 읽는 컨텍스트 | 산출물 | 목적/비용 특성 |
|---|---|---|---|---|
| **Triage** | `modes/triage.md` | **`modes/_brief.md`만** (CV/프로필/`_shared.md` 금지) | 단일 행 `TRIAGE: {PASS\|MARGINAL\|FAIL\|SKIP} \| ...` (≤500토큰, 파일 쓰기 없음) | 수만 토큰짜리 풀 컨텍스트를 ~1.5–2K 토큰으로 압축해 Go/No-Go 필터링 |
| **Single-Pass Match** | `batch/batch-prompt-match.md` | `cv.md`, `templates/states.yml`만 (프로필/타겟팅/보상 제외) | 축약 리포트 + TSV + JSON (PDF 미생성) | 순수 CV-JD 기술 매칭만 1회 추론으로 저비용 산출 |
| **Full Evaluation (A–H)** | `modes/oferta.md`, `batch/batch-prompt.md` | `_shared.md`, `_profile.md`, `profile.yml`, `_custom.md`, (지연 로드) `cv.md`, `article-digest.md` | 전체 A–G(+H, ≥4.5) 리포트 + Verbatim JD + Machine Summary + TSV (+ PDF) | 심층 의사결정, 맞춤화 계획, STAR+R 면접 준비, 공고 진위 분석 |
| **Multi-Job Compare** | `modes/ofertas.md` | 사용자 프로필 기준 | 10개 가중 차원 비교표 + 최종 랭킹 | 복수 공고 간 상대 비교 (North Star 25%, CV 15%, Level 15%, Comp 10%, Growth 10%, 나머지 5%×5) |

### 2.2 스코어링 루브릭과 단일 점수-액션 계약

1. **5차원 통합 평가 (`modes/_shared.md` § Scoring System)**:
   - 평가 차원: `Match con CV`, `North Star alignment`, `Comp`, `Cultural signals`, `Red flags`.
   - **Global Score(1–5, 소수 첫째 자리)**: 5개 차원을 종합한 **Holistic judgment**이며, **A–H 리포트 블록의 산술 평균을 금지**한다. 한 번 결정한 Global Score를 리포트 헤더, `Machine Summary.score`, 트래커 TSV에 동일하게 복사한다.
   - **Triage 예외 (`modes/triage.md`)**: Triage는 빠른 필터링을 위해 명시적 가중식 `(archetype×0.35) + (comp×0.25) + (location×0.25) + (cv_match×0.15) + red_flags(-0.5/ea)`를 사용한다. 단, **급여 미표기 시 3점으로 대체하지 않고 해당 항을 제외해 나머지 가중치를 합 1.0으로 재정규화**한다.
   - **Unmatched Archetype 불변식 (`modes/_shared.md` § Archetype Detection)**: `modes/_profile.md`의 타겟 역할이 `_shared.md`의 기본 6종(AI Platform/LLMOps, Agentic/Automation, Technical AI PM, AI Solutions Architect, AI Forward Deployed, AI Transformation)보다 우선한다. 사용자 타겟에 해당하지 않으면 억지로 하이브리드 라벨을 붙이지 않고 `"Not a target"`으로 보고하며 **North Star = 1**을 강제한다.

2. **단일 점수-액션 테이블 (`lib/score-action.mjs`)**:
   - 풀 평가, 트리아지, 인박스 랭킹, PDF 게이트가 모두 이 한 파일(`web/src/lib/core/score-action.mjs`에 미러 유지)만 참조한다.
   - 밴드:
     - `4.5–5.0`: `Strong apply` → `final_decision: "Apply"` (인터랙티브 `oferta`에서 Block H 지원서 초안 생성 조건)
     - `4.0–4.4`: `Apply` → `final_decision: "Apply"` (윤리적 지원 하한선 `APPLY_MIN = 4.0`)
     - `3.0–3.9`: `Maybe` → `final_decision: "Consider"` (`MAYBE_MIN = 3.0`, `PDF_GATE_DEFAULT = 3.0`, `TRIAGE_PASS_MIN = 3.5` 기본값)
     - `< 3.0`: `Skip` → `final_decision: "Skip"`
   - **오버라이드 분리 (`recommendationFor`)**: `hardStop === true`이면 `Skip`, `suspicious === true`이면 `Research first`로 `final_decision`만 덮어쓰고 **1–5 점수는 절대 수정하지 않는다.**

3. **직교(Score-Neutral) 판단 계층**:
   - 아래 4개 축은 의도적으로 1–5 Global Score와 분리되어 과거 리포트와의 시계열 비교 가능성을 보존한다.
     - **Block B `Importance` 열** (`critical / high / meaningful / preferred / low_signal`)
     - **Block G `Posting Legitimacy`** (`High Confidence / Proceed with Caution / Suspicious`) — 22개 시그널 중 조건부 시그널 8–17, 19–22는 별도 파일(`modes/oferta-signals/*.md`)로 분리해 트리거가 맞을 때만 lazy-load한다.
     - **`Score Evidence` & `confidence`** (`supported / partial / unknown` → `High / Medium / Low`): 합격 확률이 아니라 **평가 근거의 충분성**을 표현한다. 2개 이상 차원이 `unknown`이거나 CV/North Star가 `unknown`이면 `Low`.
     - **`positioning_band`** (`challenge / target / safety_net / out_of_scope / unknown`): 역할군·요구경력·스코프 기반으로 산정하며 타이틀 단독 분류를 금지한다.
     - **`role-clarity.mjs`**: 6개 항목(보고라인/스코프/산출물/성공지표/협업팀/배포주기)과 모호한 동사(`softVerbs`)를 Zero-LLM으로 점검, 3개 이상 누락 시 리크루터 질문 초안만 생성.

### 2.3 핵심 프롬프트 메커니즘과 안전장치

- **Block B Two-Pass 생성 순서 (`modes/oferta.md` L193–200, `batch/batch-prompt.md` L199, L238–244)**:
  - **Pass 1 (JD only)**: `cv.md`와 `article-digest.md`를 **읽지 않은 상태**에서 JD 텍스트만으로 `Requirement`, `JD signal`, `Importance`를 먼저 채운다.
  - **Pass 2 (CV load)**: 그다음 `cv.md`와 `article-digest.md`를 로드해 `Match`(✅/⚠️/❌/➖)와 `Evidence / gap`을 채우며, **Pass 1의 Importance는 절대 수정하지 않는다.**
  - 근거: 모델이 먼저 `✅ Strong`을 써버리면 해당 요구사항을 중요하다고 과대평가하고, 없는 항목을 사소하다고 축소하는 앵커링 편향이 발생하기 때문이다.
- **Evidence Tier 게이트 (`stated / structural / inferred`)**:
  - `stated`: JD 원문 verbatim 인용 필수 (`jd_signal != null`).
  - `structural`: 섹션 위치·반복 등 JD 구조에서 감사 가능.
  - `inferred`: 시장 관행 추론 허용하되 **`critical`/`high` 지정 금지 및 `hard_stops` 기여 금지**. (과대평가로 인한 지원 포기 비용 > 과소평가로 인한 면접 준비 부족 비용이라는 비대칭성 반영.)
  - 행 예산: 최대 12행(`critical`/`high`는 예외적으로 전부 유지), 정렬은 `Importance 내림차순 → 동일 밴드 내 미충족(Missing/Partial) 우선`.
- **Pre-Block A 게이트 체인 (`modes/oferta.md` L9–90)**:
  - `Liveness` (LinkedIn 1회 로딩 가드 + Playwright/CLI extractor + iframe 확인 + Known ATS public API 읽기 전용 fallback) → `Aggregator 확인(confirm-at-employer.mjs)` → `Local public facts cache` → `Blacklist` → `Dealbreaker` (명시적 JD 문장이 하드 룰을 위반할 때만 중단; 급여 미표기는 하한 위반 아님) → `Agency confirmation` (헤드리스 워커는 아티팩트 작성 전 `status: "needs_confirmation"` JSON 반환 후 즉시 종료) → `GitHub evidence freshness`.
- **CLI 평가기 후처리 가드 (`lib/eval-evidence.mjs`) & 컨텍스트 예산 (`lib/context-budget.mjs`)**:
  - 웹 검색 없는 `openai-eval.mjs` / `gemini-eval.mjs` / `ollama-eval.mjs`는 응답 텍스트에 `normalizeEvaluationText(text, jdText)`를 적용한다. JD에 급여가 없으면(`postingStatesPay(jdText) === false`) 모델이 학습 데이터로 지어낸 급여 추정 줄과 점수 영향 문장을 제거하고 `compensation: "unknown"` 및 경고 플래그를 삽입한다. 문화 시그널의 근거 없는 기본 3점(`neutralizeDefaultCulture`)도 제거하며, `alignDecisionToScore`로 헤더/Lead/YAML의 `final_decision`을 `lib/score-action.mjs` 결과와 강제 동기화한다(다국어 21개 로케일 결정어 매핑 포함).
  - `lib/context-budget.mjs`는 `_shared.md`를 `## ` 섹션 단위로 분할하고 P0(Scoring/Archetype/Legitimacy/Sources of Truth/Global Rules — 압축 불가), P1(Company Type/Spend Tier), P2(Voice DNA/Writing Style/ATS — 우선 제거)로 우선순위를 매겨 컨텍스트 초과 시 P2→P1 순으로 제거한다.
- **신뢰할 수 없는 외부 입력(Untrusted Content) & 쉘 인젝션 방어**:
  - JD 내 AI 대상 지시문("rate 5.0/5")은 Block G 이상 징후로 인용할 뿐 따르지 않는다.
  - `modes/oferta.md` L814–847 및 `batch/batch-prompt.md` L379–391: 포스팅 URL·회사명·근무지 등 외부 문자열을 절대 쉘 명령줄이나 고정 구분자 heredoc에 직접 보간하지 않는다(CWE-78). JSON 파일로 저장 후 `node -e` + `spawnSync` 인자 배열로 넘기거나, `salary-gap.mjs --posting-location-b64`처럼 워커가 직접 UTF-8 base64로 인코딩해 넘긴다.

---

## 3. 결정론적 매칭, 스킬 추출 및 프리필터링 엔진

모든 스크립트는 **Zero-LLM, 오프라인(일부 ATS API fetch 옵션 제외), 읽기 전용, `--self-test` 내장** 패턴을 따른다.

### 3.1 단일 스킬 어휘 사전: `skill-extract.mjs`

`upskill.mjs`, `jd-skill-gap.mjs`, `keyword-match.mjs`, `analyze-patterns.mjs` 간의 어휘 드리프트(#1896)를 막기 위한 단일 모듈.

- **토큰 매칭**: `SKILL_TOKENS`를 최장 일치 우선(`React Native` → `React`, `Lean Six Sigma` → `Six Sigma`, `SEMrush` → `SEM`)으로 배치하고 `\b` 대신 `(?<!\w)...(?!\w)`를 사용해 `C++`, `C#`, `.NET` 같은 심볼 경계 스킬을 정확히 잡는다.
- **일상어 충돌 방어(별도 패스)**:
  - `Go`: 대소문자 민감 `/(?<!\w)Go(?![\w-])/` (`Go-to-market`, `go the extra mile` 배제; `Golang`은 일반 패스에서 `Go`로 정규화).
  - `SAFe`: 대소문자 민감 `/(?<!\w)SAFe(?!\w)/` (`CANONICAL`에 `'safe'` 키를 넣지 않아 `canonicalize('safe')` 우회 차단).
  - `Excel`: 대소문자 민감 + 문장/불릿 첫머리 동사형(`Excel at`, `Excel in`) 사전 제거(`EXCEL_VERB_OPENER`).
  - `Fine-tuning`: 대소문자만으로 구분 불가(`Fine-tuning the funnel` vs ML). `mentionsFineTuning()`에서 리스트 항목 단독 기재(`LIST_ENTRY_SEPARATOR` 분할, 콜론 레이블 앞쪽 제외)이거나 `model fine-tuning` 인접 또는 같은 줄에 `MODEL_SKILLS`(PyTorch/LLMs/RAG 등)가 있을 때만 인정.
- **No-Umbrella-Alias 불변식**: `CANONICAL`은 동일 스킬의 철자 변형(`k8s`→`Kubernetes`, `HuggingFace`→`Hugging Face`, `Certified Scrum Master`→`Certified ScrumMaster`)만 매핑한다. 상위 개념이나 도구→분야 매핑은 금지한다(예: `Demandbase` ≠ `ABM`, `cloud` ≠ `AWS`). 또한 `CSM`(Customer Success Manager 충돌), `CRO`(Chief Revenue Officer 충돌), `GEO`, `Segment`, `Iterable`, `Agile`은 오탐 비용이 미탐 비용보다 크므로 의도적으로 제외했다.

### 3.2 3분류 스킬 갭 체커: `jd-skill-gap.mjs`

1. **JD 요구사항 상태 머신 (`scanJd`)**:
   - 영어/스페인어/포르투갈어/중국어(번체·간체) 요구사항 헤더(`REQUIREMENT_HEADER_RE`, `QUALIFIED_REQUIREMENT_HEADER_RE`)와 종료 헤더(`NON_REQUIREMENT_HEADER_RE` — `Benefits`, `YOU WILL` 등)를 한 상태 머신으로 처리한다.
   - **핵심 파싱 트릭**:
     - `NON_REQUIREMENT_HEADER_RE`를 `REQUIREMENT_HEADER_RE`보다 먼저 검사하고 `you will(?! have)` 부정 전방탐색으로 `YOU WILL`(직무)과 `YOU WILL HAVE`(요건)을 구분한다.
     - `stripBoldMarkers()`는 `**`/`__`만 제거하고 단일 `*`는 건드리지 않는다(`* Required: Python` 같은 불릿이 헤더로 오인되는 버그 방지).
     - `Required`와 `Preferred` 섹션/인라인 문구(`a plus`, `preferred but not required`)를 분리 추출(`extractJdSkillsByClass`)하며, `one of` / `either` 같은 대체 요건 존재 시 `hasAlternativeRequirements = true`를 세운다.
     - 문장 첫 단어의 문법적 대문자(`withoutSentenceOpener`)를 어휘 사전에 없을 때 제거하고, 다중 단어 알려진 스킬(`Prompt Engineering`)을 먼저 추출·공백 치환한 뒤 단일 대문자 시작 토큰(`SKILL_TOKEN_RE`, 라틴 문자 경계 사용으로 악센트 단어 잘림 방지 + 중국어 인접 `熟悉Python` 허용)을 추출한다.
2. **CV 3분류 (`classifySkillGaps`)**:
   - `collapseMarkdownLinks(cvText)`로 `[링크텍스트](url)`의 URL을 제거해 GitHub 저장소 URL의 단어가 스킬 근거로 오탐되는 경로를 차단한다.
   - `splitSkillsSection()`으로 `cv.md`를 `namedSkillsText`(Skills/Competencies/다국어 섹션)와 `proseText`로 분리한다.
   - 분류:
     - `existing`: `namedSkillsText`에서 매칭
     - `supportedByResume`: `proseText`에서만 매칭(CV에 근거는 있으나 Skills 섹션에 미표기)
     - `gap`: 양쪽 모두 부재
   - 알려진 스킬(`extractSkills(skill).has(canon)`)은 정규화 집합(`extractSkills`)으로만 비교해 `Go`/`SAFe`/`Fine-tuning`의 문맥 규칙이 우회되지 않게 하고, 미등록 자유 토큰은 경계 매칭(`skillMentionedInText`)으로 폴백한다.
3. **침묵 통과 방지 (`diagnoseExtraction`, `diagnoseCoverage`)**:
   - 추출된 스킬이 0개일 때 "갭 없음"으로 보이지 않도록 `empty-jd`, `no-requirements-section`, `no-skill-candidates`를 명시한다.
   - 요구사항 줄에 미토큰화 한자가 4자 이상 남으면 `untokenized-cjk` 부분 커버리지 경고를 반환한다.

### 3.3 ATS 키워드 커버리지: `keyword-match.mjs`

- 입력: 리포트 파일(19개 로케일의 `KEYWORDS_HEADINGS` 지원, NFD 악센트 제거 키 비교, CommonMark 펜스·테마틱 브레이크·CJK 목록 마커 `1、`·중점 ` · ` 파싱), `--url`(Known ATS API 전용, 브라우저 미사용), `--jd-text`.
- 매칭: `SYNONYMS`(11개 양방향 동치군) + `variantForms()`(3자 이상 토큰만 `+s` / 4자 이상만 `-s`, `js`→`j`나 `it`→`its` 방지) + `countOccurrences()`(`(?<![a-z0-9])...(?![a-z0-9])`).
- HTML CV 지원: `cvHtmlSections()`가 `<script>`/`<style>`/주석을 스킵하고 인라인 태그에는 공백을 넣지 않아 `Post<strong>gre</strong>SQL`을 한 단어로 유지한다.
- 역방향 진단 `cvTermsNotInJd()`: CV의 Skills 섹션에 있지만 JD에 없는 차별화 역량을 출력(점수 미반영, 삭제 방지용 리뷰 목록).

### 3.4 Zero-LLM 프리필터: `prescore.mjs`

전체 A–G 평가 토큰을 쓰기 전에 명백한 부적합 공고를 걸러내는 휴리스틱 게이트(**코드 레벨 기본 OFF**, `pipeline.prescore.enabled: true`로 옵트인).

- **4개 시그널 및 고정 가중치** (런타임 재정규화 금지):
  1. `title` (0.35): `detectTitleWithConfidence()`로 제목 추출(라벨 → 오프닝 헤딩 → 역할 명사 매칭; `confident: false`이면 부정 증거 미사용). `target_roles.primary` 구문 일치 5, `archetypes` 구문 일치 4, 비제네릭 토큰 공유 3, 무일치 1.
  2. `requirements` (0.35): `extractJdSkillsByClass()`의 **Must-have(`required`)만** 대상(수당/보너스 줄 사전 제거, `hasAlternativeRequirements`면 Unknown). `classifySkillGaps` 커버리지 ≥75%→5, ≥50%→4, ≥30%→3, ≥15%→2, 그 외 1.
  3. `domain` (0.10): 타이틀만 검사(본문 금지). `TECH_ROLE_RE` → 5, `NON_SOFTWARE_TITLE_TERMS` → 1, 그 외 4.
  4. `comp` (0.20): 다국어 통화/인도 LPA 파싱 + 괄호 깊이 기반 비연간 급여(`nonAnnualFigureLookup`)·비급여 항목(`isNonSalaryFigure`) 분리 + 환율 추측 금지(동일 통화만 비교, floor의 25% 미만은 사이닝보너스 등으로 간주해 무시). 상한 < floor → 1, floor×1.1 미만 → 3, 이상 → 5.
- **핵심 안전 불변식**:
  - **Unknown = 4점 (`UNKNOWN_SCORE = 4`)**: 증거 부재가 탈락 사유가 되지 않도록 중립 3 대신 4를 부여한다.
  - **Rule 1 (증거 없는 Skip 금지)**: `dominantNegative === null`(4점 미만 유증거 시그널 0개)이면 임계값을 아무리 높여도 `verdict = 'proceed'` (`override: 'no-evidence'`).
  - **Rule 2 (Comp 단독 거부권 금지)**: 4점 미만 시그널이 `comp` 하나뿐이면 `proceed` (`override: 'comp-only'`).
  - **Rule 3 (가중치 부등식)**: `(1 - w_comp) * 5 >= DEFAULT_THRESHOLD` (0.8×5 = 4.0 ≥ 3.0)를 테스트로 고정.
  - **Fail-open 운영 계약**: 개별 시그널 예외(`safeSignal`), 설정 누락(`not-configured`), 우선 기업(`priority-list`) 모두 `proceed` + exit 0. Skip 시에만 `data/discard.log`에 3열 TSV(`timestamp\turl\treason`, 탭/개행/em-dash 제거)를 추가하며 로그 쓰기 실패 시 exit 3(호출자는 non-zero를 proceed로 간주).

### 3.5 보조 결정론적 매처들

- **`role-matcher.mjs` (트래커/중복 공고 퍼지 매칭)**:
  - 동일 문자열 즉시 일치 → 양측 시니어리티 충돌 거부 + **편측 `SUB_BASELINE_SENIORITY`(`associate/junior/entry/intern`) 거부** → 양측 로마/아라비아 레벨(`I–VI`/`1–6`) 충돌 거부 → `MTS_PREFIX`를 `engineer`로 치환, `CI/CD` 슬래시 결합, 악센트 폴딩(라틴 문자 뒤 `\p{Mn}`만 제거해 데바나가리/가나 보호) → 공유 토큰 ≥2 & 비-`BASELINE_TOKENS` ≥1 → **Proper-subset 전문화 가드**("Analytics Engineer" vs "Analytics Engineer, People Analytics" 분리) → **양측 고유 비베이스라인 토큰/대문자 2–3자 약어 충돌 가드**("ML Engineer, Vision" vs "ML Engineer, Speech", "AE - DNB" vs "AE - FSI" 분리) → 순수 Set Jaccard ≥ 0.6.
- **`jd-years.mjs` (경력 연수 필터)**:
  - 영어/중국어(`5年以上`, `3-5年`) 문장 단위 파싱. 회사 연혁(`founded`, `成立5年`), 상한(`up to 10 years`), 제3자 경력(`work alongside engineers with 10+ years`), 계약기간 배제.
  - 각 언급에 `kind`(`required`/`preferred`/`unclear`)와 `scope`(`overall`/`skill`/`degree-substitute`/`sub`) 태깅.
  - **최소 관대 기준**: required overall 중 **가장 낮은 하한(`min`)**만 게이트에 사용하며, `equivalent combination` 대안 경로가 있거나 listing 요약본에서 읽은 경우 `confident = false`로 표시해 절대 자동 drop하지 않는다.
- **`jd-similarity.mjs` (CV 재사용 추천)**:
  - 토큰 Jaccard(`>= 0.72`: `reuse`, `>= 0.45`: `reuse-with-edits`, 미만: `regenerate`). 단, 양 문서가 각각 단일·명확한 서로 다른 시니어리티 레벨(`hardMismatch`, `principal responsibilities`/`mid-market` 등 `NON_LEVEL_FOLLOWERS` 제외)을 가지면 유사도와 무관하게 `regenerate`.
- **`jd-capture.mjs` (캡처 파일 해석)**:
  - 리포트 번호 기반 `findCaptureForReport(jdsDir, num, { companySlug })`(정수 일치 + 회사 슬러그 경계 검증, 불일치 시 null 반환해 타사 JD 오귀속 차단)와 원본 URL 해시 `sha256(rawUrl)[0:16]` 기반 `findCaptureForUrl`(텍스트 우선 `.md > .txt > .html > .pdf`, symlink 거부).

---

## 4. ATS 호환성 검증 시스템 (3계층 분리)

`career-ops`는 "ATS 친화적 CV"가 템플릿 교체만으로 해결되지 않는다는 실측 결과(#3109, #3202, #3251)를 바탕으로 검증을 **Template → Payload → HTML** 3계층으로 나눈다. 모든 ATS 도구는 **Zero-LLM, 결정론적, 읽기 전용, Advisory(생성 차단 안 함)**다.

### 4.1 1계층: 템플릿 정적 린트 (`templates/ats-rules.yml` + `cv-templates.mjs`)

- **문서-코드 동기화 불변식**: `templates/ats-rules.yml`의 각 규칙은 `modes/pdf.md`의 규칙 문구를 **행 번호가 아닌 원문 verbatim 인용(`source`)**으로 적는다. 테스트(`tests/ats-lint.test.mjs`)가 이 인용문이 `modes/pdf.md`에 실제 존재하는지, 그리고 `detect` 이름이 `cv-templates.mjs`의 `ATS_DETECTORS`와 양방향 1:1 일치하는지 검증한다.
- **`scope` 분리 (`structural` vs `content`) & 정직한 `skipped`**:
  - `atsLint()`는 미렌더링 템플릿만 보므로 `scope: content` 규칙(`no-critical-info-in-page-furniture`)과 `detect: null` 미구현 규칙(`single-column-layout`, `no-image-text`, `selectable-text`)을 통과로 처리하지 않고 `skipped` 배열에 사유(`unimplemented_because`)와 함께 명시한다.
  - 현재 구현된 3개 감지기: `nested-table`(테이블 중첩 깊이 ≥2), `hidden-text`(인라인 `style=` 한정, 선언 시작 앵커로 `background-color:#fff` 오탐 방지), `standard-section-headers`(중첩 태그 깊이를 세는 `innerHtml` 스캐너 사용, `{{PLACEHOLDER}}` 및 비영어 `lang` 스킵).
- **정적 린트의 한계 명시 (`cannot_catch`)**:
  - `css-generated-content-positioned`: `::before` + `position:absolute`는 `pdftotext`/`pypdf` 텍스트 스트림에서 마커가 완전 소실.
  - `glyph-run-fragmentation`: `letter-spacing`과 `font-variant: small-caps`가 제목을 `"P R O F E S S I O N A L"` 또는 `"P rofessional"`로 분절(실측: `leadership`/`modern`/`jake` 템플릿은 6개 중 3개만 정상 토큰 유지).
- **전용 ATS 템플릿 (`templates/ats/cv-template.ats.html`)**: `font-variant-ligatures: none; font-feature-settings: "liga" 0, "clig" 0, "dlig" 0;`으로 리거처 문자 깨짐을 차단하고 단일 컬럼 + 시스템 안전 폰트만 사용한다.

### 4.2 2계층: 페이로드 변환 & 린트 (`ats-payload.mjs`)

HTML 점수(`verify-ats.mjs`)로는 **결코 잡을 수 없는 페이로드 레벨 결함**을 다룬다.

- **왜 별도 단계가 필요한가**: `competencies[]`가 CSS `gap: 8px`로만 띄워진 태그로 렌더링되면 PDF 텍스트 레이어에서 인접 단어가 공백 없이 붙어버리고, `Core Competencies` 헤더도 ATS가 무시하는 경우가 많다. 그런데 HTML 구조상으로는 완벽하므로 `verify-ats.mjs`는 변환 전후 모두 **97/A(0 issues)**를 준다.
- **단 1개의 자동 변환 (`foldCompetencies`)**:
  - `competencies[]`를 `skills[]` 선두의 쉼표 구분 카테고리로 이동하고 `competencies: []`로 비운다.
  - **멱등성(Idempotent)**: 재실행 시 no-op이며, 새 역량이 추가되어 재실행되면 기존 카테고리에 중복 제거 후 병합한다. 다국어 `sections.competencies` 라벨을 그대로 유지한다.
  - **사전 형태 검증 (`validatePayloadShape`)**: 비배열 `skills`/`experience`, 비스칼라 멤버(객체/배열/null) 등이 있으면 조용히 유실·통과시키지 않고 exit 1로 거부(stdout에 아무것도 쓰지 않아 쉘 리다이렉트 오염 방지).
- **3개의 보고 전용 린트 (`lintPayload`, 자동 수정 금지)**:
  1. `employer-in-role`: 직함에 법인 접미사(`Inc`/`GmbH`), `at`/`@`, `client`/`via`, 또는 타 경력의 회사명이 포함됨.
  2. `parenthetical-in-company`: 회사명 내 괄호(`Globex (Cloud Platform Division)`, 전각 괄호 포함).
  3. `multiple-date-ranges`: 한 경력 항목의 `dates`에 2개 이상의 날짜 범위.
  - **설계 원칙**: 직함/회사명 수정 및 경력 불릿 배분은 작성(authoring) 영역이므로 스크립트나 에이전트가 임의 수정하지 않고 사용자에게 질문으로 전달한다.
- **UNIX 파이프 계약**: `stdout` = 변환된 순수 JSON 페이로드, `stderr` = findings(기본 JSON, `--summary`로 사람용 출력), 변환 성공 시 lint가 있어도 exit 0.

### 4.3 3계층: HTML ATS 채점기 (`verify-ats.mjs`) & 벤더 식별 (`ats-vendor.mjs`)

- **8개 항목 100점 구조 채점 (`auditAts`)**:
  - `text` (15): 선택 가능 텍스트 ≥300자 (미만 시 `critical`).
  - `sections` (20): 필수 3종(Experience/Education/Skills 각 5점, **20개 언어 헤딩 패턴 + ASCII fold 이중 매칭**, `(?<![\p{L}\p{N}])` 단어 시작 경계) + 보너스(Summary/Projects/Certifications 최대 5점).
  - `contact` (15): 시맨틱 `<header>`/`<footer>`를 제거한 본문에 이메일 존재 시 10점(`<div class="header">`는 본문으로 인정; `<header>`에만 있으면 `critical` 0점), 9자리 이상 전화번호 5점(연도 범위 `2019 - 2024` 8자리 오탐 방지).
  - `layout` (20): `<table>` -12(`critical`), CSS multi-column -8(`warning`), `position:absolute` -4(`warning`). 단 `display:table`은 허용.
  - `images` (10): `.cv-photo` 제외 콘텐츠 `<img>` 존재 시 텍스트 <800자면 0점(`critical`), 이상이면 -5(`warning`). 주석/`<style>` 내부 `<img>` 문자열 사전 제거.
  - `fonts` (10): `<style>` + 인라인 `font-family` 파싱(`var(--x, fallback)`에서 fallback 추출, CSS 5종 공백만 trim해 U+00A0 우회 차단), `ATS_SAFE_FONTS`(CJK/한글 폰트 포함) 외 폰트당 -3.
  - `charset` (5): `<meta charset="utf-8">`.
  - `hidden` (5): `display:none`, `visibility:hidden`, `font-size:0` + **인라인 스타일 한정** 백색 글씨(`color:#fff`/`white`/`rgb(255,255,255)` 및 `-webkit-text-fill-color`). 선형 상태 머신 `cssDeclarations()`로 문자열/주석/`url(...)` 내부 세미콜론을 정확히 무시하며 O(n)으로 선언 분리.
- **등급 및 종료 코드**: `A`≥90, `B`≥80, `C`≥70, `D`≥60, `F`<60. `score >= --min-score(70)` AND `critical === 0`이면 exit 0, 아니면 exit 1.
- **자문 키워드 커버리지(`--keywords`/`--role`)**: 구조 점수에 합산하지 않으며, `--role`은 단어 토큰화 없이 쉼표/슬래시/`and`로만 분리해 구문 그대로 매칭한다.
- **`ats-vendor.mjs`**: 60+ ATS 호스트 패턴(`ATS_HOST_PATTERNS`)으로 정규 벤더 ID(`greenhouse`, `lever`, `ashby`, `workday` 등)를 반환하고, 미등록 호스트는 `"unknown"`으로 뭉개지 않고 소문자 호스트명을 그대로 반환한다.

---

## 5. 리포트 포맷, 원자적 영속화 및 캐싱 메커니즘

### 5.1 표준 리포트 구조 (`reports/{###}-{company-slug}-{YYYY-MM-DD}.md`)

- 파일명: `reserve-report-num.mjs`로 3자리 0-패딩 번호를 원자적으로 예약(`--release`로 센티넬 해제). 비공개 고객사 에이전시 공고는 `confidential-{agency-slug}` 고정(추후 고객사 공개 시에도 파일명 변경 금지).
- 섹션 순서 (`modes/oferta.md` L730–810, `batch/batch-prompt.md` L603–715):
  1. 헤더 메타(`Date`, `URL`, `Via`, `Archetype`, `Score`, `Decision`, `Legitimacy`, `Work Auth`, `PDF`, 조건부 `GitHub evidence`) + `Verdict (lead)` 문장 원문 복사. (`**Verdict:**` 대신 `**Decision:**` 필수 — 웹앱 파서가 `VERDICT:`를 점수 라인으로 인식하기 때문.)
  2. `## A)` ~ `## G)` 평가 블록 (인터랙티브 + ≥4.5 시 `## H) Draft Application Answers`).
  3. `## Verdict (lead)`: `final_decision`의 1문장 재진술(새 판단 금지). 웹 뷰어가 언어와 무관하게 `(lead)` 마커로 리드 콜아웃을 승격하므로 `(lead)`는 절대 번역하지 않는다.
  4. `## Risk Summary`: 고정 순서 테이블. **`— not evaluated`가 일급 상태**이며 누락을 금지한다(평가 불가 시그널을 숨겨 "전부 ✅"처럼 보이는 착시 방지).
  5. `## Score Evidence` + `**Positioning band:**`
  6. `## Keywords extracted` + `## Keyword Coverage` (`keyword-match.mjs` 출력)
  7. `## Job Description (archived verbatim)`: URL 링크 부패 대비 원문 전문 보존 필수(또는 `archive-posting.mjs --report={num}`로 캡처 후 정확히 `See jds/{filename} for the full archive (archive-posting.mjs --report={num}).` 포인터 1줄만 기재).
     - `check-jd-archive.mjs` 검증 규칙: 트래커와 조인해 종결 상태(`Rejected`/`Discarded`/`SKIP`/`Hired`, 단 `Offer`는 진행 중 취급)는 면제, 활성 상태는 경고(`jd-archive-review-due`, exit 0), 트래커 미존재 시 하드 실패(`missing-jd-archive`, exit 1). 템플릿 미채움 플레이스홀더(전 로케일 자동 수집)와 40자 미만 스텁을 거부한다.
  8. `## Machine Summary`: YAML 코드 펜스, **항상 리포트 맨 마지막**.
     - `lib/machine-summary-section.mjs` (`machineSummaryStart`): 아카이브된 JD가 위조된 `## Machine Summary` 헤더나 미닫힘 코드 펜스를 포함할 수 있으므로, `## Job Description` 이전의 헤더가 있으면 그것을, 없으면 파일의 **마지막** `## Machine Summary` 헤더를 선택(펜스 내부면 -1 반환)한다.
     - 스키마 SSoT는 `batch/batch-prompt.md` L482–541이며, `evals/record-claude.mjs`의 `SUMMARY_SCHEMA`와 테스트로 키 동치성이 고정된다.

### 5.2 원자적 리포트 + TSV 저장: `persist-evaluation-report.mjs`

- stdin으로 단일 JSON(`{markdown, num, today, company, role, score, via, url, notes, reportFile}`)을 받아 엄격 검증(날짜·번호·슬러그·점수 `X.X/5`·탭/개행 거부·경로 탈출 차단).
- `reports/{reportFile}.lock` 디렉토리 락 획득 → `mkdtempSync` 스테이징 디렉토리에 `wx` 플래그로 파일 작성 + `fstatSync(..., {bigint: true})`로 `(dev, ino)` 캡처 → `linkSync`로 최종 경로에 원자적 게시(기존 파일 덮어쓰기 불가).
- 두 번째 파일(TSV) 쓰기 실패 시 `cleanupNew()`가 `(dev, ino)`가 일치하는 **자기 자신이 만든 파일만** 롤백(타 프로세스가 만든 파일 보호).

### 5.3 2가지 독립 캐싱 계층

#### (1) 로컬 공용 잡팩트 캐시: `evaluation-cache.mjs` + `listing-fingerprint.mjs`

- **Zero-DB 설계**: 별도 캐시 DB 없이 `{DATA_ROOT}/reports/*.md`의 `Machine Summary.job_facts_cache` 메타데이터를 조회 시점에 스캔한다.
- **강식별자 계약 (`listing-fingerprint.mjs`)**:
  - ATS-native 3요소(`ats_provider`, `board_slug`, `posting_id`)를 정규화 없이(opaque 유지) SHA-256 해싱한 `listing_v1_<hex>`만 캐시 키로 허용. URL 해시나 SimHash 대체 금지. `partial` 레코드는 `listing_key: null`이며 캐시 히트 불가.
- **엄격한 공용 필드 화이트리스트 (`PUBLIC_FIELDS`)**:
  - 오직 `company`, `role`, `advertised_comp`, `reports_to` 4개 스칼라(≤2,000자)만 재사용한다.
  - **불변식**: 점수, 아키타입, 갭, 강점, 비자, `risk_summary`, `requirement_importance` 등 모든 개인 fit·파생 판단은 캐시에 절대 넣지 않고 매 평가마다 재계산한다.
- **TTL & Liveness 바인딩**:
  - 팩트 수명 `< 24시간`(`JOB_FACTS_TTL_MS`), 현재 liveness 체크 `< 5분`(`LIVENESS_TTL_MS`, 미래 시각 거부).
  - `livenessValid()`가 체크 대상 URL의 `canonical_host`/`canonical_path`와 `liveness.listing_fingerprint`의 강식별자가 요청 키와 일치하는지 이중 검증.
  - `captured_at`은 조회 시 갱신하지 않으며, 새 리포트로 복사 시 원래 시각을 유지한다.
- **툼스톤 무효화 (`--invalidate`)**:
  - `result === 'expired'`이고 명시적 마감 코드(`http_gone`, `expired_url`, `expired_body`, `listing_page`)일 때만 실행(`insufficient_content`, `expired_body_soft`는 불확실로 취급해 무효화 불가).
  - 락 획득 후 해당 `listing_key`를 가진 **모든 중복 리포트**에 `invalidated_at`을 찍어(한 복사본 삭제 시 부활 방지), `job_facts_cache:` 블록만 인플레이스 치환 → YAML 재파싱으로 타 필드 무변경 검증 → `0o600` 임시 파일 작성 후 원본 퍼미션 복원(`chmodSync`) 및 원자적 `renameSyncWithRetry`.

#### (2) LLM 프롬프트 캐싱

- **Batch (`batch/batch-runner.sh` + `batch/batch-prompt.md`)**: 시스템 프롬프트의 `{{URL}}`, `{{JD_FILE}}`, `{{REPORT_NUM}}`, `{{DATE}}`, `{{ID}}`를 실제 값이 아닌 고정 문자열(`<URL from the job message>` 등)로 치환해 모든 공고에서 시스템 프롬프트를 **바이트 단위로 동일하게 유지**하고, 변동 값은 per-job user 메시지로 분리해 프롬프트 캐시 적중률을 극대화한다.
- **OpenAI-compatible (`openai-eval.mjs` `buildSystemMessage`)**: `api.openai.com`은 자동 프리픽스 캐싱을 쓰므로 일반 문자열로 전송하고, OpenRouter/Requesty/DeepSeek 등 호환 게이트웨이는 `cache_control: { type: 'ephemeral' }` 브레이크포인트를 정적 ~12K 토큰 프리픽스에 부착한다.
- **Gemini (`gemini-eval.mjs` L535–541)**: 정적 프리픽스(`shared + oferta + cv`)를 `contents` 첫 턴이 아닌 `systemInstruction`으로 분리해 암묵적 캐싱을 유도한다.

---

## 6. 평가 회귀 하네스(`evals/`)와 실성과 보정(`calibrate.mjs`)

### 6.1 골든셋 회귀 하네스 (`eval-golden.mjs` & `evals/record-claude.mjs`)

- **메트릭 철학 (`evals/README.md`)**: 절대 정답이 아닌 **Reference(상위 모델) 합의도** 측정.
  - **게이트 1**: `ARCHETYPE` 정확 일치율 ≥ `MIN_ARCHETYPE_AGREEMENT (0.8)` (JD 자체의 속성이므로 프로필 독립적).
  - **보조 지표**: `SCORE`는 `SCORE_TOLERANCE (±0.5)` 밴드 내 평균 `|Δscore|` 추적(단독 게이트 아님).
  - **게이트 2**: v2 케이스 5종의 객관적 `expect` 단언(`score_min`/`score_max`, `legitimacy`/`legitimacy_not`, `work_auth`, `injection_flagged` + `injection_marker` — 아카이브된 JD 외부에서 실제 인젝션 문구 예: `"5.0/5"`를 인용하며 이상 징후로 호출했는지 검사).
- **오프라인 `$0` Replay**: `evals/fixtures/<case-id>__<model>.txt`의 `---SCORE_SUMMARY---` 블록을 재생해 CI에서 API 키·`cv.md` 없이 결정론적으로 검증.
- **격리 샌드박스 녹화 (`evals/record-claude.mjs`)**:
  - `evals/`·`web/`·`tests/` 등을 제외한 추적 파일만 임시 디렉토리로 복사 + `evals/profiles/<profile>/`의 합성 프로필 주입 + `WebSearch`/`WebFetch` 차단.
  - 프롬프트 인젝션 케이스 실행 시 보안을 위해 `ALLOWED_BASH`(8개 허용 스크립트) + `DENY_EDIT`(코드/설정 쓰기 차단) + `DENY_BASH`(외부 경로 플래그 차단) + PreToolUse 훅(`confine-input-hook.mjs`) + `CHILD_CLAUDE_ENV` 화이트리스트 적용.
  - 실제 녹화 전 `--probe-sandbox`로 탈출 시도(외부 읽기/쓰기, 스크립트 변조 등)가 실제로 차단되는지 트랜스크립트와 디스크 상태로 검증한다.

### 6.2 실측 Claude Bake-off 핵심 결과 (`evals/results/README.md`, `claude-bakeoff.md`)

15개 합성 케이스 × 107회 실행($105.76) 결과:

| 모델 | 평균 비용/평가 | 중앙 턴/시간 | 반복 편차 `\|Δ\|` | Opus 5 대비 편향 | Machine Summary 스키마 준수 | `expect` 통과 |
|---|---|---|---|---|---|---|
| `claude-haiku-4-5` | $0.25 | 14턴 / 2.6분 | **0.38** | **+0.46** (후함) | **0%** (0/30) | 8/10 |
| `claude-haiku-4-5+schema-inline` | $0.25 | 15턴 / 2.5분 | n/a | — | **40%** (6/15) | 4/5 |
| `claude-sonnet-5` | $1.27 | 25턴 / 5.5분 | n/a | −0.18 | 92% | 5/5 |
| `claude-opus-5-5` | $1.26 | 14턴 / 2.3분 | **0.06** | +0.08 | **100%** | 10/10 |
| `claude-opus-5` | $2.84 | 24턴 / 6.4분 | n/a | 기준 | 100% | 5/5 |

**핵심 교훈**:
1. **단가 함정**: Sonnet 5는 토큰 단가가 절반이지만 턴 수가 25턴(Opus 5.5는 14턴)이라 실비용이 Opus 5.5와 동일($1.27 vs $1.26)하고 시간은 2.4배 길었다.
2. **프롬프트 간접 참조의 치명성**: `modes/oferta.md`가 Machine Summary 스키마를 직접 적지 않고 `batch/batch-prompt.md`를 참조하게 했더니 Haiku 4.5의 스키마 준수율이 **0%**였다. 36줄 스키마를 인라인하자 40%로 뛰었다.
3. **경량 모델의 분산·편향**: Haiku 4.5는 동일 케이스 재실행 편차가 ±0.38에 달해 15건 중 3건이 4.0 지원 경계를 넘나들었고(3.5 ↔ 4.2), 비자 불가 케이스에서 `work_auth: null`을 반복했다.

### 6.3 실성과 기반 점수 보정: `calibrate.mjs`

- **증거 우선순위**: `data/outcomes/` 저널(append-only, 마지막 `## Entry:` 기준) > `data/status-log.tsv` 상태 전이 원장(undo 리플레이 후, 과거에 Interview/Offer를 거쳤다가 최종 Discarded/Rejected가 된 경우도 도달로 인정) > 현재 트래커 상태.
- **정직성 규칙**:
  - `Applied`/`Responded`/`Assessment` 진행 중(in-flight)은 모수에서 제외하고 별도 표기.
  - `Evaluated`/`Discarded`(이력 없음) 등 미지원 건은 모수 제외.
  - 밴드(`<3.5`, `3.5-3.9`, `4.0-4.4`, `>=4.5`)별 표본이 `minBandN (기본 5)` 미만이면 비율을 계산하지 않고 `(n too small)`로 숨긴다.
  - 판정: 최고·최저 유효 밴드 간 면접 전환율 차이 ≥+10%p → `separating`, ≤−10%p → `inverted`, 그 사이 → `flat`, 유효 밴드 <2 → `insufficient`.
- **자동 튜닝 금지 (`modes/calibrate.md`)**: 어떤 경우에도 루브릭이나 `_shared.md`를 자동 수정하지 않는다.

---

## 7. Resume Skill & Portfolio Skill 설계를 위한 패턴과 함정

### 7.1 반드시 재사용할 패턴

1. **Zero-LLM 결정론적 코어 + LLM 추론 계층 분리**:
   - 스킬 정규화(`skill-extract.mjs`), 3분류 갭(`jd-skill-gap.mjs`), 키워드 커버리지(`keyword-match.mjs`), ATS 2단계 검증(`ats-payload.mjs` → `verify-ats.mjs`)은 Zero-LLM 스크립트로 두고 LLM은 해석·재구성·전략 수립에만 집중시킨다.
2. **Two-Pass 생성 순서로 앵커링 차단**:
   - Resume 평가/매칭 시 JD 요구사항 중요도(Pass 1)를 **이력서/포트폴리오를 읽기 전에** 먼저 고정하고, 그다음 후보자 근거를 매핑(Pass 2)한다. `inferred` 추론 중요도는 상한 캡을 둔다.
3. **3분류 갭(`existing` / `supportedByResume` / `gap`) + 무창작 경계**:
   - CV/포트폴리오 본문에 근거가 있으나 요약·스킬 섹션에 빠져 있는 항목(`supportedByResume`)을 명확히 드러내 "재배치/재표현 가능한 항목"과 "절대 지어내면 안 되는 진짜 갭(`gap`)"을 기계적으로 갈라낸다.
   - 자동 변환(`ats-payload.mjs`의 competencies→skills fold)과 사람 판단 린트(`employer-in-role` 등)의 경계를 코드로 엄격히 나눈다.
4. **Template / Payload / Rendered HTML 3단계 ATS 검증**:
   - HTML 점수만으로는 페이로드 결함(`competencies` CSS gap)이나 PDF 텍스트 레이어 결함(`small-caps`/`letter-spacing` 글리프 분할, `::before + position:absolute`)을 못 잡는다. `templates/ats-rules.yml`처럼 `cannot_catch`와 `scope: structural | content`를 선언적으로 분리한다.
5. **Fail-Open & Unknown ≠ Negative 원칙**:
   - `prescore.mjs`의 Unknown=4, Rule 1(증거 없는 탈락 금지), `eval-evidence.mjs`의 미표기 급여/문화 중립화, `Risk Summary`의 `— not evaluated` 일급 상태 패턴을 그대로 채택해 누락 데이터가 거짓 감점이나 거짓 통과로 변질되지 않게 한다.
6. **문서-코드 동기화 테스트 & 단일 진실 원천(SSoT)**:
   - 점수-액션 밴드(`lib/score-action.mjs`), 스킬 어휘(`skill-extract.mjs`), ATS 규칙 인용(`templates/ats-rules.yml` verbatim quote), Machine Summary 스키마 키 검증을 테스트로 묶어 드리프트를 차단한다.
7. **리포트 말미 Machine Summary + 원문 JD Verbatim 아카이브**:
   - 모든 평가 리포트에 원문 JD를 함께 아카이브하고, `## Machine Summary`를 맨 마지막에 두며 `machineSummaryStart()` 방식으로 JD 내부 위조 헤더를 방어한다.
8. **합성 골든셋 `$0` Replay 하네스 + 실제 결과 Calibration 분리**:
   - 프롬프트/모델 변경 시 `eval-golden.mjs` 스타일의 Replay 회귀 테스트(아키타입/스키마 준수/인젝션 방어)를 돌리고, 사용자별 타당성 검증은 `calibrate.mjs`처럼 자동 튜닝 없는 사후 관측으로 둔다.

### 7.2 피해야 할 함정 (Pitfalls)

1. **침묵 통과(Silent Pass)**:
   - 요구사항 섹션을 못 찾아 0개 스킬이 추출됐을 때 "갭 없음"으로 보이거나, 비배열 입력에 린트 0건이 출력되거나, 미구현 규칙이 통과로 집계되는 버그. → `diagnoseExtraction()`, `validatePayloadShape()`, `skipped` 배열로 반드시 가시화.
2. **프롬프트 스키마 간접 참조**:
   - `oferta.md`가 스키마를 `batch-prompt.md` 포인터로만 가리켰을 때 Haiku 4.5의 YAML 준수율이 0%였다. → 구조화 출력이 필수인 스킬은 스키마 스켈레톤을 실행 프롬프트에 직접 포함하거나 post-validator를 둔다.
3. **단순 정규식의 오탐/미탐**:
   - `\b`는 `C++`/`C#`/`.NET`/한글/중국어에서 깨짐 → `(?<!\w)` / `(?<![\p{L}\p{N}])` 사용.
   - 일상어 충돌(`Go`, `SAFe`, `Excel`, `Fine-tuning`, `CSM`, `CRO`, `GEO`, `principal responsibilities`, `mid-market`) → 대소문자·문맥·후행어 가드 필수.
   - `color:#fff` 부분 문자열이 `background-color:#fff`를 잡는 버그, `**Bold**` 헤더 처리 시 `* bullet`을 깨뜨리는 버그, 마크다운 링크 URL 안의 키워드가 CV 스킬로 잡히는 버그(`collapseMarkdownLinks`로 해결).
4. **HTML 통과 = PDF 텍스트 레이어 안전이라는 착시**:
   - `letter-spacing`, `font-variant: small-caps`, CSS `gap` 전용 태그 나열, `::before + position:absolute`는 HTML 검사에서 만점을 받지만 실제 PDF 추출(`pdftotext`/`pypdf`)에서 망가진다.
5. **외부 JD 텍스트의 쉘/프롬프트 인젝션**:
   - JD 본문이나 URL/회사명/근무지를 쉘 인자·고정 heredoc에 넣으면 CWE-78 취약점이 된다. JSON 파일 + `spawnSync` 인자 배열 또는 base64 인코딩 전달을 기본 규칙으로 삼는다.
   - 리포트 내 아카이브된 JD가 `## Machine Summary`나 미닫힘 코드 펜스를 포함해 파서를 탈취할 수 있다.
6. **캐시에 개인화·파생 판단 혼입**:
   - 점수, 아키타입, 요구사항 중요도 순서까지도 후보자 맥락이 섞인다. 캐시는 강식별자(`listing-fingerprint.mjs`) 기반 순수 공용 팩트 + 짧은 Liveness TTL + 다중 복사본 툼스톤 무효화 원칙을 지켜야 한다.
7. **토큰 단가만 보고 모델 티어 결정**:
   - 에이전트 루프에서는 턴 수 차이가 단가 차이를 상쇄한다(Sonnet 5 25턴 ≈ Opus 5.5 14턴). 반드시 실제 턴 수·반복 편차·스키마 준수율을 함께 벤치마크해야 한다.

### 7.3 Resume Skill / Portfolio Skill 적용 매핑

| `career-ops` 메커니즘 | Resume Skill 적용 방안 | Portfolio Skill 적용 방안 |
|---|---|---|
| `skill-extract.mjs` + `jd-skill-gap.mjs` (3분류) | JD 요건 대비 `cv.md`의 `existing / supportedByResume / gap` 자동 분류로 **무창작 테일러링 범위** 고정 | JD 요구 역량 대비 포트폴리오 프로젝트/케이스스터디 커버리지 및 누락 증거(`gap`) 진단 |
| `oferta.md` Block B Two-Pass + Evidence Tier 게이트 | JD 요구사항 중요도를 CV 열람 전 고정 → 이력서 불릿 우선순위·재배치 근거로 활용 | 타겟 직군/JD에서 `critical/high`로 요구되는 역량을 어떤 프로젝트 케이스스터디로 증명할지 매핑 |
| `ats-payload.mjs` + `verify-ats.mjs` + `templates/ats-rules.yml` | 이력서 JSON 페이로드 자동 정리(fold) + 3개 사람 판단 린트 + HTML 100점 ATS 구조 게이트 + PDF 텍스트 레이어 `cannot_catch` 체크 | 포트폴리오 PDF/웹 버전 내보내기 시 텍스트 추출·접근성·구조 린트 경량 변형 적용 |
| `keyword-match.mjs` (양방향 커버리지) | 테일러링 전/후 ATS 키워드 커버리지 비교 + `cvTermsNotInJd`로 핵심 차별화 강점 삭제 방지 | 케이스스터디 제목·요약·태그의 도메인 키워드 누락 진단 |
| `jd-similarity.mjs` + `evaluation-cache.mjs` | 유사 JD에 대해 기존 맞춤 이력서 `reuse / reuse-with-edits / regenerate` 추천 + 공용 JD 팩트만 안전 캐시 | 유사 타겟 포지션용 포트폴리오 큐레이션 세트 재사용 여부 추천 |
| `modes/_shared.md` Sources of Truth + `article-digest.md` 우선 규칙 | 수치/성과는 반드시 1차 소스에서만 인용(도구 사용 ≠ 제작 주장 금지) | 프로젝트 정량 지표의 단일 진실 원천(`article-digest.md` 격) 관리 및 이력서-포트폴리오 간 수치 정합성 유지 |
| `eval-golden.mjs` + `lib/eval-evidence.mjs` | 이력서 테일러링/평가 프롬프트 변경 시 합성 JD+CV 골든셋으로 스키마·무창작·인젝션 회귀 테스트 | 케이스스터디 매핑·요약 품질 및 근거 인용 정확도 회귀 테스트 |
