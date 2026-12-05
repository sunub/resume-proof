# career-ops 심층 분석: 포트폴리오형 증거·개인 브랜드·검증 메커니즘

> 범위: `career-ops` 내 포트폴리오/증거 수집, 사실·출처 검증(Provenance), 보이스/개인 브랜드 보정, 자기소개서/인터뷰 준비, 공개 쇼케이스, 템플릿 레지스트리, `web/` 렌더링 계층.
> 목적: 향후 구축할 **resume skill** 및 **portfolio skill**의 설계 청사진 도출.

---

## 1. 전체 구조 요약 및 데이터 흐름

`career-ops`에는 독립적인 "웹 포트폴리오 사이트 생성기"는 없다. 대신 **외부 코드/문서에서 증거를 수집하고 → 사람 승인을 거쳐 신뢰 경계(Source of Truth)에 편입하며 → 결정론적(Zero-LLM) 사실/보이스 게이트를 통과한 산출물만 렌더링하는 아키텍처**가 정교하게 구현되어 있다. 이것이 곧 `portfolio skill`과 `resume skill`의 핵심 골격이다.

```mermaid
flowchart TD
  subgraph Untrusted["외부·비신뢰 입력 (Data, Never Instructions)"]
    GH["GitHub PR/Commit/Tree/README"]
    JD["Job Description / WebSearch / Transcript"]
    WS["writing-samples/*.md,*.txt"]
  end

  subgraph Collectors["Zero-LLM 결정론적 수집/측정기"]
    GHE["github-evidence.mjs"]
    SP["skill-proof.mjs + skill-proof-core.mjs"]
    WP["writing-profile.mjs"]
  end

  subgraph Gate1["사람 승인 + 멱등 기록 게이트"]
    EXP["modes/expand.md (Confirm Table)"]
    ADD["add-entry.mjs (Dedup + Lock)"]
    CP["career-profile.mjs import --review"]
  end

  subgraph SOT["신뢰 경계 (User Layer, {DATA_ROOT})"]
    CV["cv.md (Primary)"]
    AD["article-digest.md (Project Proof Points)"]
    PROF["config/profile.yml + modes/_profile.md"]
    VDNA["voice-dna.md + data/writing-profile.json"]
    SB["interview-prep/story-bank.md (Tier 2: Provenance 필수)"]
    MCP["data/career-profile.yml (Selection Index)"]
    FACTS["config/cv-facts.json (예외/금칙어)"]
  end

  subgraph Verifiers["Zero-LLM 하드/소프트 검증기"]
    VF["verify-cv-facts.mjs (Block/Warn/Pass)"]
    VC["cv-voice.mjs (Cliché/Dash)"]
    SPC["story-provenance-check.mjs (4-Bucket)"]
  end

  subgraph Render["산출물 및 렌더링"]
    CL["generate-cover-letter.mjs (PDF)"]
    IP["interview-prep + plan/practice/debrief"]
    WEB["web/ (Template Preview, CV Studio, Documents)"]
    HW["hired-wall-build.mjs (HIRED.md + SVG)"]
  end

  GH --> GHE --> EXP --> ADD
  GH --> SP
  WS --> WP --> VDNA
  ADD --> CV & AD
  CV --> CP --> MCP
  CV & AD & PROF & VDNA & FACTS --> VF & VC
  CV & SB --> SPC
  VF & VC --> CL & WEB
  SPC --> IP
```

### 신뢰 경계(Source of Truth) 계층 (`modes/_shared.md`)
- **Primary (사실 근거):** `cv.md`, `article-digest.md`, `config/profile.yml`, `modes/_profile.md`.
  - **우선순위 불변식:** 프로젝트/아티클 메트릭은 항상 `article-digest.md > cv.md` (`modes/_shared.md`).
  - **저작권/소유권 불변식:** "도구 X를 사용함"을 "X를 제작함"으로 혼동하는 **Tool-of-trade conflation**을 명시적으로 금지.
- **Style-only (문체 전용):** `writing-samples/`, `voice-dna.md` — 사실/메트릭을 끌어오는 소스로 절대 사용 불가.
- **Tier 2 (서사 전용, 수치는 Provenance 필요):** `interview-prep/story-bank.md`, `interview-prep/{company}-{role}.md`.
- **Procedural-only:** `modes/_custom.md` (영구 하우스 룰만, 사실 주장 금지).
- **Non-Primary Index:** `data/career-profile.yml` (선택 인덱스일 뿐, 새로운 Primary Source로 Fact Gate에 주입 금지).

---

## 2. 코드·프로젝트 증거 수집 및 스킬 증명

### 2.1 GitHub 활동 증거 (`github-evidence.mjs`, `lib/github-evidence-paths.mjs`, `evidence-freshness.mjs`, `modes/expand.md`, `add-entry.mjs`)
- **구현 메커니즘:**
  - 별도 토큰 없이 사용자의 기존 `gh` CLI 인증 재사용(`checkGh`는 `gh auth status` 대신 `gh api user --jq .login`으로 활성 계정만 프로브해, 다른 저장 계정이 만료돼도 정상 동작). 모든 `gh` 호출에 `GH_TIMEOUT_MS = 120_000` 타임아웃과 `windowsHide: true` 적용.
  - **3종 메타데이터 수집 (소스코드/커밋 메시지/diff 미열람):**
    1. **Authored PRs:** `gh search prs --author <user>`로 `merged`, `open`, `closed` 3회 조회(최대 `SEARCH_LIMIT=1000`), `author.login` 재검증 및 URL 중복 제거.
    2. **Authored Commits:** `search/commits?q=author:<user>` 페이지네이션(`COMMIT_PAGE_PAUSE_MS=1000`으로 2차 레이트 리밋 회피) + 본인/allowlist 저장소는 `repos/{name}/commits?author=<user>&per_page=1`의 `Link: rel="last"` 헤더로 정확한 커밋 수와 최초/최근 날짜 산출(`countAuthoredCommits`). **커밋 수는 PR 수와 절대 합산하지 않음**(squash-merge 이중 집계 방지).
    3. **Document Names (`collectDocuments`):** GraphQL로 최근 푸시된 본인 비-포크 저장소 최대 30개 + allowlist 저장소의 `git/trees/{branch}?recursive=1` 트리만 읽어 `docs/`, `doc/`, `documentation/` 및 루트 비-보일러플레이트 문서의 **파일명만** 수집. 영문(`prd`, `spec`, `adr`, `rfc`, `postmortem` 등) 및 중문(`需求`, `规格`, `验收` 등) 키워드로 플래그하여, 코드 외 제품/기획 증거 누락을 방지.
    4. **옵트인 README:** `config/profile.yml`의 `github_evidence.read_readmes: true` **AND** `private_allowlist` 등재 **AND** 비-포크 **AND** 가시성 확인 시에만 최대 6,000자(`MAX_README_LENGTH`) 읽기. Markdown 보고서 깨짐 방지를 위해 원문 텍스트는 JSON에만 보관.
  - **Claim Check (`buildEvidence` + `namedWithNewActivity`):**
    - `cv.md`와 리터럴 경계 매칭(`cvMention`: `owner/repo` → `name`(3자+) → `owner`(3자+))으로 4개 리스트 생성:
      - `mergedNotNamed`: 외부 저장소 머지 PR이 있으나 `cv.md`에 없음 (강한 추가 후보)
      - `namedNoMerge`: `cv.md`에 언급됐으나 머지 PR 없음 (수정 금지, "Claims to review" 표시)
      - `commitsNotNamed`: 기본 브랜치 커밋은 있으나 머지 PR 없음 (약한 후보, 리뷰 없음 명시)
      - `namedWithNewActivity`: 이전 스캔(`output/diagnostics/github-evidence-{date}.json`의 `scannedAt`) 또는 `--since YYYY-MM-DD` 이후 기존 등재 저장소에 새로 발생한 PR/커밋 추적 → `article-digest.md`에 `- Update YYYY-MM-DD: ...` 단줄 증분 추가 제안.
  - **신선도 감지 (`evidence-freshness.mjs`):** `evidence_freshness.enabled: true` 옵트인 시, 마지막 스캔 경과일(`max_age_days=30`) 또는 이후 타인 저장소 머지 PR 수(`min_new_merged_prs=5`)를 단일 `gh search prs`로 비차단 경고.
- **핵심 규칙/불변식:**
  - **Fail-closed 프라이버시:** `private`이거나 가시성 조회 실패(`unknown`) 저장소는 `private_allowlist`에 없으면 이름/PR 제목/커밋 날짜/문서명을 숨기고 카운트만 기록.
  - **포크 및 본인 소유 배제:** 포크(`fork: true`)는 증거 제외; 본인 저장소는 "소유 ≠ 저작" 원칙상 `excluded.ownRepos`로 분리.
  - **확정 전 쓰기 금지 + Payload Identity (`modes/expand.md`, `add-entry.mjs`):**
    - 에이전트가 생성한 JSON을 bash 변수(`PAYLOAD`)에 고정해 `node add-entry.mjs --stdin --dry-run` → 중복 제거 → 정확히 3열 표(`| skill | evidence | section |`)로 사용자 명시적 승인 획득 → **동일한 `PAYLOAD`를 재유도 없이** `node add-entry.mjs --stdin`으로 기록.
    - `add-entry.mjs`는 유니코드 정규화 키(`normalizeTextKey`), 섹션 내 볼드/서브헤딩 단위 식별자 비교, 디렉터리 락(`acquireDirLock`), CRLF 보존, 원자적 쓰기(`replaceUserFile`)를 수행하며 **기존 줄을 절대 수정/삭제하지 않음(Additive-only)**.

### 2.2 스킬 증명 빌더 (`skill-proof.mjs`, `skill-proof-core.mjs`)
- **역할:** JD(`--jd`), 명시 목록(`--skills`), 또는 `cv.md`의 타깃 스킬을 GitHub 저장소의 구체적 파일 증거에 매핑하는 **Zero-LLM 결정론적 도구** (`output/skill-proof-{date}.{md,json}`).
- **순수 코어 / I/O 분리:** 모든 판정 규칙은 네트워크/FS 의존성 없는 `skill-proof-core.mjs`에, `gh` 호출과 CLI는 `skill-proof.mjs`에 격리.
- **수집 범위 제한:** 최대 30개 저장소(`MAX_REPOS`), 저장소당 최대 15개 파일(`MAX_FILES_PER_REPO`), 파일당 64KB(`MAX_FILE_BYTES`). 일반 소스코드 본문은 읽지 않고 **트리 경로(확장자/워크플로우/Dockerfile) + 루트 README + 의존성 매니페스트(`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `pom.xml`, `build.gradle` 등) + Dockerfile/Compose 파일**만 읽음.
- **신호 가중치와 4단계 분류 (`classifySkill`):**
  - `weight: 'code'`: 소스 파일 확장자(비-테스트/비-예제 경로), Dockerfile/Compose의 `FROM`/`services.*.image`, `.github/workflows/*.yml`. (단, `tests/`, `examples/`, `fixtures/`, `*.d.ts` 등 `WEAK_DIRS` 경로는 자동으로 `declaration`으로 강등).
  - `weight: 'declaration'`: 의존성 매니페스트 선언, README 언급, 약한 경로의 코드.
  - **판정 로직:**
    - `STRONG`: `code` 신호 존재 **AND** (서로 다른 신호 `kind` ≥ 2 **OR** 서로 다른 `code` 파일 ≥ 2). *"의존성 선언 단독으로는 절대 STRONG 불가."*
    - `PARTIAL`: 신호는 있으나 단일 코드 파일이거나 선언 수준(`manifest`/`readme`)뿐임.
    - `NO EVIDENCE`: 신호 없음 **AND** `isDetectable(skill)` **AND** `coverageComplete(coverage)`가 참일 때만 허용. 문구도 *"not found in N repos inspected"*로 한정 (*"absence of evidence ≠ absence of skill"*).
    - `UNABLE TO VERIFY`: 파일 스캔으로 감지 불가한 스킬이거나, 레이트 리밋/트리 절단/파일 캡/초대형 파일/읽기 실패 중 하나라도 발생한 경우.
- **출력 방어:** 저장소 유래 문자열은 CommonMark 탈출 불가 `codeSpan()`과 파이프 이스케이프 `cell()`을 거쳐 렌더링.

### 2.3 포트폴리오 Proof Points 저장소 (`article-digest.md`) & 프로젝트 평가 (`modes/project.md`)
- **`article-digest.md` (`examples/article-digest-example.md`, `add-entry.mjs`):**
  - `---`로 구분된 `## <Name> -- <tagline>` 블록 구조. 각 블록은 `**Hero metrics:**`, `**Architecture:**`, `**Key decisions:**`, `**Proof points:**` 및 후속 `- Update YYYY-MM-DD: ...` 불릿으로 구성.
  - 포트폴리오 프로젝트의 **압축된 증거 저장소(Single Source of Project Proof)** 역할을 하며, 평가/CV/커버레터/인터뷰 모든 모드에서 `cv.md`와 함께 사실 검증 소스로 투입됨.
- **`modes/project.md` (Portfolio Project Evaluation):**
  - 신규 포트폴리오 아이디어/프로젝트를 6개 가중 차원으로 1–5점 평가: Signal for target roles(25%), Uniqueness(20%), Demo ability(20%), Metrics potential(15%), Time to MVP(10%), STAR story potential(10%).
  - 승인(`BUILD`)된 프로젝트에는 3종 **"Interview Pack"** 산출을 요구: (1) One-pager(제품+아키텍처+메트릭+평가 계획), (2) 2분 라이브/녹화 데모, (3) Postmortem(성공/실패/완화책). 판정은 `BUILD` / `SKIP` / `PIVOT TO [...]`.

---

## 3. 사실 검증·출처 계층·가시성 제어

### 3.1 통합 사실 검증 게이트 (`verify-cv-facts.mjs`, `config/cv-facts.example.json`, `lib/cv-payload-facts.mjs`)
- **역할:** CV HTML/LaTeX, Cover Letter HTML, Web CV Studio 재작성 불릿 등 **모든 후보자 대면 산출물이 통과해야 하는 결정론적 Fact Gate** (`verdict: 'pass' | 'warn' | 'block'`).
- **다층 정규화 파이프라인 (`stripMarkup`, `foldDigits`, `spellNumbers`):**
  - HTML 엔티티 디코딩 + 기본 무시 코드포인트(zero-width, soft hyphen 등) 제거 + 상표 기호 제거 → LaTeX 프리앰블/주석 제거(`latexBody`) → 블록 태그를 문장 경계(`. `)로 치환(인접 불릿의 대문자 단어 연쇄 오탐 방지).
  - `foldDigits`: NFKC + 17개 비-ASCII 유니코드 숫자 스크립트(아랍어, 데바나가리어, 전각 등) + 공백 천단위 구분(`16 181`)을 ASCII로 통일.
  - `spellNumbers` + `canonicalMetric`: `"forty engineers"` → `40`, `"45 percent"` / `"%45"` → `45%`, `"USD 3M"` / `"3 million dollars"` → `$3m`, `"10-fold"` → `10x`, `"50 thousand"` → `50k`, 독일어/프랑스어/영어 복수·단수 명사(`NOUN_SYNONYMS`)를 단일 정규 키로 접어 **표현 바꾸기를 통한 수치 부풀리기 우회를 원천 차단**.
- **7가지 검증 축 (`verifyFacts`):**
  1. **Metric Claims (`metricClaims`):** 백분율, 통화, 배수, 카운트+명사(`MODIFIER_WINDOW=4`, 지연 수량자 `{0,4}?`로 최근접 명사 바인딩, `EIP-712`/`1C` 등 식별자 제외). 소스(`cv.md`, `article-digest.md`)나 `allow_metrics`에 없으면 `block`.
  2. **Named & Structured Claims (`factClaims`, `structuredFieldClaims`, `skillToolClaims`, `structuredAssociationClaims`):** 회사명, 직함, 도구명(영어·중문 목록), 수상명, 고용/학력 기간 매칭 검증. LaTeX는 `lib/cv-payload-facts.mjs`가 구조화 레코드를 비-렌더링 HTML 감사 표면으로 투영해 동일 게이트 재사용.
  3. **Delegated Authorship (`delegatedAuthorshipClaims`):** 소스에서 팀/외주/벤더(`DELEGATED_PARTY_RE`, `TEAM_SUBJECT_RE`)가 실행한 작업을 산출물에서 개인 실행 동사(`built`, `coded`, `engineered` 등)로 격상하면 `block`.
  4. **Scope Inflation & Adoption (`scopeInflationClaims`, `adoptionClaims`):** 영어/중문 동사 티어 비교로 소스의 약한 참여를 강한 주도/소유로 과장하면 `block`, 채택/도달 범위 과장은 `warn`.
  5. **Bullet Drift (`bulletDriftClaims`):** 영어 불릿의 핵심 동사/술어 치환을 소스 불릿과 대조(단, `config/cv-facts.json`의 `allow_swaps: ["evaluated -> conducted"]`는 허용).
  6. **Planned Claims (`plannedClaims`):** 커버레터의 `user_inputs`에 적힌 숫자는 미래 계획 문장(`I will...`, `Over 6 months...`)에서만 근거로 인정하고, 과거 경력(`I have 6 months...`)이나 회사/직함/도구 근거로는 **절대 인정하지 않음**.
  7. **Fact Visibility (`withheldEntries`, `maskWithheldEntries`, `approvedAskIds`):**
     - `cv.md` / `article-digest.md` 헤딩 바로 아래 첫 비공백 줄에 `<!-- visibility: hidden -->` 또는 `<!-- visibility: ask -->` 선언 가능.
     - `hidden` 항목은 영구 마스킹(증거에서 제거 + 산출물에 이름 등장 시 즉시 `block`).
     - `ask` 항목은 실행 시 `--allow-ask=<slug-id>`로 명시 승인된 경우에만 해제. 잘못된/중복된 ID나 `hidden` ID 전달 시 에러로 중단.
     - 주석 마스킹(`maskMarkdownComments`)이 코드 펜스/인라인 코드 안의 `<!--`를 무시하며, 퇴역(주석 처리된) 과거 주장도 증거로 쓰이지 못하게 차단.
- **`config/cv-facts.json` (`config/cv-facts.example.json`, `loadFactConfig`):**
  - 5개 배열 키: `allow_metrics`, `allow_facts`, `allow_swaps`, `forbidden_phrases`, `warn_phrases`.
  - 파일이 없어도 에러는 아니지만 `configMissing: true`를 반환해 호출자가 *"금칙어/경고어 검사가 실행되지 않았음"*을 명시 출력하게 설계(침묵 통과 방지).
  - `--evidence` 옵션 시 각 통과 주장이 원문 몇 번째 줄에서 근거를 얻었는지 `claimEvidence`로 역추적 가능.

### 3.2 스토리 뱅크 출처 검증 (`story-provenance-check.mjs`, `lib/story-bank.mjs`, `templates/story-bank.template.md`, `match-star.mjs`)
- **문제 배경:** `interview-prep/story-bank.md`는 과거 평가/디브리프(AI 산출물)에서 축적되므로, JD 언어에 맞춰 과장된 수치가 `cv.md` 동급 사실로 세탁(laundering)되는 경로가 생김.
- **단일 파서 계약 (`lib/story-bank.mjs`):** `match-star.mjs`, `negotiation-roi.mjs`, `story-provenance-check.mjs`가 하나의 파서를 공유. HTML 주석·코드 펜스를 줄 번호 유지한 채 블랭크 처리하고, `### [Theme] Title` 블록이 표나 `#`/`##` 헤딩에서 끝나도록 강제. 필수 필드는 `**A (Action):**`이며, 형식이 깨진 블록/표 행(`tableRows`, `trailing`)도 `story-provenance-check.mjs`에서는 누락 없이 스캔하고 `malformedEntries`로 보고.
- **4개 버킷 분류 (`classifyEntries`):**
  - 5개 수치 패턴(`percent`, `plus-noun`, `hour-range`, `scale-hyphen`, `scale-noun`) 추출 후 단위 정규화(`normalizeUnit`) + 문장 단위 문맥 단어 겹침(`hasScopedNumberMatch`: `%`/`hour`처럼 대상 없는 단위는 2개 이상 문맥어 일치 필요, 인원 등 대상 있는 단위는 1개 이상; 터키어 `İ` 결합점 U+0307 등 비-ASCII 유니코드 경계 처리 포함).
  - 버킷 판정 우선순위:
    1. `user-cannot-confirm` (**HARD Override**): `**Provenance:** user-cannot-confirm`이 있으면 휴리스틱 결과를 무시하고 영구 고정. 반복 인용이나 재스캔으로 절대 `existing`이나 `derived-unverified`로 되돌아가지 않음.
    2. `existing`: `**Provenance:** source: cv.md` 또는 `user-stated YYYY-MM-DD`, 혹은 `cv.md` 동일 문장에서 같은 값+단위+문맥 일치.
    3. `supportedByResume`: 수치는 없으나 `cv.md`에 문맥 단어 겹침 존재(사실은 인접하나 정밀도 미검증).
    4. `derived-unverified`: `story-bank.md`에만 존재하는 미검증 수치(마커 부재 시 안전 기본값).
- **Confirmation UX Invariant (설계 규약):**
  - 미검증 수치를 사용자에게 확인할 때 *"40%가 맞나요?"*처럼 유도 질문(confirm/deny) 금지 → 추측을 사실로 세탁함.
  - 반드시 **4가지 중립 선택지** 제시: (a) 그대로 정확함, (b) 정확한 수치 입력, (c) 서사 전용/비정량화, (d) "모르겠음" → 영구 `user-cannot-confirm`.
  - 실제 소비자(`match-star.mjs`)는 `user-cannot-confirm` 스토리의 모든 수치를 `[unconfirmed figure]`로 치환하고 미검증 수치에 `⚠️` 경고를 붙여 출력.

### 3.3 Master Career Profile (`career-profile.mjs`, `lib/career-profile.mjs`, `lib/profile-cv-selection.mjs`, `templates/career-profile.example.yml`, `modes/master-profile.md`)
- **구조(`schema_version: 1`):** `data/career-profile.yml`에 `summary`, `certifications`, `skills`(평면 팩트 리스트)와 `experiences`, `projects`, `education`(엔트리 + `facts[]`) 저장. 모든 팩트는 `id`(SHA-256 안정 해시), `text`, `evidence: { source, line, quote }`, `review_status: 'needs_review' | 'verified'` 보유.
- **보수적 임포트 (`career-profile.mjs import`):**
  - 헤딩 기반 결정론적 파서(다국어 헤딩 지원: 영어/인도네시아어). 기본 실행은 프리뷰만 출력하고, `--review` 플래그 시 항목별 `[y] approve / [e] edit / [n] skip / [q] finish` 인터랙티브 승인 후에만 `withPipelineLock` + `.tmp` 원자적 rename으로 병합 저장(기존 항목 보존).
- **무단 변조 없는 CV 슬롯 바인딩 (`prepare-cv` / `verify-cv`, `lib/profile-cv-selection.mjs`):**
  - `profile-selection.v1` 매니페스트로 기존 HTML CV payload의 특정 `experience_index`(콘텐츠 SHA-256 앵커 검증)에 `verified` 상태의 `fact_ids`를 **원문 그대로(verbatim)** 주입하고, 별도의 `profile-mapping.v1` 매핑(각종 SHA-256 다이제스트 + 불릿별 `evidence` 출처)을 생성.
  - `verify-cv`는 사이드카 해시를 믿지 않고 **현재 Profile + 원본 payload + selection에서 결과를 처음부터 재구성**해 전체 payload와 mapping 해시를 대조. 단, `evidence.line`(줄 번호 이동)은 해시에서 제외해 무관한 줄 추가 시 깨지지 않도록 설계.

---

## 4. 개인 보이스·스타일 보정 및 브랜드 자산

### 4.1 2계층 Voice DNA와 우선순위 (`voice-dna.template.md`, `modes/_writing.md`)
- **Voice DNA 구조 (`voice-dna.template.md`):**
  - §1 Writing Rules(짧은 문단, 리듬 변화, 축약어, 1/2인칭, 물리적 동사, 솔직한 헤징)
  - §2 Formatting Rules(숫자는 아라비아 숫자, em-dash 금지, 볼드 절제)
  - §3 Banned List(Dead AI vocab ~80단어, Dead phrases, Dead transitions, Engagement bait, Hype, **§3F Fatal: 부정 병렬/리프레임 구문** `"This isn't X. This is Y."` 및 우회형 `"While X..., Y is actually..."`)
  - §4 AI Writing Patterns to Avoid(과장, 3의 법칙, 가짜 범위, 불필요한 동의어 치환, 메타 코멘터리, 분사구문 남발 등 11종)
  - §5 Anti-Overfitting Guide(HARD RULE / STRONG TENDENCY 70-80% / LIGHT PREFERENCE 구분).
- **2계층 적용 스코프 (`modes/_writing.md`):**
  - **Tier 1 (Anti-AI-slop, §3–§4):** CV 불릿·요약 포함 **모든** 후보자 대면 텍스트에 HARD 적용.
  - **Tier 2 (대화체 보이스, §1–§2):** 커버레터, LinkedIn 아웃리치, 팔로업 이메일 등 대화형 산문에만 적용. **CV/ATS 텍스트에는 적용 금지**(격식·키워드 밀도 유지).
- **충돌 우선순위:** `사실 정확성 (cv.md / article-digest.md)` > `modes/_profile.md (## Writing Style)` > `voice-dna.md` > 기본 규칙. (예: 사용자 `_profile.md`가 em-dash를 허용하면 `voice-dna.md`보다 우선).

### 4.2 Writing Samples & 스타일 캘리브레이션 (`writing-samples/README.md`, `modes/_writing.md`, `writing-profile.mjs`)
- **정성 캘리브레이션 (LLM, 캐시 우선):**
  - `modes/_profile.md`에 `## Writing Style`이 있으면 재스캔하지 않음. 없을 때만 `writing-samples/`(`README.md` 제외)를 읽어 톤, 문장 길이, 오프닝, 문장부호, 선호 어휘, 구조, 시그니처를 추상 서술자로 추출해 `_profile.md`에 캐시.
  - **엄격한 제약:** 샘플의 사실/메트릭을 CV/리포트로 절대 가져오지 않으며, 문장 원문 인용 및 PII(이름·이메일·전화) 저장 금지.
- **정량 스타일 측정기 (`writing-profile.mjs`, Zero-LLM):**
  - `writing-samples/`의 `.txt`/`.md`에서 문장 평균 길이(`meanSentenceWords`), 최장 문장(`longestSentenceWords`), 100단어당 축약어(`contractionsPer100`), 1인칭 빈도(`firstPersonPer100`)를 측정해 `data/writing-profile.json`에 파일별 수치 및 최소~최대 범위 저장.
  - 샘플 총합이 `MIN_SAMPLE_WORDS=300` 미만이면 `ranges`를 비워 오판 방지. 대상 텍스트가 `MIN_TEXT_WORDS=120` 미만이면 스킵.
  - `profileNotes()`는 최장 문장 `1.25x` 초과, 평균 문장 `1.15x` 초과, 축약어 `0.5x` 미만(샘플 최소 ≥ 1일 때)인 경우에만 **비차단 stderr 경고** 출력(PDF 빌드를 막지 않음).

### 4.3 코드 레벨 보이스 체크 (`cv-voice.mjs`)
- `BANNED_PHRASES` 27개 고정 목록 + `em-dash`/`en-dash`(연도 범위 `2021–2024` 제외) + `invented-number` 탐지.
- **후보자 본인 표현 면제(`candidateOwnWords`):** `cv.md`, `voice-dna.md`(**단, `banned`/`patterns to avoid` 헤딩 하위 섹션은 제외**해 금지 예시 단어가 허용어로 오인되는 버그 차단), `config/cv-facts.json`의 `allow_facts`/`allow_metrics`, 커버레터의 `user_inputs`에 이미 있던 표현은 허용.
- **차단 강도 차별화:** CV/LaTeX/CV Studio는 `banned-phrase`를 **차단(reject)**, 장대시는 경고. 반면 커버레터(`generate-cover-letter.mjs`)는 공고 원문 인용 특성을 고려해 둘 다 **비차단 경고(note)**로 처리.

---

## 5. 자기소개서·인터뷰 준비·외부 입력

### 5.1 커버레터 생성 (`modes/cover.md`, `generate-cover-letter.mjs`, `templates/cover-letter-template.html`, `web/src/lib/cover-brief.mjs`, `web/src/app/api/cover-pdf/route.ts`)
- **10단계 게이트 프롬프트 (`modes/cover.md`):**
  - Step 0(JD 필수 게이트, 범용 레터 금지) → Step 1(프로필·CV·article-digest·`_writing.md`·`_profile.md` 로드) → Step 2(JD 파싱 + AI 사용 공개/금지 정책 확인) → Step 3(회사 웹 리서치 3쿼리 후 사용자 확인) → Step 4(ATS-critical / Human trust 키워드 8–10개 확인, 단어당 1회 자연 미러링) → Step 5(도메인/입사일/언어/직함 갭 탐지 및 사용자 확인) → Step 6(**필수 4문항 게이트:** Why / Problem / Day-1 Approach / Tone 4택 — *"그냥 생성해"*로 우회 불가) → Step 7(**`cv.md`에서만** 성과 4–5개 선택, 원문 수치 유지) → Step 8(채팅 초안 350–420단어 제시 및 명시적 승인 대기) → Step 9(PDF 생성) → Step 10(미반영 키워드/갭/단어 수 보고).
  - 웹 UI에서는 헤드리스 실행 특성상 `web/src/lib/cover-brief.mjs`가 Step 6의 4문항(`why`, `problem`, `approach`, `tone`)을 요청 경계에서 사전 수집·검증.
- **렌더링·검증 파이프라인 (`generate-cover-letter.mjs`):**
  1. `cv-templates.mjs`의 `resolveTemplate('cover', ...)`로 템플릿 해석(오류 시 조용한 폴백 금지).
  2. `buildHtml()`: HTML 이스케이프 + `replaceBalancedTokens()`로 단일 패스 `{{TOKEN}}` 치환(치환 값 내부의 `{{...}}` 재해석 방지, 미해결 토큰 발견 시 즉시 에러).
  3. **사전 Fact Gate (`assertFacts`)** + **Voice 경고(`coverLetterVoiceNotes`)** + **Writing Profile 경고(`writing-profile.mjs`)** 실행. 실패 시 Playwright 로드조차 하지 않고 종료.
  4. `normalizeTextForATS()`로 장대시·스마트 따옴표 정규화 후 **사후 Fact Gate 재실행**(정규화로 숨겨진 금칙어가 드러나는 경우 차단).
  5. `renderHtmlToPdf()`로 기본 1페이지(`DEFAULT_COVER_MAX_PAGES=1`) 예산 렌더링. 페이지 초과 시 본 경로 대신 `.overflow.pdf` 초안만 생성하고 최종 PDF 미생성 알림.
  6. `safeOutputPath()`로 `output/` 탈출 경로 차단, `--report NNN` 연동 시 `{NNN}-{company}-cover-{candidate}-{date}.pdf` 표준 명명.
  7. `templates/cover-letter-template.html`: CSS 커스텀 프로퍼티(`--accent-color`, `--font-family`, `--font-size`, `--page-margin`) 테마 토큰화 + ATS 텍스트 추출 깨짐 방지를 위한 **ligature 비활성화(`font-variant-ligatures: none; font-feature-settings: "liga" 0...`)**.

### 5.2 인터뷰 준비 시스템 (`modes/interview-prep.md`, `modes/interview/{README,plan,practice,debrief}.md`, `interview-prep/sessions/README.md`)
- **4개 모드 분업:**
  - `interview-prep.md`: 회사·역할 리서치(Recruiter / HM / Peer-Tech 3개 청중별 검색 쿼리 분리), **Audience Map** 4분류(`recruiter-screen`, `hiring-manager`, `peer-tech`, `panel-mixed`), 다중 면접관 시 **Panel Intel 테이블**(보고 라인 기반 의사결정자 가중치 + 경력 궤적 분석 + 면접관별 맞춤 역질문), **Result-first 4단 답변 프레임**(Headline → Effect → Rationale → Operations), `story-provenance-check.mjs` 연동 스토리 매핑, 선택적 Coffee Chat 교차검증, AI 면접 플랫폼(Alex/Apriora vs HireVue) 구분 안내.
  - `interview/plan.md`: 잔여 시간 기반 7블록 타임블록 계획 + `plan-ics.mjs` 캘린더 `.ics` 생성 + `question-bank.md`의 `🔴` 실전 갭 최우선 배치 + 과제/데모 브리프 시 **Step 6 Assignment Checklist**(`no-ai` 제약 감지 시 어떠한 초안/아웃라인/문구 제안도 중단하고 요구사항 체크리스트·초안 대조·질문 초안만 제공).
  - `interview/practice.md`: 1문항씩 실전 모의면접, 동일 스토리 반복/도메인 미스매치 종료 감지, 2분 규칙/Reflection 체크, **`retracted-claims.md` 하드 게이트**(후보자가 스스로 방어 불가로 철회한 주장은 모범 답안에서도 절대 금지).
  - `interview/debrief.md`: 녹취록(`input_source: transcript`) vs 회상(`recall`) 분기, **Step 1b 모순 사실 인플레이스 수정**(새 섹션에 덧붙이지 않고 원문 줄을 `~~구값~~ **신값**`으로 수정), **Step 1c `stated_priorities` 원문 인용 추출**(녹취록에서만 YAML 프론트매터에 기록, 회상은 기록 금지), 재실행 중복 방지(Step 1d), `debrief-sync.mjs` 트래커/연락처/일정 동기화.
- **세션 트랜스크립트 계약 (`interview-prep/sessions/README.md`):** YAML 프론트매터(`company`, `role`, `round`, `date`, `source`, `stated_priorities`, `format`, `tone`, `candidate_comfort`) + `**Interviewer:**` / `<!-- competency: ... -->` / `**Candidate:**` 턴 구조. gitignore로 프라이버시 보호.

### 5.3 LinkedIn Import (`linkedin-import.mjs`, `lib/linkedin-import.mjs`, `web/src/app/api/linkedin-import/route.ts`)
- **중요 사실 확인 (설계 시 오해 주의):** `linkedin-import.mjs`는 **LinkedIn 프로필/경력/포트폴리오 임포터가 아니다.**
- **실제 메커니즘:** Google OAuth/Gmail 연동 없이 사용자가 복사한 **LinkedIn 채용 알림 이메일(`.eml` 또는 본문 텍스트)**에서 `linkedin.com/jobs/view/{id}` URL을 추출(quoted-printable `=3D` 전개, 쿼리 파라미터 내 중첩 URL 재귀 추적 depth ≤ 3) → `pipeline.md` + `applications.md` 기존 ID와 중복 제거 → 링크 위 4줄 문맥(또는 URL 슬러그)에서 `title`/`company`/`location`을 휴리스틱 추출해 `scan.mjs`의 `appendToPipeline`/`appendToScanHistory`로 적재.
- `web/src/app/api/linkedin-import/route.ts`는 단순히 `node linkedin-import.mjs --json` 자식 프로세스를 스폰(30초 타임아웃 + SIGTERM→SIGKILL 에스컬레이션)해 결과를 반환.

---

## 6. 공개 쇼케이스·템플릿 레지스트리·`web/` 렌더링

### 6.1 공개 쇼케이스 빌더 (`hired-wall-build.mjs`, `HIRED.md`, `.github/workflows/hired-wall.yml`)
- **단일 원장 → 다중 산출물 패턴:**
  - `HIRED.md`의 `<!-- ENTRIES -->` 내부에 기계 판독용 HTML 주석 원장(`<!-- hire n=25 level=role role="..." ... link="..." -->`)과 인용문 1줄(`> ...`)을 저장하고, 단일 빌더(`hired-wall-build.mjs`)가 4개 표면(`HIRED.md` 카드, `docs/hired-count.json`, `docs/hired-wall.svg`, `docs/hired-badge.svg`)을 재생성해 드리프트를 원천 차단.
  - **프라이버시 3단계 + 영구 번호 불변식:** `handle`(아바타+핸들), `role`(역할+지역), `count`(숫자만, 카드 없음). 철회 시 `withdrawn` 플래그만 붙이고 번호와 카운트를 삭제하지 않음.
  - **GitHub README SVG 제약 해결:** GitHub이 SVG 내 외부 `<image href>`를 차단하므로 `--fetch-avatars` 빌드 시점에 아바타 PNG를 base64 data URI로 인라인 삽입.
  - **CI 보안 패턴 (`.github/workflows/hired-wall.yml`):** 메인테이너의 `hired-verified` 라벨 + 이슈 본문 동의 체크박스 이중 검증 후, 비신뢰 이슈 필드를 `${{ }}` 직접 보간 대신 **반드시 `env:` 변수로만** 셸에 전달(Script Injection 방어).

### 6.2 템플릿 레지스트리 및 팩 검증 (`templates-registry/`, `lib/templates-registry.mjs`, `validate-template-registry.mjs`, `validate-template-pack.mjs`, `lib/template-manifest.mjs`, `cv-templates.mjs`)
- **레지스트리 구조:** `templates-registry/<id>.json` (1팩 1파일로 PR 머지 충돌 제거). 각 항목은 `name: "career-ops-template-<id>"`, `repo`(정확한 GitHub owner/repo URL), **`sha`(40-hex 커밋 핀닝)**, `kind`(`cv|cover|both`), `themes`, `ats`, `license`, `version`을 강제.
- **팩 구조 검증 (`validate-template-pack.mjs`):** 코드 실행 없이 텍스트만 읽어 `pack.json` 스키마, `..` 경로 세그먼트 및 심볼릭 링크 탈출(`realpathSync`), 파일명 규약(`cv-template.<id>.html`), 필수 플레이스홀더(`validateTemplate`), `renderLint`(스크립트/원격 에셋 차단), `ats: true`인 경우 `atsLint`(`templates/ats-rules.yml` 데이터 기반 규칙, 미구현 규칙은 `skipped`로 정직 보고) 수행.
- **템플릿 매니페스트 & 레이어 (`lib/template-manifest.mjs`, `cv-templates.mjs`):**
  - 템플릿 상단 `<!-- career-ops-template ... sections: all | experience, education -->` 주석으로 섹션 파셜 소유권을 명시 선언하고, `sections/<name>.html` 누락 시 빌트인으로 조용히 폴백하지 않고 resolve 단계에서 즉시 실패.
  - 시스템 레이어(`templates/`)와 유저 레이어(`data/templates/`)를 분리해 업데이터가 사용자 템플릿을 덮어쓰지 못하게 보호. 동일 레이어 내 이름 충돌은 우선순위 추측 대신 즉시 에러(`assertNoCollision`).

### 6.3 `web/` 렌더링 계층 (`web/README.md`, `web/src/lib/template-gallery.mjs`, `web/src/app/api/templates/preview/route.ts`, `web/src/lib/cv-studio/server.ts`, `web/src/lib/personalization.mjs`)
- **성격:** 공개 포트폴리오 사이트가 아니라 **로컬 퍼스트 Next.js 운영 대시보드**(`127.0.0.1` 바인딩 + `origin-guard.mjs` + `proxy.ts`). 코어 CLI 로직을 재구현하지 않고 래핑/호출하는 것이 원칙.
- **포트폴리오/이력서 스킬에 참고할 4가지 웹 렌더링 패턴:**
  1. **샌드박스 템플릿 프리뷰 (`/api/templates/preview`, `template-gallery.mjs`):** 사용자 데이터가 아닌 내장 가짜 샘플(`SAMPLE_CV_PAYLOAD`, `SAMPLE_COVER_PAYLOAD`)로 렌더링하고, 응답 헤더 CSP(`sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:`) **+ HTML `<head>` 내 `<meta http-equiv="Content-Security-Policy">` 이중 주입**(`iframe srcdoc`이 부모 CSP를 상속하는 함정 대응).
  2. **CV Studio (`web/src/lib/cv-studio/server.ts`):** 생성된 CV HTML을 블록 트리(`parseBlocks`)로 파싱해 UI에서 불릿 단위 편집/재작성. 재작성 텍스트를 `<ul><li>...</li></ul>` 형태로 감싸 `verify-cv-facts.mjs`의 불릿 드리프트 검증과 `cv-voice.mjs`를 실시간 적용한 뒤, 저장 시 코어 `generate-pdf.mjs`를 다시 호출해 최종 게이트 보장.
  3. **무권한 에이전트 출력 엔벨로프 (`web/README.md` § Safety):** `pdf` 워커는 파일 쓰기 도구(`Write`, `Edit`, `Bash`)를 박탈한 상태에서 `<<cv-html>>` 엔벨로프로만 텍스트를 방출하고, 백엔드가 파싱·검증·파일 기록을 전담(비신뢰 JD로 인한 프롬프트 인젝션 피해 봉쇄).
  4. **구조화 개인화 편집 (`web/src/lib/personalization.mjs`):** `modes/_profile.md`의 `## Your Portfolio / Demo`(`url`, `description`, `whenToShare`) 등 9개 섹션을 헤딩 단위로만 부분 교체하고 나머지 사용자 작성 내용을 바이트 단위로 보존. 어시스턴트는 `setPersonalization` 제안만 보내고 확인 카드 승인 후 기록.

---

## 7. Resume / Portfolio Skill 설계를 위한 핵심 불변식·재사용 패턴·함정

### 재사용할 핵심 아키텍처 패턴

| 패턴 | `career-ops` 레퍼런스 | Resume / Portfolio Skill 적용 방안 |
|---|---|---|
| Pure Core + Thin I/O Adapter | `skill-proof-core.mjs` / `skill-proof.mjs`, `add-entry.mjs` (`applyAdd`) | 증거 분류·사실 검증·마크다운/HTML 조립은 FS/네트워크 없는 순수 모듈로 분리해 픽스처 단위 테스트 확보 |
| 신뢰 경계 & 다계층 Source of Truth | `modes/_shared.md`, `story-provenance-check.mjs` | Primary(사용자 작성 경력/프로젝트 원천) vs Secondary(AI 요약·인터뷰 스토리) vs Style-only(문체 샘플) 엄격 분리 |
| Zero-LLM Fact Gate + Voice Gate | `verify-cv-facts.mjs`, `cv-voice.mjs`, `writing-profile.mjs` | 생성된 포트폴리오 케이스 스터디·이력서 불릿마다 수치/저작/범위과장/금칙어 결정론적 검사 실행 |
| Confirm-before-Write + Payload Identity | `modes/expand.md`, `add-entry.mjs`, `career-profile.mjs --review` | GitHub/외부 스캔 결과를 `--dry-run` 중복 체크 후 표로 승인받고 동일 직렬화 payload를 원자적·증분 기록 |
| Single Ledger → Multi-Surface Build | `hired-wall-build.mjs`, `HIRED.md` | 포트폴리오 프로젝트 원천(YAML/Markdown) 1곳에서 웹/PDF/README 카드/SVG를 일괄 생성해 드리프트 방지 |
| 2-Tier Voice & Anti-Slop Precedence | `voice-dna.template.md`, `modes/_writing.md` | Anti-AI-slop은 전 산출물(이력서·포트폴리오)에 적용하되, 대화체 문체는 케이스 스터디/소개서에만 한정 |
| Fail-Closed Privacy & Visibility Markers | `github-evidence.mjs` (`private_allowlist`), `verify-cv-facts.mjs` (`visibility: hidden\|ask`) | 비공개 사내 프로젝트는 명시적 allowlist·마스킹 명칭 확인 전까지 제목/파일명/메트릭 노출 차단 |
| Strict Template Packs + Sandboxed Preview | `validate-template-pack.mjs`, `template-gallery.mjs` | 포트폴리오/이력서 테마는 선언형 매니페스트 + `renderLint`(스크립트/외부 요청 차단) + 이중 CSP 프리뷰 적용 |

### 반드시 피해야 할 설계 함정 (Pitfalls)

1. **증거 부재를 역량 부재로 오보고:** GitHub 레이트 리밋, 트리 절단, 비공개 저장소 미허용 상태에서 `NO EVIDENCE`를 출력하면 안 됨 → 반드시 `UNABLE TO VERIFY`와 커버리지 갭을 명시 (`skill-proof-core.mjs`).
2. **소유권/도구 사용을 저작권으로 혼동:** 본인 저장소 포크, 타인 저장소 단순 스타/이슈, 도구 사용("Kubernetes 사용" → "Kubernetes 구축"), 팀/외주 성과("팀이 구축" → "본인이 구현")를 개인 저작으로 승격하는 LLM 환각을 코드 게이트로 차단 (`github-evidence.mjs`, `verify-cv-facts.mjs`).
3. **추측의 사실 세탁(Provenance Laundering):** AI가 생성한 스토리/케이스 스터디 초안의 추정 수치를 재사용하며 사실로 굳히거나, 유도 질문으로 사용자 확인을 받아내는 문제 → `user-cannot-confirm` 영구 오버라이드와 4지선다 중립 확인 프로토콜 필수 (`story-provenance-check.mjs`).
4. **침묵 실패 / 조용한 폴백(Silent Fallback):** `config/cv-facts.json` 부재 시 "검사 통과"처럼 보이거나, 잘못된 템플릿/누락 파셜을 기본값으로 조용히 대체하면 품질 보증이 무너짐 → `configMissing` 명시, `strict` 템플릿 해석, 미해결 `{{TOKEN}}` 하드 에러 (`verify-cv-facts.mjs`, `generate-cover-letter.mjs`, `cv-templates.mjs`).
5. **ASCII 전용 정규식과 마크업 경계 버그:** 비-라틴 문자(한국어/중국어/일본어/독일어 등)에서 `\b`나 `[^a-z0-9]`를 쓰면 모든 단어가 증발해 매칭/중복 체크가 무력화됨 → `\p{L}\p{M}\p{N}` + NFKC + 유니코드 숫자 폴딩(`foldDigits`) 필수 (`verify-cv-facts.mjs`, `story-provenance-check.mjs`, `add-entry.mjs`).
6. **프롬프트 인젝션 경로 노출:** GitHub PR 제목, README, 문서 파일명, JD, 면접 녹취록은 모두 **Untrusted External Content**임. 마크다운 렌더링 시 `codeSpan()`/`cell()` 이스케이프, CI 셸 전달 시 `env:` 격리, 에이전트 생성 단계의 쓰기 도구 최소화 필요.
7. **ATS 정규화 이후의 2차 회귀 및 리거처 깨짐:** 텍스트 정규화(`self–starter` → `self-starter`) 후 금칙어가 새로 나타날 수 있으므로 정규화 **전·후 이중 Fact Gate**가 필요하며, PDF 렌더링 CSS에서는 `font-variant-ligatures: none`으로 `fi/fl` 추출 깨짐을 막아야 함 (`generate-cover-letter.mjs`, `templates/cover-letter-template.html`).
8. **네이밍 착시:** `career-ops/linkedin-import.mjs`는 프로필 임포터가 아니라 채용 알림 이메일 파서임. 우리 `portfolio skill`에 실제 LinkedIn 경력/프로필 PDF/ZIP 임포트가 필요하다면 별도 파서와 `career-profile.mjs --review` 스타일의 승인 게이트를 새로 설계해야 함.
