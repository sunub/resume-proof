# 토론: PDF 입력 데이터 처리 방식

## Round 1 — PRO

### 입장 요약

THESIS의 핵심 구조(**레이아웃 보존 추출 → 한글 정규화 → 추출 품질 게이트[fail-closed, OCR 기본 비활성] → 구조 분할 및 Kiwi 기반 claim 추출 + 원문 provenance 보존**)를 옹호한다. 이 파이프라인은 `resume-ops`의 전제(Node 단일 스택, 한국어 1급 지원, Markdown 출력, 사실 검증 중심 평가)와 앞선 조사에서 확인된 불변식(**침묵 통과 금지**, **원천 근거 기반 사실성 검증**)에 정확히 부합한다.

다만 근거 자료를 교차 검증한 결과, THESIS의 골격을 유지하면서 아래 3가지를 선제적으로 보강(수정 제안)하는 것이 실전 결함을 막는 데 필요하다.
1. **추출 품질 게이트와 PII 마스킹의 위치 명시:** 게이트는 추출·정규화 직후(분할/분석 전)에 배치하고, 외부 LLM 평가 전달 전 **로컬 PII 마스킹 단계**를 파이프라인에 명시적으로 편입한다.
2. **링크 Annotation 보존 및 Source Map 기반 provenance:** 정규화·줄 병합 시 줄 번호가 밀리는 문제를 막기 위해 `(page, lineRange, charRange, bbox)` Source Map을 유지하고, PDF 하이퍼링크 Annotation을 추출에 포함한다.
3. **Kiwi의 역할 구체화:** Kiwi 단독으로 의미 claim 전체를 추출하는 것이 아니라, 정규식/구조 파서(수치·기간·링크·스킬)와 결합해 **조사 제거·기여 동사 어간(참여/구현/주도)·수량사 정규화**를 담당하는 결정론적 기반 계층으로 정의한다.

---

### 쟁점별 논거

#### 1. 추출 도구 선택 (Node 호환성 & 한국어 PDF 품질)

**입장:** 기본 추출기는 **순수 Node 패키지 `pdfjs-dist` (`pdfjs-dist/legacy/build/pdf.mjs`, CMap 동봉 설정)**로 두고, `pdftotext`(Poppler)는 설치된 환경의 선택적 어댑터 또는 회귀 테스트 오라클로 분리한다.

| 후보 | Node 단일 스택 호환 | 레이아웃 좌표·링크 추출 | 본 환경/코드베이스 근거 | 판정 |
|---|---|---|---|---|
| **`pdfjs-dist`** | 완전 호환 (순수 JS/ESM) | 가능 (`getTextContent()`의 `transform`/`width`/`hasEOL` + `getAnnotations()`) | `career-ops/package.json:129` (`6.5.438`), `career-ops/web/src/lib/pdf-text.mjs:33`, `jd-extract.mjs:10-15` | **기본 채택** |
| `pdf-parse` | 호환 | 불가/제한적 (평면 문자열 중심, 좌표·링크 손실) | 본 저장소 미사용. 내부적으로 구버전 `pdfjs` 래핑(최신 포크 세부 스펙은 **미확인**) | 비채택 |
| `pdftotext` (Poppler) | 외부 바이너리 의존 | `-layout`으로 공백 정렬 텍스트만 제공 (링크 Annotation 미추출) | 본 개발 환경 직접 확인 결과 **미설치**(`pdftotext`, `pdfinfo` 모두 없음). `career-ops/intake.mjs:76-92`는 미설치 시 안내만 출력하며, `jd-extract.mjs:29`는 `pdftotext` PATH 의존성을 결함으로 보고 `pdfjs-dist`로 전환함 | 선택/테스트 오라클 |
| `mupdf` (WASM) | 호환 가능 (WASM) | 가능 (`mutool`/WASM API) | 로컬 `mutool` **미설치**. npm `mupdf`의 AGPLv3 라이선스 영향·한국어 이력서 품질·메모리는 **미확인** | 보류 (후속 비교 후보) |

- **외부 바이너리 배제 근거:** 본 머신(`Node v24.14.0`)에서 `pdftotext`, `pdfinfo`, `mutool`, `tesseract`, `gs`, `qpdf`, `pdftoppm` 모두 미설치임을 직접 확인했다. Node 단일 스택 스킬에서 Poppler를 필수 의존으로 두면 설치 즉시 실패한다.
- **실전 안전 격리 패턴:** `career-ops/web/src/lib/jd-extract.mjs:10-15, 49-53`과 `archive-posting.mjs:62`가 실증하듯, `pdfjs-dist`는 호출 스레드에서 동기적으로 무거운 파싱을 수행하므로 `isEvalSupported: false`, `stopAtErrors: true`와 함께 **자식 Node 프로세스 격리 + 힙 상한(`PDF_HEAP_MB = 256`) + 타임아웃(`PDF_TIMEOUT_MS = 20_000`) + 페이지 상한(`MAX_PDF_PAGES = 30`)**으로 감싸야 악성·손상 PDF로부터 호스트를 보호할 수 있다.
- **한국어 PDF 품질 한계 인정 및 대응:** 한국어 PDF는 CID 폰트/`ToUnicode` CMap 누락 시 깨짐이 발생한다. `pdfjs-dist`의 `cMapUrl` + `cMapPacked: true` + `standardFontDataUrl`을 명시적으로 연결해야 한다. 다만 실제 한국어 이력서 PDF(Notion/Word/Figma/Canva/LaTeX/채용플랫폼 Export) 대상 `pdfjs-dist` vs `pdftotext` vs `mupdf` 정량 추출 품질 비교는 현재 **미확인**이므로, 초기 골든셋 검증과 추출 품질 게이트로 리스크를 통제한다.

---

#### 2. 다단·표·아이콘·링크 등 이력서 특유 레이아웃에서 읽기 순서 복원

단순 스트림 결합(`items.map(i => i.str).join(' ')`, `career-ops/web/src/lib/pdf-text.mjs:57`)은 2단 이력서에서 좌측 경력 문장과 우측 기술스택/연락처가 한 줄로 섞이는 치명적 오류를 낳는다. THESIS가 첫 단계를 **"레이아웃 보존 텍스트 추출"**로 규정한 이유다.

- **좌표 기반 읽기 순서 복원:** `pdfjs-dist`의 각 `TextItem`은 2D 아핀 변환 행렬 `transform` (`[a, b, c, d, x, y]`)과 `width`, `height`, `hasEOL`을 제공한다.
  1. **상단 헤더 / 다단 분할:** Y 좌표 밴드별 X 투영 히스토그램에서 페이지 중앙 부근에 연속된 수직 공백 띠(gutter)가 탐지되면 2단(좌/우 컬럼)으로 분리해 **전체 폭 헤더 → 좌측 컬럼 → 우측 컬럼** 순으로 선형화한다.
  2. **표(Table) 구조 보존:** 동일 Y-band 내 X 간격이 평균 공백 폭보다 크고 연속 행에서 X 시작점이 정렬되면 셀 구분자(` | `)를 삽입해 경력 기간·회사명·역할이 한 토큰으로 붙는 현상을 막는다(`docs/research/02-resume.md:279`의 CSS `gap` 결합 문제 대응).
  3. **아이콘·불릿 처리:** 아이콘 폰트(PUA `U+E000–U+F8FF`)는 텍스트에서 제거하되 행두 위치·들여쓰기 신호는 불릿 경계 힌트로 보존한다. `::before`+`position:absolute`로 PDF 텍스트 스트림에서 불릿 기호가 소실된 경우(`02-resume.md:279`)도 들여쓰기·행간 변화로 보완한다.
  4. **하이퍼링크 Annotation 보존 (보강 필수):** 작업 샘플(GitHub, 배포 데모, 설계 문서 링크)은 이력서/포트폴리오의 가장 타당도 높은 근거 중 하나다(`docs/research/09-academic-evaluation-evidence.md:24, 214, 218`, Sackett et al. 2022 작업 샘플 타당도 $\rho = 0.33$ vs 경력 연수 $0.07$). 텍스트 스트림만 읽으면 `"GitHub"` 글자만 남고 URL이 유실되므로, `page.getAnnotations()`의 `Link` annotation `rect`를 텍스트 아이템 bounding box와 교차 매핑해 `[텍스트](URL)`로 보존한다.
- **복원 한계의 정직한 수용:** 3단 이상 잡지형·자유 배치(Figma/Canva 그래픽 이력서)는 결정론적 XY-Cut으로 완벽 복원이 불가능하다. 이를 억지로 추측하지 않고 **품질 게이트(쟁점 4)에서 읽기 순서 이상으로 감지해 Markdown 변환본을 요청**하는 것이 THESIS의 핵심 강점이다.

---

#### 3. 스캔본/이미지 PDF와 OCR 포함 여부

**입장:** THESIS대로 **OCR 기본 비활성**을 강하게 옹호한다.

1. **도메인 오류 비용의 비대칭성:** 이력서·포트폴리오 평가에서 핵심은 수치(`15%` vs `75%`), 기간(`2023.03` vs `2028.03`), 기술명(`k8s`, `p95`, `gRPC`)의 **무오류 사실 검증**이다(`09-academic-evaluation-evidence.md:143, 214`, `02-resume.md:244`). OCR 오인식 텍스트가 사실 정본으로 조용히 섞이면 환각 판정이나 오탐 피드백을 유발한다. `career-ops/intake.mjs:73-75`도 *"OCR output is too lossy to mix in unannounced"*라며 묵시적 OCR 폴백을 금지했고, `career-ops/web/src/lib/cv/pdf-text.mjs:10`도 텍스트 없는 PDF는 자동 OCR 대신 원천 소스/텍스트 제출을 요구한다.
2. **스택·설치·비용 일관성:** 로컬에 `tesseract` 미설치 확인. `tesseract.js`(WASM)를 기본 포함하면 한국어 학습 데이터(`kor.traineddata`)·메모리·지연 비용이 추가되지만, 한국어+영어 혼합 개발자 이력서에서의 OCR 정확도는 **미확인**이다.
3. **실사용자 워크플로우 현실:** 개발자·AI 엔지니어의 PDF 이력서/포트폴리오는 대부분 Notion, Google Docs, Word, Figma, HTML/LaTeX에서 내보낸 born-digital PDF다(`career-ops/intake.mjs:18-20`). 설령 Figma/Canva에서 폰트를 아웃라인(벡터)으로 깨서 내보냈거나 스캔본인 경우라도, 사용자는 원본 문서나 텍스트 복사본을 보유한 경우가 대다수이며, **"텍스트 레이어가 없어 자동 분석하면 수치가 왜곡될 수 있으니 Markdown/원본 텍스트를 달라"**고 안내하는 편이 품질과 비용 모두에서 우월하다.
4. **확장 여지:** 추후 옵트인 OCR이나 멀티모달 변환을 추가하더라도 기본값은 반드시 비활성으로 유지하고, 결과물에 `extraction_mode: "ocr"` 및 사용자 전수 확인 게이트를 강제해야 한다.

---

#### 4. 추출 품질 게이트의 지표와 임계값

`career-ops`의 핵심 불변식인 **"침묵 통과 금지(Never Silent Pass)"**(`docs/career-ops-analysis.md:70`, `02-resume.md:245`)를 PDF 입력 경계에 적용한다. `obsidian-mcp-server/docs/rag-study-guide.md:259`에서도 PDF 본문 추출 실패 사례가 직접 기록되어 있듯, 추출 품질은 가정하지 말고 측정해야 한다.

| 게이트 지표 | 측정 방법 | 임계값 (근거/추정 구분) | 상태 / 액션 |
|---|---|---|---|
| **1. 파일/규모 상한** | 페이지 수, 추출 문자 수, 암호화/손상 예외 | 페이지 `> 30` 거부 (`career-ops/web/src/lib/jd-extract.mjs:49`, `cv/pdf-text.mjs:5` 근거; 포트폴리오는 별도 상한 `추정` `50p`). 암호화·파손 즉시 거부 (`pdf-text.mjs:64-65`). | `FAIL_BLOCK` |
| **2. 스캔본/아웃라인 여부** | 전체 텍스트 공백 여부 + 페이지당 유효 문자 수(비공백) 분포 | 전체 0자 즉시 거부 (`pdf-text.mjs:61` 근거). 페이지당 유효 문자 중앙값 `< 50자`이면서 이미지/벡터 객체 존재 시 스캔/아웃라인 판정 (`추정` — 표지 1장만 이미지인 포트폴리오 오차단 방지). | `FAIL_NEEDS_MARKDOWN` |
| **3. 깨진 글자·인코딩 손상률** | `U+FFFD` + 비개행 제어문자 + 비정상 고립 자모(`U+3131–U+318E`) + 미등록 PUA 비율 | 전체 비공백 문자 대비 `> 2%` 차단, `0.5%~2%` 경고 (`추정`). NFD 자모(`U+1100–U+11FF`)·리가처(`U+FB00–U+FB06`)는 정규화로 복원 후 잔여분만 집계. | `FAIL_NEEDS_MARKDOWN` / `WARN` |
| **4. 글리프 분절 / 공백 유실** | 1글자 토큰 4연속 이상 줄 비율(`D A T A`, `경 력 사 항`, `02-resume.md:278-279`, `cv-header-title-pdf-text.test.mjs:4-5` 근거) 또는 공백 없는 40자+ 한글 덩어리 비율 | 분절 줄 비율 `> 10%` 또는 비정상 장문 덩어리 비율 `> 10%` (`추정`). | `WARN` (임계 2배 초과 시 `FAIL_NEEDS_MARKDOWN`, `추정`) |
| **5. 읽기 순서 이상** | 컬럼 분할 후에도 동일 컬럼 내 Y 역행 점프 비율, 표 패턴 없이 줄 내 대형 X-gap(페이지 폭 `> 25%`) 잔존 줄 비율 | 대형 X-gap 비표 줄 `> 30%` 또는 Y 역행 `> 15%` (`추정`). | `FAIL_NEEDS_MARKDOWN` |

- **임계값 검증 계획:** 위 `추정` 임계값은 코드에 하드코딩으로 방치하지 않고, `09-academic-evaluation-evidence.md:124`(Koo & Li 2016: 최소 30개 이질적 샘플) 기준에 따라 실제 한국어 이력서·포트폴리오·JD PDF 30건+ 코퍼스를 수집해 실측 캘리브레이션한다.

---

#### 5. 형태소 분석기(`kiwi-nlp` WASM) 도입 비용과 PDF 추출 결과와의 결합

`00-brief.md:6`에 따라 Kiwi 도입 자체는 확정 사항이다. 쟁점은 **obsidian 프로젝트에서 실측된 높은 비용을 `resume-ops` 워크로드에서 어떻게 통제하고 PDF 출력과 결합하는가**다.

- **obsidian 실측 근거 (`obsidian-mcp-server/docs/search-quality-evaluation.md:413, 461-484`):**
  - **품질 이득:** 한국어 토큰의 36%(169,638개 중 60,240개)가 조사로 끝난다(`:413`). 신규 100개 엄격 평가셋 키워드 단독 비교에서 Kiwi는 `R@5 0.817 / MRR 0.840 / Hit@1 0.780`으로 정규식 원형(`0.605 / 0.666 / 0.610`)은 물론 조사 규칙(`0.784 / 0.784 / 0.710`)까지 앞섰다(`:465-467`).
  - **Node 생태계 대안 부재:** Nori는 Java 전용(로컬 Docker ES 8.17은 Docker 의존 + 상시 `1.189 GiB`, `:696-697`), `mecab-ya`/`mecab-ko`는 2022년 이후 중단된 네이티브 모듈, `mecab-wasm`은 일본어 전용, `koalanlp`는 JVM, `bareun`은 원격 서버(`:482`).
  - **실측 비용 (`kiwi-nlp` 0.24.1 WASM, `:474-479`):** 402문서(18,330청크) 색인 **12.7~13.1초**, 단건 질의 **0.14ms**, 메모리 RSS **46MB → 1,052MB** (WASM 양자화 미지원), 배포물 엔진 **5.4MB** + 모델 **88MB**(해제 시 **104MB**).
- **왜 `resume-ops`에서는 비용을 통제할 수 있는가:**
  1. **워크로드 규모 차이:** obsidian은 상시 실행 MCP 서버에서 수백~수천 문서를 지속 인덱싱해야 해서 상시 1GB RSS와 13초 색인이 치명적이었다. 반면 `resume-ops`는 **단건 이력서/포트폴리오/JD(보통 1~15페이지, 수십~수백 문장)**를 처리하는 배치/온디맨드 스킬이다. 단건 질의 `0.14ms`, 18,330청크 `13초`(청크당 ~0.7ms) 실측 기준으로 이력서 1건의 순수 분석 시간은 수십~수백 ms 수준이다(단, `kiwi-nlp` WASM 초기 모델 로드 단독 시간은 obsidian 문서에 별도 기록이 없어 **미확인**).
  2. **수명주기 격리:** Kiwi WASM 인스턴스를 상주시키지 않고 **전용 워커/단명 자식 프로세스**에서 PDF 1건 분석 후 즉시 종료해 1GB RSS를 OS에 즉시 반환한다. 모델 파일(88MB)은 npm 패키지 번들에 강제 포함하지 않고 첫 실행 시 캐시 다운로드(또는 별도 setup)로 분리한다.
- **PDF 추출 결과와의 결합 요건:**
  1. **한글 정규화 선행 필수:** `obsidian-mcp-server/docs/search-quality-evaluation.md:596`에서 macOS NFD 한글이 매칭을 깨뜨린 실측처럼, PDF의 NFD 자모 분리·리가처(`ﬁ`→`fi`)·하이픈 줄바꿈(`micro-\nservices`→`microservices`)·소프트 줄바꿈(문장 중간 `\n`)을 **Kiwi 입력 전에 복원**해야 어절 분절 오류를 막는다. 또한 `search-quality-evaluation.md:241, 254`의 base64 이미지 오염(단일 포트폴리오 파일이 전체 청크 40% 점유) 교훈처럼, 비텍스트/노이즈 스트림은 전처리에서 제거한다.
  2. **개발 용어 오분절 보완:** obsidian 실측(`:481`)에서 Kiwi가 `응집도`→`응/집/도`, `비동기`→`비/동기`, `캐싱하는`→`캐싱하+는`으로 오분절했다. 따라서 IT/개발 도메인 사용자 사전(user dict) 추가와 함께, `career-ops/skill-extract.mjs`(`03-evaluation-ats.md:107-117`) 방식의 영문/심볼 스킬(`C++`, `Next.js`, `Go`) 보호 토큰화를 병행해야 한다.
  3. **Claim 추출에서의 정확한 역할:** Kiwi만으로 복잡한 의미 claim을 완결 추출하기는 어렵다. **① 구조/정규식 파서**(섹션·불릿·기간·수치·단위·URL·기술명) + **② Kiwi 형태소 분석**(조사 제거, 성과 동사 어간 및 참여/구현/주도 범위 판별, 수량사·명사구 결합)으로 결정론적 claim 후보와 근거 인덱스를 만들고, 이후 LLM 평가·사실 게이트(`09-academic-evaluation-evidence.md:137-143`, FActScore/VeriScore)와 연결한다.

---

#### 6. 원문 오프셋(Provenance) 보존 방법

`docs/research/09-academic-evaluation-evidence.md:137-143`(FActScore/VeriScore)와 `career-ops/verify-cv-facts.mjs:3653, 4189`(`claimEvidence`)는 모든 사실 검증과 피드백이 **원본의 정확한 위치**를 가리켜야 함을 보여준다.

- **핵심 기술 과제:** THESIS가 요구하는 "원본 PDF의 페이지·줄 오프셋 보존"을 단순 구현하면 **정규화 단계에서 깨진다.** 예를 들어 `ﬁ`(1자)→`fi`(2자) 치환, NFD(3코드유닛)→NFC(1코드유닛) 변환, 하이픈 줄바꿈 병합(2줄→1줄)이 일어나면 정규화 텍스트의 줄 번호·문자 오프셋이 원본 추출 결과와 어긋난다. (`verify-cv-facts.mjs:3653`도 이 때문에 정규화 시 줄 수를 유지하는 데 주의를 기울였다.)
- **해결 설계 (2계층 Source Map):**
  1. **추출 스냅샷 고정:** 입력 PDF의 `sha256` 해시와 레이아웃 재구성 직후의 논리 줄 배열 `rawLines[]`를 고정한다. 각 줄은 `{ page, col, lineNo, bbox: [x0, y0, x1, y1], rawText }`를 가진다(`career-ops/intake.mjs:25-30`의 해시 기반 staleness 검증 패턴 차용).
  2. **정규화 오프셋 매핑 테이블:** 정규화·줄 병합 시 각 변환 연산이 정규화 문자열의 세그먼트 `[normStart, normEnd)`를 원본 `(page, lineStart..lineEnd, charStart..charEnd)`에 매핑하는 Source Map을 함께 생성한다.
  3. **Claim Provenance 스키마:** 각 추출 claim은 `{ claimId, section, bulletIndex, text, provenance: { fileHash, page, lineRange: [start, end], charRange: [start, end], bbox, rawQuote } }`를 저장한다. `lineRange`와 `rawQuote`를 함께 보관하면 사용자에게 `"p.2 L14-L15: '...' "` 형태로 감사 가능한 근거를 제시할 수 있다.

---

#### 7. 개인정보(PDF 내 연락처 등) 처리

현재 THESIS에는 PII 처리 단계가 빠져 있으며, 이는 **보안**과 **평가 타당도(공정성)** 양면에서 반드시 추가되어야 한다.

- **근거:**
  1. **평가 편향 실증 (`docs/research/09-academic-evaluation-evidence.md:62-70, 219`):** Wilson & Caliskan (2024)은 LLM 임베딩 기반 이력서 검색에서 이름만으로 백인 선호 85.1%·여성 선호 11.1% 편향을, Nghiem et al. (2024)은 이름만으로 연봉 추천 최대 5% 격차를, Armstrong et al. (2024)은 이름에 따른 고정관념 자동 삽입을 실증했다. 따라서 **LLM 평가 전 개인식별정보 마스킹(blind evaluation)은 선택이 아니라 필수**다.
  2. **실전 경계 가드 패턴 (`career-ops/lib/privacy-guard.mjs:1-92`, `pii-interceptor.mjs:1-150`):**
     - `privacy-guard.mjs`는 ① 사용자 지정 보호값 + ② 이메일/전화/프로필 URL 패턴의 2계층 검사, ③ 기본 `BLOCK` / 옵트인 `REDACT`(`{{PRIVACY_REDACTED_N}}` 치환 및 요청별 스코프 복원), ④ 에러 메시지에 원문 미노출(`CATEGORY` + 건수만 출력), ⑤ fail-closed 원칙을 검증했다.
- **PDF 특화 PII 처리 설계:**
  1. **PDF 메타데이터 차단:** `/Author`, `/Creator`, `/Subject`, XMP 메타데이터는 추출 단계에서 기본적으로 폐기(drop)한다.
  2. **본문 + Annotation 동시 마스킹 (로컬, Zero-LLM):** 정규화 직후 `mailto:`/`tel:` 링크 Annotation과 본문에서 한국 전화번호(`010-xxxx-xxxx` 등), 이메일, 주민등록번호 패턴, 상세 주소, 생년월일/사진 영역을 `[PII:PHONE_1]`, `[PII:EMAIL_1]`, `[PII:ADDR_1]` 등으로 치환한 **평가용 마스킹 뷰(redacted view)**를 생성한다. 이름 역시 평가 단계에서는 `[CANDIDATE]`로 블라인드 처리한다.
  3. **작업 샘플 링크 예외:** GitHub/포트폴리오/기술블로그 URL은 직무 역량 증거이므로 기본적으로 보존하되, 사용자가 옵트인 설정 시 마스킹할 수 있게 한다(`privacy-guard.mjs:25-28`의 "업무·역량 정보는 기본 비차단" 원칙).
  4. **오프셋 보존 및 아웃바운드 가드:** 마스킹은 Source Map 위에 별도 뷰로 적용해 provenance 오프셋을 깨지 않으며, 외부 LLM 요청 직전에 `privacy-guard.mjs` 방식의 fail-closed 검사를 통과하게 한다.

---

### THESIS 수정 제안 (PRO 보강안)

기존 THESIS의 핵심 방향을 유지하되, 위 근거를 반영해 아래와 같이 정교화할 것을 제안한다.

> "PDF는 **① 좌표·링크 Annotation 보존 텍스트 추출(`pdfjs-dist` 자식 프로세스 격리 + CMap) → ② 한글 정규화(NFC, 자모 분리·리가처·하이픈/소프트 줄바꿈 복원, Source Map 유지) → ③ 추출 품질 게이트(스캔본/아웃라인·깨진 글자 비율·글리프 분절·읽기 순서 이상 검사; 미통과 시 자동 진행 중단 및 Markdown 변환본 요청, OCR 기본 비활성) → ④ 로컬 PII 마스킹(메타데이터 폐기, 연락처·식별자 블라인드 뷰 생성) → ⑤ 섹션/불릿 분할 → ⑥ 구조/정규식 파서 + Kiwi 형태소 분석(단명 워커 + IT 사용자 사전)으로 claim 후보 및 동사·수량사 정규화** 순서로 처리한다.
> 모든 claim은 Source Map을 통해 원본 PDF의 `fileHash·페이지·줄/문자 오프셋(및 bbox)`을 보존한다."

STATUS: HOLD

---

## Round 1 — CON

### 입장 요약

PRO의 보강안 가운데 **① 외부 바이너리(`pdftotext`/`tesseract`) 필수 의존 배제**, **② OCR 기본 비활성(묵시적 폴백 금지)**, **③ 자식 프로세스 격리 + 리소스 상한**, **④ 링크 Annotation 및 PII 처리의 필요성 지적**은 근거가 타당하므로 인정한다.

그러나 THESIS와 PRO 보강안을 근거 자료·실제 코드·로컬 환경에 대조 검증한 결과, **치명적인 아키텍처 과설계(커스텀 레이아웃 재구성기·문자 단위 Source Map), 실제 코드 인용 괴리, 한국어 PDF 특유의 실패 모드 누락, 그리고 문서 유형(이력서·포트폴리오·JD) 혼동**이 다수 확인되었다. 핵심 반론은 다음 4가지로 요약된다.

1. **관심사 혼재(포맷별 파이프라인 분열 위험):** PDF 처리기에 `섹션/불릿 분할 + Kiwi claim 추출`까지 묶으면 Markdown/DOCX 입력과 파이프라인이 둘로 갈라진다(`docs/career-ops-analysis.md:61-62`가 경고한 포맷별 분열). PDF 어댑터의 책임은 **"검증된 표준 Markdown/블록 IR + 블록 Provenance 산출"**에서 끝내야 한다.
2. **근거 없는 `pdfjs-dist` 확정 + 커스텀 XY-Cut/표 추론기 과설계:** 정작 `career-ops`에서도 `pdfjs-dist`의 한국어 추출이나 레이아웃 복원은 검증된 바 없으며(오히려 `pdfjs-dist`의 글자 분절 결함이 테스트에 기록됨), 한국어 이력서의 대표적 **"좌측 날짜/회사 — 우측 경력 설명" 행 페어링 레이아웃**에 PRO의 중앙 gutter 2단 분할을 적용하면 **경력과 기간이 분리되는 치명적 사실 오귀속**이 발생한다.
3. **추출 품질 게이트의 한국어 사각지대 및 오탐·미탐:** PRO 게이트 5개 중 4개 임계값이 `추정`이며, `ToUnicode` 손상으로 정상 ASCII/기호 난수(gibberish)나 강희부수(`U+2F00–U+2FDF`)가 나오는 한국어 깨짐은 통과시키고, 의도적 자간 제목(`경 력 사 항`)·우측 정렬 날짜 줄은 오차단하며, 중앙값 기준은 일부 페이지가 통째로 누락된 포트폴리오를 **침묵 통과**시킨다.
4. **Kiwi 단명 프로세스 비용과 PII 인용 오류:** 104MB 모델·1GB RSS의 Kiwi WASM을 매 PDF마다 새로 띄워 죽이는 방식은 cold-start 비용이 미확인인 채 다건(이력서+포트폴리오+JD) 지연을 증폭시킨다. 또한 PRO가 인용한 `career-ops/lib/privacy-guard.mjs`는 `MIN_TEXT_LEN = 5`라 **한국어 2~4자 이름을 가드할 수 없고**, `auto_detect`도 JD 오차단 때문에 기본 OFF다.

---

### 쟁점별 검증 및 반박

#### 1. 추출 도구 선택: `pdfjs-dist` 기본 채택의 근거 부실과 한국어 PDF 현실

- **로컬 환경 재확인 (PRO와 일치 + 추가 확인):** 본 환경(`Node v24.14.0`, macOS)에서 `pdftotext`, `pdfinfo`, `mutool`, `tesseract`, `gs`, `qpdf`, `pdftoppm`이 모두 미설치임을 재확인했다. 동시에 **`career-ops/node_modules/pdfjs-dist`와 `obsidian-mcp-server/node_modules/kiwi-nlp` 역시 로컬에 미설치**이며, `obsidian-mcp-server/src/shared/vault-ops/types.ts:158-168`에서 `.pdf`는 `NOTE_EXTENSIONS`(`.md`)가 아니라 `ATTACHMENT_EXTENSIONS`로 분류되어 텍스트 파싱 경험 자체가 없다.
- **PRO의 코드베이스 근거와 실제 코드의 괴리:**
  1. PRO는 `career-ops/web/src/lib/pdf-text.mjs:33`과 `archive-posting.mjs:62`를 근거로 `pdfjs-dist` + `cMapUrl` + `standardFontDataUrl` 구성을 제안했으나, 실제 `pdf-text.mjs:49`는 `getDocument({ data, useSystemFonts: true, stopAtErrors: true, verbosity: 0 })`만 전달한다(**`cMapUrl`, `standardFontDataUrl`, `isEvalSupported: false` 전부 미설정**; `isEvalSupported: false`는 `archive-posting.mjs:62`에만 있고 반대로 `stopAtErrors`가 없다).
  2. 더 중요하게, `career-ops/tests/cv-header-title-pdf-text.test.mjs:57-60`에는 **Xpdf 4.00이 온전하게 읽은 헤드라인을 `pdfjs-dist`가 글자 단위로 분절했다**는 실측 기록이 남아 있다. 그리고 `pdf-text.mjs:57`은 모든 `TextItem` 사이에 무조건 `" "`를 끼워 넣는 단순 구현이다.
- **한국어 PDF에서 `cMapUrl`만으로 풀리지 않는 실제 깨짐:**
  1. **음절/어절 중간 `TextItem` 분절:** Notion(Chromium Print), Word, 한컴오피스(HWP→PDF), Figma의 한국어 PDF는 자간(`TJ` 커닝), 영문·숫자 혼용(`React`+`를`, `2023`+`년`), 서브셋 폰트 전환 지점마다 `TextItem`이 쪼개진다. `pdfjs-dist`는 단어 재조립 엔진을 제공하지 않으므로 한글 전각/영문 반각 혼용 공백 추정기를 직접 짜야 한다.
  2. **Identity-H `/ToUnicode` 손상 및 강희부수 치환:** `cMapUrl`은 사전 정의 CID CMap(Adobe-Korea1 등)을 참조하는 폰트에만 작동한다. 실무 한국어 PDF의 주된 깨짐인 **Identity-H + 누락/손상된 `/ToUnicode` 테이블**에는 무력하다. 또한 `career-ops/tests/cv-cjk-pdf-font.test.mjs:1-4`가 실증하듯 Headless Chromium이 CJK 폰트를 임베딩하지 못할 때 한자 `山`(`U+5C71`)·`田`(`U+7530`)이 **강희부수(`U+2F2D`, `U+2F65`)**로 추출된다. NFC 정규화만으로는 강희부수가 복원되지 않는다(그렇다고 `archive-posting.mjs:80`처럼 `NFKC`를 무차별 적용하면 `㎡`, `①`, `²` 등 기술 단위/기호가 변질된다).
- **근거 없는 사전 확정 금지:** `obsidian-mcp-server/docs/rag-study-guide.md:294, 430`의 핵심 교훈은 *"좋다고 알려진 부품을 붙이는 것과 품질이 좋아지는 것은 다르다. 평가셋이 먼저다"*다. 실제 한국어 PDF 실측이 **미확인**인 상태에서 `pdfjs-dist`를 기본 확정하고 그 위에 커스텀 레이아웃 엔진을 쌓는 것은 순서가 거꾸로다.
- **대안:** ① 한국어 PDF 골든셋(최소 15~30건: Notion·Word·HWP→PDF·Figma·Canva·원티드·사람인 Export)으로 `pdfjs-dist`(CMap 포함) vs `mupdf` WASM(AGPLv3 라이선스 호환성 검토 병행, 현재 **미확인**) vs 선택적 `pdftotext`의 실제 추출 품질·메모리·지연을 벤치마크한 뒤 확정한다. ② 아울러 `career-ops/web/src/lib/jd-extract.mjs:16-22, 116-443`이 외부 의존 0개(`node:zlib`)로 검증한 **`.docx` 직접 추출**을 1급 대안 입력으로 지원해 Word/Docs 사용자가 손실 큰 PDF를 거치지 않게 한다.

---

#### 2. 다단·표·아이콘·링크 레이아웃 복원: 커스텀 XY-Cut·표 추론은 치명적 과설계

PRO는 `pdfjs-dist`의 원시 좌표 위에 ① 중앙 gutter 기반 2단 XY-Cut, ② X-gap 정렬 기반 표(` | `) 복원, ③ PUA 아이콘 제거 + 들여쓰기 불릿 복원, ④ `getAnnotations()` `rect` 교차 매핑을 직접 구현하자고 제안한다. 이는 **유지보수 비용 대비 오작동 위험이 압도적으로 큰 과설계**다.

1. **"좌측 날짜/회사 — 우측 경력 설명" 행 페어링 레이아웃 파괴 (치명적 사실 오귀속):**
   - 원티드·사람인·노션 2컬럼·개발자 웹 이력서에서 가장 흔한 양식은 좌측 20~30% 폭에 `2023.03 - 현재 / (주)OO`, 우측 70~80% 폭에 해당 경력의 불릿을 배치하는 **행(row) 페어링 구조**다.
   - 반면 진짜 2단 사이드바 이력서는 좌측 25~35%에 프로필/스킬/학력, 우측 65~75%에 경력이 있어 gutter가 "페이지 중앙 부근"에 있지 않다.
   - PRO 방식대로 중앙 부근만 보면 진짜 사이드바 2단을 놓치고, 탐색 폭을 넓혀 좌/우 컬럼 전체를 선형화하면 **행 페어링 이력서의 모든 회사·기간이 앞쪽에 몰리고 경력 불릿이 뒤쪽에 몰려 어느 회사 성과인지 연결이 완전히 파괴**된다. 사실성 하드 게이트(`09-academic-evaluation-evidence.md:143`)를 강조하는 시스템에서 가장 위험한 오류 유형이다.
2. **포트폴리오 PDF의 다이어그램·16:9 슬라이드 텍스트 오염:**
   - `00-brief.md:5`는 **포트폴리오 PDF**를 명시적 입력으로 포함한다. 개발자·AI 포트폴리오 PDF에는 아키텍처 다이어그램(`API Gateway`, `Redis`, `p95 12ms`), 차트 축 라벨, 콜아웃 박스가 빈번하다. `pdfjs-dist`는 다이어그램 노드 텍스트를 일반 본문과 구분하지 못하므로, 좌표 기반 표/컬럼 추론은 **다이어그램 숫자를 본문 문장에 섞거나 정상 포트폴리오 대부분을 읽기 순서 이상으로 탈락**시킨다.
3. **PDF 좌표·링크 Annotation의 실전 함정:**
   - 페이지 `Rotate`(90/180/270), `CropBox != MediaBox`, 줄바꿈에 걸쳐 있는 다중 줄 링크의 `QuadPoints`를 처리하지 않고 `Link`의 단일 `rect`와 `TextItem` `transform`만 교차 매핑하면 엉뚱한 줄의 텍스트에 URL이 붙거나 매핑이 실패한다.
- **대안:** Node에서 범용 PDF 레이아웃 재구성기를 재발명하지 않는다. 추출기는 **① 단순 1단 텍스트 추출 + ② 페이지별 링크 URL 목록(`QuadPoints`/viewport 변환 적용, 매칭 불확실 시 페이지 하단 `[추출 링크 목록]`으로 안전 부착)**까지만 담당한다. 다단/좌우 페어링/복합 슬라이드 구조가 감지되면 억지 XY-Cut으로 경력을 섞지 말고 **복합 레이아웃 감지 상태(`LAYOUT_AMBIGUOUS`)로 중단하여 원본 Markdown/DOCX 제출 또는 페이지별 텍스트 확인을 요청**하는 편이 훨씬 단순하고 안전하다.

---

#### 3. 스캔본/이미지 PDF와 OCR 포함 여부: 원칙은 동의하나 문서 유형별 현실 누락

PRO의 **"OCR 기본 비활성"** 원칙 자체는 타당하다(수치·기간 오인식 리스크, `career-ops/intake.mjs:73-75`, 로컬 `tesseract` 미설치). 다만 PRO의 폴백 시나리오("Markdown 변환본을 달라")에는 두 가지 현실적 구멍이 있다.

1. **채용공고(JD) PDF의 비대칭성:** 국내 채용 플랫폼(사람인·잡코리아·대기업 공고 등)은 JD 본문 전체가 통이미지(`<img>`)로 구성된 경우가 흔하다. 구직자는 자기 이력서의 원본 문서/Markdown은 갖고 있지만 **타사 JD의 원본 Markdown은 갖고 있지 않다.** "Markdown 변환본을 달라"는 안내는 JD에서 실행 불가능하다.
2. **포트폴리오 PDF의 시각 증거(차트·아키텍처):** 개발자/AI 포트폴리오의 핵심 수치와 설계 근거는 벤치마크 그래프 캡처나 아키텍처 다이어그램 이미지 안에 들어 있는 경우가 많다. 텍스트 레이어 유무만 검사하면 텍스트는 추출되되 이미지 안 핵심 증거가 통째로 빠진 채 "정상 통과"하여 불공정한 저평가를 초래한다.
- **대안:** OCR 기본 비활성 원칙은 유지하되, ① 실패·경고 안내를 문서 유형별로 분기(`resume/portfolio`: 원본 Markdown/DOCX/Notion Export 요청 + 이미지 차트/다이어그램의 핵심 수치 텍스트 보충 안내 / `jd`: 공고 텍스트 복붙 또는 URL 제공 안내)하고, ② 이미지 객체 비중이 높은 포트폴리오 페이지는 `HAS_VISUAL_EVIDENCE` 플래그를 달아 평가 리포트에 "시각 자료 미열람" 상태를 명시한다(침묵 누락 방지).

---

#### 4. 추출 품질 게이트의 지표와 임계값: 근거 부족(`추정` 4/5)과 한국어 오탐·미탐

PRO 표의 5개 지표 중 코드 근거가 있는 것은 사실상 1번(`> 30p`, 암호화/파손)과 2번 일부(전체 0자)뿐이며 나머지 핵심 임계값은 모두 `추정`이다. 더 큰 문제는 **측정 지표 설계 자체에 구조적 오탐·미탐**이 있다는 점이다.

| PRO 지표 | 발견된 구조적 허점 (오탐 / 미탐) | 근거 및 반례 |
|---|---|---|
| **1. 파일/규모 상한** (`> 30p`) | **파일 바이트 상한·문자 수 상한·최소 문자수 누락.** 고해상도 이미지 10페이지(150MB) 포트폴리오가 통과해 256MB 자식 힙 OOM 유발. 반대로 슬라이드형 포트폴리오는 30p 초과가 흔함. | `career-ops/web/src/lib/cv/upload.mjs:2-3` (`MAX_CV_UPLOAD_BYTES = 10MB`, `MAX_CV_SOURCE_CHARS = 60_000`), `jd-source.mjs:34, 45` (`MAX_JD_CHARS = 200_000`, `MIN_JD_CHARS = 200`) |
| **2. 스캔본 판정** (페이지당 유효 문자 **중앙값** `< 50자`) | **치명적 미탐(침묵 누락):** 10페이지 포트폴리오 중 4페이지가 아웃라인/이미지(0자)이고 6페이지가 텍스트(200자)면 중앙값 200자로 **통과**해 프로젝트 절반이 조용히 누락됨. 반대로 표지·간지가 많은 슬라이드 포트폴리오는 오차단. | 중앙값의 통계적 특성(하위 49%가 0자여도 감지 불가) |
| **3. 깨진 글자 비율** (`U+FFFD` + 제어문자 + 고립자모 + PUA > 2%) | **① 치명적 미탐:** Identity-H `/ToUnicode` 손상 한국어 PDF는 `U+FFFD` 없이 깨진 ASCII/라틴 확장/엉뚱한 기호로 나와 0%로 통과. 강희부수(`U+2F00–U+2FDF`)도 누락.<br>**② 내부 모순:** 쟁점 2에서 PUA 아이콘을 제거한다면서 쟁점 4에서는 PUA를 깨진 글자로 집계. | `career-ops/tests/cv-cjk-pdf-font.test.mjs:1-4` (강희부수 치환 실증) |
| **4. 글리프 분절 / 공백 유실** (1글자 4연속 줄 > 10% 또는 40자+ **한글** 덩어리 > 10%) | **① 오탐:** 한국어 이력서의 의도적 자간 섹션 제목(`경 력 사 항`, `기 술 스 택`, `학 력 사 항`)이 1페이지(30~40줄)에서 쉽게 10% 초과.<br>**② 미탐:** CSS `gap` 유실로 붙는 기술스택(`ReactTypeScriptNext.jsGraphQL...`)은 영문이라 "한글 덩어리" 조건을 우회. | `docs/research/02-resume.md:279` (CSS `gap` 태그 결합) |
| **5. 읽기 순서 이상** (비표 줄 대형 X-gap > 30% 등) | **오탐 + 순환 논리:** 일반 1단 이력서의 모든 경력/학력/프로젝트 헤더(`백엔드 엔지니어 (주)OO        2022.03-2024.08`)는 좌·우 정렬로 페이지 폭 > 25% X-gap을 가짐. 표 판별 휴리스틱이 틀리면 게이트도 동반 실패. | 표준 1단 이력서 헤더 구조 (`career-ops` 기본 템플릿 포함) |

- **대안 게이트 설계:**
  1. **문서 유형별 물리 상한 분리:** 바이트 상한(`10MB`, 포트폴리오는 별도 상한 `추정 30MB`), 페이지 상한(`resume/jd 30p`, `portfolio 50p` `추정`), 최소/최대 문자수(`upload.mjs`·`jd-source.mjs` 준용)를 파싱 전/중에 강제.
  2. **페이지 단위 커버리지 검사(중앙값 폐기):** 전체 중앙값이 아니라 **페이지별 저텍스트(`< 30자` `추정` + 이미지/벡터 존재) 페이지 목록**을 산출해, 전체 페이지가 비면 `FAIL_NEEDS_MARKDOWN`, 일부 페이지(표지 제외)가 비면 `WARN_PARTIAL_EXTRACTION(누락 페이지 번호 명시)`로 침묵 누락을 차단.
  3. **한국어 깨짐 다층 탐지:** `U+FFFD`/제어문자/고립 자모 외에 **강희부수(`U+2F00–U+2FDF`)** 검사와 **언어 분포 이상 탐지**(한국어 모드에서 완성형 한글 `가-힣` 비율이 극단적으로 낮고 비-ASCII 라틴 확장/기호 난수가 급증하는 ToUnicode 깨짐 패턴 탐지)를 추가.
  4. **본문 기준 분절 검사:** 짧은 단독 제목 줄(헤딩 후보)은 자간 분절 집계에서 제외하고, 영문·한글 공통으로 35자+ 무공백 토큰(URL 제외)을 공백 유실 후보로 집계(`추정`, 골든셋 캘리브레이션 전제).

---

#### 5. Kiwi WASM 도입 비용과 PDF 파이프라인 결합: 수명주기·아키텍처·한국어 줄바꿈 결함

`00-brief.md:6`에 따라 **Kiwi 도입 자체는 확정 전제로 수용**한다. 반박 대상은 PRO가 설계한 **① 단명 자식 프로세스 수명주기**, **② PDF 파이프라인과의 강결합**, **③ 한국어 PDF 특유의 줄바꿈 노이즈 누락**이다.

1. **매 건 단명 자식 프로세스(spawn → 1GB 할당 → 즉시 종료)의 Cold-Start 위험:**
   - `obsidian-mcp-server/docs/search-quality-evaluation.md:477-478` 실측에 따르면 `kiwi-nlp` 0.24.1 WASM은 해제된 모델 **104MB**를 읽고 양자화 미지원으로 프로세스 RSS가 **46MB → 1,052MB**까지 뛴다.
   - PRO 스스로 **"초기 모델 로드 단독 시간은 미확인"**이라면서도, PDF 1건마다 자식 프로세스를 새로 띄워 종료하자고 주장한다. 그러나 실제 사용자 세션은 `이력서 PDF + 포트폴리오 PDF + JD PDF` 3건을 연속 분석하거나 수정 후 반복 재평가한다. 매번 104MB 모델 로드와 1GB WASM 메모리 초기화를 반복하면 NN/g의 사고 흐름 단절 한계(**1.0초**, `docs/research/08-web-portfolio-ux-criteria.md:94`)를 매 호출마다 넘길 위험이 크다.
   - **더 나은 대안:** 상시 데몬과 매 건 단명 프로세스의 이분법을 벗어나, **`career-ops/lib/pdf-server.mjs`(`02-resume.md:145`)의 유휴 자동 종료 패턴**처럼 **세션/배치 단위 온디맨드 워커(예: idle 2~5분 후 자동 종료, 단일 호출 시 즉시 종료 옵션)**로 설계해야 메모리 장기 점유 없이 연속 호출 cold-start를 1회로 상각할 수 있다. (단, 실제 모델 cold-load 시간은 구현 전 로컬 벤치마크로 실측해야 한다.)
2. **PDF 파이프라인에 섹션 분할·Kiwi claim 추출을 강결합한 구조적 결함:**
   - PRO는 PDF 파이프라인 안에 `⑤ 섹션/불릿 분할 → ⑥ 구조 파서 + Kiwi claim 추출`을 포함시켰다. 그러나 `resume-ops`는 Markdown 원본도 입력으로 받는다(`00-brief.md:4`).
   - PDF 전처리기는 **"PDF → 정규화된 Canonical Markdown/블록 IR + 품질 리포트 + Provenance"**까지만 책임지고, **섹션/불릿 분할과 Kiwi 형태소 분석(claim 추출)은 모든 입력 포맷(`.md`, `.docx`, `.pdf`)이 합류하는 공통 분석 엔진**으로 분리해야 한다. 그렇지 않으면 `docs/career-ops-analysis.md:61-62`가 경고한 포맷별 스키마·로직 분열이 즉시 발생한다.
3. **한국어 PDF의 "하이픈 없는 단어 중간 줄바꿈" 누락:**
   - PRO는 영문 하이픈 줄바꿈(`micro-\nservices` → `microservices`)만 언급했다. 하지만 **한글은 줄바꿈 시 하이픈을 쓰지 않는다!** 좁은 표 셀이나 2단 컬럼에서 `데이터베이\n스`, `최적화했습니\n다`, `Kafka기반`처럼 잘려 나온 텍스트를 단순 공백으로 합치면 `"데이터베이 스"`가 되어 Kiwi 형태소 분석이 붕괴한다(`search-quality-evaluation.md:481`의 개발 용어 오분절에 PDF 분절 오류까지 겹침).
   - 반면 한글 어절 경계의 정상 줄바꿈(`성능을\n개선`)을 무조건 붙여 쓰면 `"성능을개선"`이 되므로 단순 결합도 위험하다. 따라서 **우측 마진 근접(줄 채움률 ≥ 85% `추정`) + 문장 종결 부호 부재 + 다음 줄 첫 음절의 품사/조사 연결성을 Kiwi로 역검증하는 보수적 병합(불확실 시 원문 유지)**이 필요하며, 이 역시 한국어 PDF 평가셋으로 실측 검증해야 한다.

---

#### 6. 원문 오프셋(Provenance) 보존: 문자 단위 Source Map은 과설계

PRO는 `rawLines[]` + 정규화 연산별 `[normStart, normEnd) → (page, lineStart..lineEnd, charStart..charEnd)`의 **2계층 문자 단위 Source Map**을 제안했다.

1. **PDF에는 '줄 번호'가 없다:** `career-ops/verify-cv-facts.mjs:4189`가 줄 번호를 쓰는 대상은 텍스트 에디터에서 14번째 줄을 열어볼 수 있는 `.md`/`.tex` 파일이다. PDF 뷰어에는 줄 번호가 없으며, PDF의 `lineNo`·`charRange`는 추출기의 Y-좌표 병합 허용오차(예: `±2pt`)가 조금만 바뀌어도 전부 틀어지는 취약한 파생 인덱스다.
2. **구현 복잡도 폭증 vs 효용 부재:** NFC, 리가처, 강희부수 치환, 소프트 줄바꿈 병합, 공백 정리, PUA 제거마다 문자 오프셋 매핑 테이블을 유지하려면 모든 문자열 정규화를 커스텀 diff/매핑 엔진으로 짜야 한다.
3. **Cross-page 불릿 누락:** PRO의 스키마(`{ page, lineRange, charRange, bbox }`)는 단일 `page`만 가정하여 **1페이지 하단에서 2페이지 상단으로 넘어가는 경력 불릿**을 표현하지 못한다.
- **대안 (블록 단위 Provenance):** 정규화를 문서 전체 문자열이 아니라 **논리 블록(문단·불릿·표 행) 내부**에서 수행하고, 각 블록에 **`{ fileHash, pages: [startPage, endPage], blockId, bboxes: [{ page, rect }], rawQuote }`**만 고정한다. 모든 claim은 소속 `blockId`를 참조하고, 사용자에게는 `"p.2 'API 응답 지연을 42% 단축...'"` (`pages + rawQuote`)으로 제시한다. 구현은 1/10로 단순해지면서 페이지 걸침까지 정확히 다루고, 추출기 내부 정규화 변경에도 깨지지 않는다.

---

#### 7. 개인정보(PII) 처리: `privacy-guard.mjs` 인용 오류와 한국어 자동 마스킹의 한계

PRO는 `career-ops/lib/privacy-guard.mjs`와 `pii-interceptor.mjs`를 근거로 "정규화 직후 본문+Annotation에서 전화·이메일·주민번호·주소·생년월일·**이름(`[CANDIDATE]`)**을 로컬 Zero-LLM으로 자동 마스킹하고 GitHub URL은 기본 보존"하자고 제안했다. 실제 코드를 검증한 결과 **3가지 치명적 모순**이 드러났다.

1. **`privacy-guard.mjs`의 실제 동작과 정면 충돌:**
   - `career-ops/lib/privacy-guard.mjs:135, 181`은 **`MIN_TEXT_LEN = 5`**다. 한국어 이름(`김철수`, `박지민`, `이수` — 2~4자)은 이 규칙으로는 **아예 가드되지 않는다.**
   - `career-ops/lib/privacy-guard.mjs:272`와 `career-ops/docs/PRIVACY.md:77-79`는 **`auto_detect`를 기본 OFF**로 두었다. 이유는 **채용공고(JD)에 포함된 리크루터 이메일·전화번호가 자동 탐지에 걸려 JD 평가가 차단/훼손되는 것을 막기 위해서**다. PRO는 `resume/portfolio`와 `jd`를 구분하지 않고 모든 PDF에 자동 마스킹을 적용해 이 문제를 그대로 밟았다.
   - `career-ops/lib/pii-interceptor.mjs:20-24, 65-67`은 **`REDACT` 모드가 프롬프트 의미를 조용히 왜곡할 수 있어 기본값이 아니며(`BLOCK` 기본), 패턴 탐지 PII는 자동 치환하지 않는다**고 명시한다.
2. **한국어 이름·주소의 로컬 Zero-LLM 자동 마스킹 불가:**
   - 전화번호·이메일·주민등록번호는 정규식 정밀도가 높지만, **한국어 이름과 상세 주소를 설정 없이 Zero-LLM으로 자동 치환하면 대규모 오탐**이 난다. PDF 첫 줄이 포트폴리오 제목이나 직무명일 수 있고, Kiwi 고유명사(`NNP`)로 이름을 잡으면 **회사명·서비스명·기술명·협업자**가 `[CANDIDATE]`로 망가진다. 주소 정규식을 JD에 돌리면 **근무지 정보**가 지워진다.
3. **블라인드 평가와 GitHub URL 원문 보존의 자기모순:**
   - PRO는 Wilson & Caliskan(2024)을 인용해 이름 편향 차단(`[CANDIDATE]`)이 필수라고 해놓고, 바로 아래에서 GitHub/블로그 URL은 기본 보존하자고 했다. 그러나 `github.com/chulsoo-kim/rag-ops`나 `minji-park.dev`에는 실명·성별 추정 핸들이 그대로 노출된다. 실제로 `career-ops/lib/privacy-guard.mjs:204-232`는 `github.com`의 마지막 경로 세그먼트를 개인 식별 핸들로 분류한다.
- **대안 (문서 유형 분리 + 계층적 PII 처리):**
  1. **전 문서 공통 (추출 경계):** PDF 메타데이터(`/Author`, `/Creator`, `/Subject`, XMP)와 비링크 검토 주석(Text/FreeText Annotation)은 추출 시 일괄 폐기한다. (텍스트만 추출하므로 PDF 임베디드 증명사진은 LLM에 전송되지 않음을 명시.)
  2. **문서 유형별 분기:**
     - **`jd` 입력:** 공용 공고 정보이므로 본문 연락처·근무지 주소를 마스킹하지 않는다.
     - **`resume` / `portfolio` 입력:** ① 고정밀 패턴(주민번호·한국 전화번호·이메일·`mailto:`/`tel:` 링크)은 로컬 결정론적 마스킹. ② **한국어 이름(2~4자 허용, 단 헤더/단독 어절 경계 매칭으로 오탐 방지)과 상세 주소는 추측 NER 대신 사용자 프로필 선언값 또는 최초 추출 확인 시 1회 승인 목록**으로 마스킹한다. ③ 작업 샘플 URL은 로컬 검증기(링크 유효성/작업 샘플 확인)에는 원 URL을 유지하되, **외부 LLM 블라인드 평가 뷰에서는 `https://github.com/[USER]/<repo>` 형태로 핸들만 마스킹**해 편향 차단 논리의 일관성을 지킨다.

---

### CON 대안 아키텍처 제안

THESIS의 목적(한국어 1급 지원, 침묵 통과 금지, OCR 기본 비활성, 근거 기반 사실 검증)은 공유하되, **책임 분리·과설계 제거·실측 우선** 원칙에 따라 파이프라인을 다음과 같이 재설계할 것을 제안한다.

> **① 입력 어댑터 계층 (PDF 전용 책임 한정):**
> - PDF는 `자식 프로세스 격리(바이트·페이지·힙·타임아웃 상한, 메타데이터·비링크 주석 폐기) → 1단 텍스트 + 링크 Annotation(QuadPoints/viewport 변환) 경량 추출 → 한국어 정규화(NFC, 리가처, 강희부수, 보수적 소프트 줄바꿈 복원) → 문서 유형별(resume/portfolio/jd) 추출 품질 게이트(페이지별 누락 감지·ToUnicode 깨짐 탐지·복합 다단 감지; OCR 기본 비활성, 실패 시 문서 유형별 대안 입력 안내 및 .docx 순수 Node 직접 추출 지원)`를 거쳐 **표준 중간 표현(Canonical Markdown/블록 IR + 블록 단위 Provenance `{ fileHash, pages, blockId, bboxes, rawQuote }`)**만 출력한다.
> - 추출기(`pdfjs-dist` vs `mupdf` WASM vs 선택적 `pdftotext`)와 품질 게이트 임계값은 실제 한국어 이력서·포트폴리오·JD PDF 골든셋 실측 비교 후 확정한다.
>
> **② 공통 분석 계층 (`.md` / `.docx` / `.pdf` 통합):**
> - 포맷과 무관하게 표준 IR을 입력받아 `문서 유형별 PII 블라인드 뷰 생성(고정밀 패턴 + 사용자 확인 이름·URL 핸들 마스킹) → 섹션/불릿 분할 → 구조/정규식 파서 + Kiwi WASM(유휴 TTL 온디맨드 워커 + IT 사용자 사전)으로 조사 제거·동사/수량사 정규화 및 claim 추출`을 수행한다.

STATUS: HOLD

---

## Round 2 — PRO

### 입장 요약

CON이 Round 1에서 제시한 코드베이스 근거(`career-ops/tests/cv-cjk-pdf-font.test.mjs:1-4`, `web/src/lib/cv/upload.mjs:2-3`, `jd-source.mjs:34, 45`, `lib/privacy-guard.mjs:135, 181, 204-232, 272`, `docs/PRIVACY.md:77-79`, `docs/research/08-web-portfolio-ux-criteria.md:94`)를 직접 재열람해 확인했다.

CON은 원래 THESIS의 핵심 원칙(**OCR 기본 비활성, 추출 품질 게이트 기반 침묵 통과 차단, 한글 정규화, Kiwi 활용, 원문 provenance 보존**)은 유지하면서도, PRO Round 1의 **① 포맷별 파이프라인 강결합, ② 커스텀 XY-Cut·문자 단위 Source Map 과설계, ③ 한국어 PDF 게이트 오탐·미탐, ④ `pdf-text.mjs` 및 `privacy-guard.mjs` 코드 인용 괴리**를 정확히 반박했다.

따라서 반대를 위한 반대를 하지 않고 **CON의 2계층 분리 아키텍처와 대안 설계에 설득되었음을 인정한다.** 아래에 항목별 재검증 결과와, 합의안 구현 시 충돌을 막기 위한 **2가지 실무 경계 조건(메모리 격리 및 초기 기준선 어댑터)**만 보완해 최종 수정 THESIS를 정리한다.

---

### CON 반박 항목별 재검증 및 수용

#### 1. 관심사 분리 및 Kiwi 수명주기·한글 줄바꿈 (쟁점 5, 아키텍처 전반) — **전면 수용 + 메모리 경계 보완**

- **파이프라인 분리 수용:** PDF 파이프라인에 `섹션/불릿 분할 → Kiwi claim 추출`을 묶으면 `.md`/`.docx` 입력과 로직이 분열된다는 지적(`docs/career-ops-analysis.md:61-62`)이 타당하다. PDF 어댑터는 **Canonical Block IR + 품질 리포트 + 블록 Provenance 산출**에서 책임을 종료하고, 이후 분석을 공통 계층으로 통합한다.
- **Kiwi 워커 수명주기 수용:** `kiwi-nlp` 0.24.1 WASM(모델 해제 104MB, RSS 46MB → 1,052MB, `obsidian-mcp-server/docs/search-quality-evaluation.md:477-478`)을 매 파일마다 spawn-and-kill 하면 `이력서 + 포트폴리오 + JD` 연속 세션에서 미확인 cold-start 지연이 반복된다. `career-ops/lib/pdf-server.mjs`(`02-resume.md:145`) 패턴의 **유휴 TTL 온디맨드 워커(예: idle 2~5분 자동 종료, 단건 즉시 종료 옵션)**로 교체한다.
- **구현 경계 보완 (256MB 추출 프로세스 ↔ 1GB Kiwi 워커 분리):** CON이 짚은 한국어 PDF의 **하이픈 없는 단어 중간 줄바꿈**(`데이터베이\n스`, `최적화했습니\n다`)과 Kiwi 역검증 기반 보수적 병합은 반드시 필요하다. 다만 이 역검증을 **계층 1(PDF 추출 자식 프로세스, 힙 상한 256MB) 안에서 수행하면 1GB RSS의 Kiwi WASM을 끌어와 OOM이 발생**한다. 따라서 계층 1은 줄 메타데이터(`nearRightMargin`, `endsWithTerminalPunct`)만 블록 IR에 보존하고, Kiwi 역검증 기반 보수적 줄바꿈 복원은 **계층 2(공통 분석 계층, `sourceFormat === "pdf"` 조건)**에서 실행하도록 메모리 경계를 분리한다.

#### 2. 추출 도구 선택과 한국어 PDF 품질 (쟁점 1) — **인용 오류 인정 및 수용 + 기준선 인터페이스 보완**

- **실코드 확인 및 수용:** `career-ops/web/src/lib/pdf-text.mjs:49`에 `cMapUrl`, `standardFontDataUrl`, `isEvalSupported: false`가 실제 설정돼 있지 않음과, `career-ops/tests/cv-cjk-pdf-font.test.mjs:1-4`의 Headless Chromium 강희부수(`U+2F2D`, `U+2F65`) 치환 실증을 확인했다. 또한 `jd-extract.mjs:16-22`의 순수 Node(`node:zlib`) `.docx` 직접 추출을 1급 대안 입력으로 지원하는 제안이 실용적이다.
- **구현 경계 보완 (v0 기준선):** `rag-study-guide.md:294, 430` 원칙에 따라 최종 추출기 확정은 한국어 PDF 골든셋(15~30건) 벤치마크 이후로 미루되, 벤치마크 구동과 초기 개발을 위해 `PdfExtractor` 인터페이스 뒤의 **v0 기준선 어댑터**로 `pdfjs-dist`(+ `cMapUrl`, `cMapPacked: true`, `isEvalSupported: false`, `stopAtErrors: true`)를 구현해 `mupdf` WASM(AGPLv3 라이선스 호환성 검토 병행, 현재 **미확인**) 및 선택적 `pdftotext`와 동일 평가셋에서 비교·확정한다.

#### 3. 레이아웃 복원 (쟁점 2) — **커스텀 XY-Cut 철회 및 수용 + 1단 우측정렬 예외 명시**

- **핵심 반례 수용:** 한국어 이력서의 대표 양식인 **"좌측 날짜/회사 — 우측 경력 불릿" 행 페어링 구조**에 컬럼 선형화(XY-Cut)를 적용하면 회사·기간과 불릿이 분리되어 치명적 사실 오귀속이 발생한다는 반박이 결정적이다. 포트폴리오 16:9 슬라이드·다이어그램 혼입과 `Rotate`/`CropBox`/`QuadPoints` 복잡도 역시 v1 과설계임을 인정하고 커스텀 XY-Cut·표 추론기를 철회한다.
- **세부 보완:** CON이 쟁점 4에서 스스로 짚었듯 표준 1단 이력서의 우측 정렬 날짜 헤더(`백엔드 엔지니어 (주)OO   2022.03-2024.08`)는 `LAYOUT_AMBIGUOUS`로 오차단되면 안 된다. v1에서는 **독립 흐름 다단/복합 슬라이드**는 `LAYOUT_AMBIGUOUS`로 차단하되, 단순 1단 우측 정렬 헤더는 정상 통과시키고, 링크는 viewport/`QuadPoints` 변환 후 매칭 불확실 시 페이지 하단 `[추출 링크 목록]`으로 안전 부착하는 CON 안을 채택한다.

#### 4. 스캔본/이미지 PDF와 OCR (쟁점 3) — **전면 수용**

- OCR 기본 비활성 합의 위에서, **문서 유형별 폴백 분기**(`resume`/`portfolio` → 원본 Markdown/DOCX/Notion Export 및 시각 자료 수치 텍스트 보충 안내, `jd` → 공고 텍스트 복붙/URL 안내)와 포트폴리오 이미지 페이지의 **`HAS_VISUAL_EVIDENCE` 플래그**(평가 리포트에 "시각 자료 미열람" 명시)를 전면 채택한다.

#### 5. 추출 품질 게이트 (쟁점 4) — **전면 수용**

- `career-ops/web/src/lib/cv/upload.mjs:2-3`(`MAX_CV_UPLOAD_BYTES = 10MB`, `MAX_CV_SOURCE_CHARS = 60_000`)과 `jd-source.mjs:34, 45`(`MAX_JD_CHARS = 200_000`, `MIN_JD_CHARS = 200`)를 직접 확인했다.
- PRO Round 1 게이트의 5가지 구조적 허점(바이트·문자 상한 누락, 중앙값 `< 50자`의 하위 49% 페이지 침묵 누락, PUA 제거/집계 내부 모순, 강희부수·Identity-H ToUnicode ASCII 난수 미탐, 의도적 자간 제목 `경 력 사 항` 오탐 및 영문 CSS `gap` 미탐, 1단 우측정렬 날짜 X-gap 오탐)을 모두 인정하고 CON의 대안 게이트로 전면 교체한다:
  1. 문서 유형별 바이트·페이지·최소/최대 문자 상한 강제
  2. 페이지별 저텍스트 커버리지 검사(전체 공백 시 `FAIL_NEEDS_MARKDOWN`, 일부 페이지 누락 시 `WARN_PARTIAL_EXTRACTION` + 누락 페이지 번호 명시)
  3. `U+FFFD`/제어문자/고립 자모 + **강희부수(`U+2F00–U+2FDF`)** + **한국어 모드 언어 분포 이상(ToUnicode 깨짐)** 다층 탐지
  4. 짧은 헤딩 줄을 제외한 본문 기준 글리프 분절 검사 + URL 제외 영/한 공통 장문 무공백 토큰 검사 (`추정` 임계값은 골든셋 30건+ 실측으로 캘리브레이션)

#### 6. 원문 오프셋(Provenance) 보존 (쟁점 6) — **전면 수용**

- PDF에 존재하지 않는 줄 번호와 추출기 허용오차에 취약한 문자 단위 Source Map 대신, 정규화를 논리 블록 내부로 한정하고 **`{ fileHash, pages: [startPage, endPage], blockId, bboxes: [{ page, rect }], rawQuote }`**로 고정하는 CON의 **블록 단위 Provenance**가 cross-page 불릿 지원과 구현 단순성 모두에서 명백히 우월하므로 전면 수용한다.

#### 7. 개인정보(PII) 처리 (쟁점 7) — **인용 오류 인정 및 전면 수용**

- `career-ops/lib/privacy-guard.mjs:135, 181`(`MIN_TEXT_LEN = 5`), `:272` 및 `docs/PRIVACY.md:77-79`(`DEFAULT_AUTO_DETECT` 기본 OFF — JD 오차단 방지), `:204-232`(`PROFILE_HOSTS` — `github.com` 핸들 식별)를 직접 확인했다.
- 한국어 2~4자 이름 누락, JD 연락처·근무지 오마스킹, 그리고 블라인드 평가(`09-academic-evaluation-evidence.md:62-70`)와 GitHub 원문 핸들 노출 간의 자기모순을 인정하고 CON의 계층적 PII 정책(메타데이터·비링크 주석 일괄 폐기, `jd` 본문 비마스킹, `resume`/`portfolio` 고정밀 패턴 자동 마스킹 + 사용자 선언/승인 이름[2~4자 허용]·주소 마스킹, 로컬 검증은 원 URL 유지 + 외부 LLM 블라인드 뷰에서는 `https://github.com/[USER]/<repo>`로 핸들 마스킹)을 전면 수용한다.

---

### 최종 합의 THESIS (CON 대안 기반 수정안)

> **① 입력 어댑터 계층 (PDF 전용 책임 한정 + `.docx` 순수 Node 1급 대안 지원):**
> - PDF는 `자식 프로세스 격리(문서 유형별 바이트·페이지·문자·힙·타임아웃 상한, 메타데이터·비링크 주석 폐기) → 1단 텍스트 + 링크 Annotation(viewport/QuadPoints 변환, 불확실 시 페이지 하단 목록 부착) 경량 추출 → 1차 한국어 정규화(NFC, 리가처, 강희부수 매핑, 우측 마진 줄바꿈 메타데이터 보존) → 문서 유형별 추출 품질 게이트(페이지별 커버리지·HAS_VISUAL_EVIDENCE·강희부수/ToUnicode 언어분포 깨짐·복합 다단 LAYOUT_AMBIGUOUS 감지; OCR 기본 비활성, 실패 시 문서 유형별 대안 입력 안내)`를 거쳐 **표준 중간 표현(Canonical Block IR + 품질 리포트 + 블록 Provenance `{ fileHash, pages, blockId, bboxes, rawQuote }`)**만 출력한다.
> - 최종 PDF 추출기(`pdfjs-dist` v0 기준선 vs `mupdf` WASM[라이선스 확인 포함] vs 선택적 `pdftotext`)와 `추정` 게이트 임계값은 실제 한국어 이력서·포트폴리오·JD PDF 골든셋 실측 비교 후 확정한다.
>
> **② 공통 분석 계층 (`.md` / `.docx` / `.pdf` 통합):**
> - 포맷 통합 IR을 입력받아 `문서 유형별 PII 블라인드 뷰 생성(jd 비마스킹; resume/portfolio 고정밀 패턴 + 사용자 선언/확인 이름[2~4자 포함]·주소 + 외부 LLM 뷰 프로필 URL 핸들 마스킹) → 섹션/불릿 분할 → 구조/정규식 파서 + Kiwi WASM(유휴 TTL 온디맨드 워커 + IT 사용자 사전; PDF 입력의 하이픈 없는 한글 단어 중간 줄바꿈 보수적 역검증 병합 포함)으로 조사 제거·동사/수량사 정규화 및 claim 추출`을 수행한다.

STATUS: CONVINCED(PDF 어댑터와 공통 분석 계층 분리, 한국어 PDF 골든셋 실측 전 추출기 사전 확정 보류 및 .docx 직접 지원, 행 페어링 파괴 위험에 따른 커스텀 XY-Cut 철회, 문서 유형별 폴백 분기 및 HAS_VISUAL_EVIDENCE, 페이지별 커버리지·강희부수·ToUnicode 언어분포 기반 게이트 개선, Kiwi 유휴 TTL 온디맨드 워커 및 하이픈 없는 한글 줄바꿈 처리, cross-page 지원 블록 단위 Provenance, privacy-guard 실코드 근거에 맞춘 문서 유형별 계층적 PII 정책)
