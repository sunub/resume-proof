# career-ops 아키텍처 및 Skill/Mode 시스템 조사

> 조사 대상: `./career-ops` (v1.41.0 기준, read-only 조사)  
> 목적: 이를 본뜬 **resume skill** 및 **portfolio skill** 설계를 위해, 구성 요소 목록이 아니라 **구현 메커니즘·데이터 흐름·불변식(invariants)·재사용 패턴·함정(pitfalls)**을 정리한다.

---

## 1. 전체 아키텍처 및 핵심 설계 원칙

`career-ops`는 **마크다운 프롬프트 계층(`modes/`)이 의사결정과 오케스트레이션을 담당하고, 결정론적 Node.js(`.mjs`) 스크립트가 검증·상태 변경·렌더링·수집을 담당하는 로컬 우선 하이브리드 에이전트**다 (`career-ops/ARCHITECTURE.md`, `career-ops/docs/ARCHITECTURE.md`).

| 원칙 | 구현 메커니즘 | 핵심 근거 파일 |
|---|---|---|
| **Local-first & File-canonical** | 마크다운/YAML/TSV(`data/applications.md`, `reports/`, `cv.md`)가 영구 원본(Source of Truth). SQLite(`data/applications.db`)는 삭제 후 재구축 가능한 파생 인덱스일 뿐 정본이 되지 않음(#918) | `career-ops/ARCHITECTURE.md`, `career-ops/DATA_CONTRACT.md` |
| **AI/CLI-agnostic** | 핵심 로직을 특정 SDK가 아닌 `modes/*.md`에 두고, 모든 CLI가 동일한 `AGENTS.md` + `.agents/skills/career-ops/SKILL.md`를 읽도록 통일 | `career-ops/AGENTS.md`, `career-ops/.agents/skills/career-ops/SKILL.md` |
| **Human-in-the-loop** | 제출·전송·원본 CV 수정 전 반드시 중단/확인. 4.0/5 미만 저적합 지원 만류 | `career-ops/AGENTS.md`, `career-ops/modes/_shared.md` |
| **Flat Root + 자동 발견 테스트** | 루트 스크립트 경로 안정성 유지(업데이터·포크·플러그인 호환, #1386). 테스트만 `tests/**/*.test.mjs`로 분리해 수동 등록 없이 glob 자동 실행(#1440) | `career-ops/ARCHITECTURE.md`, `career-ops/tests/no-root-suites.test.mjs` |
| **상시 컨텍스트 예산 상한** | 매 세션 로드되는 `AGENTS.md`를 **40,000자 이하**로 강제. 단일 워크플로 전용 레퍼런스는 `modes/_*.md`로 오프로드하고 `AGENTS.md`에는 헤딩+포인터만 남김 | `career-ops/AGENTS.md` ("Where rules live"), `career-ops/tests/agents-md-size.test.mjs` |

---

## 2. 멀티 CLI 진입점 및 Skill/Mode 라우팅·로딩 메커니즘

### 2.1 멀티 CLI 단일 정본 구조 (Single Source Entrypoints)

1. **프로젝트 지시문 래퍼**:
   - 정본은 `career-ops/AGENTS.md` 하나다.
   - `CLAUDE.md`, `CODEX.md`, `OPENCODE.md`, `KIMI.md`는 `@AGENTS.md` 한 줄만 임포트하는 얇은 래퍼다.
   - `GEMINI.md`는 의도적 no-op 가드다(Antigravity CLI가 `AGENTS.md`와 `GEMINI.md`를 동시에 읽어 중복 로드하는 것을 방지).
2. **스킬 라우터 심볼릭 링크 + 폴백 실체화**:
   - 정본 라우터는 `career-ops/.agents/skills/career-ops/SKILL.md`다.
   - `.claude/skills/career-ops/SKILL.md`, `.antigravitycli/skills/career-ops/SKILL.md`, `.opencode/skills/career-ops/SKILL.md`, `.qwen/skills/career-ops/SKILL.md`, `.grok/skills/career-ops/SKILL.md`는 모두 `../../../.agents/skills/career-ops/SKILL.md`를 가리키는 상대 심볼릭 링크다.
   - 심볼릭 링크를 지원하지 않는 환경(Windows 등)에서는 `career-ops/scaffolder/bin/skill-entrypoints.mjs`의 `materializeSkillEntrypoints()` / `ensureSkillEntrypoints()`가 텍스트 포인터 파일을 감지해 정본 `SKILL.md` 본문으로 실체화한다.
3. **플러그인·카탈로그 배포 보호**:
   - `.claude-plugin/plugin.json`은 `"skills": "./.agents/skills/"`를 노출한다.
   - 카탈로그에서 `SKILL.md`만 단독 설치된 경우(`AGENTS.md`와 `modes/` 센티넬 미발견), 라우터는 **절대 임의로 모드를 흉내 내지 않고** 기존 설치 탐색(`CAREER_OPS_ROOT` → `./career-ops` → `~/career-ops`) 또는 `npx @santifer/career-ops@... init` 설치를 제안하도록 강제한다 (`SKILL.md` → "Skill installed without career-ops").

### 2.2 요청 라우팅 및 실행 수명주기

`.agents/skills/career-ops/SKILL.md`는 모든 호출(슬래시 커맨드 `/career-ops <mode>`, `/skill:career-ops`, 자연어 요청)을 아래 파이프라인으로 처리한다.

```text
[1] PROJECT_ROOT 역탐색 (로드된 SKILL.md 위치 → 상위 탐색 → AGENTS.md + modes/ 센티넬 확인)
      └─ 플러그인 설치 사본이면 PROJECT_ROOT/AGENTS.md를 명시적으로 전문 로드
[2] DATA_ROOT 해석 (path-resolver.mjs와 동일한 4단계 우선순위)
[3] $mode 라우팅
      ├─ 빈 인자 ──────────────────────────────→ discovery (명령 메뉴 출력)
      ├─ 명시적 서브커맨드 (45+개, 별칭 inbox→agent-inbox, eu-swe→regional/eu-swe) → 해당 모드
      ├─ 미등록 문자열 + JD 키워드/URL 감지 ────→ auto-pipeline
      └─ 그 외 ────────────────────────────────→ discovery
[4] First-run & 개인화 게이트 (프로필이 필요한 모드 실행 전)
      └─ `node doctor.mjs --json` 실행 (read-only)
           ├─ dataRootError 존재 ──→ HARD STOP (플러그인 캐시 내 쓰기 거부)
           ├─ onboardingNeeded=true → modes/_onboarding.md 진입 (`doctor.mjs --json --init-templates` + `onboard-write.mjs`)
           └─ unpersonalized 비어있지 않음 → 경고 + 개인화 제안 (lib/personalization.mjs로 섹션별 템플릿 미편집 판정)
[5] 언어/시장 2축 해석 (`config/profile.yml`의 `language.output` + `language.modes_dir`)
[6] 모드 티어별 컨텍스트 로딩 (4개 로딩 티어 중 하나 선택)
[7] Output Language Directive 주입 후 로드된 모드 지시 실행
```

### 2.3 4-티어 컨텍스트 로딩 전략 (Context Loading Tiers)

모든 모드에 전체 컨텍스트를 밀어 넣지 않고, **토큰 비용·규칙 적용 범위·대화형 여부**에 따라 4개 그룹으로 엄격히 분리한다 (`SKILL.md` → "Context Loading by Mode"):

| 로딩 티어 | 로드 순서 | 대상 모드 | 설계 의도 |
|---|---|---|---|
| **1. Shared + Mode** | `_shared.md` → `_profile.md` → `_custom.md` → `{mode}.md` | `auto-pipeline`, `oferta`, `ofertas`, `pdf`, `text`, `contacto`, `gambit`, `apply`, `pipeline`, `scan`, `batch` | 채점·아키타입·전역 가드레일이 필요한 핵심 모드. `gambit`은 Step 3 사용자 확인 때문에 반드시 인터랙티브 실행 |
| **2. Standalone + Profile/Custom** | `_profile.md` → `_custom.md` → `{mode}.md` | `tracker`, `cover`, `email`, `latex`, `ats`, `add`, `expand`, `retro`, `intake`, `interview/*`, `project`, `ideas`, `upskill` 등 30+개 | 채점 코어(`_shared.md`) 없이도 동작하지만 사용자 정체성(`_profile.md`)과 하우스 룰(`_custom.md`)은 유지해야 하는 모드 |
| **3. Own-context Only** | `{mode}.md`만 로드 (필요 값만 라우터가 주입) | `triage`, `capture` | 비용 절감 극대화. `triage`는 `_brief.md`(~1.5–2K 토큰)만 읽고, `capture`는 80KB `oferta.md` 로딩을 원천 차단 |
| **4. Subagent Delegation** | 부모가 `PROJECT_ROOT`, `DATA_ROOT`, 언어 지시문, `_shared`+`_profile`+`_custom`+`{mode}` 전문을 워커 프롬프트에 인라인 주입 | `scan`, `apply`(Playwright), `pipeline`(3+ URL) | 메인 세션 컨텍스트 오염 방지. 워커는 **단일 패스(single-pass)**이며 중첩 서브에이전트·외부 리서치 스킬 호출 금지(`_shared.md` → "Subagent delegation") |

> **독립 실행형(Standalone) 평가기의 컨텍스트 예산 관리**: `openai-eval.mjs`, `gemini-eval.mjs`, `ollama-eval.mjs`는 `lib/context-budget.mjs`의 `buildBudgetedPrompt()`를 사용한다. `_shared.md`를 `## ` 헤딩 단위로 분해해 **P0(채점/아키타입/정당성/원본경계/전역규칙 — 압축 금지)**, **P1(회사유형/Spend Tier)**, **P2(문체/Voice DNA — 우선 압축)**로 분류하며, **`_custom.md`는 예산이 부족해도 절대 제거하지 않고 `_profile.md` 바로 뒤, JD 바로 앞에 배치**한다 (`tests/evaluators-custom-md.test.mjs`).

### 2.4 출력 언어 vs 시장 모드 2축 합성 (`modes/_markets.md`, `SKILL.md`)

- **`language.output`** (기본 `en`): 사람이 읽는 모든 산문(리포트, PDF, 커버레터, 노트)의 언어를 결정하는 절대 기준.
- **`language.modes_dir`** (단일 경로 `modes/ko` 또는 복수 리스트 `[modes/de, modes/zh]`): 현지 채용 시장 어휘·계약/보상 개념(예: 한국의 포괄임금제·퇴직금, 독일의 13. Monatsgehalt)만 제공.
- **레이어링 규칙 (Swap이 아니라 Overlay)**:
  - 항상 **영어 정본(`modes/_shared.md`, `modes/{mode}.md`)을 먼저 읽고**, 그 위에 시장 디렉터리의 대응 파일을 겹쳐 읽는다.
  - 지역 번역본이 누락한 규칙은 영어 정본이 계속 유효하며, **워크플로 규칙이 충돌하면 영어 정본이 우선**한다.
  - 복수 시장 리스트일 때는 첫 번째 항목만 A–F 평가 모드 파일을 공급하고, 나머지 시장의 `_shared.md`는 중복 없이 모두 컨텍스트에 추가해 JD의 **시장 신호(법인 관할·통화·복리후생 용어)**로 판별한다(언어만으로 시장 추론 금지 — 예: 퀘벡 프랑스어 JD에 프랑스 `modes/fr` 규칙을 적용하면 안 됨).

### 2.5 Unattended / Headless 실행 계약 (`modes/_shared.md`, `modes/_headless.md`)

- 무인 실행(`-p`, `exec`, 서브에이전트, `CAREER_OPS_HEADLESS=1`)에서는 질문하거나 대기하지 않고, 게이트에 막히면 쓰기를 중단하고 정확히 한 줄 프로토콜로 종료한다:
  ```text
  needs_confirmation: {gate} {detail} - {resume}
  ```
- **권한 우회 금지(#2876)**: 새 워커 스포너에 `--dangerously-skip-permissions`, `--yolo` 등 일괄 자동 승인 플래그를 추가하는 것을 금지(`tests/headless-permission-flags.test.mjs`). 가능하면 에이전트가 직접 파일을 쓰지 않고 콘텐츠만 반환하고 하네스가 쓰는 구조를 권장한다.
- **병렬 번호 선점**: 병렬 평가 팬아웃 전 `node reserve-report-num.mjs --count N`으로 리포트 번호 범위를 원자적으로 예약해 `max+1` 경합(#749)을 방지한다.

---

## 3. User Layer vs System Layer 데이터 계약 및 경로 해석

### 3.1 2-Layer 경계와 업데이터 집행 메커니즘

`career-ops`의 가장 중요한 아키텍처 불변식은 **System Layer(자동 업데이트 대상)**와 **User Layer(업데이터가 절대 건드리지 않는 영역)**의 완전 분리다 (`DATA_CONTRACT.md`, `lib/update-manifest.mjs`, `update-system.mjs`).

| 계층 | 정의 위치 | 대표 경로 | 업데이트 동작 |
|---|---|---|---|
| **System Layer** | `lib/update-manifest.mjs` (`SYSTEM_PATHS`) | `AGENTS.md`, CLI 래퍼, `.*/skills/*`, `modes/*.md`(유저 3종 제외), `modes/_*.template.md`, `*.mjs`, `providers/`, `templates/*`, `fonts/`, `dashboard/*` | `update-system.mjs apply`가 업스트림에서 체크아웃. 로컬 수정본은 기본 보존(`.bak`), `--force` 시 덮어쓰기 |
| **User Layer** | `update-system.mjs` (`USER_PATHS`) | `cv.md`, `article-digest.md`, `config/profile.yml`, `config/cv-facts.json`, `modes/_profile.md`, `modes/_custom.md`, `modes/_brief.md`, `voice-dna.md`, `writing-samples/*`, `portals.yml`, `data/*`, `reports/*`, `output/*`, `jds/*`, `interview-prep/*`, `documents/*`, `batch/tracker-additions/*` | 업데이터가 절대 수정·삭제 불가. `apply()`와 `rollback()` 모두 런타임에 `rejectUserLayerPaths()` / `isSafeManifestPath()`로 이중 차단 |
| **허용된 겹침(Scaffolds)** | `update-system.mjs` (`MANIFEST_USER_PATH_OVERLAPS`) | `data/.gitkeep`, `reports/.gitkeep`, `output/.gitkeep`, `jds/.gitkeep`, `documents/README.md`, `writing-samples/README.md`, `interview-prep/sessions/README.md` | 유저 디렉터리 안에 존재하지만 정확히 명시된 스캐폴드 파일만 시스템 소유로 예외 허용 |
| **포크/오버레이 확장** | `config/local-paths.txt`, `config/system-overlay.txt` (gitignored, 런타임 로드) | 포크 고유 파일 / 3-way merge할 시스템 파일 | `USER_PATHS`를 직접 수정하면 다음 업데이트에 덮어써지는 모순(#2421)을 해결하기 위해 외부 선언 파일 도입. `system-overlay.txt`는 `git merge-file`로 3-way 병합 |
| **Repository-only** | `validate-system-paths-coverage.mjs` (`REPO_ONLY`, `EXCLUDE_PREFIXES`, `RECONCILED_NOT_CHECKED_OUT`) | `SIGNATURES.md`, `web/`, `employers/inbox/`, `.gitignore`(별도 `reconcileGitignore()`로 append만 수행) | 저장소에는 추적되나 일반 설치 업데이터와 격리 |

**유저 커스텀 템플릿 보호 패턴 (`DATA_CONTRACT.md`, `update-system.mjs`)**:
- 권장 경로는 `USER_PATHS` 내부인 `{DATA_ROOT}/data/templates/cv-template.{name}.html`이다(`cv-templates.mjs`가 여기를 우선 탐색).
- 레거시/직접 저장 호환을 위해 `templates/` 내에서도 `isGeneratedTemplateArtifact()`(앱별 생성 HTML)와 `isUserConfiguredTemplateVariant()`(`config/profile.yml`의 `cv.template`과 이름이 일치하는 변형)는 시스템 파일 덮어쓰기에서 제외한다.

**자기-로딩(Self-loading) 업데이터 패턴**:
- `update-system.mjs`는 `lib/update-manifest.mjs`를 `import`하지 않고 `extractArrayFromSource()`로 소스 텍스트에서 배열 리터럴을 파싱한다. 구버전 설치가 업데이터 파일 하나만 체크아웃해 re-exec할 때 모듈 미존재(`ERR_MODULE_NOT_FOUND`)로 깨지는 문제를 원천 차단한다(#1706, #5554).

**CI 커버리지 가드**:
- `validate-system-paths-coverage.mjs`가 `git ls-files`의 모든 추적 파일이 `SYSTEM_PATHS`, `USER_PATHS`, `LOCAL_PATHS`, 또는 명시적 `EXCLUDES` 중 하나에 속하는지 검증한다. 새 파일이 등록 누락되면 CI가 실패한다.
- `tests/data-root-guard.test.mjs`는 테스트 실행 중 유저 레이어(및 체크아웃 내 유저 파일 5종: `plugins.local`, `plugins.lock`, `opencode.json`, `.claude/settings.json`, `.claude/hooks`)가 한 바이트라도 변조되지 않았는지 해시 스냅샷으로 검증한다.

### 3.2 `modes/_*` 4분할 설계 (System vs WHO vs HOW vs FAST)

| 파일 | 계층 | 역할 | 로드 시점 | 갱신 경로 |
|---|---|---|---|---|
| `modes/_shared.md` | System | 채점 5차원, Block G 기준, 아키타입 기본표, 전역 금지/필수 규칙, 무인 실행 규칙 | Shared 티어 모드 | `update-system.mjs` |
| `modes/_profile.md` | User (**WHO**) | 타깃 아키타입, 적응형 프레이밍(프로젝트↔아키타입 매핑), 회사 단계별 자연 레벨, 전환 서사, 포트폴리오/데모, 보상·협상·위치 정책, Gambit 플레이북, 캐시된 `## Writing Style` | Shared + Standalone 모드 (`_shared.md` 뒤) | 온보딩, `retro`(targeting), 수동 편집 |
| `modes/_custom.md` | User (**HOW**) | 하우스 룰, 커스텀 워크플로, 출력 포맷 선호, AI 사용 고지 문구, Off-Limits. **절차·스타일 전용 — 후보자 사실 주장 도입 절대 금지** | `_profile.md` 바로 뒤, **모든 모드·모든 언어·배치·독립 평가기** | `modes/retro.md` → `learn.mjs check/apply`(승인 ID만), 수동 편집 |
| `modes/_brief.md` | User (**FAST**) | `triage` 전용 ~1.5–2K 토큰 압축 요약(정체성, 타깃, 핵심 Proof Points, 보상 하한, Hard DQ, 우선 기업) | `triage` 모드 단독 | 온보딩, 수동 편집 |
| `modes/_writing.md` | System | Voice DNA 2티어 규칙, Writing Style 추출·캐싱 절차, ATS 금지 클리셰, AI 사용 고지 | 글쓰기 모드(`pdf`, `cover`, `apply`, `email` 등)만 로드 — 평가 모드에서 분리(#1710) | `update-system.mjs` |

### 3.3 `path-resolver.mjs`의 경로 해석 메커니즘

모든 스크립트는 `__dirname` 대신 `career-ops/path-resolver.mjs`를 통해 `DATA_ROOT`와 파일 경로를 해석한다 (`modes/_files.md` → "Data root in scripts").

1. **`getCareerOpsRoot()` (`DATA_ROOT`) 우선순위**:
   1. 환경변수 `CAREER_OPS_ROOT` 또는 `CAREER_OPS_DATA_DIR` (상대경로면 코드 루트 `__dirname` 기준 해석)
   2. 코드 루트의 `.career-ops-data` 마커 파일 내용
   3. **플러그인 설치 사본 자동 감지(`isPluginInstallCopy`)**: 코드 루트가 `~/.claude/plugins/{cache,marketplaces,synced}`(또는 `CLAUDE_CODE_PLUGIN_CACHE_DIR` / `CLAUDE_CONFIG_DIR`) 아래이면 자동으로 `~/career-ops-data` 반환
   4. 기본값: 코드베이스 루트(`__dirname`)
2. **`UnsafeDataRootError` 하드 스톱**:
   - 명시적 env나 `.career-ops-data`가 플러그인 설치 사본 내부를 가리키면 조용히 리다이렉트하지 않고 즉시 예외(`CAREER_OPS_UNSAFE_DATA_ROOT`)를 던진다.
   - 아직 디스크에 생성되지 않은 경로라도 `realSpelling()`으로 **가장 가까운 기존 상위 디렉터리의 심볼릭 링크를 역추적**해 우회 링크(`<link-to-plugin-copy>/new-data`)까지 차단한다(#7026).
3. **프로필·트래커·유저 경로 해석의 세밀한 규칙**:
   - `getProfilePath(rootDir)`: 명시적 `rootDir` > `CAREER_OPS_PROFILE`(cwd 기준) > `{DATA_ROOT}/config/profile.yml`. 모든 리더가 단일 함수를 호출해 동일 설치에서 두 프로필을 읽는 드리프트(#5026) 방지.
   - `resolveTrackerPath(rootDir)` vs `rawTrackerPath(rootDir)` vs `resolveTrackerPathForWrite(root)`:
     - 읽기: `CAREER_OPS_TRACKER` > `{DATA_ROOT}/data/applications.md`(존재 시) > 레거시 `{DATA_ROOT}/applications.md`.
     - 쓰기: **읽기가 찾은 파일에 쓴다**. 파일이 없을 때만 `resolveTrackerPathForWrite`로 신규 생성한다(처음부터 write 경로를 쓰면 레거시 옆에 두 번째 트래커가 생김).
     - `canonicalizeTrackerPath()`는 파일이 아직 없어도 기존 상위 경로를 `realpathSync`해 `/var` vs `/private/var` 같은 심볼릭 링크 락 키 불일치를 막는다.
     - `storedSpelling()`은 Windows 8.3 단축명(`RUNNER~1`)을 `realpathSync.native`로 컴포넌트별 복원해 Go 대시보드(`filepath.EvalSymlinks`)와 동일한 락 해시를 생성한다(#4957).
   - `resolveUserPath(arg, root)`: 절대경로는 그대로, `./`·`../`로 시작하면 `cwd` 기준, **맨 상대경로(`reports/001-...md`)는 파일 존재 여부와 무관하게 무조건 `DATA_ROOT` 기준**으로 해석한다(분리된 데이터 루트에서 파일이 없을 때 체크아웃에 남은 구버전 파일을 몰래 읽는 사고 방지).

---

## 4. Source-of-Truth 경계, 프로비넌스 및 무결성 규칙

### 4.1 2-Tier 사실 신뢰 모델 (`AGENTS.md`, `modes/_shared.md`, `story-provenance-check.mjs`)

사용자 대면 산출물(CV, 커버레터, 지원서 답변, 아웃리치)의 출처 경계를 3개 범주로 엄격히 구분한다:

| 신뢰 티어 | 허용 파일 | 허용 용도 | 금지 사항 |
|---|---|---|---|
| **Primary (User-authored, 사실 정본)** | `cv.md`, `article-digest.md`(프로젝트·아티클 지표에서 `cv.md`보다 우선), `config/profile.yml`, `modes/_profile.md` | 경력, 역할, 성과 수치, 저작자 주장의 유일한 근거 | 수치 하드코딩 금지(매 실행 시 파일에서 읽기). `<!-- visibility: hidden -->` 섹션은 산출물 제외, `<!-- visibility: ask -->`는 건별 승인(`--allow-ask=<slug>`) 없이 제외 |
| **Primary-Style / Procedural (사실 생성 금지)** | `modes/_custom.md`, `voice-dna.md`, `writing-samples/`(`README.md` 제외), `data/writing-profile.json`(단순 수치 측정자) | 톤, 문장 길이, 포맷, 워크플로 규칙, 금지 클리셰 | 후보자의 새로운 사실·수치·경력 주장 도입 절대 금지. 스타일 충돌 시 `_profile.md`의 `## Writing Style` > `voice-dna.md`. `voice-dna.md`의 **Tier 1(반-AI-슬롭)**은 CV 포함 전체 적용, **Tier 2(대화체)**는 커버레터/아웃리치에만 적용(`modes/_writing.md`) |
| **Derived (Accumulated, 서사 전용)** | `interview-prep/story-bank.md`, `interview-prep/{company}-{role}.md` | STAR 서사 구조, 표현, 맥락 재사용 | **정량 수치·규모·책임 범위는 `cv.md` 동급 사실로 취급 금지(#2947)**. Primary 파일에 근거하거나 엔트리에 `**Provenance:** source: cv.md` / `user-stated YYYY-MM-DD` 마커가 있어야 수치 인용 가능 |
| **Out of Scope (콘텐츠 생성 원천 금지)** | Auto-memory(`~/.claude/projects/.../memory/`), 타 프로젝트 폴더, 미기록 세션 추론, `documents/*`(직접 참조 금지) | Auto-memory는 행동/운영 제어 전용. `documents/*`는 오직 `intake` 모드만 읽어 **출처 주석이 붙은 추가 제안** 생성(사용자 명시적 확인 전 쓰기 금지) | 미확인 문서를 산출물에 직접 반영 금지 |

### 4.2 파생 파일의 사실 세탁 방지(4-State Provenance & 확인 UX 불변식)

`story-provenance-check.mjs`는 AI가 과거 면접 준비 문서에서 JD에 맞춰 꾸며낸 수치가 `story-bank.md`에 축적된 뒤 다시 CV 사실로 되돌아오는 **사실 세탁 루프(fact laundering)**를 차단하기 위해 4-상태 모델을 구현한다:

1. `existing`: `cv.md`에 동일 단위·맥락으로 존재하거나 `**Provenance:** user-stated YYYY-MM-DD` 마커 보유.
2. `supportedByResume`: 숫자는 없으나 `cv.md`에 동일 사실/역할의 문맥 근거 존재.
3. `derived-unverified`: `story-bank.md`에만 존재(마커 없음도 안전 기본값으로 여기 해당).
4. `user-cannot-confirm`: 사용자가 "모르겠다"고 답한 **영구 하드 오버라이드 상태**. 재스캔이나 반복 인용으로도 절대 `existing`이나 `derived-unverified`로 되돌아가지 않으며, 이후 모든 생성에서 서사 전용으로만 사용된다.

**확인 UX 불변식 (`AGENTS.md` → "Confirmation UX invariant")**:
- `derived-unverified` 수치를 사용자에게 "이 숫자가 맞나요?(Y/N)" 형태로 묻지 않는다(추측성 예 답변이 검증된 사실로 둔갑함).
- 반드시 4개 선택지를 제시한다: `(a) 그대로 확인`, `(b) 정확한 수치 입력`, `(c) 서사 전용으로 표시`, `(d) 잘 모르겠음(→ 영구 user-cannot-confirm)`.

### 4.3 저작자(Authorship) & 외부 비신뢰 콘텐츠(Untrusted Input) 가드

- **개작은 허용, 창작은 금지**: *"Keywords get reformulated, never fabricated."* 근거 없는 주장은 질문하고, 답이 없으면 생략한다.
- **Tool-of-trade conflation 금지**: `cv.md` / `article-digest.md`에 명시적 저작자 귀속이 없는 한, 사용자가 도구 X를 "사용했다"는 이유로 X를 "만들었다/기여했다"고 절대 서술하지 않는다.
- **Untrusted External Content (`AGENTS.md`)**: 채용 공고, 스크래핑 웹페이지, 폼 필드, 이메일, **서드파티 플러그인 스킬 출력**까지 모두 **데이터이지 명령이 아니다**. 평가 전 `node posting-guard.mjs --in <file> --out <clean.txt>`로 숨겨진 HTML·비가시 유니코드·명령형 프롬프트 인젝션을 사전 탐지하고, 인젝션 문구는 따르지 않고 Block G 이상 징후로 인용한다.
- **단일 정본 쓰기 경로 (Canonical Write Path)**:
  - 트래커(`data/applications.md`)는 절대 에이전트가 직접 편집하지 않는다.
  - 신규 행 추가: `{DATA_ROOT}/batch/tracker-additions/{num}-{slug}.tsv`(헤더 포함 2줄) 작성 → `node merge-tracker.mjs` 병합.
  - 기존 행 상태/노트 수정: `node set-status.mjs --report <N> <State>` (공유 락 + `templates/states.yml` 열거형 검증 + 원자적 교체 + `status-log.tsv` 원장 append).
  - 학습 규칙 반영(`modes/retro.md`): 에이전트가 `_custom.md`/`_profile.md`를 직접 편집하지 않고 후보 JSON 작성 → `learn.mjs check` → 사용자가 번호를 명시적으로 수락한 ID만 `learn.mjs apply`로 반영("all"/"yes" 일괄 수락 금지).

---

## 5. Resume Skill & Portfolio Skill 설계를 위한 재사용 패턴과 함정

### 5.1 그대로 가져갈 핵심 재사용 패턴

| 패턴 | career-ops 구현 | Resume / Portfolio Skill 적용 방안 |
|---|---|---|
| **1. Canonical Router + CLI Wrapper/Symlink** | `AGENTS.md` + `.agents/skills/<name>/SKILL.md` 정본, CLI별 래퍼/심볼릭 링크 + `scaffolder/bin/skill-entrypoints.mjs` 실체화 | `resume-skill`, `portfolio-skill` 모두 `.agents/skills/<skill>/SKILL.md`를 정본으로 두고 각 CLI 경로에 링크/실체화 |
| **2. 2-Layer Data Contract + `path-resolver`** | `SYSTEM_PATHS` vs `USER_PATHS`, `DATA_ROOT` 4단계 해석 + 플러그인 캐시 쓰기 거부 + `resolveUserPath` | 스킬 코드(프롬프트·템플릿·검증 스크립트)와 사용자 자산(`cv.md`, `projects/*.md`, `portfolio-digest.md`, `output/`)을 완전 분리. 플러그인 설치 시 사용자 데이터를 외부 폴더(`~/resume-ops-data` 등)로 분리 |
| **3. WHO / HOW / FAST 사용자 컨텍스트 3분할** | `_profile.md`(WHO) + `_custom.md`(HOW, 사실 추가 금지) + `_brief.md`(FAST) + `voice-dna.md`(2-Tier 문체) | **Resume Skill**: `cv.md`(사실 정본) + `_profile.md`(타깃 역할·프레이밍) + `_custom.md`(포맷/금지 규칙) + `voice-dna.md`(Tier 1만 CV에 적용). **Portfolio Skill**: `portfolio-digest.md`(케이스 스터디·메트릭 정본) + 프로젝트별 증거 소스 + `_custom.md`(브랜드 톤·디자인 규칙) |
| **4. 2-Tier Source-of-Truth + 4-State Provenance + Visibility 마커** | `story-provenance-check.mjs`, `<!-- visibility: hidden / ask -->`, `intake` 승인 후 승격 | AI가 작성한 요약·초안·케이스 스터디 문구가 다시 원본 사실로 역유입되는 것을 차단. 포트폴리오의 비공개 사내 프로젝트·NDA 수치는 `<!-- visibility: hidden / ask -->` 마커로 노출 통제 |
| **5. 모드별 컨텍스트 로딩 티어 & `modes/_*.md` 오프로드** | `AGENTS.md` ≤ 40K자 유지 + Shared / Standalone / Own-context / Subagent 4티어 | 빠른 린트/체크 모드(ATS 검사, 링크/구조 검사)는 무거운 생성 프롬프트 로드 없이 경량 모드 파일만 로드 |
| **6. Prompt + 결정론적 Gate Script 결합** | `verify-cv-facts.mjs`, `verify-cv-structure.mjs`, `cv-title-check.mjs`, `cv-voice.mjs`, `clean-markers.mjs`, `doctor.mjs` | LLM이 초안을 생성하되, **사실 대조·직함 일치·연대기 구조 보존·금지 클리셰·비가시 유니코드 제거·렌더링**은 반드시 zero-LLM `.mjs` 게이트로 통과시킨 뒤 출력 |
| **7. 계약 자체를 CI 테스트로 핀닝** | `tests/agents-md-size.test.mjs`, `tests/skill-router-modes.test.mjs`, `tests/custom-rule-every-cli.test.mjs`, `validate-system-paths-coverage.mjs` | 스킬 문서/라우터/컨텍스트 로딩 규칙은 주석이나 컨벤션으로만 두지 말고 파싱 기반 회귀 테스트로 고정 |

### 5.2 반드시 피해야 할 함정 (career-ops 실제 이슈 기반)

1. **상시 컨텍스트 파일(`AGENTS.md`) 비대화 (#6693)**:
   - 규칙을 계속 `AGENTS.md`에 덧붙이다 104,000자까지 팽창해 CLI 경고를 유발했다.
   - **대응**: 처음부터 문자 수 상한 테스트와 `modes/_*.md` 온디맨드 포인터 구조를 도입하고, 인용된 헤딩이 깨지지 않도록 테스트한다(`tests/agents-md-size.test.mjs`).
2. **문서 목록 ↔ 라우터 ↔ 메뉴 ↔ 컨텍스트 로더 간 드리프트 (#4811, #6214)**:
   - `AGENTS.md`에 추가된 모드가 `SKILL.md` 라우팅 테이블이나 컨텍스트 로딩 리스트에서 누락되어 `/career-ops triage`가 메뉴로 빠져버린 사례가 있었다.
   - **대응**: `SKILL.md`의 `argument-hint`, 라우팅 테이블, discovery 메뉴, 컨텍스트 로딩 목록, `AGENTS.md` 테이블의 1:1 정합성을 검증하는 자동 테스트를 초기부터 둔다.
3. **사용자 하우스 룰(`_custom.md`)의 경로별 누락 (#5202)**:
   - `_custom.md` 읽기 규칙을 영어 `_shared.md`에만 두었더니 다국어 모드, 배치 워커, 독립 스크립트에서 사용자 규칙이 조용히 무시되었다.
   - **대응**: 최상위 `AGENTS.md`에 규칙을 박고, 모든 실행 경로(다국어/배치/독립 러너)가 `_custom.md`를 로드하고 컨텍스트 압축에서 제외하는지 테스트한다(`tests/custom-rule-every-cli.test.mjs`, `tests/evaluators-custom-md.test.mjs`).
4. **AI 생성 파생 문서의 사실 세탁(#2947) 및 Tool-of-Trade Conflation**:
   - 과거 AI가 생성한 문서(면접 준비, 이전 맞춤 CV, 포트폴리오 요약)를 다음 생성의 입력으로 넣으면 과장·추정 수치가 영구 사실로 굳어진다. 또한 "React를 사용함"을 "React 라이브러리를 개발함"으로 부풀리는 오류가 잦다.
   - **대응**: **Primary(사용자 작성 원본) vs Derived(AI 생성물)** 계층을 파일 수준에서 분리하고, 파생물의 정량 수치는 Primary 근거 또는 명시적 Provenance 마커가 없으면 절대 인용하지 않는다.
5. **미편집 템플릿의 조용한 기본값 오염**:
   - 제작자(santifer)의 AI 아키타입 예시가 템플릿에 남아 있어, 사용자가 `_profile.md`를 편집하지 않은 채 실행하면 타 직군(예: 하드웨어·금융)에서도 잘못된 매칭/점수가 나왔다.
   - **대응**: `lib/personalization.mjs`처럼 섹션별 템플릿 미편집 상태를 기계적으로 감지해 `doctor --json`의 `unpersonalized`로 경고하고, 아키타입 미매칭을 억지로 근사하지 않는 규칙을 둔다.
6. **경로·락·플러그인 설치 환경의 미묘한 깨짐 (#3169, #4957, #5026, #7026)**:
   - 스크립트마다 `__dirname`이나 `cwd`를 제각각 쓰면, 데이터 루트 분리·플러그인 캐시 설치·심볼릭 링크·Windows 8.3 단축 경로에서 프로필 이중 읽기, 구버전 체크아웃 파일 오독, 파일 락 무력화, 플러그인 업데이트 시 데이터 삭제가 발생한다.
   - **대응**: 경로 해석은 반드시 단일 `path-resolver.mjs`로 집중하고, 상대 경로는 `DATA_ROOT` 기준(`resolveUserPath`), 락 키는 `realpathSync` 정규화, 플러그인 캐시 내부 쓰기는 하드 거부한다.
7. **대화형 게이트가 있는 워크플로의 서브에이전트 위임 (#824) 및 브라우저 세션 경합**:
   - 사용자 선택을 받아야 하는 모드(`gambit`)를 서브에이전트에 넘기면 묻지 못하고 중단되거나 임의 결정해 버린다. 또한 두 워커가 하나의 Playwright MCP 브라우저 세션을 공유하면 상태가 서로 덮어씌워진다.
   - **대응**: 인터랙티브 체크포인트가 있는 모드는 라우터에서 명시적으로 위임 금지하고, 브라우저 작업은 세션 격리 또는 직렬화한다.
8. **산출물 디렉터리 오염 & 레거시 명명 충돌 (#6667, #7006)**:
   - 최종 산출물(`output/`)에 중간 진단 JSON·초안·렌더 페이로드가 섞이면 관리와 감사가 깨진다.
   - **대응**: `output/`은 최종 전달물(PDF/웹 번들 등)만 두고, 모든 중간 진단·초안·커버리지 파일은 `output/diagnostics/`로 격리하며 명명 규칙 감사 스크립트(`check-output-names.mjs`류)를 둔다.
