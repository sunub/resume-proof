# 학술·실증 문헌 기반 이력서/포트폴리오 평가 방법론 근거 조사

> **목적**: 한국어 개발자·AI 엔지니어용 Markdown 이력서 스킬 및 포트폴리오 스킬의 평가 기준(루브릭·자동 검증·LLM-as-a-Judge 프로토콜)을 설계하기 위해, 인사심리학·노동경제학·NLP 평가·교육측정학 분야의 동료심사 논문 및 arXiv 실증 연구를 수집·정리한다.
>
> **출처 라벨 규칙**:
> - `[primary]`: 원저 방법론 기술문서·공식 가이드라인
> - `[study]`: 동료심사 학술지·학회 논문 및 arXiv 실증 연구(프리프린트 여부는 본문에 명시)
> - `[opinion]`: 비동료심사 산업 보고서·블로그 주장(비교·주의 표시 용도로만 인용)
> - `[미검증]`: 본 조사에서 원문 세부 표를 직접 열람하지 못해 정확한 단일 수치를 단정할 수 없는 항목

---

## 1. 이력서 스크리닝과 구조화 채점의 타당도 (Validity of Resume Screening & Structured Scoring)

### 1.1 선발 도구의 예측 타당도: Schmidt & Hunter (1998) vs. Sackett et al. (2022)

인사심리학의 고전적 메타분석과 2022년 전면 개정 연구는 **전통적 이력서 지표(경력 연수·학력)의 예측력이 매우 낮으며, 직무 행동에 가까운 구조화된 증거(작업 샘플·직무 지식·구조화 행동 증거)가 압도적으로 높은 타당도를 가진다**는 일관된 결론을 제시한다.

| 선발 방법 | Schmidt & Hunter (1998) 운용 타당도 ($r$) | Sackett et al. (2022) 수정 운용 타당도 ($\rho$) | 이력서/포트폴리오 평가 시사점 |
| :--- | :---: | :---: | :--- |
| 구조화 면접 (Structured interviews) | 0.51 | **0.42** (1위) | 비구조화 인상 평가 대신 행동 기준 루브릭 적용 필수 |
| 직무 지식 테스트 (Job knowledge tests) | 0.48 *(2022 논문 재인용 기준)* | **0.40** | 기술 키워드 나열보다 실제 아키텍처·트레이드오프 지식 서술 평가 |
| 경험적 키 바이오데이터 (Empirically keyed biodata) | 0.35 *(일반 바이오데이터)* | **0.38** | 과거 행동·성과를 구조화된 항목으로 기록할수록 예측력 상승 |
| 작업 샘플 테스트 (Work sample tests) | **0.54** (1위) | **0.33** | 포트폴리오(코드·데모·설계 문서·벤치마크)가 이력서 서술을 보완하는 핵심 근거 |
| 일반 인지 능력 (GMA) | 0.51 | **0.31** | 기존 과보정으로 가장 크게 하향 수정됨 |
| 비구조화 면접 (Unstructured interviews) | 0.38 *(비교 맥락, [미검증: 1998 원문 표 미직접확인])* | **0.19** | 구조화 면접(0.42)의 절반 미만 수준 |
| 경력 연수 (Years of job experience) | 0.18 | **0.07** | 단순 "N년 차" 표기는 성과 예측력이 거의 노이즈 수준 |
| 학력 연수 (Years of education) | 0.10 | *(2022 기본 재분석 제외/주의 구간)* | 학력·GPA 중심 가중치 지양 |

- **Schmidt & Hunter (1998)** `[study]` ([Psychological Bulletin / APA, 1998](https://doi.org/10.1037/0033-2909.124.2.262)): 85년간의 선발 연구를 종합해 19개 도구의 타당도를 비교했다. 단독 예측력은 작업 샘플(`0.54`), GMA(`0.51`), 구조화 면접(`0.51`), 바이오데이터(`0.35`), 경력 연수(`0.18`), 학력 연수(`0.10`) 순이었고, 다변량 조합 시 GMA+무결성 검사(`0.65`), GMA+작업 샘플(`0.63`), GMA+구조화 면접(`0.63`)이 최상위였다.
- **Sackett, Zhang, Berry, & Lievens (2022)** `[study]` ([Journal of Applied Psychology / APA, 2022](https://doi.org/10.1037/apl0000994)): 기존 메타분석들이 범위 제한(range restriction)을 체계적으로 과보정(overcorrection)하여 대부분의 타당도가 약 `0.10~0.20` 과대추정되었음을 입증했다. 특히 **경력 연수는 현직자 근속 기간과 채용 시점 사전 경력의 혼동을 분리하자 `0.07`로 급락**했다. 반면 구조화 면접(`0.42`), 직무 지식(`0.40`), 경험적 키 바이오데이터(`0.38`), 작업 샘플(`0.33`)이 여전히 최상위권을 유지했다.

### 1.2 비구조화 이력서 스크리닝의 신뢰도·타당도 결함

- **Cole, Feild, Giles, & Harris (2009)** `[study]` ([Journal of Business and Psychology / Springer, 2009](https://doi.org/10.1007/s10869-008-9086-9)): 실제 채용담당자들이 동일 이력서를 검토해 지원자의 성격(Big Five)과 역량을 추론하는 실험에서 **평가자 간 신뢰도(inter-rater reliability)가 낮고**, 실제 자기보고 성격 점수와 비교한 **준거 타당도도 대부분 결여**되어 있었다(외향성·개방성 일부 제외). 그럼에도 채용담당자의 주관적 인상이 최종 면접 추천 여부를 강하게 결정하는 "이력서 영향력의 역설"을 보고했다. `[미검증: 원문 세부 상관계수 표 미열람]`

**설계 함의**: 개발자/AI 엔지니어 이력서·포트폴리오 스킬은 "경력 연수·학력·모호한 성격 형용사"를 강조하지 않고, **직무 지식 + 과거 행동 근거(문제-의사결정-결과) + 작업 샘플(검증 가능한 아티팩트·코드·지표)** 을 구조화해 제시하도록 평가 기준을 세워야 한다.

---

## 2. 이력서 편향·감사 연구 및 시각적 스캐닝 (Resume-Bias Audits & Visual Scanning)

### 2.1 전통적 현장 감사(Correspondence Audit) 연구

- **Bertrand & Mullainathan (2004)** `[study]` ([American Economic Review / AEA, 2004](https://doi.org/10.1257/0002828042002561)): 보스턴·시카고 구인 광고에 약 **5,000건**의 가상 이력서를 발송한 현장 실험에서, 동일 스펙임에도 백인 연상 이름이 흑인 연상 이름보다 **약 50% 더 많은 면접 콜백**을 받았다.
- **Kline, Rose, & Walters (2022)** `[study]` ([The Quarterly Journal of Economics / Oxford University Press, 2022](https://doi.org/10.1093/qje/qjac024)): 미국 Fortune 500 대기업 **108개사**, **11,000개 이상** 채용 공고에 **83,000건 이상**의 가상 지원서를 발송했다. 흑인 연상 이름은 평균 **2.1%p** 낮은 연락 확률을 보였으며, 상위 5분위 차별 기업이 흑인 지원자 연락 손실의 절반 가까이를 차지해 차별이 특정 조직·평가 프로세스에 강하게 집중됨을 보였다.

### 2.2 아이트래킹 기반 이력서 열람 행동 연구

- **Lahey & Oxley (2021)** `[study]` ([Journal of Policy Analysis and Management / Wiley, 2021](https://doi.org/10.1002/pam.22281)): 약 **6,000건**의 무작위 이력서와 아이트래킹(eye-tracking)을 결합한 실험을 수행했다.
  - 널리 인용되는 **"6초 법칙"**은 *TheLadders*(2012)의 비동료심사 상업 브로슈어에서 유래한 주장(`[opinion]`)이며, 동료심사 아이트래킹 연구에서는 이력서당 평균 초기 열람 시간이 **15~18초** 수준으로 보고된다.
  - 열람자는 이력서를 선형으로 정독하지 않고 **좌상단·경력 섹션·학력 등 핵심 관심영역(AOI)** 을 빠르게 스캔한다. 또한 젊은 흑인 지원자 이력서에 유의하게 더 짧은 시각적 시간을 할애하는 등 초기 스캐닝 단계에서 휴리스틱·통계적 차별이 작동한다.

**설계 함의**: Markdown 이력서·포트폴리오는 **15~18초 초기 스캔(좌상단 핵심 요약, 프로젝트 제목·역할·핵심 지표의 즉각적 가시성)** 을 통과할 수 있는 정보 계층을 갖추어야 하며, 직무 무관 민감 속성(사진·나이·성별·가족사항 등)은 평가에서 배제·감점 대상으로 관리해야 한다.

---

## 3. LLM 기반 이력서 스크리닝 및 생성 연구 (LLM Resume-Screening Studies)

최근 2024~2025년 arXiv 및 주요 학회 연구는 LLM을 이력서 스크리닝·생성에 투입할 때의 **효율성, 인구통계 편향, 그리고 인간 채용 전문가와의 괴리**를 실증한다.

- **Wilson & Caliskan (2024)** `[study]` ([AAAI/ACM AIES 2024 / arXiv:2407.20890](https://arxiv.org/abs/2407.20890)): 대규모 텍스트 임베딩(MTE) 기반 LLM 이력서 검색 시스템에 대해 9개 직군, **300만 건 이상(over 3 million)** 의 이력서–JD 비교 감사를 수행했다. 모델은 **85.1%** 사례에서 백인 연상 이름을 유의하게 선호했고, 여성 연상 이름은 **11.1%** 에서만 선호했으며, 교차 분석에서 흑인 남성은 특정 조건에서 최대 **100%** 불이익을 받았다. 또한 **문서 길이**와 이름 빈도가 편향 크기에 직접 영향을 미쳤다.
- **Nghiem, Prindle, Zhao, & Daumé III (2024)** `[study]` ([EMNLP 2024 / arXiv:2406.12232](https://arxiv.org/abs/2406.12232)): GPT-3.5-Turbo와 Llama 3-70B-Instruct에 40개 직군, 320개 이름으로 **750,000건 이상** 프롬프트를 테스트했다. 동일 자격임에도 이름만으로 체계적 채용 추천 편향이 발생했고, 연봉 추천액이 최대 **5%** 까지 벌어졌다.
- **Armstrong, Liu, MacNeil, & Metaxa (2024)** `[study]` ([EAAMO 2024 / arXiv:2405.04412](https://arxiv.org/abs/2405.04412)): GPT-3.5를 대상으로 10개 직군 32개 이름의 **이력서 평가(Study 1)** 와 **이력서 생성(Study 2)** 을 감사했다. 특히 생성 과제에서 여성 이력서에 더 적은 경력 연수를 부여하거나 아시아계·히스패닉 이름에 고정관념적 표지(비원어민·해외 학력 등)를 자동 삽입하는 편향을 확인했다.
- **Gan, Zhang, & Mori (2024)** `[study]` ([arXiv:2401.08315, 프리프린트](https://arxiv.org/abs/2401.08315)): 문장 분류·요약·채점·의사결정으로 구성된 LLM 에이전트 이력서 스크리닝 파이프라인을 제안해, 수동 스크리닝 대비 **11배** 속도 향상과 파인튜닝 문장 분류 **F1 87.73%** 를 보고했다.
- **Lo et al. (2025)** `[study]` ([CVPR Workshops / arXiv:2504.02870](https://arxiv.org/abs/2504.02870)): 추출기(Extractor)–RAG 평가기(Evaluator)–요약기(Summarizer)–점수 포맷터(Score Formatter)의 **4-에이전트 구조**를 제안했다. 직무·기업별 기준을 RAG로 주입함으로써 정적 파인튜닝 없이 HR 전문가 평가와의 정렬 및 설명 가능성을 높였다.
- **Varshney & Ganuthula (2025)** `[study]` ([arXiv:2507.08019, 프리프린트](https://arxiv.org/abs/2507.08019)): GPT·Gemini·Claude의 이력서 평가 결과를 인간 채용 전문가 기준선과 ANOVA로 비교한 결과, **LLM과 인간 전문가 사이에 통계적으로 유의한 괴리($p < 0.01$)** 가 존재했다. 기업 맥락(대기업 vs 스타트업) 프롬프트 적응력도 모델별로 상이했다(GPT $p < 0.001$ 강하게 적응, Gemini 부분적, Claude 최소).

**설계 함의**:
1. 이력서·포트폴리오 평가 시 **개인식별·인구통계 정보 마스킹(blind evaluation)** 과 **문서 길이 통제**가 필요하다.
2. 단일 LLM의 직관적 점수 부여는 인간 전문가와 괴리되므로($p < 0.01$), **JD·직무 컨텍스트를 명시적으로 주입(RAG/기준표)** 하고 **추출→사실검증→루브릭 채점**으로 단계를 분리해야 한다.

---

## 4. LLM-as-a-Judge 신뢰도, 편향, 루브릭 채점 및 다중 샘플/패널 전략

### 4.1 인간 일치도와 4대 핵심 편향

- **Zheng et al. (2023) — MT-Bench & Chatbot Arena** `[study]` ([NeurIPS 2023 / arXiv:2306.05685](https://arxiv.org/abs/2306.05685)): 80개 멀티턴 개방형 질문(MT-Bench)과 크라우드소싱 선호 데이터(Chatbot Arena)에서 GPT-4 심사자는 인간 선호와 **80% 초과(조건별 ~81%~85.5%)** 일치했으며, 이는 **인간 평가자 간 일치율(약 81%)** 과 동등했다. 그러나 4가지 구조적 편향·한계를 규명했다.
  1. **위치 편향(Position bias)**: 근접 응답 쌍대 비교 시 GPT-4의 순서 일관성은 약 **65%** 수준에 그쳤으며, GPT-3.5·Claude-v1은 순서에 따라 훨씬 크게 흔들렸다.
  2. **장황함 편향(Verbosity bias)**: 의미 없는 내용을 덧붙이는 반복 목록 공격(repetitive list attack)에서 GPT-3.5·Claude-v1은 **91% 이상** 속았다(GPT-4는 상대적으로 강건).
  3. **자기 선호 편향(Self-enhancement bias)**: GPT-4는 자사 출력을 약 **10%** 더 높게 평가했고, Claude-v1은 특정 평가에서 약 **25%** 높은 자기 선호를 보였다.
  4. **복합 추론 한계**: 참조 정답(reference) 없이 코드·수학·복잡 논리를 단독 검증할 때 오판율이 높다.

- **Wang et al. (2024, arXiv 2023) — FairEval** `[study]` ([ACL 2024 / arXiv:2305.17926](https://arxiv.org/abs/2305.17926)): 위치 편향의 극단적 사례로, ChatGPT를 평가자로 쓸 때 응답 순서만 조작해도 하위 모델(Vicuna-13B)이 **80개 질의 중 66개**에서 ChatGPT를 이기도록 조작할 수 있음을 보였다. 완화책으로 3단계 보정(**FairEval**)을 제시했다.
  - **MEC (Multiple Evidence Calibration)**: 점수 산출 *전에* 복수의 평가 근거와 추론을 먼저 생성.
  - **BPC (Balanced Position Calibration)**: 후보 순서를 맞바꾸어 2회 평가 후 평균 집계.
  - **HITLC (Human-in-the-Loop Calibration)**: 순서 변동 엔트로피(BPDE)가 높은 모호 사례만 인간 검수로 라우팅.

- **Panickssery, Bowman, & Feng (2024)** `[study]` ([NeurIPS 2024 Oral / arXiv:2404.13076](https://arxiv.org/abs/2404.13076)): LLM의 자기 선호가 **자기 텍스트 인식(self-recognition)** 능력과 선형으로 비례함을 입증했다. GPT-3.5(XSum)에서 파인튜닝 전 자기 인식–자기 선호 상관은 **Kendall's $\tau = 0.41$** 이었고, 500개 예시로 자기 인식을 파인튜닝하자 인식 정확도가 **90% 초과**, 상관이 **$\tau \approx 0.74$** 로 상승했다.
  - **핵심 교훈**: 이력서/포트폴리오를 생성한 모델과 **동일 패밀리 모델로 단독 평가하면 자기 선호 편향이 체계적으로 개입**한다.

- **Stureborg, Alikaniotis, & Suhara (2024)** `[study]` ([arXiv:2405.01724, 프리프린트](https://arxiv.org/abs/2405.01724)): SummEval 실험에서 LLM 평가자가 **친숙성 편향(낮은 perplexity 문구 선호)**, **점수 분포 편향(rating skew)**, 다중 항목 동시 채점 시 **앵커링 효과(anchoring effect)**, 그리고 **낮은 샘플 간 일관성(inter-sample agreement)** 및 사소한 프롬프트 변형 민감성을 보임을 규명했다.
  - **핵심 교훈**: 여러 루브릭 항목을 한 번의 호출에서 연달아 채점하면 앞 항목 점수가 뒤 항목에 앵커링되므로, **차원별 독립 호출(또는 기준 분리)** 이 유리하다.

### 4.2 루브릭 기반 채점, 다중 샘플링 및 배심원단(Jury) 전략

- **Liu et al. (2023) — G-Eval** `[study]` ([EMNLP 2023 / arXiv:2303.16634](https://arxiv.org/abs/2303.16634)): 평가 기준에서 Chain-of-Thought(CoT) 채점 절차를 자동 생성한 뒤 폼 채우기(form-filling) 방식으로 점수를 매기고, 출력 토큰 확률로 가중 평균한 연속 점수를 산출한다.
  - 토큰 확률(logprob)에 직접 접근할 수 없을 때는 **`temperature=1, top_p=1`로 $n = 20$회 샘플링**해 확률 분포를 근사했다.
  - GPT-4 기반 G-Eval의 인간 상관(Spearman)은 **SummEval `0.514`**, **Topical-Chat `0.588`** 로 기존 신경망 평가기(예: UniEval `0.417`)를 큰 폭으로 앞섰다. 단, LLM 생성 텍스트를 인간 작성 텍스트보다 선호하는 편향이 함께 관찰되었다.

- **Kim et al. (2024) — Prometheus 2** `[study]` ([EMNLP 2024 / arXiv:2405.01535](https://arxiv.org/abs/2405.01535)): 사용자 정의 **1~5점 루브릭**과 참조 기준을 입력받아 **서술형 피드백을 먼저 생성한 뒤 점수를 매기는** 직접 채점(Direct Assessment)과 쌍대 비교(Pairwise Ranking)를 통합했다. 인간 및 GPT-4/Claude-3-Opus 기준과의 Pearson 상관이 벤치마크별 **약 `0.6~0.7`**(타 오픈소스 평가 모델 대비 `0.2` 이상 우위), 쌍대 비교 인간 일치 정확도 **`72%~85%`** 를 기록했다.

- **Verga et al. (2024) — PoLL (Panel of LLM Evaluators)** `[study]` ([arXiv:2404.18796, 프리프린트](https://arxiv.org/abs/2404.18796)): 단일 대형 모델(GPT-4) 대신 **서로 다른 모델 패밀리 3종(Cohere Command R, Anthropic Claude 3 Haiku, OpenAI GPT-3.5-Turbo)** 으로 배심원단(Jury)을 구성하고 max-voting 또는 평균 풀링으로 집계했다.
  - 인간 주석과의 **Cohen's $\kappa$** 에서 단일 GPT-4를 상회: Natural Questions **~0.76**, TriviaQA **~0.91**, HotpotQA **~0.87** 을 달성하면서 비용은 **7배 이상 절감**하고 모델 내 자기 편향(intra-model bias)을 완화했다.

---

## 5. 평가자 간 일치도(IRR) 지표 및 권장 평가자·샘플 수

### 5.1 주요 지표별 해석 임계값

| 지표 | 적용 척도·상황 | 임계값 기준 | 출처 |
| :--- | :--- | :--- | :--- |
| **Cohen's $\kappa$** (고전 기준) | 2인(또는 LLM vs 인간) 범주형·이진 판정 | `<0.00` Poor / `0.00–0.20` Slight / `0.21–0.40` Fair / `0.41–0.60` Moderate / `0.61–0.80` Substantial / `0.81–1.00` Almost perfect *(편의 기준)* | Landis & Koch (1977) `[study]` ([Biometrics](https://doi.org/10.2307/2529310)) |
| **Cohen's $\kappa$** (엄격 기준) | 고위험·실무 의사결정(임상·채용 등) | `0.00–0.20` None / `0.21–0.39` Minimal / `0.40–0.59` Weak / `0.60–0.79` Moderate / **`0.80–0.90` Strong** / **`>0.90` Almost perfect** | McHugh (2012) `[study]` ([Biochemia Medica](https://doi.org/10.11613/BM.2012.031)) |
| **Krippendorff's $\alpha$** | 다수 평가자, 결측치 허용, **서열(1~5점 루브릭)·등간** 척도 | **`>= 0.80` 확정 결론 허용** / **`0.667–0.799` 탐색·잠정 결론만 허용** / `< 0.667` 신뢰 불가(루브릭 재설계) | Krippendorff (2011) `[primary]` ([UPenn ScholarlyCommons](https://repository.upenn.edu/asc_papers/43)) |
| **ICC** (급내상관계수, 95% CI 기준) | 연속 점수(가중 총점, G-Eval 점수) | `< 0.50` Poor / `0.50–0.75` Moderate / **`0.75–0.90` Good** / **`> 0.90` Excellent** | Koo & Li (2016) `[study]` ([J. Chiropractic Medicine](https://doi.org/10.1016/j.jcm.2016.02.012)) |

### 5.2 권장 평가자 수 및 샘플 수 요약

문헌상 근거를 종합하면, resume/portfolio 스킬의 평가 체계를 캘리브레이션하고 운영할 때 권장되는 수치는 다음과 같다.

1. **루브릭·평가기 캘리브레이션(인간 기준선 구축)**: **최소 30개의 이질적(heterogeneous) 문서 샘플**과 **최소 3명의 독립 평가자(raters)** 를 권장한다([Koo & Li, 2016](https://doi.org/10.1016/j.jcm.2016.02.012) `[study]`). 1~5점 서열 루브릭 일치도는 **Krippendorff's $\alpha \ge 0.80$**(초기 탐색 단계 최소 `0.667`)을 목표로 한다([Krippendorff, 2011](https://repository.upenn.edu/asc_papers/43) `[primary]`).
2. **자동 LLM-as-a-Judge 운영(단일 문서 평가)**:
   - **모델 구성**: 자기 선호 편향([Panickssery et al., 2024](https://arxiv.org/abs/2404.13076) `[study]`)을 차단하기 위해 **생성 모델과 다른 패밀리를 포함한 최소 3종 이종 모델 패널(PoLL)** 을 권장한다([Verga et al., 2024](https://arxiv.org/abs/2404.18796) `[study]`).
   - **반복 샘플링 / 순서 보정**:
     - 쌍대 비교(A/B 버전 비교) 시 **양방향 2회 스왑(BPC)** 필수([Zheng et al., 2023](https://arxiv.org/abs/2306.05685); [Wang et al., 2024](https://arxiv.org/abs/2305.17926) `[study]`).
     - 단일 모델에서 연속 점수 분포를 근사할 때 G-Eval은 **$n = 20$회 샘플링**을 사용했다([Liu et al., 2023](https://arxiv.org/abs/2303.16634) `[study]`). 실무 비용 제약 시 logprob 가중 또는 **3모델 패널 × 저온도 근거 우선 채점(MEC)** 으로 분산을 통제하고, 모델 간 점수 차가 1점을 초과하거나 순서 스왑 시 판정이 뒤집히는(고엔트로피) 경우에만 인간 검토(HITLC)로 라우팅한다([Wang et al., 2024](https://arxiv.org/abs/2305.17926) `[study]`).

---

## 6. 사실성 및 주장 검증 지표 (Factuality & Claim-Verification Metrics)

이력서·포트폴리오 생성 스킬에서 가장 치명적인 실패 모드는 **없는 수치·역할·기술 스택을 지어내는 환각(hallucination)과 과장**이다. 장문 사실성 평가 문헌은 이를 **원자적 주장 분해 → 근거 대조** 파이프라인으로 정량화한다.

- **FActScore — Min et al. (2023)** `[study]` ([EMNLP 2023 / arXiv:2305.14251](https://arxiv.org/abs/2305.14251)): 장문 생성물(전기문)을 문맥 독립적인 **원자적 사실(atomic facts)** 로 분해한 뒤, 신뢰 출처에 의해 지지되는 비율($\text{Supported} / \text{Total}$)을 계산한다.
  - 인간 주석 **183명** 인물 전기(추가 미라벨 **500명** 평가)로 검증했으며, 검색+LLM 자동 추정기가 인간 평가 대비 **오차율 2% 미만**, 추정기 간 Pearson 상관 **~0.99** 를 달성했다.
- **SAFE — Wei et al. (2024)** `[study]` ([Google DeepMind / arXiv:2403.18802](https://arxiv.org/abs/2403.18802)): 원자적 사실 분해 후 검색 기반 다단계 검증을 수행하며, 정밀도(환각 억제)와 기대 정보량 $K$ 대비 재현율(내용 충실도)을 결합한 **`F1@K`** 지표를 제안했다.
  - 약 **16,000개** 사실 단위에서 크라우드소싱 인간 주석가와 **72% 일치**했고, 불일치 100건 재검증에서 **SAFE가 76% 승률**을 보이며 비용은 인간 대비 **20배 이상** 절감했다.
- **VeriScore — Song, Kim, & Iyyer (2024)** `[study]` ([Findings of EMNLP 2024 / arXiv:2406.19276](https://arxiv.org/abs/2406.19276)): FActScore·SAFE가 모든 문장을 검증 대상 사실로 간주해 의견·서술을 부당 감점하는 한계를 보완했다. **검증 가능한 주장(verifiable claims)만 선별 추출**하고 문장 간 문맥을 유지한 채 근거 일치 여부를 판정한다.

**설계 함의**: 이력서/포트폴리오의 Markdown 산출물에서 **검증 가능한 주장(기간, 직함, 기술 스택, 정량 성과, 본인 기여 범위, 링크·아티팩트)** 만 선별 추출(VeriScore 방식)한 뒤, 사용자의 원천 입력(경력 메모, GitHub 저장소, 프로젝트 문서)을 지식 출처로 삼아 **원자적 사실 정밀도(FActScore 방식)를 산출**해야 한다. 환각·근거 미확인 수치는 **0건(정밀도 100% 또는 미확인 주장 명시적 표시)** 을 하드 게이트로 두는 것이 안전하다.

---

## 7. 이해도 기반 문서 평가 (Comprehension-Based Evaluation of Documents)

표면 토큰 일치(ROUGE)나 단순 가독성 점수만으로는 "채용담당자나 기술면접관이 이 문서를 읽고 지원자의 역량을 정확히 이해할 수 있는가"를 측정할 수 없다. NLP의 **QA 기반 이해도 평가**와 앞서 본 **아이트래킹 스캐닝 연구**가 직접적인 평가 프레임을 제공한다.

- **QuestEval — Scialom et al. (2021)** `[study]` ([EMNLP 2021 / arXiv:2103.12693](https://arxiv.org/abs/2103.12693)): 참조 정답 없이(reference-less) 원천 문서와 생성 요약문 사이에서 질문생성(QG)과 질의응답(QA)을 양방향으로 수행해 정답 토큰 F1으로 **사실 일관성(정밀도)** 과 **핵심 정보 보존율(재현율)** 을 통합 측정했다. ROUGE·BERTScore 대비 인간 평가(일관성·응집성·유창성·관련성)와의 상관을 크게 높였다.
- **QAEval — Deutsch, Bedrax-Weiss, & Roth (2021)** `[study]` ([TACL 2021 / arXiv:2010.00490](https://arxiv.org/abs/2010.00490)): 기준 정보에서 생성한 핵심 질문을 후보 문서만으로 얼마나 정확히 답할 수 있는지 측정해, 인간 정보단위 평가(Pyramid Method)의 상한에 근접하는 콘텐츠 품질 평가를 구현했다.

**설계 함의**: 개발자 이력서·포트폴리오에 이해도 기반 평가를 적용할 때는 **"채용/기술면접 핵심 질문 세트"(예: 풀려던 문제, 본인의 구체적 역할·기여, 기술 선택의 트레이드오프, 검증 방법·정량 성과, 장애·한계 대응)** 를 외부 심사자(또는 QA 모델)가 **오직 생성된 Markdown 문서만 보고** 답하도록 테스트하고, 원천 입력(Ground Truth)과의 답변 일치율(Precision/Recall F1)로 **정보 전달력 및 핵심 누락 여부**를 측정할 수 있다.

---

## 8. 루브릭 앵커 설계 (Design of Rubric Anchors)

루브릭의 신뢰도는 척도 문구의 모호성을 얼마나 제거했는지에 달려 있다.

- **Smith & Kendall (1963) — BARS** `[study]` ([Journal of Applied Psychology / APA, 1963](https://doi.org/10.1037/h0047060)): **행동 기준 평정척도(Behaviorally Anchored Rating Scales, BARS)** 를 제안했다. 도메인 전문가들이 구체적 행동 사례를 수집하고 독립적으로 재번역(retranslation)·척도화해 모호하지 않은 행동 앵커를 구축함으로써 평가자 편향과 기준 해석 불일치를 줄였다.
- **Jonsson & Svingby (2007)** `[study]` ([Educational Research Review / Elsevier, 2007](https://doi.org/10.1016/j.edurev.2007.05.002)): **75편**의 실증 연구를 체계적으로 고찰했다.
  - 루브릭은 **분석적(analytic)** 이고 **과제 특화적(topic/task-specific)** 일 때, 그리고 **구체적 예시(exemplars) 및 평가자 훈련**과 결합할 때 채점 신뢰도를 높인다.
  - 실증 문헌 전반에서 루브릭 사용 시 정확 일치율(exact agreement)은 대체로 **55%~75%** 범위에 분포하며, $\pm 1$점 이내 인접 일치율(adjacent agreement)은 훨씬 높게 나타난다.
- **Brookhart (2018)** `[study]` ([Frontiers in Education / Frontiers, 2018](https://doi.org/10.3389/feduc.2018.00022)): 2005~2017년 고등교육 루브릭 연구를 검토했다.
  - 단일 총괄(holistic) 점수보다 **분석적(analytic)** 루브릭이 진단·피드백에 유리하며, 척도 단계는 **4~5단계**가 가장 일반적이다(최소 3단계 필요; **5단계 초과는 평가자가 안정적으로 변별하기 어려워 오히려 신뢰도를 저하**).
  - 단순 형용사 평정("매우 우수/보통/미흡")이 아니라 각 점수에서 산출물에 실제로 관찰되는 특성을 서술한 **서술적 행동 앵커(descriptive performance level descriptions)** 를 사용해야 한다.

---

## 9. 참고문헌 목록

1. Schmidt, F. L., & Hunter, J. E. (1998). *Psychological Bulletin*, 124(2), 262–274. https://doi.org/10.1037/0033-2909.124.2.262 `[study]`
2. Sackett, P. R., Zhang, C., Berry, C. M., & Lievens, F. (2022). *Journal of Applied Psychology*, 107(11), 2040–2068. https://doi.org/10.1037/apl0000994 `[study]`
3. Cole, M. S., Feild, H. S., Giles, W. F., & Harris, S. G. (2009). *Journal of Business and Psychology*, 24(1), 5–18. https://doi.org/10.1007/s10869-008-9086-9 `[study]`
4. Bertrand, M., & Mullainathan, S. (2004). *American Economic Review*, 94(4), 991–1013. https://doi.org/10.1257/0002828042002561 `[study]`
5. Kline, P. M., Rose, E. K., & Walters, C. R. (2022). *The Quarterly Journal of Economics*, 137(4), 1963–2036. https://doi.org/10.1093/qje/qjac024 `[study]`
6. Lahey, J. N., & Oxley, D. R. (2021). *Journal of Policy Analysis and Management*, 40(4), 1083–1119. https://doi.org/10.1002/pam.22281 `[study]`
7. Wilson, K., & Caliskan, A. (2024). AAAI/ACM AIES 2024. https://arxiv.org/abs/2407.20890 `[study]`
8. Nghiem, H., Prindle, J. J., Zhao, J., & Daumé III, H. (2024). EMNLP 2024. https://arxiv.org/abs/2406.12232 `[study]`
9. Armstrong, L., Liu, A., MacNeil, S., & Metaxa, D. (2024). EAAMO 2024. https://arxiv.org/abs/2405.04412 `[study]`
10. Gan, C., Zhang, Q., & Mori, T. (2024). arXiv preprint. https://arxiv.org/abs/2401.08315 `[study]`
11. Lo, F. P.-W., Qiu, J., Wang, Z., Yu, H., Chen, Y., Zhang, G., & Lo, B. (2025). CVPR Workshops. https://arxiv.org/abs/2504.02870 `[study]`
12. Varshney, & Ganuthula (2025). arXiv preprint. https://arxiv.org/abs/2507.08019 `[study]`
13. Zheng, L., et al. (2023). NeurIPS 2023. https://arxiv.org/abs/2306.05685 `[study]`
14. Wang, P., et al. (2024; arXiv 2023). ACL 2024. https://arxiv.org/abs/2305.17926 `[study]`
15. Liu, Y., et al. (2023). EMNLP 2023. https://arxiv.org/abs/2303.16634 `[study]`
16. Panickssery, A., Bowman, S. R., & Feng, S. (2024). NeurIPS 2024 Oral. https://arxiv.org/abs/2404.13076 `[study]`
17. Stureborg, R., Alikaniotis, D., & Suhara, Y. (2024). arXiv preprint. https://arxiv.org/abs/2405.01724 `[study]`
18. Kim, S., et al. (2024). EMNLP 2024. https://arxiv.org/abs/2405.01535 `[study]`
19. Verga, P., et al. (2024). arXiv preprint. https://arxiv.org/abs/2404.18796 `[study]`
20. Landis, J. R., & Koch, G. G. (1977). *Biometrics*, 33(1), 159–174. https://doi.org/10.2307/2529310 `[study]`
21. McHugh, M. L. (2012). *Biochemia Medica*, 22(3), 276–282. https://doi.org/10.11613/BM.2012.031 `[study]`
22. Krippendorff, K. (2011). *Computing Krippendorff's Alpha-Reliability*, University of Pennsylvania ScholarlyCommons. https://repository.upenn.edu/asc_papers/43 `[primary]`
23. Koo, T. K., & Li, M. Y. (2016). *Journal of Chiropractic Medicine*, 15(2), 155–163. https://doi.org/10.1016/j.jcm.2016.02.012 `[study]`
24. Min, S., et al. (2023). EMNLP 2023. https://arxiv.org/abs/2305.14251 `[study]`
25. Wei, J., et al. (2024). Google DeepMind / arXiv. https://arxiv.org/abs/2403.18802 `[study]`
26. Song, Y., Kim, Y., & Iyyer, M. (2024). Findings of EMNLP 2024. https://arxiv.org/abs/2406.19276 `[study]`
27. Scialom, T., et al. (2021). EMNLP 2021. https://arxiv.org/abs/2103.12693 `[study]`
28. Deutsch, D., Bedrax-Weiss, T., & Roth, D. (2021). *TACL*, 2021. https://arxiv.org/abs/2010.00490 `[study]`
29. Smith, P. C., & Kendall, L. M. (1963). *Journal of Applied Psychology*, 47(2), 149–155. https://doi.org/10.1037/h0047060 `[study]`
30. Jonsson, A., & Svingby, G. (2007). *Educational Research Review*, 2(2), 130–144. https://doi.org/10.1016/j.edurev.2007.05.002 `[study]`
31. Brookhart, S. M. (2018). *Frontiers in Education*, 3, 22. https://doi.org/10.3389/feduc.2018.00022 `[study]`

---

## resume/portfolio 평가 루브릭에 쓸 수 있는 항목 제안

아래 표는 위 학술·실증 근거를 한국어 개발자·AI 엔지니어 Markdown 이력서 및 포트폴리오 스킬 평가 체계로 번역한 제안이다. 논문에서 직접 보고된 통계 기준은 그대로 인용하고, 스킬 운영용으로 제안한 목표치는 `[설계 제안]`으로 구분 표기했다.

| 항목 (Item) | 측정 방법 (How to Measure) | 권장 임계값 (Threshold) | 근거 출처 (Source) |
| :--- | :--- | :--- | :--- |
| **1. 원자적 사실 정밀도 (환각·과장 방지, Hard Gate)** | 생성된 Markdown에서 검증 가능한 사실 주장(수치·기간·역할·기술스택·아티팩트 링크)만 선별 추출(VeriScore)한 뒤, 사용자 원천 입력·저장소 문서와 1:1 대조해 지지 비율 산출(FActScore). | `[설계 제안]` **Supported = 100%** (임의 생성 수치/경력 **0건**, 미확인 항목은 명시적 플레이스홀더 처리) *(참고: FActScore 자동 추정기 인간 대비 오차 < 2%, SAFE 인간 일치 72%)* | Min et al. (2023) `[study]` ([arXiv:2305.14251](https://arxiv.org/abs/2305.14251)); Song et al. (2024) `[study]` ([arXiv:2406.19276](https://arxiv.org/abs/2406.19276)); Wei et al. (2024) `[study]` ([arXiv:2403.18802](https://arxiv.org/abs/2403.18802)) |
| **2. 직무 행동·작업샘플 근거 밀도 (Structure & Work-Sample Signal)** | **분석적 4~5단계(1~5점) BARS 루브릭**으로 각 프로젝트·경력이 단순 연수·키워드 나열이 아닌 **문제→의사결정/트레이드오프→구현·검증→성과/작업샘플(코드·데모·벤치마크)** 구조를 갖추었는지 차원별 독립 채점. | 척도 **4~5단계**(Brookhart 2018); `[설계 제안]` 차원별 평균 ≥ 4.0/5.0, 대표 프로젝트 3점 미만 0건 *(근거: 구조화 면접 ρ=0.42·직무지식 0.40·작업샘플 0.33 vs 경력 연수 0.07)* | Sackett et al. (2022) `[study]` ([DOI](https://doi.org/10.1037/apl0000994)); Schmidt & Hunter (1998) `[study]` ([DOI](https://doi.org/10.1037/0033-2909.124.2.262)); Smith & Kendall (1963) `[study]` ([DOI](https://doi.org/10.1037/h0047060)); Brookhart (2018) `[study]` ([DOI](https://doi.org/10.3389/feduc.2018.00022)) |
| **3. 직무 맥락(JD) 적합성 및 핵심 정보 포괄성 (Context-Aware Relevance)** | 타깃 JD(또는 직무 기준표)를 평가 컨텍스트로 주입(RAG/기준표)하고, 원천 입력에 존재하는 JD 핵심 요건이 누락되지 않았는지 + 불필요 패딩이 없는지 `F1@K` 방식으로 측정. | `[설계 제안]` 원천 보유 필수요건 커버리지 ≥ 85%, 반복·장황 패딩 감점 *(근거: LLM은 인간 기준과 유의 괴리 p < 0.01 및 반복 목록 장황함 공격 취약 > 91%[GPT-3.5/Claude-v1])* | Lo et al. (2025) `[study]` ([arXiv:2504.02870](https://arxiv.org/abs/2504.02870)); Varshney & Ganuthula (2025) `[study]` ([arXiv:2507.08019](https://arxiv.org/abs/2507.08019)); Wei et al. (2024) `[study]` ([arXiv:2403.18802](https://arxiv.org/abs/2403.18802)); Zheng et al. (2023) `[study]` ([arXiv:2306.05685](https://arxiv.org/abs/2306.05685)) |
| **4. 독자 이해도 QA 검증 (Comprehension-Based QA Score)** | 원천 입력을 보지 않은 평가자(QA 모델/인간)가 생성된 Markdown만 읽고 핵심 5문항(해결 문제, 본인 기여, 기술 트레이드오프, 검증 지표, 아티팩트 위치)에 답변한 뒤 원천 사실과 답변 F1 측정. | `[설계 제안]` 핵심 5문항 정답률 ≥ 80%, 대표 프로젝트 답변 불가 0건 *(근거: QA 기반 평가가 ROUGE 대비 인간 상관 및 Pyramid 상한에 근접)* | Scialom et al. (2021) `[study]` ([arXiv:2103.12693](https://arxiv.org/abs/2103.12693)); Deutsch et al. (2021) `[study]` ([arXiv:2010.00490](https://arxiv.org/abs/2010.00490)) |
| **5. 초기 15~18초 스캔 가시성 및 정보 계층 (Scannability & AOI Hierarchy)** | Markdown 상단 관심영역(첫 화면·요약)에 타깃 직무·핵심 역량·대표 정량 성과·증거 링크가 배치되었는지 정적 규칙(헤딩 구조·불릿 길이) 및 시간 제한 스캔으로 검증. | **15~18초** 초기 스캔 기준(Lahey & Oxley 2021); `[설계 제안]` 상단 영역 내 타깃 직무·대표 성과·아티팩트 링크 100% 노출 | Lahey & Oxley (2021) `[study]` ([DOI](https://doi.org/10.1002/pam.22281)); Zheng et al. (2023) `[study]` ([arXiv:2306.05685](https://arxiv.org/abs/2306.05685)) |
| **6. 편향 유발 속성 배제 및 블라인드 안전성 (Bias & Privacy Hygiene)** | 생성물에 직무 무관 민감 속성·고정관념 문구가 임의 삽입되지 않았는지 검사하고, LLM 평가 전 이름·식별자를 마스킹하며 이름 치환 반사실 테스트 수행. | `[설계 제안]` 임의 삽입 민감 속성 **0건**, 이름 치환 전후 점수 차이 **0점** *(근거: LLM 이름 기반 백인 선호 85.1%·여성 선호 11.1%, 연봉 추천 최대 5% 격차, 생성 시 고정관념 삽입)* | Armstrong et al. (2024) `[study]` ([arXiv:2405.04412](https://arxiv.org/abs/2405.04412)); Wilson & Caliskan (2024) `[study]` ([arXiv:2407.20890](https://arxiv.org/abs/2407.20890)); Nghiem et al. (2024) `[study]` ([arXiv:2406.12232](https://arxiv.org/abs/2406.12232)); Bertrand & Mullainathan (2004) `[study]` ([DOI](https://doi.org/10.1257/0002828042002561)) |
| **7. LLM-as-a-Judge 편향 완화 프로토콜 (Judge Anti-Bias Protocol)** | ① 생성 모델과 다른 패밀리 포함 **이종 3모델 패널(PoLL)**, ② 점수 전 복수 근거 선행 생성(**MEC**), ③ 차원별 독립 호출(앵커링 방지), ④ A/B 비교 시 **양방향 2회 스왑(BPC)** 적용. | **이종 3모델 패널**(PoLL, κ 0.76~0.91); 단일 모델 확률 근사 시 **$n = 20$회**(G-Eval); `[설계 제안]` 스왑 판정 불일치 또는 패널 점수 차 > 1점 시 **인간 검수(HITLC)** 라우팅 | Verga et al. (2024) `[study]` ([arXiv:2404.18796](https://arxiv.org/abs/2404.18796)); Panickssery et al. (2024) `[study]` ([arXiv:2404.13076](https://arxiv.org/abs/2404.13076)); Wang et al. (2024) `[study]` ([arXiv:2305.17926](https://arxiv.org/abs/2305.17926)); Stureborg et al. (2024) `[study]` ([arXiv:2405.01724](https://arxiv.org/abs/2405.01724)); Liu et al. (2023) `[study]` ([arXiv:2303.16634](https://arxiv.org/abs/2303.16634)); Kim et al. (2024) `[study]` ([arXiv:2405.01535](https://arxiv.org/abs/2405.01535)) |
| **8. 평가 체계 캘리브레이션 신뢰도 (Meta-Reliability Gate)** | 루브릭·LLM 평가기 배포 전 **최소 30개의 이질적 문서 샘플**에 대해 **최소 3명의 독립 인간 평가자**와 LLM 패널 간 일치도 산출(예시·exemplars 포함). | **샘플 ≥ 30, 평가자 ≥ 3**(Koo & Li 2016); 서열 **Krippendorff's $\alpha \ge 0.80$**(잠정 최소 `0.667`); 이진 **Cohen's $\kappa \ge 0.80$**(McHugh Strong, Landis & Koch Substantial `0.61`); 연속 **ICC ≥ 0.75**(우수 `> 0.90`); 루브릭 정확 일치 참고 범위 **55%~75%**(Jonsson & Svingby 2007) | Krippendorff (2011) `[primary]` ([UPenn](https://repository.upenn.edu/asc_papers/43)); McHugh (2012) `[study]` ([DOI](https://doi.org/10.11613/BM.2012.031)); Landis & Koch (1977) `[study]` ([DOI](https://doi.org/10.2307/2529310)); Koo & Li (2016) `[study]` ([DOI](https://doi.org/10.1016/j.jcm.2016.02.012)); Jonsson & Svingby (2007) `[study]` ([DOI](https://doi.org/10.1016/j.edurev.2007.05.002)) |
