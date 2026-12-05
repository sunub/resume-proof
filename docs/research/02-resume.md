# career-ops 이력서/CV 생성 파이프라인 심층 분석

> **목적:** `resume` 스킬 및 `portfolio` 스킬 설계를 위해 `career-ops`의 이력서/CV 생성 파이프라인이 **어떻게(HOW)** 구현되어 있는지 메커니즘, 데이터 흐름, 핵심 파일, 불변식, 재사용 패턴 및 함정 중심으로 정리한다.

---

## 1. 아키텍처 개요 & 핵심 설계 원칙

`career-ops` CV 파이프라인의 가장 중요한 설계 결정은 **LLM의 역할과 결정론적 코드의 역할을 엄격히 분리**한 점이다.

- **LLM(에이전트)의 역할:** 소스(`cv.md`, `config/profile.yml`, JD, 평가 리포트)를 읽고 키워드 재구성·불릿 선별·순서 정렬을 수행한 뒤 **컴팩트한 구조화 JSON 페이로드(또는 패치 JSON)**만 출력한다.
- **결정론적 스크립트의 역할:** HTML/LaTeX 마크업 조립, 이스케이프, 빈 섹션 제거, 테마/여백 주입, 다층 사실/구조/문체/ATS 검증, 브라우저/TeX 컴파일, 매니페스트 인덱싱까지 모두 코드가 전담한다.
- **토큰 및 신뢰성 효과:** LLM이 전체 HTML/LaTeX 문서를 출력할 때 발생하는 토큰 낭비·태그 깨짐·이스케이프 누락·프롬프트 인젝션을 구조적으로 차단한다.

### 전체 데이터 흐름 (4개 실행 트랙)

```text
[User Layer Sources]
  cv.md + article-digest.md + config/profile.yml + config/cv-facts.json + voice-dna.md
            │
            ▼ (Agent: modes/pdf.md | modes/latex.md | modes/latex-tex.md)
  1) JD 분석 & jd-skill-gap.mjs (existing / supportedByResume / gap 분류)
  2) 키워드 재구성(절대 창작 금지) & 리크루터 6초 스캔 기준 배치
            │
            ├──[트랙 A: HTML → PDF (주력)]───────────────────────────────┐
            │   /tmp/cv-{candidate}[-{report}]-{company}.json          │
            │     ├─▶ cv-title-check.mjs (직함 변조 경고)                │
            │     ├─▶ verify-cv-structure.mjs (순서·회사 설명 유실 경고) │
            │     ├─▶ cv-templates.mjs resolve cv [name]               │
            │     ├─▶ build-cv-html.mjs (스키마검증·파셜조립·이스케이프)   │
            │     ├─▶ verify-cv-facts.mjs (하드 게이트: 사실/표절/범위)   │
            │     ├─▶ [옵션] modes/pdf/hm-audit.md (독립 서브에이전트 감사)│
            │     ├─▶ generate-pdf.mjs (재검증·ATS정규화·Voice·Playwright)│
            │     └─▶ [옵션 --ats] ats-payload.mjs → build-cv-html.mjs  │
            │                        → verify-cv-facts.mjs → verify-ats │
            │                                                           │
            ├──[트랙 B: LaTeX 템플릿 → PDF]──────────────────────────────┤
            │   /tmp/cv-{...}.json (tex 전용 스키마)                     │
            │     ├─▶ build-cv-latex.mjs (스키마검증·구조화 FactGate·이스케이프)
            │     └─▶ generate-latex.mjs (Fact/Voice 게이트 → tectonic/pdflatex)
            │                                                           │
            ├──[트랙 C: 사용자 소유 .tex 인플레이스 패치]─────────────────┤
            │   resume.tex ─▶ extract-latex-content.mjs (슬롯+바이트스팬) │
            │     ├─▶ Agent: slots[].text만 평문으로 수정                │
            │     ├─▶ patch-latex-content.mjs (staleness검사·역순치환)   │
            │     └─▶ generate-latex.mjs --compile-only --source resume.tex
            │                                                           │
            └──[트랙 D: 배치 / 헤드리스 / Canva]─────────────────────────┘
                - batch-tailor.mjs: batch-state.tsv 고득점 건마다 claude -p + modes/pdf.md 실행
                - openai-tailor.mjs: OpenAI 호환 API로 직접 HTML 생성 (⚠️ 빌더 우회)
                - Canva MCP: 복제 → 문자수 ±15% 예산 치환 → 수동 Y좌표 reflow → PDF export
```

---

## 2. 단계별 구현 메커니즘

### 2.1 소스 계층, 마크다운 파싱 & 이중 페이로드 스키마

- **User Layer vs System Layer 분리:** `cv.md`, `article-digest.md`, `config/profile.yml`, `config/cv-facts.json`, `voice-dna.md`, `data/templates/`는 사용자 데이터 루트(`getCareerOpsRoot()`)에 위치하고, `templates/`, `modes/`, 스크립트는 코드 체크아웃(`__dirname`)에 위치한다. `cv-sync-check.mjs`는 필수 파일 존재, `profile.yml` 예시값 잔존 여부, 프롬프트 파일(`modes/_shared.md`, `modes/_writing.md`, `batch/batch-prompt.md`) 내 **하드코딩된 후보자 메트릭** 여부를 점검한다.
- **이력서 원본 포맷 (`examples/resume-example.md`, `examples/cv-example.md`):** 미국 산업계용 1페이지 Resume과 학술/유럽형 CV를 모두 지원한다. 표준 마크다운 구조(`## Work Experience` → `### Company -- Location` → `**Role**` → `2020-2024` → `- bullet`)를 따른다.
- **Pandoc 마크다운 정규화 (`career-ops/lib/cv-markdown.mjs`):** DOCX를 Pandoc으로 변환한 `cv.md`(`## **[Professional Experience]{.smallcaps}**`, `### **Co** --- City`, `**Title**\`)를 일반 마크다운과 동일하게 읽도록 **2단계 정규화**를 수행한다.
  1. `normalizePandocLine()`: 구조(볼드·이스케이프)는 유지한 채 줄끝 하드브레이크(`\`), `[text]{.class}` 스팬, `---`/`--`만 정규화 → `boldLineText()`가 직함 줄을 식별 가능.
  2. `toPlainText()`: 위치가 확정된 값에서만 강조 기호 제거 후 마지막에 백슬래시 이스케이프 해제 (`\*\*`가 볼드로 오인되는 버그 방지).
  3. 다국어 Experience 섹션 헤딩 인식: 영어·스페인어·중국어(간/번)·폴란드어·포르투갈어·이탈리아어 및 `lib/cv-section-aliases.mjs` 전체 별칭 테이블 연동.
- **HTML vs LaTeX 스키마 계약 (`career-ops/lib/cv-payload-schema.mjs`):**
  - 두 빌더의 JSON 스키마가 다르다. 예: `education`이 HTML은 `{title, org, location, year, description}`, LaTeX은 `{institution, degree, location, dates, coursework}`이며, `projects`는 HTML `tech`/`description`, LaTeX `context`/`bullets`다.
  - 과거에는 잘못된 키(예: HTML 빌더에 `institution`/`degree` 전달)를 넣어도 빈 블록으로 렌더링되며 `valid: true`가 반환되는 치명적 무음 실패가 발생했다.
  - 이를 막기 위해 `ENTRY_FIELD_SPECS`와 `KNOWN_ROOT_KEYS`, `UNRENDERED_SECTIONS`를 단일 모듈에 정의하여:
    - **필수 필드 누락/공백/비문자열(객체·배열)** → **하드 에러(exit 1)** (단 `skills[].items`만 문자열 또는 비어있지 않은 문자열 배열 허용).
    - **알 수 없는 엔트리 키 / 오타난 루트 섹션명(예: `educations`) / 해당 포맷·템플릿에 슬롯이 없는 섹션**(`templateSlotWarnings()`) → **경고(warnings[]) 출력**.

### 2.2 템플릿 시스템, 섹션 파셜 & 동적 테마

- **템플릿 탐색·해석·충돌 차단 (`career-ops/cv-templates.mjs`):**
  - 명명 규칙: 기본 `cv-template.<format>` → 이름 `"standard"`, 변형 `cv-template.<name>.<format>` → 이름 `<name>` (`html`/`tex`만 allowlist).
  - 제공 HTML 템플릿: `standard`(`templates/cv-template.html`), `compact`, `executive`, `jake`, `leadership`, `modern`, `zh-minimal`, 그리고 템플릿 팩 `templates/ats/cv-template.ats.html` (별도 변형 `templates/resume-template.html`).
  - **2계층 탐색 & 1-depth 팩 구조:** 시스템 `templates/`와 사용자 `data/templates/`를 탐색한다. 사용자 레이어 동명 템플릿은 시스템 템플릿을 오버라이드한다. 단, **단일 레이어 내부에서 플랫 파일과 팩 디렉토리가 같은 이름을 주장하면 우선순위로 덮지 않고 `assertNoCollision()`으로 즉시 에러**를 낸다(마이그레이션 중 무음 무시 방지). 팩 탐색은 1단계 하위 디렉토리까지만 수행한다.
  - **필수 플레이스홀더 검증:** CV 템플릿은 `{{NAME}}`, `{{EXPERIENCE}}`, `{{EDUCATION}}` 존재 필수.
  - **사용자 템플릿 드리프트 감사(`auditUserTemplates`):** 모든 배포 변형이 공통 보유한 코어 슬롯(`coreSlots()`) 대비 사용자 커스텀 템플릿에 빠진 슬롯을 경고.
- **섹션 파셜 시스템 (`career-ops/build-cv-html.mjs`, `career-ops/lib/template-manifest.mjs`, `career-ops/templates/sections/*.html`, `career-ops/templates/ats/sections/*.html`):**
  - 템플릿 파일과 같은 디렉토리의 `sections/<section>.html`을 자동 로드해 섹션별 DOM 구조를 교체한다(예: 기본 템플릿은 `company`+`period` flex 헤더, ATS 팩은 `role → company → location → period` 순차 블록).
  - **파셜 포맷 (v2 ENTRY 존):**
    - `<!--ENTRY-->...<!--/ENTRY-->` 바깥은 자유 문서화 영역으로 파서가 완전히 무시(광범위 HTML 주석 정규식 제거를 피해 CodeQL `js/incomplete-multi-character-sanitization` 회피).
    - 조건부 블록: `<!--LOCATION_BLOCK--><div class="job-location">{{LOCATION}}</div><!--/LOCATION_BLOCK-->`.
    - 부재 시 폴백(`_EMPTY`): `templates/sections/certifications.html`처럼 `display: table-row` 정렬 유지가 필요한 경우 `<!--ORG_EMPTY--><span class="cert-org"></span><!--/ORG_EMPTY-->`로 빈 셀을 출력.
  - **매니페스트 선언 강제 (`lib/template-manifest.mjs`):** 템플릿 상단 `<!-- career-ops-template ... sections: all -->`으로 섹션 소유권을 선언하면 파셜 누락·파싱 실패·빈 ENTRY 존일 때 **기본 빌더로 조용히 폴백하지 않고 즉시 빌드 실패**한다(ATS 팩에 2컬럼 기본 DOM이 몰래 섞이는 버그 차단).
- **동적 테마 주입 (`career-ops/theme-style.mjs`):**
  - `config/profile.yml`의 `style:` 토큰(`accent_color`, `secondary_color`, `tag_color`, `tag_bg`, `tag_border`, `font_family`, `font_size`, `margin`, `job_break_inside`, `project_break_inside`)을 `<style id="career-ops-dynamic-theme">:root { ... }</style>`로 `</head>` 직전에 주입한다.
  - 보안/안전 처리: CSS/HTML 제어문자(`[;{}<>]`)가 포함된 값은 드롭하고, `String.prototype.replace`에서 `$'` 등 치환 패턴 오작동을 막기 위해 **반드시 replacer 함수 `() => ...`**를 사용한다.
  - 아랍어(RTL) 폰트 보호: `--font-family`는 모든 템플릿 `:root`에 기본 정의되어 있어 사용자 오버라이드 여부를 구분할 수 없으므로, 사용자가 `font_family`를 명시했을 때만 `--font-family-override`를 함께 선언해 아랍어 전용 스택(`Segoe UI`/`Tahoma`)이 라틴 기본값에 밀리지 않게 한다.
- **빈 옵션 섹션 제거 & 센티넬 계약 (`career-ops/cv-sections-core.mjs`):**
  - `summary`, `competencies`, `experience`, `projects`, `education`, `certifications`, `awards`, `interests`, `skills` 모두 선택 섹션이다. 비어 있으면 헤더까지 통째로 제거한다.
  - 경계 인식: HTML은 `<!-- SECTION NAME -->` 대문자 주석, LaTeX은 `%%%%  Name  %%%%` 배너를 기준으로 다음 마커까지 슬라이싱한다.
  - **Skills 센티넬 불변식:** 마지막 섹션인 `SKILLS`에 `$`(파일 끝) 경계를 허용하면 닫는 `</div></body></html>` 또는 `\end{document}`까지 잘려 문서가 파손된다. 따라서 `SKILLS`는 반드시 후속 마커(`<!-- END -->` / `%%%% END %%%%`)까지만 매칭하며, 센티넬이 없는 서드파티 템플릿에서는 제거를 건너뛰어 **파손 대신 빈 헤더로 fail-safe**한다.
  - `stripEmptyRenderedSections()`: 빌더를 거치지 않고 완성 HTML이 직접 들어오는 경로(웹 UI 등)에서도 마커 내부의 제목 외 가시 텍스트가 비었는지 검사해 동일하게 제거한다.

### 2.3 HTML 빌드 & Playwright PDF 렌더링 파이프라인

#### A. HTML 조립 (`career-ops/build-cv-html.mjs`)
1. **플레이스홀더 치환과 이스케이프:**
   - `escapeHtml()`은 `& < > " '`에 더해 **`{` → `&#123;`, `}` → `&#125;`**까지 이스케이프한다. 후보자 불릿에 `{{ .Values.x }}` 같은 리터럴이 있어도 템플릿 토큰으로 오인되거나 미해결 토큰 에러를 유발하지 않는다.
   - 숫자/불리언 스칼라(예: `year: 2024`)는 빈 문자열로 버리지 않고 `String(text)`로 렌더링한다.
   - URL 화이트리스트: `normalizeUrl()`은 `mailto:`, `tel:`, `http:`, `https:`만 허용하고 `javascript:`/`data:` 등은 빈 문자열로 폐기한다.
   - 연락처 행(`.contact-row`)은 구분자 `|`를 DOM 노드로 만들지 않고 CSS `.contact-row > *:not(:last-child)::after`로 생성해 줄바꿈 시 행두에 고아 `|`가 떨어지는 현상을 방지한다.
   - 치환 전후로 `checkTemplateTokens()`를 실행해 미해결 `{{...}}`가 하나라도 남으면 즉시 실패한다.
2. **프로필 사진 보안 (`prepareCandidatePhoto`):**
   - 테일러링 페이로드는 신뢰할 수 없는 JD에서 생성되므로, `candidate.photo`가 **로컬 파일 경로일 경우 `config/profile.yml`의 `candidate.photo` 값과 정확히 일치할 때만** 읽기를 허용한다(임의 로컬 파일 유출 방지). 읽은 이미지(PNG/JPEG/WebP/GIF)는 `data:` URL로 인라인하여 HTML 이식성을 확보한다.
3. **보조 출력 모드:**
   - `--preview`: `output/cv-preview.html` 생성.
   - `--markdown <out.md>`: 동일 페이로드와 템플릿 섹션 순서를 따라 제로-토큰 Markdown 뷰를 생성(브라우저 없이 `cv.md`와 diff 검토용).
4. **잠금 섹션 선검증:** 출력 파일 쓰기 직전에 `validateLockedSections()`로 `cv.locked_sections` 변조를 차단한다.

#### B. PDF 렌더링 (`career-ops/generate-pdf.mjs`)
단일 렌더링과 `--batch=<manifest.json>`(공유 Chromium 1개로 순차 렌더링, 개별 실패 격리, `<manifest>.results.json` 기록) 모두 동일한 전처리·검증·`renderInPage()` 파이프라인을 탄다.

1. **워크스페이스 경로 격리:** `assertInsideWorkspace()` 및 `isWorkspaceOutputPath()`가 `realpathSync()`로 심볼릭 링크를 추적해 입출력·배치 매니페스트·업로드 복사본이 트래커 워크스페이스 밖으로 탈출하지 못하게 차단한다.
2. **HTML 전처리 및 구조 가드 (순서가 중요):**
   1. `stripEmptyRenderedSections(html)` — 빈 섹션 제거.
   2. `reorderCvSections(html, cv.sections)` — `config/profile.yml`의 `cv.sections` 설정에 따라 섹션 블록을 치환. 이때 단순 태그 매칭 대신 마커(`<!-- ... -->`) 간 슬라이스의 태그 깊이 균형(`scanNesting`)을 검증하여, 컨테이너에 걸쳐 불균형한 섹션은 이동하지 않고 경고한다.
   3. `validateCvSectionOrder(html, cvMarkdown)` — `cv.md`의 헤딩 순서 **또는** `modes/pdf.md`의 표준 6초 스캔 순서(`CANONICAL_TAILORED_ORDER`) 중 하나와 일치해야 통과 (`--allow-reorder`로 경고 하향 가능).
   4. `validateCvExperienceOrder(html)` (`cv-experience-order.mjs`) — `.job-period` 시작일을 파싱해 역연대순(최신 우선)이 아니면 차단 (`--allow-nonchronological`로 경고 하향).
   5. `validateLockedSections(html, cvMarkdown, lockedKeys)` — 마크다운/HTML 태그·구두점을 제거한 정규화 텍스트가 100% 동일해야 통과; 불일치 시 첫 분기점 기준 ±80자 excerpt 출력.
3. **ATS 텍스트 정규화 (`normalizeTextForATS`):**
   - `<style>`/`<script>`를 마스킹하고 `<title>`/`<textarea>`/`<svg>` 등 raw-text 영역을 피해 본문 텍스트만 변환:
     - em/en 대시 → `-`, 스마트 따옴표 → ASCII, 말줄임표 → `...`, zero-width 제거, nbsp → 공백, 화살표(`→`/`←`) → ` to `/` from `, `·`/`•` → ` | `(단 카탈루냐어 `l·l` 예외), `€`/`£` → `EUR `/`GBP `(`¥`는 JPY/CNY 모호성 때문에 의도적 미변환).
     - `**bold**` → `<strong>`, 단어 경계 `_italic_` → `<em>` (이미 `build-cv-html.mjs`에서 HTML 이스케이프가 끝난 뒤에 실행되므로 안전).
     - **하이픈 단어 줄바꿈 방지 (`keepHyphenatedWordsWhole`):** Chromium이 `go-to-market` 같은 하이픈 단어에서 줄을 끊어 PDF 텍스트 레이어가 쪼개지는 문제를 막기 위해 40자 이하 하이픈 연속 토큰을 `<span style="white-space:nowrap">`로 감싼다(CJK 문자 경계는 제외).
   - `warnLongPortalFields()`: 헤드라인(`.header-title`)이나 PDF 파일명이 64자를 넘으면 포털 업로드 거부 가능성 경고(비차단).
4. **Fact & Voice 하드 게이트 (`runFactGate`):**
   - `cv.md`가 존재하면(`--skip-fact-check` 미지정 시) **정규화 전 `rawHtml`로 `cv-voice.mjs`**(em-dash가 `-`로 바뀌기 전 탐지), **정규화 후 `html`로 `verify-cv-facts.mjs`**를 실행한다. 차단 시 Chromium을 아예 띄우지 않는다.
5. **렌더링 주입 및 브라우저 샌드박싱 (`renderInPage`):**
   - 주입 순서: `injectThemeStyle()` → `injectPrintPageCss()`(`@page { size: ...; margin: var(--page-margin, 0.6in); }`) → `inlineLocalFonts()`(`./fonts/...`를 base64 data URL로 인라인 및 프로세스 내 메모이제이션) → `injectRenderCsp()`.
   - **다중 보안 계층 (GHSA-m426 대응):**
     - `browser.newContext({ javaScriptEnabled: false })` — 스크립트 완전 비활성화.
     - `RENDER_CSP` 메타 태그 주입 (`default-src 'none'; frame-src 'none'; object-src 'none'; ...`).
     - `page.route('**/*', ...)` + `pdfRequestAllowed()` — `data:` 허용, 외부 네트워크 전부 `abort()`, `file:` 요청도 메인 임시 HTML과 CV 디렉토리 하위 `image`/`font`/`stylesheet` 및 `profile.yml`에 등록된 `candidate.photo` 실경로만 허용.
   - 임시 HTML 파일에 써서 `file://`로 로드(`setContent()`의 `about:blank` origin 제약 회피) 후 `document.fonts.ready` 대기, `page.pdf({ printBackground: true, preferCSSPageSize: true })` 실행.
6. **페이지 예산·채움률·원자적 발행:**
   - **페이지 수 추출 (`countRenderedPdfPages`):** PDF 바이너리의 `/Type /Catalog` → `/Pages` → `/Count`를 직접 파싱(본문 스트림 내 가짜 문자열 오인 방지).
   - **Overflow 드래프트 격리:** 실제 페이지 수 > `maxPages`(기본 2, 또는 `config/profile.yml`의 `cv.max_pages`)이면 **warning-only 모드에서도 절대 최종 `outputPath`에 쓰지 않는다.** `wx` 플래그로 `{stem}.overflow.pdf`에 드래프트만 남기고 기존 정상 PDF와 `data/pdf-index.tsv`를 보호한다. `--strict-pages` 또는 `cv.strict_pages: true`면 에러로 종료.
   - **1페이지 채움률 측정 (`measurePageFill`):** 1페이지 CV일 때만 print 미디어·콘텐츠 박스 뷰포트에서 모든 가시 텍스트 노드·이미지의 최하단 좌표를 측정해 사용률을 산출하고, **90%(`MIN_PAGE_FILL = 0.9`) 미만이면 경고**한다.
   - **원자적 저장 & 매니페스트 락:** `writeFileAtomic()`으로 PDF 저장 후, `withPipelineLock()` 아래 `data/pdf-index.tsv`(`report \t pdf \t html \t format \t date \t kind`)를 `(reportNum, kind)` 복합키로 갱신해 동일 리포트의 CV와 커버레터가 공존하도록 유지한다.
   - **수동 업로드용 복사본 (`--upload-copy`):** `{dir}/upload/{stem}/First-Last-Role-CV.pdf` 형식으로 리크루터 친화적 파일명 복사본 생성(64자 초과 시 role 생략).
   - **공유 PDF 서버 (`career-ops/lib/pdf-server.mjs`):** `CAREER_OPS_PDF_SHARED=1`일 때 배치 워커들이 0o700 소유자 전용 Unix 소켓(Windows named pipe)을 통해 단일 상주 Chromium 데몬(`--pdf-server`, 30분 idle 종료)을 공유해 브라우저 기동 비용을 제거한다.

### 2.4 LaTeX 파이프라인 (2가지 모드)

#### A. 템플릿 기반 생성 (`modes/latex.md`, `build-cv-latex.mjs`, `generate-latex.mjs`)
- **빌더 (`build-cv-latex.mjs`):**
  - `validatePayload(payload, 'tex')`로 `tex` 전용 스키마 검증 (`certifications`, `competencies`, `interests`, `summary`는 `.tex` 미지원 경고).
  - `stripEmptySections(template, payload, 'tex')`로 빈 섹션 제거.
  - **구조화 Fact Gate 선행 (`lib/cv-payload-facts.mjs`):** 번들 템플릿(`cv-template.tex`, `cv-template.cjk.tex`)일 경우 페이로드의 `experience`/`education`/`awards`를 비렌더링 HTML 클래스 구조(`.job`, `.edu-item`, `.award-title`)로 투영해 `verify-cv-facts.mjs`에 통과시킨다(TeX 매크로 역파싱 없이 구조화 레코드 연관성 검증 재사용).
  - **이스케이프 & 볼드 순서 (`lib/latex-escape.mjs` + `escapeLatexBullet`):** `\` → `\textbackslash{}`, `{ } ^ ~ _ & % $ #`, OT1 인코딩에서 깨지는 `< > |` → `\textless{}`/`\textgreater{}`/`\textbar{}`, `±`/`→`를 먼저 이스케이프한 뒤, `\resumeItem` 내부 필드(`experience[].bullets`, `projects[].bullets`, `education[].coursework`)에 한해 `**...**`를 `\textbf{...}`로 변환한다. URL은 `sanitizeUrl()`로 `hyperref` 안전 이스케이프(`% # ~ &`만 백슬래시 이스케이프, `{ } $ \ ^` 제거).
  - `{{PAPER}}`를 `lib/page-format.mjs`로 `a4paper`/`letterpaper` 결정.
  - 템플릿(`templates/cv-template.tex`)은 `fontenc[T1]` + `lmodern` + `\input{glyphtounicode}` + `\pdfgentounicode=1`로 PDF 텍스트 추출(ATS)을 보장한다. CJK는 `--template=cjk`(`templates/cv-template.cjk.tex`: `fontspec` + `xeCJK` + `\setCJKmainfont{Noto Serif CJK SC}`)를 사용한다.
- **컴파일러 (`generate-latex.mjs`):**
  - **엔진 탐색:** 레포 로컬 `./tectonic` → PATH `tectonic` → PATH `pdflatex` 순. (tectonic 우선: XeTeX 백엔드라 CJK 지원 + 패키지 자동 다운로드).
  - **컴파일 전 하드 게이트:** `runLatexFactGate()`가 `cv-voice.mjs` + `verify-cv-facts.mjs` 실행. 차단 시 컴파일 자체를 거부한다.
  - **구조 검증 (`validateLatexContent`):** `\begin{document}`/`\end{document}`, 최소 3개 `\section{}`, 필수 매크로(`\resumeSubheading`, `\resumeItem`, `\resumeProjectHeading`), 미해결 `{{...}}`, `\pdfgentounicode=1`, CJK 문자 포함 시 `tectonic` + `xeCJK`/`ctex` 존재 여부 검증(`--compile-only` 시 매크로 검증 생략).
  - **tectonic 패치:** XeTeX은 `\pdfgentounicode=1`과 `\input{glyphtounicode}`에서 오류를 내므로 임시 복사본 `._tectonic.tex`에서 해당 두 줄을 제거해 컴파일 후 임시 파일과 `.aux`/`.log` 등 부산물을 정리한다. `pdflatex`는 `-no-shell-escape -interaction=nonstopmode -halt-on-error`로 2회 패스 실행.

#### B. 사용자 소유 `.tex` 인플레이스 패치 (`modes/latex-tex.md`, `extract-latex-content.mjs`, `patch-latex-content.mjs`, `lib/latex-content.mjs`)
- 이미 직접 다듬은 `resume.tex`의 프리앰블·매크로·레이아웃·색상을 건드리지 않고 **본문 문구 슬롯만** JD에 맞춰 수정한다.
- **지원 패밀리 감지 (`detectFamily`):** `\verb`와 `%` 주석을 마스킹한 뒤 판별.
  - `resumeSubheading`: `\resumeItem{...}`, `\resumeItemWithoutTitle{}{...}`(빈 첫 그룹 뒤의 다음 중괄호 추적), `\textbf{Category}{: items}`, `\resumeSubItem{Category}{items}`.
  - `tabularx-itemize`: `tabularx` + `itemize` 조합의 `\item` 본문.
- **안전한 슬롯 추출·치환 (`lib/latex-content.mjs`):**
  - `\begin{document}` 이후부터 `\end{document}` 이전까지만 스캔(프리앰블의 `\newcommand` 정의 제외)하고, 주석/`\verb`/이스케이프 문자 내부는 `isInactiveAt()`로 제외하며 `findMatchingBrace()`로 중첩 중괄호의 정확한 바이트 오프셋(`span: {start, end}`)을 기록한다.
  - **Staleness 검증 (`patch-latex-content.mjs`):** 패치 적용 직전에 원본 `.tex`를 다시 `buildManifest()`로 재추출해 모든 패치 대상 슬롯의 `text`, `kind`, `span.start`, `span.end`가 일치하는지 검증한다. 원본이 변경되었으면 즉시 실패한다.
  - **역순 오프셋 치환 (`applyPatches`):** `span.start` 내림차순으로 정렬해 뒤에서 앞으로 치환함으로써 앞선 오프셋이 밀리지 않게 하고, 평문 패치 텍스트를 `escapeLatex()`로 자동 이스케이프한다.
  - 컴파일 시 `generate-latex.mjs ... --compile-only --source <source.tex>`로 사용자 원본 `.tex`를 추가 사실 근거 소스로 넘긴다.

### 2.5 다층 검증, 불변식 & 게이트 체계

| 도구 / 파일 | 시점 | 성격 | 검증 대상 및 핵심 메커니즘 |
|---|---|---|---|
| `cv-title-check.mjs` | Payload (Step 17a) | 경고(exit 0) / 입력오류 시 exit 1 | `{normalizeCompany(company), normalizeDates(dates)}` **정확 매칭**(퍼지 금지)으로 `cv.md` 대비 `role` 변조 탐지. 중복 키는 `ambiguous`, 미매칭은 `unmatched`, 파싱 0건은 `unverified`로 분리 |
| `verify-cv-structure.mjs` | Payload (Step 17b) | 경고(exit 0) / 입력오류 시 exit 1 | Fact gate가 못 보는 **유실/역순 회귀** 탐지: `cv.md` 파일 순서 대비 경력 순서 역전 및 회사 설명자(`· Series B fintech`) 누락 경고. 비교 대상 0건이면 `UNVERIFIED` |
| `lib/cv-payload-schema.mjs` | Build (Step 18) | 하드 에러(필수키) / 경고(미인식키) | HTML/LaTeX 스키마 혼용 차단, 오타 섹션명·템플릿 미지원 슬롯 경고 |
| `verify-cv-facts.mjs` | HTML/TeX (Step 19, PDF/LaTeX 직전) | **하드 게이트(block → exit 1)** / warn(`--strict-fact-check`로 승격) | 메트릭 창작, 미근거 고유명사/툴/경력연관, 소유권 동사 과장(`scope`), 불릿 동사 변조(`drift`), 제3자 성과 귀속(`delegated`), `hidden`/`ask` 항목 누출, 금지어 차단 |
| `cv-voice.mjs` | PDF/LaTeX 직전 (`runFactGate`) | **하드 게이트(`BANNED_PHRASES`)** / 경고(em/en dash) | AI-slop 28개 금지 표현 차단(단, 후보자 `cv.md`·`voice-dna.md` 허용영역·`cv-facts.json`에 이미 있으면 허용). 날짜 범위 외 em/en 대시 경고 |
| `cv-experience-order.mjs` | PDF 직전 | **하드 게이트** (`--allow-nonchronological`로 경고) | `.job-period` 시작 연/월 파싱으로 역연대순 강제 (기능형 이력서 역배치 방지) |
| `validateCvSectionOrder` / `validateLockedSections` | Build / PDF 직전 | **하드 게이트** (`--allow-reorder`로 섹션순서만 완화) | 섹션 순서 이탈 방지(`cv.md` 또는 표준 6초 스캔 순서 허용) 및 `cv.locked_sections` 원문 불변 검증 |
| `ats-payload.mjs` + `verify-ats.mjs` | 옵션 (`--ats` / `ats` 모드) | Advisory (비차단) | 페이로드 `competencies[] → skills[]` 멱등 폴드 + 3개 휴먼 판단 린트 / HTML 8항목 100점 구조 점수 |
| `cv-templates.mjs lint` | 템플릿 개발/감사 | Advisory (exit 0) | `templates/ats-rules.yml` 기반 정적 ATS 린트 + `--render`(JS off/네트워크 차단으로 무음 드롭될 `<script>`·원격 폰트/리소스 탐지) |
| `modes/pdf/hm-audit.md` | 옵션 (`--hm-audit`, Step 20) | Advisory (인간 승인 후 재빌드) | 작성 에이전트가 아닌 **독립 서브에이전트**가 리서치 기반 리뷰어(Tier A/B/C)로 모든 불릿 `keep/cut/rewrite` 및 서류 통과 여부 판정 |

#### `verify-cv-facts.mjs` (5,269 LOC) 핵심 구현 해부
`verify-cv-facts.mjs`는 LLM 없이 정규식·언어학적 휴리스틱만으로 할루시네이션을 막는 핵심 엔진이다.
1. **다국어/표기 정규화:** `foldDigits()`(NFKC + 아랍·데바나가리 등 17개 Unicode 숫자 블록 → ASCII, 공백 천단위 구분 결합), `spellNumbers()`(영문 서수/기수 `"forty engineers"` → `"40 engineers"`), `canonicalMetric()`(`45 percent`/`45%` → `45%`, `USD 3M`/`3 million dollars`/`$3M` → `$3m`, `10-fold`/`10x` → `10x`), 다국어 명사 동의어 테이블(`NOUN_SYNONYMS`: 영·독·불·단복수 → 영어 정규 명사) + 중국어 수량사 파서(`zhCountClaims`).
2. **Fact Visibility (`<!-- visibility: hidden|ask -->`):** `cv.md`와 `article-digest.md`의 헤딩 바로 아래에 마커가 있으면 해당 항목을 소스에서 마스킹해 근거로 쓰지 못하게 하고, 생성 문서에 항목명이 등장하면 `withheldEntryClaims()`로 차단한다. `hidden`은 절대 불가, `ask`는 사용자 동의 후 `--allow-ask=<slug-id>`를 전달해야 통과하며, ID가 존재하지 않거나 `hidden`을 가리키면 즉시 에러(`approvedAskIds()`).
3. **4대 비메트릭 과장/왜곡 탐지:**
   - **Delegated Authorship (`delegatedAuthorshipClaims`):** 소스에서 외주/벤더/팀이 수행한 작업(`commissioned vendor who built...`, `our team built...`)을 후보자 직접 실행 동사(`built`, `coded`, `authored` 등)로 바꿔치기한 경우 차단.
   - **Scope Inflation (`scopeInflationClaims`):** 문장이 아닌 **절(clause) 단위**로 참여(Tier 1) → 실행(Tier 2) → 주도/소유(Tier 3) 동사 등급을 비교한다. 비대칭 임계값 적용: 고발(accuse)은 엄격하게(2개 이상 공유 토큰), 옹호(vouch)는 느슨하게(1개 공유 토큰 이상) 설계해 오탐을 최소화. 영어·간체중국어 지원.
   - **Source-Anchored Bullet Drift (`bulletDriftClaims`):** 블랙리스트 방식의 한계를 뒤집은 **화이트리스트 기반 동사 드리프트 검사**. 생성된 각 불릿을 가장 많은 내용어를 공유하는 소스 문장에 앵커링한 뒤, 절의 서술어(predicate) 위치에 앵커에 없던 새 동사가 들어오면(굴절형 폴딩 `IRREGULAR_FORMS` + `allow_swaps` 예외 제외) 차단한다. 불확실한 과거분사/형용사 모호 케이스(`and automated reporting`)는 경고로 낮춘다.
   - **Adoption / Reach (`adoptionClaims`):** 수치 없는 확산 주장(`used daily`, `company-wide`, `adopted by`, `standard across`)을 소스의 느슨한 어근(lemma)과 대조해 경고.
4. **침묵 패스 방지 (`diagnoseCoverage` & `scopeLanguageGap`):**
   - `METRIC_NOUNS` 사전에 없는 언어(스페인어·한국어·일본어 등)의 문서에서 숫자+명사 형태가 2개 이상 있는데 인식된 카운트가 0개면 `pass` 대신 `warn`(`no-count-claims-recognized`)으로 격하해 "검사 안 됨"을 명시한다.
   - `config/cv-facts.json` 부재도 `configMissing: true`로 표기해 금지어 검사가 미실행됐음을 알린다.
5. **증거 추적 (`--json` / `evidence: true`):** `claimEvidence()`가 통과된 각 클레임이 어느 소스 파일 몇 번째 줄에서 근거를 얻었는지 줄 번호와 원문을 반환한다.

### 2.6 배치 & 헤드리스 테일러링

- **`career-ops/batch-tailor.mjs`:**
  - `batch/batch-state.tsv`에서 `status === 'completed'`이고 `score >= --min-score`(기본 4.0)인 항목을 순회하며, 매칭 리포트 경로를 포함해 `claude -p --dangerously-skip-permissions --append-system-prompt-file <abs>/modes/pdf.md`를 동기(`spawnSync`) 실행한다.
  - 시스템 프롬프트 파일 경로를 `join(__dirname, 'modes', 'pdf.md')` 절대 경로로 넘겨 분할 데이터 루트 환경에서도 `modes/pdf.md`의 Fact Gate 지시가 누락되지 않게 한다.
- **`career-ops/openai-tailor.mjs`:**
  - 임의의 OpenAI 호환 엔드포인트(`OPENAI_BASE_URL`, `OPENAI_MODEL`, `OPENAI_API_KEY`)로 헤드리스 테일러링.
  - **재사용할 만한 엔지니어링 디테일:**
    - `buildSystemMessage()`: ~15K+ 토큰의 고정 프리픽스(`_shared.md` + `_writing.md` + `pdf.md` + 템플릿 + `cv.md` + `profile.yml`)에 비-OpenAI 게이트웨이(OpenRouter/DeepSeek 등)용 `cache_control: { type: 'ephemeral' }` 프롬프트 캐시 브레이크포인트 적용.
    - PII 보호: `redactIfEnabled()`로 LLM 전송 전 연락처 마스킹 → `assertLlmRequestAllowed()`로 직렬화된 요청 본문 발송 전 검사 → `restoreIfEnabled()`로 응답 HTML에 복원.
    - `finish_reason` 엄격 검증: `length` 또는 `stop` 이외의 종료 사유면 잘린 CV 저장을 거부.
    - `CAREER_OPS_MAX_TOKENS` 기본 32768 캡으로 OpenRouter 사전 크레딧 예약 402 오류 방지.
  - **구조적 한계:** `build-cv-html.mjs`를 거치지 않고 LLM이 완성 HTML을 직접 출력하므로 토큰 소모가 크고 `verify-cv-facts.mjs`도 자동 실행하지 않는다(`validateLockedSections`만 수행 후 `generate-pdf.mjs` 명령만 안내).

### 2.7 시각적 회귀 테스트 (`docs/CV_VISUAL_TESTING.md`, `playwright.cv.config.mjs`)

- `listTemplates()`로 발견된 모든 HTML 템플릿(팩 포함)을 **8종 픽스처(영어/간체중국어 × 짧은/밀집 × 사진 유/무)**로 렌더링.
- **검증 항목:** 인쇄 폭 기하학, 텍스트 클리핑, 사진 겹침, 섹션 헤딩 배치, 1페이지 요약 존재, **정확한 PDF 페이지 수(`baselines.json`)**, `pdftotext`로 추출한 텍스트 보존 여부(ATS), 그리고 **모든 PDF 페이지를 72 DPI로 래스터화한 픽셀 스냅샷(허용 오차 0.2%)**.
- **결정론적 환경 고정:** `linux/amd64` Docker 이미지(`tests/cv-visual/Dockerfile`)에 Playwright/Chromium digest + Ubuntu 날짜 고정 패키지(Liberation Sans/Serif, Noto CJK, Poppler)를 고정하고, `workers: 1`, `UTC`, `en-US`, `light` 스킴으로 OS별 폰트 렌더링 드리프트를 제거한다.

---

## 3. 프롬프트 & 규칙 설계 핵심

- **Source-of-Truth 경계 (`modes/pdf.md`, `modes/latex.md`, `modes/_writing.md`):**
  - 키워드 주입은 **"동일 경험·동일 범위 내 어휘 재표현"**만 허용(예: `"LLM workflows with retrieval"` → `"RAG pipeline design"`). `jd-skill-gap.mjs`의 `gap` 버킷 항목은 절대 이력서에 넣지 않고 사용자에게 명시 보고.
  - **Voice DNA 2-Tier 분리 (`modes/_writing.md`):**
    - Tier 1(안티-AI-슬롭 금지어·패턴 차단): CV 포함 **모든** 생성 텍스트에 강제 (`cv-voice.mjs`가 코드로 강제).
    - Tier 2(대화체·축약형·1인칭): 커버레터/이메일에만 적용, **CV 본문에는 금지**(ATS 공식 레지스터 유지).
  - **우선순위:** 정확성(사실) > `_profile.md` 개인 스타일 > `voice-dna.md` 기본 가드레일.
- **Untrusted Input 방어 (`modes/pdf.md` Step 2, 4, 22):**
  - JD에서 온 회사명·직함·URL·리포트 경로는 셸 인젝션(`$(...)`, 백틱, 따옴표) 방지를 위해 절대 CLI 인자로 직접 타이핑하지 않고, **JSON 파일에 쓴 뒤 고정 Node 래퍼(`spawnSync` 배열 인자)로 전달**하도록 프롬프트에 강제한다.
- **ATS 이중 계층 인식 (`modes/ats.md`, `templates/ats-rules.yml`):**
  - `templates/ats-rules.yml`은 `modes/pdf.md`의 규칙 문장을 **줄 번호가 아닌 원문 인용(`source`)**으로 연결해 테스트가 문서-코드 드리프트를 자동 탐지한다.
  - 각 규칙에 `must_not_flag`(오탐 방지 계약)와 `scope: structural | content`를 명시하고, 정적 HTML 린트가 구조적으로 잡을 수 없는 2가지(`cannot_catch`: `::before` + `position:absolute` 마커 유실, `letter-spacing`/`small-caps`에 의한 글리프 런 분절 `"P R O F E S S I O N A L"`)를 문서화했다.
  - `ats-payload.mjs`는 기계적으로 안전한 변환 1건(`competencies[]` → `skills[]` 폴드)만 자동 적용하고, 저작 판단이 필요한 3건(`employer-in-role`, `parenthetical-in-company`, `multiple-date-ranges`)은 **절대 자동 수정하지 않고 사용자에게 질문**으로 넘긴다.

---

## 4. 핵심 불변식 (Invariants)

1. **No Fabrication & Source-Anchored Truth:** 모든 수치·고유명사·툴·동사 범위·소유권은 `cv.md` / `article-digest.md` / `config/cv-facts.json`에 근거해야 하며, 코드 게이트(`verify-cv-facts.mjs`)를 통과하지 못하면 PDF/LaTeX가 생성되지 않는다.
2. **Never Silent Pass (침묵 통과 금지):** 파싱 실패·비교 대상 0건·미지원 언어·미구현 린트·설정 누락은 절대 `pass`로 보고하지 않고 `UNVERIFIED` / `skipped` / `warn` / `configMissing`으로 명시한다.
3. **Escape-First, Format-Second:** HTML(`escapeHtml`)과 LaTeX(`escapeLatex`) 모두 모든 사용자 텍스트를 먼저 완전 이스케이프한 뒤에만 제한된 마크다운 강조(`**...**`, `_..._`)를 복원한다.
4. **No Partial/Overflow Artifact Publication:** 페이지 예산 초과 PDF는 `.overflow.pdf` 드래프트로만 저장하고 최종 경로·인덱스(`pdf-index.tsv`)·업로드 복사본을 오염시키지 않는다. `finish_reason !== 'stop'` 응답도 저장하지 않는다.
5. **Fail-Closed Path & Browser Isolation:** 모든 파일 입출력은 `realpathSync` 기반 워크스페이스 내부로 제한되며, PDF 렌더링 Chromium은 JS 비활성화 + CSP + 네트워크/로컬 파일 화이트리스트 라우팅 하에서 동작한다.
6. **Chronological & Locked-Section Integrity:** 경력 역연대순과 `cv.locked_sections` 원문은 테일러링 중 침해할 수 없다.

---

## 5. `resume` / `portfolio` 스킬에 재사용할 핵심 패턴

1. **JSON Payload → Deterministic Builder 패턴 (`build-cv-html.mjs` / `build-cv-latex.mjs`):**
   - `resume` 스킬은 물론 `portfolio` 스킬(프로젝트 카드·케이스 스터디·웹/PDF 포트폴리오)에서도 LLM이 HTML/CSS/TeX를 직접 쓰지 말고 **스키마가 강제된 JSON 페이로드**만 생성하게 하라.
   - `lib/cv-payload-schema.mjs`처럼 포맷별 필수/알려진 키 테이블을 중앙화하고, 잘못된 키·오타 섹션명·미지원 슬롯을 즉시 지적하게 설계한다.
2. **섹션 파셜 + 매니페스트 소유권 선언 (`templates/sections/*.html` + `lib/template-manifest.mjs`):**
   - 여러 디자인 테마/레이아웃(예: 포트폴리오의 그리드형/타임라인형/케이스스터디형)을 지원할 때 `<!--ENTRY-->` + 조건부 블록(`<!--BLOCK-->` / `<!--BLOCK_EMPTY-->`)과 매니페스트 `sections: all` 계약은 무음 DOM 폴백 없이 안전하게 확장할 수 있는 최고의 패턴이다.
3. **CSS 커스텀 프로퍼티 테마 주입 (`theme-style.mjs`):**
   - 사용자 설정(색상·폰트·여백·페이지 브레이크 정책)을 템플릿 파일 수정 없이 User Layer YAML → `:root` 주입으로 분리하면 시스템 템플릿 업데이트와 사용자 커스터마이징이 충돌하지 않는다.
4. **이중 축 검증 (Fact Gate + Structure Gate + Voice Gate):**
   - *창작 방지*(Fact Gate: 수치·툴·동사 드리프트)와 *유실/왜곡 방지*(Structure Gate: 순서·컨텍스트 보존, Title Check)는 서로 다른 버그 클래스를 잡는다. `portfolio` 스킬에서도 프로젝트 성과 수치·기여도 동사(개인 vs 팀/외주) 검증과 필수 메타데이터(기간·역할·링크) 유실 점검을 분리 구현할 가치가 크다.
5. **인플레이스 슬롯 추출/패치 패턴 (`lib/latex-content.mjs`):**
   - 사용자가 이미 보유한 LaTeX/HTML/MD 포트폴리오 템플릿을 유지하면서 내용만 맞춤형으로 갱신하고 싶을 때 `extract (with byte spans) → LLM edits text only → staleness check → reverse-offset patch` 패턴을 그대로 적용할 수 있다.
6. **독립 서브에이전트 기반 리뷰 패스 (`modes/pdf/hm-audit.md`):**
   - 작성 에이전트의 자기 합리화를 막기 위해, 별도 서브에이전트에게 타겟 독자 페르소나(채용 매니저 / 디자인 리드 / 테크 리드) + 항목 개수 강제 커버리지 테이블(`keep/cut/rewrite`)을 부여하는 옵트인 감사 패스는 `resume`과 `portfolio` 양쪽 모두에서 높은 ROI를 낸다.
7. **Overflow 드래프트 격리 + 1페이지 채움률(`measurePageFill`) + `pdftotext` ATS/시각 회귀 테스트:**
   - PDF 산출물이 있는 모든 스킬에서 페이지 넘침을 최종 파일에 덮어쓰지 않고 `.overflow.pdf`로 격리하는 패턴과, 1페이지 90% 채움률 측정 및 Docker 고정 시각 회귀 테스트를 그대로 차용할 수 있다.

---

## 6. 주의할 함정 (Pitfalls) & 구축 시 피해야 할 점

1. **포맷 간 페이로드 스키마 분열:** `career-ops`는 HTML(`title`/`org`/`tech`/`description`)과 LaTeX(`degree`/`institution`/`context`/`bullets`)의 스키마가 서로 달라 매번 변환과 이중 검증 비용을 치른다. 새 스킬을 설계할 때는 **단일 정규(Canonical) JSON 스키마**를 정의하고 렌더러 어댑터에서 각 포맷 필드로 매핑하는 편이 훨씬 깔끔하다.
2. **LLM의 완성 HTML 직접 출력 우회 (`openai-tailor.mjs`):** 헤드리스 경로가 JSON 빌더(`build-cv-html.mjs`)를 우회해 완성 HTML을 직접 생성하면서 `verify-cv-facts.mjs`, 스키마 검증, 이스케이프, 파셜 시스템의 보호를 놓쳤다. **모든 실행 경로(대화형·배치·API)는 반드시 동일한 JSON → Builder → Gate 파이프라인을 통과**하도록 단일화해야 한다.
3. **PDF 텍스트 레이어 함정 (정적 HTML 린트의 사각지대):**
   - 변수형 웹폰트(Space Grotesk 등)는 Chromium PDF에서 단어 내부 공백(`SUM M ARY`)을 유발하고, 기본 리가처(`fi`/`fl`)는 `U+FB01`로 추출돼 ATS 키워드 검색을 깨뜨린다(`font-variant-ligatures: none` 필수).
   - CSS `gap`만으로 구분된 태그(예: `.competencies-grid`)는 PDF 텍스트 레이어에서 구분자 없이 붙어버리고, `letter-spacing`/`font-variant: small-caps`는 헤딩을 글자 단위로 분절하며, `::before` + `position: absolute`는 텍스트 스트림에서 사라진다. 반드시 `pdftotext`/`pypdf` 기반 추출 테스트로 검증해야 한다.
4. **JavaScript `String.prototype.replace`의 `$` 치환 함정:** 사용자 이력서에는 `$2M`, `$'`, `$&`가 빈번하다. 치환 문자열에 `template.replace(re, value)`를 쓰면 `$'`가 템플릿 뒷부분 전체를 문서 중간에 복제하는 무음 손상을 일으킨다. 모든 템플릿/테마 치환은 반드시 `() => value` 콜백 함수를 써야 한다.
5. **정규식 기반 비영어/CJK 사각지대와 ReDoS:**
   - `verify-cv-facts.mjs`의 영어 중심 명사/동사 리스트는 한국어·일본어·스페인어 등에서 사각지대가 생긴다. 새 스킬이 한국어 이력서를 1급 지원한다면 초기부터 한국어 조사·수량사·성과 동사 계층(참여/구현/주도) 및 UTF-8/한글 폰트 스택(`Apple SD Gothic Neo`, `Malgun Gothic`, `Noto Sans CJK KR`)을 설계에 포함해야 한다.
   - `generate-pdf.mjs`와 `cv-templates.mjs`가 복잡한 HTML 주석/태그 파싱에서 백트래킹(ReDoS)을 피하기 위해 선형 스캐너(`indexOf`, 상태 기반 토크나이저)로 리팩토링한 이력을 참고해, 비신뢰 입력에 대한 중첩 수량자 정규식을 피해야 한다.
6. **병렬 실행 시 임시 파일 및 매니페스트 경합:** 동일 회사 다중 공고를 병렬 처리할 때 `/tmp/cv-{candidate}-{company}.json` 경로 충돌(리포트 번호 포함 필수)과 `data/pdf-index.tsv` read-modify-write 덮어쓰기(파일 락 + 원자적 쓰기 필수) 문제가 실제 발생했다. 처음부터 실행 ID/슬러그 격리와 원자적 락 쓰기를 기본값으로 두어야 한다.
7. **LaTeX 경로의 기능 비대칭:** `locked_sections`, `candidate.title`, `summary`, `certifications`, `competencies`, `interests`가 HTML에는 있지만 LaTeX에는 없거나 부분 지원이다. 멀티 렌더러를 둔다면 기능 지원 매트릭스를 스키마 단계에서 명확히 노출하고 미지원 기능을 무음 무시하지 말아야 한다.
