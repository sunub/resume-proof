# 웹 포트폴리오 UX·성능·채용 평가 기준 리서치

> **목적**: 한국어 개발자·AI 엔지니어 대상 `resume skill` 및 `portfolio skill`(Markdown 출력 및 웹 포트폴리오 검증)의 객관적 평가 루브릭 설계를 위한 1차 문헌·공식 표준·학술 연구 정리.
> **출처 신뢰도 표기**: `[primary]` 공식 표준·기업 공식 기술/채용 문서·원저 가이드 / `[study]` 동료심사 논문·정량 실증 연구 / `[opinion]` 업계 실무자 블로그·비동료심사 가이드·일반 관행 / `[미검증]` 원문 미공개 또는 1차 문헌에서 정확 수치를 직접 확인하지 못한 항목.

---

## 1. 웹 성능 및 자동 계측 기준 (Google Core Web Vitals & Lighthouse)

포트폴리오 웹 페이지는 채용 담당자나 현업 리드가 링크를 클릭한 직후 몇 초 안에 첫인상을 결정하는 접점이다. Google이 공개한 필드(실사용자) 및 랩(실험실) 계측 표준은 포트폴리오 웹사이트의 기술적 완성도를 자동화하여 채점하는 가장 객관적인 기준선이다.

### 1.1 Google Core Web Vitals (실사용자 필드 기준) `[primary]`

Google은 Chrome User Experience Report(CrUX) 실사용자 데이터를 기반으로 **로딩(LCP), 반응성(INP), 시각적 안정성(CLS)** 3대 지표를 Core Web Vitals로 정의한다. INP(Interaction to Next Paint)는 2024년 3월 기존 FID(First Input Delay)를 공식 대체했다.

* **75th Percentile 판정 규칙**: 전체 페이지 방문의 **75백분위수(75th percentile)**가 Good 임계값을 충족해야 해당 페이지가 "Good"으로 판정되며, 모바일과 데스크톱은 분리 평가된다.

| 지표 (Metric) | 측정 대상 | Good (양호) | Needs Improvement (개선 필요) | Poor (미흡) |
| :--- | :--- | :--- | :--- | :--- |
| **LCP** (Largest Contentful Paint) | 최대 콘텐츠 요소 렌더링 속도 | $\le 2.5\text{ s}$ | $2.5\text{ s} < \text{LCP} \le 4.0\text{ s}$ | $> 4.0\text{ s}$ |
| **INP** (Interaction to Next Paint) | 사용자 입력 후 다음 페인트까지 지연 | $\le 200\text{ ms}$ | $200\text{ ms} < \text{INP} \le 500\text{ ms}$ | $> 500\text{ ms}$ |
| **CLS** (Cumulative Layout Shift) | 예기치 않은 레이아웃 이동 누적 점수 | $\le 0.1$ | $0.1 < \text{CLS} \le 0.25$ | $> 0.25$ |

* **출처**: Google, *Web Vitals* (web.dev, 2024 업데이트), `https://web.dev/articles/vitals` `[primary]`

### 1.2 Google Lighthouse 성능 점수 산정 (v10–v12 랩 기준) `[primary]`

개인 포트폴리오 사이트는 트래픽이 적어 CrUX 필드 데이터가 없을 가능성이 높다. 따라서 CI나 스킬 검증 파이프라인에서는 **Lighthouse 랩(Lab) 계측**이 핵심 수단이 된다. Lighthouse v10, v11, v12의 성능(Performance) 점수 가중치는 동일하며, 개별 지표는 선형 평균이 아니라 **HTTP Archive 데이터 기반 로그정규 분포(log-normal distribution) 곡선**으로 0–100점 변환 후 가중 합산된다.

| 지표 (Lab Metric) | 가중치 (v10–v12) | 모바일 Good (Green) | 모바일 Needs Improvement (Orange) | 모바일 Poor (Red) |
| :--- | :---: | :--- | :--- | :--- |
| **TBT** (Total Blocking Time, 50ms 초과 롱태스크 합) | **30%** | $0\text{–}200\text{ ms}$ | $200\text{–}600\text{ ms}$ | $> 600\text{ ms}$ |
| **LCP** (Largest Contentful Paint) | **25%** | $\le 2.5\text{ s}$ | $2.5\text{–}4.0\text{ s}$ | $> 4.0\text{ s}$ |
| **CLS** (Cumulative Layout Shift) | **25%** | $\le 0.1$ | $0.1\text{–}0.25$ | $> 0.25$ |
| **FCP** (First Contentful Paint) | **10%** | $0\text{–}1.8\text{ s}$ | $1.8\text{–}3.0\text{ s}$ | $> 3.0\text{ s}$ |
| **SI** (Speed Index) | **10%** | $0\text{–}3.4\text{ s}$ | $3.4\text{–}5.8\text{ s}$ | $> 5.8\text{ s}$ |

* **종합 점수 구간**: **90–100 (Good, Green)** / **50–89 (Needs Improvement, Orange)** / **0–49 (Poor, Red)**.
* **핵심 시사점**: TBT(30%), LCP(25%), CLS(25%) 3개 지표가 총점의 **80%**를 결정한다. 무거운 WebGL/Three.js·미최적화 폰트·크기 미지정 이미지가 많은 포트폴리오 사이트는 TBT와 CLS에서 크게 감점된다.
* **출처**: Google Chrome for Developers, *Lighthouse Performance Scoring* (2023–2024), `https://developer.chrome.com/docs/lighthouse/performance/performance-scoring` `[primary]`

---

## 2. 접근성·터치 타깃·타이포그래피 공식 가이드 (WCAG 2.2, M3, Apple HIG, KRDS)

### 2.1 W3C WCAG 2.2 핵심 성공 기준 `[primary]`

W3C WCAG 2.2는 **2023년 10월 5일** 공식 W3C 권고안(Recommendation)으로 확정되었다. 포트폴리오 웹 페이지의 시각적 대비, 반응형 가독성, 클릭/터치 조작성, 키보드 내비게이션을 객관적으로 검증할 수 있는 핵심 항목은 아래와 같다.

| 성공 기준 (SC) | 등급 | 버전 | 핵심 임계값 및 요구사항 |
| :--- | :---: | :---: | :--- |
| **1.4.3 Contrast (Minimum)** | AA | 2.0 | 일반 텍스트 명암비 $\ge \mathbf{4.5:1}$; 큰 텍스트(18pt 이상 또는 굵은 14pt 이상) $\ge \mathbf{3:1}$ |
| **1.4.8 Visual Presentation** | AAA | 2.0 | 블록 텍스트 한 줄 최대 **80자**(단, **CJK 한·중·일 문자는 최대 40자**), 양쪽 정렬 지양 |
| **1.4.10 Reflow** | AA | 2.1 | **320 CSS px** 너비(또는 1280px 기준 **400% 확대**)에서 가로·세로 2차원 스크롤 없이 수직 스크롤만 유지(데이터 표 등 예외) |
| **1.4.11 Non-text Contrast** | AA | 2.1 | 버튼 테두리·입력 필드·그래픽 객체 등 비텍스트 UI 요소와 인접 배경 간 명암비 $\ge \mathbf{3:1}$ |
| **1.4.12 Text Spacing** | AA | 2.1 | 사용자가 **행간 $\ge 1.5\times$**, **문단 간격 $\ge 2\times$**, **자간 $\ge 0.12\times$**, **단어 간격 $\ge 0.16\times$**로 강제 재정의해도 콘텐츠 잘림·겹침·기능 손실 없음 |
| **2.4.11 Focus Not Obscured (Minimum)** | AA | **2.2 신규** | 키보드 포커스 대상 요소가 고정(sticky) 헤더·푸터·배너 등에 의해 완전히 가려지지 않아야 함 |
| **2.4.13 Focus Appearance** | AAA | **2.2 신규** | 포커스 표시 영역이 최소 **2 CSS px 두께 외곽선** 이상 면적 및 비포커스 상태 대비 명암비 $\ge \mathbf{3:1}$ |
| **2.5.8 Target Size (Minimum)** | AA | **2.2 신규** | 포인터 타깃 크기 최소 **$\mathbf{24 \times 24\text{ CSS px}}$** (미만인 경우 인접 타깃 간 충분한 간격 확보 또는 문장 내 인라인 링크 예외) |
| **2.5.5 Target Size (Enhanced)** | AAA | 2.1 | 포인터 타깃 크기 최소 **$\mathbf{44 \times 44\text{ CSS px}}$** (인라인 텍스트 등 제한적 예외) |

* **출처**: W3C, *Web Content Accessibility Guidelines (WCAG) 2.2* (W3C Recommendation, 2023-10-05), `https://www.w3.org/TR/WCAG22/` `[primary]`

### 2.2 플랫폼 타이포그래피·터치 타깃 기준 비교 (Material Design 3, Apple HIG, KRDS) `[primary]`

| 기준 항목 | Google Material Design 3 (M3) | Apple Human Interface Guidelines (HIG) | 대한민국 정부 KRDS (한국어 웹 표준) |
| :--- | :--- | :--- | :--- |
| **최소 터치/히트 타깃** | **48 × 48 dp** (물리적 약 9mm; 아이콘이 24dp여도 히트 영역 패딩 확장) | **44 × 44 pt** (물리적 약 9mm, iOS/iPadOS) | WCAG 2.2 준용 (AA 24px / 모바일 44–48px 권장) |
| **기본 본문 폰트 크기** | **16 sp** (`Body Large` 기준) | **17 pt** (iOS/iPadOS 기본 `Body`, SF Pro) | 최소 **16 px** 권장; 표준형(`Pretendard GOV`) 기본 본문 **`17 px`** (`body-medium`) |
| **최소 폰트 크기 / 스케일** | 5역할(Display·Headline·Title·Body·Label) × 3크기(L/M/S) = 15 기본 + 15 강조 토큰; `sp` 동적 스케일링 | iOS/iPadOS 절대 최소 **`11 pt`**; Dynamic Type 동적 스케일링; 20pt 기준 Text/Display 광학 사이징 전환 | Body 스케일: Large 19px / **Medium 17px** / Small 15px / X-Small 13px |
| **행간 (Line Height)** | 역할별 토큰 지정 | Dynamic Type 스타일별 지정 | 본문 **150% (`1.5`) 이상** (17px 기준 25.5px); Display 130%, Title 140% |
| **줄 길이 권장** | — | — | 공백 포함 약 **45~75자** (컨테이너 `max-width` 제한 권장) |
| **출처 (연도)** | Google, *M3 Accessibility Basics* & *Type Scale Tokens* (2023–2024) `[primary]` | Apple Inc., *Human Interface Guidelines: Typography* (2024) `[primary]` | 행정안전부·NIA, *KRDS 디지털 정부서비스 UI/UX 가이드라인* (2024) `[primary]` |

* **출처 URL**:
  * Material Design 3: `https://m3.material.io/foundations/accessible-design/accessibility-basics`, `https://m3.material.io/styles/typography/type-scale-tokens` `[primary]`
  * Apple HIG: `https://developer.apple.com/design/human-interface-guidelines/typography` `[primary]`
  * KRDS: `https://www.krds.go.kr` `[primary]`

---

## 3. 휴리스틱·사용성 테스트 수치 및 가독성·줄길이 연구

### 3.1 Nielsen Norman Group (NN/g) 휴리스틱·응답 시간·표본 수 기준

1. **10가지 사용성 휴리스틱 (10 Usability Heuristics for User Interface Design)** `[primary]`
   * (1) 시스템 상태 가시성, (2) 시스템과 현실 세계의 일치, (3) 사용자 제어와 자유, (4) 일관성과 표준, (5) 오류 방지, (6) 회상보다 인식, (7) 사용의 유연성과 효율성, (8) 미학적이고 미니멀한 디자인, (9) 오류 인식·진단·복구 지원, (10) 도움말 및 문서화.
   * **포트폴리오 적용 핵심**: 포트폴리오 사이트에서는 특히 **(4) 일관성과 표준**(예측 가능한 내비게이션), **(6) 회상보다 인식**(현재 위치·프로젝트 요약 상시 가시화), **(8) 미학적이고 미니멀한 디자인**(장식적 애니메이션보다 신호 대 잡음비 극대화) 위반이 감점 요인으로 직결된다.
   * **출처**: Jakob Nielsen, *10 Usability Heuristics for User Interface Design* (Nielsen Norman Group, 1994 / 2024 업데이트), `https://www.nngroup.com/articles/ten-usability-heuristics/` `[primary]`

2. **응답 시간 3대 한계 (Response Times: The 3 Important Limits)** `[primary]`
   * Robert B. Miller의 인간 지각 연구를 기반으로 Jakob Nielsen(*Usability Engineering*, 1993)이 정립한 세 임계값:
     * **0.1초 (100 ms)**: 사용자가 시스템이 **즉각 반응**한다고 느끼는 한계 (별도 피드백 불필요).
     * **1.0초**: 지연을 인지하지만 사용자의 **사고 흐름(flow of thought)이 끊기지 않는** 한계.
     * **10초**: 사용자가 대화/작업에 **주의를 유지할 수 있는 최대 한계** (10초 초과 시 진행률 표시 및 예상 시간 안내 필수; 미제공 시 이탈).
   * **출처**: Jakob Nielsen, *Response Times: The 3 Important Limits* (Nielsen Norman Group, 1993 / 웹 게시), `https://www.nngroup.com/articles/response-times-3-important-limits/` `[primary]`

3. **사용성 테스트 표본 수 법칙 (5명 vs 20–40명)** `[study]` / `[primary]`
   * **정성(형성) 사용성 테스트 = 5명 (~85% 발견)**: Nielsen & Landauer(CHI 1993)가 **11개 사용성 연구**를 분석한 결과, 단일 사용자(또는 평가자)가 발견하는 평균 문제 비율은 $p = \mathbf{0.31}$ ($31\%$)이었다. 이항 확률 모델 $P(n) = 1 - (1 - p)^n$에 $n = 5$를 대입하면 $1 - (1 - 0.31)^5 \approx \mathbf{0.85}$ (약 **85%**)에 도달한다. 대규모 1회 테스트보다 5명씩 반복 테스트·수정하는 전략이 비용 대비 효율적이다.
   * **정량(총괄) 사용성 테스트 = 최소 20명~40명+**: 작업 완료 시간·성공률·벤치마크 등 통계적 유의성과 좁은 신뢰구간이 필요한 정량 연구에는 5명이 절대적으로 부족하다. NN/g는 정량 벤치마크 최소 **20명**, 시선추적 히트맵이나 안정적 선호도/정량 지표 산출에는 **40명 이상**을 권장한다.
   * **포트폴리오 케이스 스터디 평가 시사점**: 지원자가 "5명 대상 사용성 테스트 결과 성공률이 80% 향상됐다"처럼 **소표본 정성 테스트를 통계적 정량 성과로 과장하는 것은 방법론적 치명 결함(Red Flag)**으로 평가된다.
   * **출처**:
     * Jakob Nielsen & Thomas K. Landauer, *A Mathematical Model of the Finding of Usability Problems*, ACM CHI 1993 `[study]`
     * Jakob Nielsen, *Why You Only Need to Test with 5 Users* (NN/g, 2000), `https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/` `[primary]`
     * Jakob Nielsen, *How Many Test Users in a Usability Study?* (NN/g, 2012), `https://www.nngroup.com/articles/how-many-test-users/` `[primary]`

### 3.2 웹 읽기 행태 및 줄 길이(Line Length) 가독성 연구

| 연구 / 기관 (연도) | 유형 | 표본 / 실험 조건 | 핵심 수치 및 결론 | 출처 URL / 서지 |
| :--- | :---: | :--- | :--- | :--- |
| **Nielsen / Weinreich et al. (2008)** | `[study]` / `[primary]` | 자연 환경 브라우저 추적 데이터 기반 분석 | 평균 웹 페이지 방문 시 사용자가 읽을 수 있는 텍스트는 전체 단어의 **최대 28%**, 현실적으로는 **약 20%**에 불과 | `https://www.nngroup.com/articles/how-little-do-users-read/` |
| **NN/g F-Shaped Pattern (2006 / 재검증)** | `[study]` / `[primary]` | 데스크톱·모바일 시선추적(Eye-tracking) 연구 | 상단 가로 2회 스캔 후 좌측 세로로 키워드만 훑는 **F-패턴** 지배적 → 핵심 키워드·수치의 앞배치 필수 | `https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content-discovered/` |
| **Dyson & Haselgrove (2001)** | `[study]` | 성인 **N = 36명**; 25 / 55 / 100 cpl × 일반·고속 읽기 | **55 cpl(Characters Per Line)**이 일반·고속 읽기 모두에서 이해도(comprehension) 최고; 25자·100자 대비 효과적 | *IJHCS*, 54(4), 585–612, DOI: `10.1006/ijhc.2001.0458` |
| **Shaikh (2005)** | `[study]` | 대학생 **N = 20명**; 온라인 뉴스 35 / 55 / 75 / 95 cpl | **95 cpl**에서 읽기 속도가 가장 빨랐으나, 이해도·만족도는 줄 길이별 유의차 없음; 주관적 선호는 짧거나 긴 줄로 양분 | Wichita State SURL, *Usability News* (2005) |
| **Baymard Institute** | `[study]` | 대규모 이커머스·웹 사용성 테스트 종합 | 영문 본문 최적 줄 길이 **50–75자** (약 **66자**를 이상적 기준점으로 제시) | `https://baymard.com/blog/line-length-readability` |
| **W3C WCAG 1.4.8 (2023)** | `[primary]` | 웹 접근성 AAA 기준 | 영문 블록 텍스트 최대 **80자**; **CJK(한글·중국어·일본어) 최대 40자** | `https://www.w3.org/TR/WCAG22/` |
| **신종현·박민용 (2003)** | `[study]` | 한글 웹 문서 실험; 줄길이 10 / 30 / 50자 등 비교 *(피험자 수 N은 초록 기반 확인으로 정확한 N은 `[미검증]`)* | 한글 웹 문서 **속독(Skimming) 최적 ≈ 50자**, 주관적 편안함/선호도 **30자** 우수; **10자**는 잦은 줄바꿈으로 읽기 속도 저하 | *대한산업공학회지*, 29(3), 2003 (KCI) |

* **한국어 개발자/AI 포트폴리오 적용 원칙**: 한글은 음절 단위 정사각형 자폭 밀도가 영문 알파벳보다 약 1.6~2배 높다. 따라서 WCAG 1.4.8 CJK 기준(40자)과 신종현·박민용(2003)의 속독/선호 범위(30~50자), KRDS(공백 포함 45~75자)를 종합해 **한글 본문은 공백 포함 40~55자(CSS `max-width: 60ch`~`68ch`, 16–17px 본문 기준 약 640–760px), 행간 `1.5`~`1.7`**을 권장 구간으로 설정하는 것이 합리적이다.

---

## 4. 표준화된 UX 설문 도구 및 벤치마크 점수 (SUS, UEQ, SUPR-Q, HEART)

웹 포트폴리오를 사람 평가자(동료·멘토·채용 담당자)나 표준 설문 프레임으로 채점할 때, 임의의 5점 척도를 쓰면 점수 해석의 근거가 없다. 아래 4종의 국제 표준 UX 측정 도구와 규준 벤치마크가 기준점을 제공한다.

### 4.1 SUS (System Usability Scale) `[study]`

* **원저 및 구조**: John Brooke(1996, *Usability Evaluation in Industry*, CRC Press/Taylor & Francis, pp. 189–194; 1986년 DEC에서 개발). **10개 문항**(긍정 5, 부정 5 교차), **5점 리커트 척도(1–5)** → 문항별 0–4 변환 후 합계 × 2.5 = **0–100점**(백분율이 아님). 소표본(**8–12명**)에서도 안정적 신뢰도를 보인다.
* **규준 평균 및 신뢰도**:
  * **Bangor, Kortum & Miller (2008)** (*IJHCI*, DOI `10.1080/10447310802205776`): 206개 연구, **N = 2,324** → 평균 **70.14** (중앙값 75.0), 내적 일관성 Cronbach's $\alpha = \mathbf{0.91}$.
  * **Bangor, Kortum & Miller (2009)** (*Journal of Usability Studies*, 4(3), 114–123, **N = 964**): 7점 형용사 척도 매핑 평균 — **OK = 50.9**, **Good = 71.4**, **Excellent = 85.5**, **Best Imaginable = 90.9**.
  * **Sauro & Lewis Curved Grading Scale (CGS)** (MeasuringU; 446개 연구, **N > 5,000**; 문항별 회귀 벤치마크인 Lewis & Sauro 2018 *JUS* 13(3) 158–167은 166개 연구 **N = 11,855**): 전체 산업 평균(50th percentile)은 **68점 (Grade C)**.

#### Sauro–Lewis SUS 곡선 등급표 (Curved Grading Scale, CGS) `[study]`

| SUS 점수 구간 | 등급 (Grade) | 형용사 대응 (Adjective) | 백분위 (Percentile Rank) |
| :--- | :---: | :--- | :---: |
| **84.1 – 100** | **A+** | Best Imaginable | **96 – 100** |
| **80.8 – 84.0** | **A** | Excellent | **90 – 95** |
| **78.9 – 80.7** | **A–** | Excellent | **85 – 89** |
| **77.2 – 78.8** | **B+** | Good | **80 – 84** |
| **74.1 – 77.1** | **B** | Good | **70 – 79** |
| **72.6 – 74.0** | **B–** | Good | **65 – 69** |
| **71.1 – 72.5** | **C+** | Good | **60 – 64** |
| **65.0 – 71.0** | **C** | OK (전체 평균 **68**) | **41 – 59** |
| **62.7 – 64.9** | **C–** | OK (경계선) | **35 – 40** |
| **51.7 – 62.6** | **D** | Poor (수정 필요) | **15 – 34** |
| **0.0 – 51.6** | **F** | Poor / Worst Imaginable | **0 – 14** |

### 4.2 UEQ (User Experience Questionnaire) `[study]` / `[primary]`

* **구조**: Laugwitz, Held & Schrepp(2008) 개발, 공식 사이트 `https://www.ueq-online.org/`. **26개 문항**, 7점 어의변별 척도(**$-3$ ~ $+3$**), **6개 척도**:
  * 전반적 인상: **Attractiveness** (6문항)
  * 실용적 품질(Pragmatic): **Perspicuity**(명료성, 4문항), **Efficiency**(효율성, 4문항), **Dependability**(신뢰성/제어감, 4문항)
  * 쾌락적 품질(Hedonic): **Stimulation**(흥미/동기, 4문항), **Novelty**(독창성/참신성, 4문항)
  * 파생형: 단축형 **UEQ-S**(8문항), 모듈형 **UEQ+**.
* **벤치마크 데이터셋 규모**:
  * **Schrepp, Hinderks & Thomaschewski (2017)** (*IJIMAI*, 4(4), 40–44, DOI `10.9781/ijimai.2017.445`): **246개 제품, N = 9,905**.
  * **최신 공식 UEQ Data Analysis Tool 벤치마크** (`ueq-online.org`): **468개 제품, N = 21,175**로 확장.

#### UEQ 벤치마크 구간표 (2017 원논문 기준 vs 공식 툴 최신 참조 구간) `[study]` / `[primary]`

| UEQ 척도 | 2017 Excellent (상위 10%) | 2017 Good (상위 10–25%) | 최신 툴 참조 Excellent (상위 10%) | 최신 툴 참조 Good | 최신 툴 참조 Above Avg | 최신 툴 참조 Below Avg | 최신 툴 참조 Bad (하위 25%) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Attractiveness** | $\ge 1.75$ | $\ge 1.52$ | $\ge 1.84$ | $1.58\text{–}1.83$ | $1.18\text{–}1.57$ | $0.70\text{–}1.17$ | $< 0.70$ |
| **Perspicuity** | $\ge 1.90$ | $\ge 1.56$ | $\ge 2.00$ | $1.73\text{–}1.99$ | $1.20\text{–}1.72$ | $0.75\text{–}1.19$ | $< 0.75$ |
| **Efficiency** | $\ge 1.78$ | $\ge 1.47$ | $\ge 1.88$ | $1.50\text{–}1.87$ | $1.05\text{–}1.49$ | $0.60\text{–}1.04$ | $< 0.60$ |
| **Dependability** | $\ge 1.65$ | $\ge 1.48$ | $\ge 1.70$ | $1.48\text{–}1.69$ | $1.14\text{–}1.47$ | $0.78\text{–}1.13$ | $< 0.78$ |
| **Stimulation** | $\ge 1.55$ | $\ge 1.31$ | $\ge 1.70$ | $1.35\text{–}1.69$ | $1.00\text{–}1.34$ | $0.50\text{–}0.99$ | $< 0.50$ |
| **Novelty** | $\ge 1.40$ | $\ge 1.05$ | $\ge 1.60$ | $1.12\text{–}1.59$ | $0.75\text{–}1.11$ | $0.25\text{–}0.74$ | $< 0.25$ |

*(주: 최신 UEQ Excel 분석 툴은 벤치마크 DB 업데이트에 따라 소수점 둘째 자리 경계값이 버전에 따라 미세 변동될 수 있음.)*

### 4.3 SUPR-Q (Standardized User Experience Percentile Rank Questionnaire) `[study]`

* **원저 및 구조**: Jeff Sauro (2015), *SUPR-Q: A Comprehensive Measure of the Quality of the Website User Experience*, *Journal of Usability Studies*, 10(2), 68–86 (`https://measuringu.com`).
* **문항 및 요인**: **8개 문항**, **4개 요인**(각 2문항):
  1. **Usability** (사용 용이성, 탐색 용이성) — 5점 리커트
  2. **Trust / Credibility** (정보 신뢰성·신용도) — 5점 리커트
  3. **Appearance** (시각적 매력, 깔끔하고 단순한 구성) — 5점 리커트
  4. **Loyalty** (재방문 의향 5점 리커트 + 추천 의향 NPS **0–10점** 11점 척도)
* **벤치마크 DB 규모**: 5년간 수집된 **100개 이상 웹사이트, N > 4,000명** 응답으로 구축. 원점수(1–5)를 MeasuringU 규준 분포 대비 **백분위(0–100, 중앙값 = 50th percentile)**로 변환해 해석한다. 업데이트된 DB의 글로벌 평균(50th percentile) 원점수 기준선은 산업군별로 약 **3.2–3.5/5.0** 부근(세부 요인별 평균은 3.7–4.5 범위로 편차 존재).
* **한계 표기 `[미검증]`**: MeasuringU의 유료 라이선스 규준 변환표(원점수 → 정확한 백분위 및 요인별 표준편차 전체 테이블)는 공개 웹에서 전문 확인이 불가능하므로 정확한 1:1 백분위 변환식은 미검증으로 둔다.

### 4.4 Google HEART 프레임워크 및 GSM 프로세스 `[primary]` / `[study]`

* **원저**: Kerry Rodden, Hilary Hutchinson & Xin Fu (Google), *Measuring the User Experience on a Large Scale: User-Centered Metrics for Web Applications*, ACM CHI 2010, DOI: `10.1145/1753326.1753687`.
* **핵심 개념**: 기존 기술·비즈니스 지표인 **PULSE**(Page views, Uptime, Latency, Seven-day active users, Earnings)만으로는 UX 품질을 포착할 수 없다는 문제의식에서 출발해 5대 사용자 중심 지표를 제안했다:
  * **H (Happiness)**: 주관적 만족도·태도(설문·SUS·CSAT·NPS; 로그로 직접 추출 불가).
  * **E (Engagement)**: 활성 사용자의 상호작용 깊이·빈도.
  * **A (Adoption)**: 신규 사용자·기능 도입률.
  * **R (Retention)**: 재방문·유지율.
  * **T (Task Success)**: 과업 완료율, 소요 시간, 오류율.
* **Goals–Signals–Metrics (GSM)**: 모든 5개 차원을 맹목적으로 측정하지 않고, 목표(Goal) → 행동 신호(Signal) → 추적 지표(Metric) 순으로 좁힌다.
* **포트폴리오 적용**: 재방문(Retention)보다 **Task Success**(채용 담당자가 30초 내에 대표 프로젝트·GitHub·연락처를 찾는 성공률/시간), **Engagement**(케이스 스터디 완독률·데모 클릭), **Happiness**(구조 명료성·신뢰도 인식) 3개 축이 핵심이다.

---

## 5. '5점 척도, 4.5점 목표'가 기존 표준 UX 도구에서 의미하는 위치

자체 루브릭에서 흔히 설정하는 **"5점 만점에 4.5점 목표"**가 국제 표준 UX 계측 도구의 실증 분포상 어느 위치에 해당하는지 수학적으로 매핑하면 아래와 같다.

### 5.1 척도 변환 계산식

* **1–5점 리커트 척도 정규화 (하한 1, 상한 5 기준)**:
  $$\text{Normalized Position} = \frac{4.5 - 1}{5 - 1} = \frac{3.5}{4.0} = \mathbf{87.5\%}$$
* **0–5점 비율 척도 단순 환산**: $\frac{4.5}{5.0} = \mathbf{90.0\%}$.

### 5.2 기존 표준 도구별 매핑 결과

| 표준 도구 | 4.5 / 5.0 매핑 환산값 | 해당 도구의 등급 / 백분위 위치 | 해석 |
| :--- | :---: | :--- | :--- |
| **SUS (Sauro–Lewis CGS)** | `3.5 × 2.5 × 10` = **87.5점** | **Grade A+** (84.1–100), **96–100th percentile** (상위 4% 이내) | Bangor et al.(2009) 기준 **Excellent(85.5) 초과**, Best Imaginable(90.9) 근접. 평균(68점, C) 대비 약 +19.5점 |
| **UEQ (7점, -3 ~ +3)** | `-3 + 6 × 0.875` = **+2.25** | 6개 전 척도 **Excellent(상위 10%)** 임계값(2017: 1.40–1.90 / 최신: 1.60–2.00) **전면 초과** | 실무 제품 중 극소수만 도달하는 최상위 구간 |
| **SUPR-Q (5점 기반)** | 원점수 **4.5 / 5.0** | 글로벌 중앙값(~3.2–3.5) 크게 상회, 최상위권 *(정확 백분위 `[미검증]`)* | 신뢰도·외관·사용성 모두 흠결이 거의 없는 수준 |
| **Lighthouse Performance** | 비율 환산 **90점** | **Good (Green, 90–100)** 진입 하한선 | 자동 성능 계측에서는 현실적이고 검증 가능한 우수 기준선 |

### 5.3 루브릭 보정(Calibration)을 위한 설계 시사점

1. **'4.5/5.0'은 합격선(Pass)이 아니라 최상위 우수선(Excellence / Top 5%)이다**: 사람 평가자나 엄격한 행동 기준(BARS)으로 채점할 때 4.5를 기본 통과선으로 두면, 실제 업계 상위 10–20% 수준(SUS 78–82, A–/A)의 우수한 포트폴리오도 탈락하는 **과도한 엄격성(Ceiling Pressure)**이 발생한다.
2. **2단계 게이트 권장**:
   * **출시/제출 가능선 (Pass Gate)**: **3.8–4.0 / 5.0** (1–5 정규화 70–75% → SUS **70–75점, C+~B, Good** 수준).
   * **상위권 목표선 (Excellence Target)**: **4.4–4.5 / 5.0** (1–5 정규화 85–87.5% → SUS **85–87.5점, A+, 상위 4–5%**; Lighthouse **90+**).
3. **LLM 평가의 관대화 편향(Leniency Bias) 보정**: LLM 채점기는 추상적 5점 척도에서 4.0–4.5점을 쉽게 부여하는 경향이 있다. 따라서 4.5점을 목표로 쓰려면 **자동 계측 하드 게이트(Lighthouse ≥ 90, WCAG AA 0건 위반)**와 **증거 유무 기반 체크리스트(BARS)**로 5점·4점·3점의 경계를 명시적으로 고정해야 한다.

---

## 6. 채용 담당자·현업 리드의 포트폴리오 검토 행태 및 케이스 스터디 구조

### 6.1 검토 시간과 초기 스크리닝 실증 근거

* **이력서 초기 트리아지 7.4초 (`[study]` — 비동료심사 기업 보고서, 소표본 한계 명시)**:
  * **TheLadders Eye-Tracking Study (2018)**: 전문 리크루터 **N = 30명**을 **10주간** 시선추적한 결과, 이력서 초기 통과/탈락 판별(트리아지) 평균 시간은 **7.4초**였다(2012년 연구의 6초 대비 소폭 증가). 시선은 **F-패턴/E-패턴**을 따르며, 상단 1/3 영역의 이름·현재 직함/회사·이전 직함/회사·재직 기간·학력에 집중된다.
  * **주의**: 소표본(30명)·비동료심사·채용 플랫폼 자체 보고서라는 한계가 있으므로, "7.4초 안에 전부 읽는다"가 아니라 **"첫 7–10초 안에 스캔 실패 시 탈락하는 필터링 시계"**로 해석해야 한다.
* **웹 페이지 읽기 비율 20–28% (`[study]` / `[primary]`)**: NN/g(Nielsen, 2008)에 따르면 웹 방문자는 평균적으로 페이지 단어의 **20–28%**만 읽는다.
* **포트폴리오 초기 검토 시간 "1–2분" / "5분 규칙" (`[opinion]` / `[미검증]`)**: 다수의 UX 채용 블로그(UXfolio 등)와 현업 가이드에서 초기 포트폴리오 훑어보기 시간을 1–2분 또는 5분 이내로 언급하나, 통제된 동료심사 정량 시간 측정 연구는 확인되지 않았다.
* **개발자 채용에서의 GitHub 활동 흔적 신호 (`[study]`)**:
  * **Marlow & Dabbish (2013)**, *Activity Traces and Signals in Software Developer Recruitment and Hiring*, ACM CSCW 2013 (pp. 145–156, DOI: `10.1145/2441776.2441797`; 동반 인상 형성 연구 Marlow, Dabbish & Herbsleb 2013은 **N = 18명** GitHub 사용자 심층 인터뷰): 채용 담당자와 개발 팀은 커밋 이력·PR·협업 흔적 등 투명한 활동 기록이 위조하기 어렵다는 이유로 **전통적 이력서보다 더 신뢰도 높은 역량·동기 신호(signal)**로 평가한다.

### 6.2 글로벌 및 한국 대표 기업별 포트폴리오·서류 평가 기준

*(주: 각 기업의 내부 채점표 원문은 비공개 `[미검증]`이며, 아래는 공식 채용 포털·테크/디자인 블로그 `[primary]`와 현직자·인터뷰 분석 `[opinion]`을 구분해 정리한 것이다.)*

| 기업 | 주요 근거 유형 | 핵심 평가 포인트 및 포트폴리오 요구사항 |
| :--- | :---: | :--- |
| **Google** (`design.google`, `careers.google.com`) | `[primary]` + `[opinion]` | • **3–5개** 심층 케이스 스터디(양보다 질)<br>• 첫 화면에서 문제·대상·성과 즉시 파악 가능<br>• 개인 역할·오너십 명시("we" 모호 표현 지양) + PM/엔지니어 협업 맥락<br>• 완성 화면 직행 금지: 리서치·와이어프레임·테스트·반복(**messy middle**) 제시<br>• 라이브 리뷰는 1–2개 프로젝트 심층 발표 |
| **Meta** (`metacareers.com`) | `[primary]` + `[opinion]` | • **45분** 포트폴리오 리뷰(초기 스크린/패널)에서 **1–2개** 핵심 프로젝트 심층 발표(중간 질의응답 포함)<br>• **Product Thinking**: 사용자 문제 + 비즈니스 목표 + 성공 지표 연결<br>• **의사결정 방어**: 고려했다가 **기각한 대안과 트레이드오프** 설명 필수<br>• 높은 인터랙션·비주얼 크래프트 및 대규모 제약 대응력 |
| **IDEO** (`ideo.com`, `ideo.org`) | `[primary]` | • 인간 중심 서사(**Narrative Arc**): 문제 → 제약 → 결과의 스토리텔링<br>• 가설이 뒤집힌 리서치·초기 스케치·실패 프로토타입 등 **과정 투명성**<br>• **실패와 회고(Resilience)**: 계획대로 되지 않은 경험에서 얻은 학습<br>• 팀 협업("we")과 개인 산출물 소유권("I")의 명확한 구분; **3–4개** 엄선 큐레이션 |
| **토스 (Toss)** (`toss.im`, `toss.tech`) | `[primary]` + `[opinion]` | • 자유 양식·단일 PDF 선호, 노션/피그마 등 외부 링크 **전체 공개 권한 필수**<br>• **개발자**: 단순 스택 나열 지양; 기술 선택 이유("Why")·트러블슈팅·시스템 아키텍처·정량 임팩트(지연 단축, 트래픽, 비용 절감) 상세 서술. 프론트엔드 GitHub 특별 전형(`toss.tech`)에서는 **모듈화·디렉토리 구조·TypeScript·테스트 코드('변경하기 쉬운 코드')** 중점 평가<br>• **디자이너**: 비주얼보다 **문제 정의(정성·정량 근거)·가설·의사결정 이유·협업** 중시(과제형 '프로덕트 디자이너 챌린지' 병행) |
| **카카오 (Kakao)** (`tech.kakao.com`, `kakao.com`, `kakaobank.com`) | `[primary]` + `[opinion]` | • 블라인드·직무 유관 역량 집중(무관 스펙 축소), 레이아웃 깨짐 없는 PDF 권장<br>• **개발자**: 문제 정의 → 해결 과정 → 정량 성과(예: 처리 속도·응답 시간 개선); 아키텍처 도표·정돈된 GitHub(코드 가독성·커밋·README)·기술 블로그 글 가시성<br>• **디자이너**: **[가설 → 디자인 의사결정 → 지표/A/B 테스트 → 회고]** 루프 및 실패 회고 중시 |
| **네이버 (Naver)** (`d2.naver.com` 생태계 및 채용 가이드) | `[opinion]` *(공식 단일 포트폴리오 체크리스트 문서 `[미검증]`)* | • 평범한 다수 프로젝트보다 완성도 높은 **핵심 2–3개** 고밀도 서술<br>• **단순 GitHub/데모 링크 나열 지양**: 문서 본문에 아키텍처·트러블슈팅·기여도 요약 선행<br>• CS 기본기·대규모 트래픽/서비스 안정성·오픈소스 기여·기술 블로그 심층 분석 글 우대 |

### 6.3 개발자·AI 엔지니어용 케이스 스터디 표준 구조 (UX Case Study 융합)

NN/g, Google, Meta, IDEO 및 국내 3사(토스·카카오·네이버)의 공통 요구사항을 한국어 개발자·AI 엔지니어 Markdown/웹 포트폴리오 구조로 통합하면 아래 **6단계 역피라미드 구조**가 도출된다.

1. **Hero / Executive Summary (7초 스캔 구역)**: 한 줄 문제·해결 요약, 본인 역할·기여 범위(팀 규모·담당 모듈), 기간, 핵심 스택, **대표 정량 성과 1–3개**, 즉시 열람 가능한 **라이브 데모 / GitHub / 기술 문서 링크**(로그인·권한 장벽 없음).
2. **문제 정의 및 제약 조건 (Problem & Constraints)**: 왜 이 문제를 풀어야 했는가(사용자/비즈니스/시스템 병목 데이터), 트래픽·지연시간·비용·데이터 품질·인력/일정 등 현실 제약.
3. **설계·아키텍처 및 트레이드오프 (Architecture & Trade-offs)**: 시스템/모델 아키텍처 다이어그램, **선택한 기술/모델과 기각한 대안 비교(Why X over Y)**, AI 프로젝트의 경우 데이터셋·평가 지표·베이스라인 정의.
4. **핵심 구현 및 난제 해결 (Execution & Messy Middle)**: 주요 트러블슈팅·실패한 실험/가설·피벗 과정, 테스트·평가 하네스·재현 가능성(코드 구조·벤치마크), 타 직군(PM·디자이너·인프라) 협업 조율.
5. **검증된 성과 및 증거 (Measured Impact)**: Before/After 정량 지표(예: p95 지연, 정확도/F1, 비용, 전환율)와 측정 조건/표본 수 명시 *(NN/g 원칙: 소표본 정성 피드백과 대규모 정량 지표를 혼동·과장 금지)*.
6. **회고 및 한계·다음 단계 (Reflection & Next Steps)**: 현 설계의 알려진 한계, 실패에서 배운 점, 추가 시간/리소스가 있을 때의 개선 로드맵.

---

## 7. resume/portfolio 평가 루브릭에 쓸 수 있는 항목 제안

아래 표는 `resume skill`(Markdown/PDF 문서)과 `portfolio skill`(웹 페이지 + 케이스 스터디 Markdown) 평가 루브릭에 바로 편입할 수 있는 **측정 가능한 항목·측정 방법·임계값·근거 출처** 제안이다.

| 평가 영역 | 루브릭 항목 (Item) | 측정 방법 (How to Measure) | 임계값 (Pass / Excellence) | 근거 출처 및 등급 |
| :--- | :--- | :--- | :--- | :--- |
| **웹 성능 (웹 포트폴리오)** | Core Web Vitals 및 Lighthouse 성능 점수 | Lighthouse CLI (모바일/데스크톱 3회 중앙값) + CrUX(트래픽 존재 시) 자동 계측 | **Pass**: LCP $\le 2.5\text{s}$, CLS $\le 0.1$, TBT $\le 200\text{ms}$ (필드 INP $\le 200\text{ms}$)<br>**Excellence**: Lighthouse Performance **$\ge 90$** (Good 구간) | Google Web Vitals (2024) `[primary]`; Chrome Lighthouse v10–v12 `[primary]` |
| **웹 성능 (반응 체감)** | 주요 인터랙션(탭 전환·필터·데모) 응답 시간 | 브라우저 DevTools / Playwright 인터랙션 타이밍 측정 | **Pass**: 페이지 전환·로딩 $\le 1.0\text{s}$ (초과 시 로딩 인디케이터 표시; 10s 초과 금지)<br>**Excellence**: UI 피드백 $\le 100\text{ms}$ (0.1s) | NN/g Response Times (Nielsen, 1993) `[primary]` |
| **접근성 (시각 대비)** | 텍스트 및 비텍스트 UI 명암비 | axe-core / Lighthouse Accessibility 자동 감사 | **Pass (필수 게이트)**: 일반 텍스트 $\ge 4.5:1$, 큰 텍스트 $\ge 3:1$, UI 컴포넌트/아이콘 $\ge 3:1$ (위반 0건) | W3C WCAG 2.2 SC 1.4.3 & 1.4.11 (2023) `[primary]` |
| **접근성 (조작성/반응형)** | 포인터 타깃 크기, 리플로우 및 키보드 포커스 | 320px 뷰포트 / 400% 확대 검사 + DOM bounding box 크기 검사 + Tab 키 순회 | **Pass**: 타깃 $\ge 24 \times 24\text{ CSS px}$(WCAG AA), 320px 수평 스크롤 없음, 포커스 가림 없음<br>**Excellence**: 모바일 주요 버튼 $\ge 44 \times 44\text{ px}$ (HIG/AAA) ~ $48 \times 48\text{ px}$ (M3) | W3C WCAG 2.2 SC 1.4.10, 2.4.11, 2.5.8, 2.5.5 (2023) `[primary]`; Apple HIG (2024) `[primary]`; Material Design 3 `[primary]` |
| **가독성 (한국어 타이포)** | 본문 크기, 행간, 줄 길이(Measure) 및 텍스트 간격 내성 | CSS computed style 검사 + 한글 글자수/줄 측정 + WCAG 1.4.12 스타일 오버라이드 테스트 | **Pass**: 본문 $\ge 16\text{px}$(최소 보조 11–13px), 행간 $\ge 1.5$, 1.4.12 오버라이드 시 깨짐 없음<br>**Excellence**: 본문 **17px**(`Pretendard` 등), 행간 **1.5–1.7**, 한글 한 줄 **40–55자**(영문 50–75자) | KRDS (2024) `[primary]`; WCAG 2.2 SC 1.4.8 & 1.4.12 `[primary]`; 신종현·박민용 (2003) `[study]`; Dyson & Haselgrove (2001) `[study]`; Baymard `[study]` |
| **스캔성 (첫 7–10초)** | 상단 Hero / 이력서 상단 1/3 핵심 정보 노출 | F-패턴 체크: 상단 첫 화면(Above-the-fold) 내 직무·핵심 스택·대표 수치·링크 존재 여부 및 텍스트 밀도 검사 | **Pass**: 첫 화면에 직무 포지션·핵심 기술·대표 성과·공개 링크 모두 배치, 문단당 3–4줄 이내<br>**Excellence**: 7초 테스트(제3자/평가자 1문장 요약 성공률 100%) | TheLadders Eye-Tracking (2018, N=30) `[study]`; NN/g (2006, 2008) `[study]`/`[primary]` |
| **큐레이션 및 분량** | 대표 프로젝트 선별 밀도 | 케이스 스터디 개수 및 프로젝트당 역할·증거 밀도 점검 | **Pass**: **2–5개** 핵심 프로젝트에 집중(단순 클론·무관 프로젝트 제거)<br>**Excellence**: 지원 직무 맞춤형 **3개 내외** 심층 케이스 스터디 + 보조 아카이브 분리 | NN/g UX Portfolios `[primary]`; Google / IDEO `[primary]`; 카카오·네이버 가이드 `[opinion]` |
| **케이스 스터디 구조** | 6단계 역피라미드 + 트레이드오프("Why") 서술 | 구조 체크리스트(Hero→문제/제약→대안 비교/아키텍처→실행/난제→검증 성과→회고) 충족률 | **Pass**: 6단계 중 5단계 이상 명시 + "왜 이 기술/설계를 택했는가" 1건 이상 포함<br>**Excellence**: 전 프로젝트에 **기각한 대안·제약 조건·개인 오너십("I" vs "We")·실패 회고** 모두 포함 | Google / Meta / IDEO `[primary]`; 토스·카카오 채용 가이드 `[primary]`/`[opinion]` |
| **증거 신뢰성 및 접근성** | 외부 링크 작동·권한 및 코드 활동 증거 일치 | HTTP 200/비로그인 접근 자동 검사 + GitHub README·커밋·테스트 코드·아키텍처 도표 존재 확인 | **Pass (필수 게이트)**: 깨진 링크·비공개 권한 오류 **0건**; 대표 프로젝트별 코드/데모/문서 중 1개 이상 공개<br>**Excellence**: 문서 내 아키텍처·트러블슈팅 요약 완비 + 정돈된 GitHub(모듈화·테스트·README) | Marlow & Dabbish (CSCW 2013) `[study]`; 토스 `toss.tech` `[primary]`; 카카오·네이버 `[opinion]` |
| **방법론·수치 정직성** | 정량 지표의 기준선(Before/After)·조건·표본 명시 | 수치 주장별 측정 조건·분모/표본 수·정성/정량 구분 감사 | **Pass**: 모호한 형용사 대신 측정 가능한 지표 제시, 소표본(예: 5명 테스트)을 통계적 개선율로 과장하지 않음<br>**Excellence**: 측정 환경·베이스라인·표본 크기(정성 5명 / 정량 $\ge 20\text{–}40$명 또는 로그 전수) 투명 공개 | NN/g (Nielsen & Landauer 1993; Nielsen 2012) `[study]`/`[primary]`; 토스·카카오 `[primary]`/`[opinion]` |
| **종합 UX 점수 보정** | 5점 척도 루브릭의 합격선·우수선 이원화 (및 선택적 사용자 설문) | 루브릭 가중 평균(1–5점) + 필요 시 동료/멘토 5명 정성 리뷰 또는 8–12명 SUS / UEQ-S 측정 | **Pass**: 루브릭 평균 **$\ge 3.8\text{–}4.0 / 5.0$** (SUS **$\ge 71\text{–}75$**, C+~B Good 상당)<br>**Excellence**: 루브릭 평균 **$\ge 4.5 / 5.0$** (SUS **$\ge 87.5$**, A+ 상위 4% / UEQ 전 척도 Excellent 상당) | Brooke (1996) `[study]`; Bangor et al. (2008, 2009) `[study]`; Sauro & Lewis CGS (2018) `[study]`; Schrepp et al. (2017) `[study]`; Sauro SUPR-Q (2015) `[study]`; Rodden et al. HEART (2010) `[primary]` |

---

## 8. 참고 문헌 및 출처 목록 (References)

1. `[primary]` Google (2024). *Web Vitals*. web.dev. `https://web.dev/articles/vitals`
2. `[primary]` Google Chrome for Developers (2023–2024). *Lighthouse Performance Scoring*. `https://developer.chrome.com/docs/lighthouse/performance/performance-scoring`
3. `[primary]` W3C (2023-10-05). *Web Content Accessibility Guidelines (WCAG) 2.2* (W3C Recommendation). `https://www.w3.org/TR/WCAG22/`
4. `[primary]` Google (2023–2024). *Material Design 3: Accessibility Basics & Type Scale Tokens*. `https://m3.material.io/foundations/accessible-design/accessibility-basics` / `https://m3.material.io/styles/typography/type-scale-tokens`
5. `[primary]` Apple Inc. (2024). *Human Interface Guidelines — Typography*. `https://developer.apple.com/design/human-interface-guidelines/typography`
6. `[primary]` 행정안전부·한국지능정보사회진흥원(NIA) (2024). *KRDS (대한민국 디지털 정부서비스 UI/UX 가이드라인)*. `https://www.krds.go.kr`
7. `[primary]` Jakob Nielsen (1994 / 2024). *10 Usability Heuristics for User Interface Design*. Nielsen Norman Group. `https://www.nngroup.com/articles/ten-usability-heuristics/`
8. `[primary]` Jakob Nielsen (1993). *Response Times: The 3 Important Limits*. Nielsen Norman Group. `https://www.nngroup.com/articles/response-times-3-important-limits/`
9. `[study]` Jakob Nielsen & Thomas K. Landauer (1993). *A Mathematical Model of the Finding of Usability Problems*. Proceedings of ACM CHI '93. (11 studies, $p = 0.31$)
10. `[primary]` Jakob Nielsen (2000 / 2012). *Why You Only Need to Test with 5 Users* & *How Many Test Users in a Usability Study?*. Nielsen Norman Group. `https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/` / `https://www.nngroup.com/articles/how-many-test-users/`
11. `[primary]`/`[study]` Jakob Nielsen (2008). *How Little Do Users Read?*. Nielsen Norman Group. `https://www.nngroup.com/articles/how-little-do-users-read/`
12. `[primary]` Nielsen Norman Group. *5 Steps to Creating a UX-Design Portfolio*. `https://www.nngroup.com/articles/ux-design-portfolios/`
13. `[study]` Mary C. Dyson & Mark Haselgrove (2001). *The influence of reading speed and line length on the effectiveness of reading from screen*. International Journal of Human-Computer Studies, 54(4), 585–612. DOI: `https://doi.org/10.1006/ijhc.2001.0458` (N = 36)
14. `[study]` A. Dawn Shaikh (2005). *The Effects of Line Length on Reading Online News*. Software Usability Research Laboratory (SURL), Wichita State University, *Usability News*. (N = 20)
15. `[study]` Baymard Institute. *Readability: The Optimal Line Length*. `https://baymard.com/blog/line-length-readability`
16. `[study]` 신종현, 박민용 (2003). *읽기 형태, 줄 길이, 줄 간격이 한글 웹 문서의 가독성에 미치는 영향*. 대한산업공학회지, 29(3). (KCI 등재)
17. `[study]` John Brooke (1996). *SUS: A quick and dirty usability scale*. In *Usability Evaluation in Industry*, CRC Press / Taylor & Francis, pp. 189–194.
18. `[study]` Aaron Bangor, Philip T. Kortum & James T. Miller (2008). *An Empirical Evaluation of the System Usability Scale*. International Journal of Human–Computer Interaction, 24(6), 574–594. DOI: `https://doi.org/10.1080/10447310802205776` (206 studies, N = 2,324)
19. `[study]` Aaron Bangor, Philip T. Kortum & James T. Miller (2009). *Determining What Individual SUS Scores Mean: Adding an Adjective Rating Scale*. Journal of Usability Studies, 4(3), 114–123. (N = 964)
20. `[study]` James R. Lewis & Jeff Sauro (2018). *Item Benchmarks for the System Usability Scale*. Journal of Usability Studies, 13(3), 158–167 (166 studies, N = 11,855); Sauro & Lewis Curved Grading Scale (446 studies, N > 5,000), MeasuringU `https://measuringu.com`
21. `[study]` Martin Schrepp, Andreas Hinderks & Jörg Thomaschewski (2017). *Construction of a Benchmark for the User Experience Questionnaire (UEQ)*. International Journal of Interactive Multimedia and Artificial Intelligence, 4(4), 40–44. DOI: `https://doi.org/10.9781/ijimai.2017.445` (246 products, N = 9,905); UEQ Official Portal (updated 468 products, N = 21,175) `https://www.ueq-online.org/`
22. `[study]` Jeff Sauro (2015). *SUPR-Q: A Comprehensive Measure of the Quality of the Website User Experience*. Journal of Usability Studies, 10(2), 68–86. (100+ websites, N > 4,000), MeasuringU `https://measuringu.com`
23. `[primary]`/`[study]` Kerry Rodden, Hilary Hutchinson & Xin Fu (Google, 2010). *Measuring the User Experience on a Large Scale: User-Centered Metrics for Web Applications*. ACM CHI 2010. DOI: `https://doi.org/10.1145/1753326.1753687`
24. `[study]` Jennifer Marlow & Laura A. Dabbish (2013). *Activity Traces and Signals in Software Developer Recruitment and Hiring*. ACM CSCW 2013, pp. 145–156. DOI: `https://doi.org/10.1145/2441776.2441797`
25. `[study]` TheLadders (2018). *Eye-Tracking Study* (비동료심사 기업 보고서, N = 30 리크루터, 10주). `https://www.theladders.com`
26. `[primary]`/`[opinion]` 기업 공식 채용·기술·디자인 포털: Google (`https://design.google`, `https://careers.google.com`), Meta (`https://www.metacareers.com`), IDEO (`https://www.ideo.com`, `https://www.ideo.org`), Toss (`https://toss.im/career`, `https://toss.tech`), Kakao (`https://tech.kakao.com`, `https://careers.kakao.com`), Naver (`https://d2.naver.com`).
