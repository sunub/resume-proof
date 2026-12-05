# 좋은 개발자·AI 엔지니어 이력서의 근거 기반 기준 조사

> **조사 목적**: 한국어 개발자·AI 엔지니어용 이력서(`resume`) 및 포트폴리오(`portfolio`) 평가 스킬(Markdown 출력)의 평가 루브릭 설계를 위해, 검증 가능한 1차 자료·실증 연구·국내외 기업 채용 가이드를 수집·교차 검증한다.
>
> **라벨 범례**
> - `[primary]`: 기업 공식 채용 페이지·엔지니어링 블로그·공식 영상·대학 커리어센터 가이드 등 1차 원천 자료
> - `[study]`: 피어리뷰 학술 논문, arXiv 프리프린트, 표본이 공개된 대규모 실증 조사·설문(비피어리뷰 기업 리서치는 한계를 별도 명시)
> - `[opinion]`: 1차 정량 근거 없이 업계 관행·현직자 경험·블로그 해석으로 통용되는 견해 또는 검증 불가 항목

---

## 1. 글로벌 빅테크 공식 채용·이력서 기준

### 1.1 Google — X-Y-Z 공식과 간결한 구조
- **X-Y-Z 성과 서술 공식** `[primary]`: 전 Google People Operations SVP Laszlo Bock은 2014년 LinkedIn Pulse 기고에서 *"Accomplished [X] as measured by [Y], by doing [Z]"* 공식을 제시했다. 능동 동사(active verb)로 시작하고, 성과를 수치화하며, 비교 기준선(baseline)을 함께 제시하고, 달성 방법(Z)을 구체화할 것을 요구한다. 또한 *"이력서의 유일한 목적은 면접 기회를 얻는 것(the sole purpose of a resume is to get you an interview)"*이라고 명시했다.
  - 출처: Laszlo Bock, *"My Personal Formula for a Winning Resume"*, LinkedIn Pulse, 2014, https://www.linkedin.com/pulse/20140929001534-24454816-my-personal-formula-for-a-winning-resume
- **Google 공식 채용·이력서 작성 가이드** `[primary]`: Google 공식 채용 페이지와 Life at Google 공식 YouTube 영상(*"Create Your Resume for Google: Tips and Advice"*, 2019년 6월 24일 공개)은 다음 원칙을 제시한다.
  - **분량**: 학생·주니어는 **1페이지**, 경력직은 **최대 2페이지** 권장(모든 줄이 존재 이유를 증명해야 함).
  - **포맷**: PDF 제출 권장(기기·OS 간 레이아웃 고정), 역연대순(reverse-chronological), 단일 컬럼·단순 레이아웃, 10–12pt 표준 서체, 사진·과도한 그래픽·텍스트박스 지양.
  - **기술 직군 특화**: 사용 프로그래밍 언어, 시스템 규모 지표(예: DAU 등 트래픽/데이터 규모), 코드 저장소(GitHub 등) 및 주요 오픈소스 프로젝트 링크 포함 권장.
  - 출처: Google Careers, *"How we hire"*, Google, 상시 업데이트(열람 기준 2026), https://www.google.com/about/careers/applications/how-we-hire ; Life at Google, *"Create Your Resume for Google: Tips and Advice"*, YouTube, 2019, https://www.youtube.com/watch?v=N_3uQkDRxLg

### 1.2 Amazon — 16개 리더십 원칙(LPs) 정합성과 수치·규모
- **Amazon 리크루터 공식 가이드** `[primary]`: Amazon 공식 뉴스룸(About Amazon)의 리크루터 작성 가이드는 다음을 요구한다.
  - 직무 기술서(JD) 복사·단순 책임 나열 금지 → 본인이 주도·개선·구축한 **성과와 규모(예산, 사용자 수, 지연시간 감소율 등)**를 수치로 증명.
  - 단순하고 텍스트 중심의 흑백·단일 컬럼 포맷(그래픽·장식·사진·복잡한 다단 배제 — 현지 차별금지법 준수 및 Workday 등 ATS 호환).
  - 채용 공고의 기본/우대 자격요건(Basic/Preferred Qualifications)에 맞춘 키워드 정합성 확보.
  - 출처: Amazon Staff / Recruiter Guide, *"Resume writing tips from an Amazon recruiter"*, About Amazon, 발행 연도 페이지상 미확인(상시 운영), https://www.aboutamazon.com/news/workplace/resume-writing-tips-from-an-amazon-recruiter
- **16개 Leadership Principles(LPs)와 STAR 연계** `[opinion]`: 이력서에 LP 명칭을 억지로 라벨링하기보다 면접(Loop)에서 STAR 구조로 확장 가능한 행동 사례를 불릿에 녹여야 하며, 기업 직군은 커버레터를 받지 않으므로 이력서 단독으로 설득력을 갖춰야 한다는 실무 조언이 통용된다. (공식 페이지에서 커버레터 미접수·분량 1~2페이지 세부 규칙의 원문 확인은 제한적이어서 `[opinion]`으로 분류)

### 1.3 Meta — 개인 기여도(Individual Ownership)와 JD 정합성
- **Meta 공식 채용 프로세스** `[primary]`: Meta는 자체 채용 포털 프로파일을 통해 지원서를 접수·검토하며, 공고별 자격요건과 직무 역량 일치 여부를 기준으로 초기 스크리닝을 진행한다.
  - 출처: Meta Careers, *"Hiring Process"*, Meta, 상시 업데이트, https://metacareers.com/hiring-process
- **팀 성과 속 개인 기여 분리** `[opinion]`: 대규모 팀 프로젝트에서도 팀 전체가 아닌 **지원자 개인이 직접 설계·구현·개선한 범위**를 명확히 분리해 서술하고, 표준 직무명·기술 키워드를 공고와 일치시키며, Staff/Principal급 이전까지는 1페이지 요약을 선호한다는 업계 가이드가 널리 인용되나 Meta 공식 문서에 수치화된 분량 규칙은 공개되어 있지 않다.

### 1.4 Microsoft — AI 파싱 호환성과 Growth Mindset
- **Microsoft 공식 채용 안내** `[primary]`: Microsoft Careers의 *How We Hire* 가이드는 지원자가 업로드한 이력서를 **AI 기반 도구가 파싱해 맞춤 포지션을 추천·매칭**하는 구조를 안내한다. 따라서 표준 섹션 제목(Experience, Education, Skills), 단일 컬럼, 역연대순 등 기계 판독이 가능한 구조와 높은 가독성, Growth Mindset·협업·포용적 리더십 신호가 중요하다.
  - 출처: Microsoft Careers, *"How we hire"*, Microsoft, 상시 업데이트, https://careers.microsoft.com/v2/global/en/how-we-hire

### 1.5 Netflix — Freedom & Responsibility와 시니어 임팩트
- **Netflix Culture Memo** `[primary]`: Netflix는 공식 컬처 메모에서 *Freedom and Responsibility* 문화와 높은 자율성·판단력("informed captain")을 강조한다.
  - 출처: Netflix, *"Netflix Culture"*, Netflix Jobs, 상시 업데이트, https://jobs.netflix.com/culture
- **이력서 적용 해석** `[opinion]`: Netflix는 별도의 공식 이력서 서식 가이드를 공개하지 않는다. 채용 분석 가이드들은 컬처 메모와 시니어 중심 채용 특성을 근거로, 활동(activity) 나열이 아닌 **독립적 의사결정과 압도적 비즈니스·기술 임팩트** 중심 서술과 Greenhouse ATS 호환 표준 헤더 사용을 권장한다.

### 1.6 대학 커리어센터 표준 — Harvard Action Verbs 가이드
- **Harvard Mignone Center for Career Success (구 OCS)** `[primary]`: 모든 경력 불릿을 1인칭 대명사나 수동 표현(*"Responsible for..."*) 대신 **강한 능동 행동 동사(Action Verbs)**로 시작하고, 리더십·분석·기술(Architected, Engineered, Designed, Built 등) 범주에 맞는 구체적 동사와 사실 기반 수치를 결합할 것을 표준으로 제시한다.
  - 출처: Harvard University Mignone Center for Career Success, *"Harvard College Guide to Creating a Strong Resume"*, Harvard FAS, 상시 업데이트, https://careerservices.fas.harvard.edu/resources/harvard-college-guide-to-creating-a-strong-resume/

---

## 2. 국내 주요 IT 기업 및 채용 플랫폼 기준·통계

### 2.1 토스 (Toss / 비바리퍼블리카)
- **공식 채용 가이드 및 개발자 인터뷰** `[primary]`:
  - **형식**: 자유 양식을 선호하되 HWP·Word의 폰트 깨짐 방지를 위해 **PDF 제출 필수**. 주민등록번호·자택 주소·연봉 등 불필요한 민감 개인정보 제외.
  - **내용 원칙**: 단순 업무·프로젝트 나열 지양, **임팩트(Impact)**와 **러닝 포인트(Learning Point)** 중심 작성. 실패 경험이라도 원인을 분석하고 개선한 학습 과정을 담으면 긍정 평가.
  - **개발 직군 특화**: 서류 단계에서 기술 숙련도를 빠르게 파악할 수 있도록 **자신 있는 기술 스택을 상단 등 눈에 띄는 위치에 명시**. 이력서 전체가 1차 직무 인터뷰의 질문 원천이 되므로, "왜 이 기술을 선택했는가(트레이드오프)"에 답할 수 있는 내용만 기재.
  - 출처: 토스(비바리퍼블리카), *"토스 커리어 채용 안내"*, Toss, 상시 운영, https://toss.im/career ; 토스, *"서버 개발자 인터뷰 아티클"*, Toss Career, 상시 운영, https://toss.im/career/article/server_developer_interview

### 2.2 우아한형제들 (배달의민족)
- **공식 기술블로그 개발자 이력서 가이드** `[primary]` *(현직자 기고 성격으로 `[opinion]` 요소 병존)*:
  - 주민번호·불필요한 개인 신상·빽빽한 표 같은 고전 양식을 지양하고, 채용 담당자/리드 개발자가 **10초 안에 핵심 역량을 파악**할 수 있는 깔끔한 가독성(Notion/PDF/웹)을 강조.
  - 책을 따라 한 단순 프로젝트 나열 대신 **주도적으로 고민하고 해결한 문제(트러블슈팅·성능 개선·기술 선택 근거)**로 면접관의 궁금증을 유발할 것.
  - **정확히 모르는 기술의 과장 기재 금지**(면접 검증 시 역효과).
  - 출처: 우아한형제들 기술블로그, *"이직초보 어느 개발자의 이력서 만들기"*, 우아한형제들, 2017년 7월 17일, https://techblog.woowahan.com/2531/

### 2.3 카카오 · 네이버
- **공식 채용 포털 및 개발자 서류 전형 원칙** `[primary]` / `[opinion]`:
  - 공식 채용 포털(https://careers.kakao.com, https://recruit.navercorp.com)은 직무별 JD 기반 서류 전형을 운영하나, 두 회사 모두 단일 정량 루브릭 문서를 공개하지는 않는다(**미확인/비공개**).
  - `if(kakao)` 채용 세션 및 현직 리크루터·합격자 가이드에서 반복적으로 일치하는 기준은 다음과 같다 `[opinion]`:
    1. **직무 유관성 우선**: 지원 직무(Backend/AI/Frontend 등)와 직접 연결된 기술·프로젝트 경험 집중.
    2. **What–How–Growth 서사**: 단순 구현 사실이 아니라 아키텍처 설계 이유, 성능/트래픽 수치 개선, 협업 갈등 해결 과정 서술.
    3. **진솔함(면접 방어 가능성)**: 이력서에 적은 한 줄은 기술 면접에서 심층 검증 대상이므로 과장 금지.
    4. **외부 링크 최신성**: GitHub·기술 블로그 링크 첨부 시 최근까지 관리·업데이트된 링크만 포함(방치된 저장소는 역효과). PDF 1~3장 분량 권장.

### 2.4 원티드 (Wanted / 원티드랩)
- **공식 이력서 작성 가이드** `[primary]`: 사진·성별·나이·주소·가족관계 등 선입견을 유발할 수 있는 비직무 개인정보 배제, 이메일·연락처 중심 구성, 직무 핵심 역량·주력 기술·성과를 담은 **5줄 이내 간단 소개(인트로)** 권장.
  - 출처: 원티드랩, *"원티드 이력서 소개"*, Wanted, 상시 운영, https://www.wanted.co.kr/resumeintro
- **이력서 300만 건 합격 데이터 분석** `[study]` *(기업 자체 데이터 분석, 비피어리뷰)*:
  - **표본 및 기간**: 2020년 1월 ~ 2022년 10월 수집된 **원티드 이력서 약 300만 건**.
  - **개발 직군 특징**: 미사여구보다 **기본기 검증이 가능한 핵심 기술 스택**을 명확히 기재. 합격 이력서 주요 키워드 TOP 5는 `Node.js`, `Spring Framework/Spring Boot`, `API/REST API`, `React`, `CI/CD`. 타 직군 포함 합격 이력서는 공통적으로 구체적 정량 성과(예: 지표 35% 증가, 참여자 3만 명 등)를 명시.
  - 출처: 플래텀(원티드랩 보도자료 인용), *"원티드, 300만 건 이력서 분석 결과 공개"*, Platum, 2023, https://platum.kr/archives/198894
  - *참고*: 원티드 머신러닝 매칭 블로그 등에서 언급된 "일반 지원서 최종 채용 확률 약 1%" 수치는 플랫폼 내부 추산치로 원 데이터셋 세부 산식은 미공개(`[opinion]` 성격).

### 2.5 사람인 (Saramin) · 잡코리아 (JobKorea) 인사담당자 설문 통계
- **사람인 — 지원서 검토 소요 시간** `[study]` *(기업 설문조사, 비피어리뷰)*:
  - **2019년 8월 조사(표본: 기업 263개사 인사담당자)**: 지원자 1명당 서류 검토 평균 **13분** — **이력서 평균 6.3분** + **자기소개서 평균 6.7분**. (2016년 9월 조사, 표본 367명에서도 총 평균 약 13분으로 유사한 결과 보고). 단, 이는 최종 검토 대상 포함 평균이며 초기 1차 스크리닝은 수십 초~수 분 내에 압축적으로 이뤄진다.
  - 출처: 파이낸셜뉴스(사람인 설문 인용), *"이력서·자기소개서 검토 시간 '딱 13분'…'중요한 부분만 골라 평가'"*, 2019년 8월 26일, https://www.fnnews.com/news/201908260822107411 ; 이투데이, 2019, https://www.etoday.co.kr/news/view/1788223
  - *미검증 표기*: 사람인의 서류 전형 치명적 실수 통계(자격조건 미달 31.4~31.9%, 타사명 오기재 27.4%, 지원 분야 오기재 11.6%)는 다수 2차 요약에서 인용되나, 본 조사에서 1차 원문 보도 URL과 정확한 표본·연도를 직접 교차 확인하지 못해 참고치로만 기록한다.
- **잡코리아 — 맞춤법 오류 탈락률** `[study]` *(기업 설문조사, 비피어리뷰)*:
  - **2017년 10월 발표(조사기간 2017.09.26~28, 표본: 인사담당자 733명·취준생 796명, 총 1,529명)**: 서류 평가 결과가 합격 수준이더라도 **"여러 차례 맞춤법이 틀리면 탈락시킨다" 40.0%**, **"맞춤법을 틀리면 무조건 탈락시킨다" 4.7%** → 합계 **44.7%**가 맞춤법 오류를 서류 탈락 사유로 적용("단순 실수는 감안하고 합격" 55.3%).
  - 출처: 동아일보(잡코리아·알바몬 공동설문 인용), 2017년 10월 12일, https://www.donga.com/news/article/all/20171012/86710394/2
- **잡코리아 — '애매한 이력서' 즉시 탈락률** `[study]` *(기업 설문조사, 비피어리뷰)*:
  - **2018년 조사(표본: 인사담당자 566명)**: 인사담당자의 **86.2%**가 '애매한 이력서'를 받은 경험이 있으며, 이 중 **74.4%**가 곧바로 서류 탈락 처리. 주요 사유: **장점·매력 어필 부족(33.6%)**, **단조롭고 특색 없는 구성(27.0%)**, **검증할 수 없는 모호한 경력·스펙(25.8%)**, **어느 회사에 내도 무방한 성의 없는 지원서(23.2%)**.
  - 출처: 이데일리(잡코리아 설문 인용), *"인사담당자 10명 중 7명 '애매한 이력서? 서류부터 탈락'"*, 2018, https://www.edaily.co.kr/news/read?newsId=02326406619349880&mediaCodeNo=257 ; 아웃소싱타임스, 2018, https://www.outsourcing.co.kr/news/articleView.html?idxno=83176

---

## 3. 리크루터 스크리닝 실증 연구 (피어리뷰 · 아이트래킹 · 오타 · ATS 파싱)

### 3.1 오타·맞춤법 오류의 정량적 패널티 (피어리뷰)
- **Sterkens et al. (2023, *PLoS ONE*)** `[study]`:
  - **표본 및 방법**: 전문 리크루터 **$N = 445$명** 대상 시나리오 실험.
  - **핵심 수치**: 오타가 많은 이력서는 면접 초대 확률이 **18.5%p 하락**, 오타가 적은 이력서도 **7.3%p 하락**. 하락 효과의 절반 이상이 리크루터의 지원자 역량 인식 저하(인지 능력 32.2%, 성실성 12.1%, 대인관계 9.0%)를 통해 매개됨.
  - 출처: Philippe Sterkens, Ralf Caers, Marijke De Couck, Victor Van Driessche, Michael Geamanu, & Stijn Baert, *"Costly mistakes: Why and when spelling errors in resumes jeopardise interview chances"*, PLoS ONE, 2023, https://doi.org/10.1371/journal.pone.0283280

### 3.2 아이트래킹(Eye-Tracking) 스크리닝 연구: 피어리뷰 vs 기업 조사
- **Pina et al. (2023, *Machine Learning and Knowledge Extraction*, 피어리뷰)** `[study]`:
  - **표본 및 방법**: 컴퓨터공학(CS) 전공자를 채용하는 다양한 산업군의 리크루터 **$N = 221$명**(장비/소프트웨어 오류 24명 제외) 대상, Tobii Spectrum 아이트래커로 초기 스크리닝 **2,043건의 이력서 열람**을 계측.
  - **핵심 결과**: 총 열람 시간, 경력(Experience)·학력(Education) 관심영역(AOI) 시선 고정 등 시각 데이터만으로 리크루터의 서류 승인 여부를 **AUC 0.767**로 예측. *(주의: 이 논문은 '6초/7.4초' 같은 단일 고정 초 수치를 단정하지 않고 AOI별 상대 체류·고정 패턴이 승인을 가른다는 점을 실증함).*
  - 출처: Angel Pina, Corbin Petersheim, Josh Cherian, Joanna Nicole Lahey, Gerianne Alexander, & Tracy Hammond, *"Using Machine Learning with Eye-Tracking Data to Predict if a Recruiter Will Approve a Resume"*, Machine Learning and Knowledge Extraction, 2023, https://doi.org/10.3390/make5030038
- **TheLadders Eye-Tracking Study (2018, 기업 자체 연구 — 비피어리뷰)** `[study]`:
  - **표본 및 한계**: 2012년 초기 연구는 **전문 리크루터 30명**을 10주간 관찰(평균 **6초**). 2018년 업데이트에서는 초기 스크리닝 평균 **7.4초**로 보고. 다만 표본이 소규모이고 2018년 세부 실험 프로토콜이 학술적으로 공개되지 않은 상업 플랫폼 연구라는 한계가 있다.
  - **핵심 관찰**: 초기 시선은 **F-패턴 / E-패턴**으로 좌측 상단에서 시작해 상단 1/3에 집중되며, **6개 앵커 항목**(이름, 현 직함/회사, 현 재직기간, 이전 직함/회사, 이전 재직기간, 학력)이 초기 주의의 약 **80%**를 점유. 시각적 잡음이 많거나 긴 문단, 불규칙한 다단 배치는 인지 부하를 높여 빠른 탈락을 유발.
  - 출처: Ladders, *"Eye-Tracking Study"*, TheLadders, 2018, https://www.theladders.com/wp-content/uploads/2018/03/Eye-Tracking-Study.pdf

### 3.3 이력서 구성 요소의 상호작용 (피어리뷰)
- **Cole, Rubin, Feild & Giles (2007, *Applied Psychology*) 및 Cole et al. (2009, *Journal of Business and Psychology*)** `[study]`:
  - **표본**: 경력 인사·채용 전문가 **$N = 244$명**, 실제 대학 졸업예정자 이력서 **122부**.
  - **핵심 결과**: 리크루터는 학력(Academic Qualifications), 직무 경험(Work Experience), 대외/프로젝트 활동(Extracurricular Activities)을 개별 합산하지 않고 **상호작용(interaction)**으로 해석해 고용가능성(employability)을 평가한다. 특히 신입/주니어 단계에서는 실무 경험과 주도적 프로젝트·활동이 학력 지표의 부족분을 보완하는 핵심 신호로 작동한다.
  - 출처: Michael S. Cole, Robert S. Rubin, Hubert S. Feild, & William F. Giles, *"Recruiters' Perceptions and Use of Applicant Résumé Information: Screening the Recent Graduate"*, Applied Psychology: An International Review, 2007, https://doi.org/10.1111/j.1464-0597.2007.00288.x ; Cole et al., Journal of Business and Psychology, 2009, https://doi.org/10.1007/s10869-008-9086-9

### 3.4 ATS 파싱 정확도·레이아웃 실패 및 "75% 자동 탈락" 속설 검증
- **Fortune 500 기업의 ATS 도입률** `[primary]` / `[study]`: Jobscan의 Fortune 500 분석 리포트에 따르면 Fortune 500 기업의 **97%~99%**가 Workday, Greenhouse, Taleo 등 ATS를 사용한다.
  - 출처: Jobscan, *"99% of Fortune 500 Companies Use Applicant Tracking Systems (ATS)"*, Jobscan Blog, 2017(이후 연례 업데이트), https://www.jobscan.co/blog/fortune-500-use-applicant-tracking-systems
- **"이력서 75%가 ATS 봇에 의해 자동 탈락" 주장은 검증 불가한 속설(Myth)** `[opinion]`: 다수 블로그가 인용하는 "75% 자동 탈락" 수치는 2012년 폐업한 스타트업 Preptel이 연구 방법론 없이 홍보 문구로 사용한 출처 불명의 수치다. 실제 현대 ATS는 자동 거절 봇이 아니라 파싱·색인·검색·랭킹 데이터베이스로 작동하며, 서류가 읽히지 않는 실제 원인은 **지원자 과밀에 따른 상위 랭킹 우선 검토, 비표준 레이아웃으로 인한 파싱 손실, 필수 자격 Knockout 질문 미충족**이다.
  - 출처: Jobscan Blog (ATS Myths & Mechanics), https://www.jobscan.co/blog (세부 기사 경로는 리다이렉트만 확인되어 도메인 블로그 표기)
- **비선형·다단(Multi-column) PDF가 파싱 정확도에 미치는 실증 영향 (arXiv 2025)** `[study]`:
  - **arXiv:2510.09722** (*Layout-Aware Parsing Meets Efficient LLMs*, 2025): SynthResume **2,994건**(학습 2,500 / 테스트 494)과 실제 복잡한 사용자 정의 레이아웃이 포함된 RealResume **13,100건**(학습 13,000 / 테스트 100), SFT 총 **15,500건(59,500 샘플)**으로 평가.
  - **RealResume 테스트 벤치마크 F1**: 상용 HR 파서(Bello) **0.817**(1.62초/건), 단순 Raw OCR + Claude-4 **0.919**(22.71초/건), 레이아웃 인식 파서 + Claude-4 **0.959**(4.62초/건), 레이아웃 인식 파서 + Qwen-0.6B-SFT **0.964**(1.54초/건).
  - **시사점**: 상용 ATS/HR 파서는 다단·사이드바·표 기반 비선형 PDF에서 **F1 0.817 수준으로 약 18% 이상의 정보 추출 손실·오류**를 보인다. 따라서 이력서 원본(및 PDF 변환 대상 Markdown)은 **단일 컬럼·선형 읽기 순서·표/텍스트박스 배제**로 설계하는 것이 인간 가독성과 기계 파싱 모두에 안전하다.
  - 출처: *"Layout-Aware Parsing Meets Efficient LLMs: A Unified, Scalable Framework for Resume Information Extraction and Evaluation"*, arXiv:2510.09722, 2025, https://arxiv.org/abs/2510.09722
- **보조 연구 (arXiv 2024–2025)** `[study]`: 멀티모달 레이아웃 인식 이력서 파싱(ERU, `arXiv:2404.09117`, 2024, https://arxiv.org/abs/2404.09117)과 JD 대비 RAG 기반 다중 에이전트 스크리닝(`arXiv:2504.02870`, 2025 CVPR Workshop, https://arxiv.org/abs/2504.02870) 역시 구조화된 텍스트와 명확한 JD 매칭 키워드가 자동 평가 정확도를 결정함을 보여준다.

---

## 4. 분량·정량 지표·포맷 규범 (상충 근거 비교)

이력서 분량에는 두 가지 상반된 실증 흐름이 존재하므로, 경력 연차와 문서 밀도를 분리해 평가해야 한다.

| 조사 / 출처 | 유형 | 표본 규모 | 핵심 수치·임계값 | 해석 및 한계 |
| :--- | :--- | :--- | :--- | :--- |
| **ResumeGo (2018)** (`resumego.net/research/one-vs-two-page-resumes`) | `[study]` (비피어리뷰 시뮬레이션) | 채용 전문가 482명, 7,712건 선택(약 20,000건 풀) | 2페이지 선호도가 1페이지 대비 전체 **2.3배**(엔트리 1.4배 ~ 매니저 2.9배). 열람 시간 2p **4분 5초** vs 1p **2분 24초** | 정보 밀도가 충분하다면 억지로 1페이지로 압축해 핵심 성과를 삭제할 필요 없음. 단, 가독성 전제 |
| **Cultivated Culture / ResyMatch (2020–2021+)** (`cultivatedculture.com/resume-statistics`) | `[study]` (비피어리뷰 플랫폼 분석) | 이력서 **125,484건** (단어 수 구간은 TalentWorks 6,000+건/66개 업종 인용) | 최적 단어 수 **475–600단어**(영어 기준, 77%가 이탈); JD 키워드 매칭 평균 **51%**(하드스킬 60%, 소프트스킬 28%); 정량 지표 5개 이상 **26%**, 0개 **36%**; 버즈워드/클리셰 포함 **51%**; LinkedIn 링크 **48%** | 영어 단어 수 기준이므로 한국어 음절/어절로 직역 불가(한국어 환산 시 별도 캘리브레이션 필요). 정량 지표 부족(36%가 0건)은 강력한 차별화 포인트 |
| **Google 공식 가이드 (2019)** (`youtube.com/watch?v=N_3uQkDRxLg`) | `[primary]` | 빅테크 공식 권장 | 주니어/학생 **1페이지**, 경력직 **최대 2페이지**, PDF, 단일 컬럼 | 글로벌 테크 표준 |
| **토스 / 우아한형제들 / 국내 IT** (`toss.im/career`, `techblog.woowahan.com/2531/`) | `[primary]` / `[opinion]` | 국내 IT 채용 실무 | **PDF 제출**, 자유 양식, 10초 내 파악 가능한 구조, 한국 개발자 경력기술서 포함 통상 **1~3페이지**(원티드 인트로 **5줄 이내**) | 한국은 이력서+경력기술서 통합 제출 관행이 있어 미국식 1p보다 다소 긴 2~3p가 허용되나, 핵심 요약의 상단 배치가 필수 |

---

## 5. resume/portfolio 평가 루브릭에 쓸 수 있는 항목 제안

아래 루브릭 항목은 **한국어 개발자·AI 엔지니어의 Markdown 기반 이력서(`resume`) 및 포트폴리오(`portfolio`)**를 자동·반자동으로 평가하는 스킬에 바로 적용할 수 있도록 설계했다.

| 평가 항목 (Item) | 측정 방법 (How to Measure) | 기준 / 임계값 (Threshold) | 근거 출처 (Source) |
| :--- | :--- | :--- | :--- |
| **1. 상단 7초 스캔성 (F-패턴 앵커 배치)** | 문서 상단 25~30% 영역에 이름·연락처·지원 직무·핵심 요약·주력 기술 스택·최근 경력(직함/회사/기간) 존재 여부 및 인트로 줄 수 검사 | 필수 앵커 6종 100% 상단 배치; 인트로 요약 **5줄 이내**(초과 시 감점) | Ladders Eye-Tracking Study (2018, `[study]`); Pina et al. (2023, `10.3390/make5030038`, `[study]`); 원티드 가이드 (`wanted.co.kr/resumeintro`, `[primary]`); 토스 (`toss.im/career`, `[primary]`); 우아한형제들 (2017, `[primary]`) |
| **2. X-Y-Z / P-A-R 성과 불릿 비율** | 경력·프로젝트 불릿 중 `[문제/목표 + 구체적 행동/기술 + 정량 결과 또는 기준선(Before→After)]` 구조를 갖춘 불릿 비율과 정량 지표(%, 배수, ms, 비용, DAU, 정확도/F1 등) 개수 산출 | 경력 불릿의 **≥ 60%**가 X-Y-Z/P-A-R 구조 충족; 문서 전체 정량 지표 **≥ 5개** (0개는 즉시 치명 결함/Fail) | Laszlo Bock (2014, LinkedIn Pulse, `[primary]`); Google (2019, YouTube, `[primary]`); Amazon Recruiter Guide (`aboutamazon.com`, `[primary]`); 토스 (`toss.im/career`, `[primary]`); Cultivated Culture (125,484건 분석, `[study]`) |
| **3. 개인 기여도 및 기술 선택 근거 명시** | 팀 프로젝트 항목에 본인 담당 범위(개인 소유권)와 기술 선택 이유·트레이드오프·트러블슈팅/러닝 포인트 서술 여부 체크 | 모든 주요 프로젝트(최근 3개 이상)에 **본인 역할·기여도 100% 명시**, 핵심 프로젝트당 **기술적 의사결정/문제해결 서사 ≥ 1건** | 토스 (`toss.im/career`, `[primary]`); 우아한형제들 (2017, `[primary]`); 잡코리아 2018 (566명, 모호한 경력 25.8% 탈락 사유, `[study]`); Meta/Netflix 실무 해석 (`[opinion]`) |
| **4. JD 키워드·하드스킬 정합성** | 목표 JD(또는 타깃 직군 기준)의 필수 하드스킬·도메인 키워드 대비 이력서 내 실제 매칭률 및 "기술 스택 ↔ 프로젝트 본문 사용 증거" 교차 일치율 계산 | JD 핵심 하드스킬 매칭률 **≥ 60%** (권장 ≥ 75%); 나열된 기술 스택의 **≥ 80%**가 본문 프로젝트/경력에서 실제 사용 맥락으로 검증 가능(단순 키워드 나열·과장 방지) | Amazon (`aboutamazon.com`, `[primary]`); 원티드 300만 건 분석 (2023, `[study]`); Cultivated Culture (하드스킬 평균 60% 매칭, `[study]`); 토스·우아한형제들 면접 방어 원칙 (`[primary]`) |
| **5. 오타·맞춤법·기업명 정합성 (Zero-Defect Gate)** | 한국어·영문 기술 용어 철자/맞춤법 검사기 + 타사명·직무명 오기재 정규식/엔티티 검증 | 치명적 오류(타사명·지원직무 오기재) **0건**; 오타/맞춤법 오류 **0건** (1~2건 경고, 3건 이상 감점/Fail) | Sterkens et al. (2023, *PLoS ONE*, $N=445$, 다수 오타 -18.5%p / 소수 -7.3%p, `[study]`); 잡코리아 2017 ($N=733$, 44.7% 탈락, `[study]`) |
| **6. ATS·기계 판독 및 레이아웃 선형성** | Markdown/PDF 구조 검사: 단일 컬럼 선형 흐름 유지 여부, 중첩 표·텍스트박스·이미지 텍스트·헤더/푸터 내 핵심 연락처 배치 여부, 표준 섹션 헤더 사용 여부 | 다단 레이아웃/레이아웃용 표 **0건**, 표준 섹션 헤더(`경력/Experience`, `프로젝트/Projects`, `기술/Skills`, `학력/Education`) 사용, 최종 출력 **텍스트 선택 가능한 PDF** | arXiv:2510.09722 (2025, 상용 파서 비선형 레이아웃 F1 0.817 vs 레이아웃 정규화 0.964, `[study]`); Microsoft (`careers.microsoft.com`, `[primary]`); Amazon (`aboutamazon.com`, `[primary]`); 토스 PDF 필수 (`toss.im/career`, `[primary]`) |
| **7. 분량 및 정보 밀도 (연차별 적정 범위)** | 렌더링 기준 페이지 수, 불릿당 길이(줄 수), 추상적 버즈워드/클리셰("열정적인", "최선을 다하는", "다양한 경험" 등) 빈도 측정 | **주니어/신입**: 이력서 1~2p / **경력직**: 2~3p(영문 제출 시 1~2p, 475~600단어 밀도 참고); 개별 불릿 **1~3줄** 이내; 근거 없는 버즈워드/클리셰 **0~1건 이하** | Google (2019, 1p/2p, `[primary]`); ResumeGo (2018, 2p 선호 2.3배, `[study]`); Cultivated Culture (475–600단어, 버즈워드 51%, `[study]`); 잡코리아 2018 (특색 없는 구성 27.0%, `[study]`) |
| **8. 능동 동사·비차별/프라이버시 준수** | 불릿의 수동/책임형 표현("담당함", "참여함", "Responsible for") 비율 검사 + 불필요 민감 개인정보(사진, 주민번호, 생년월일/나이, 성별, 상세 주소, 희망/현재 연봉) 포함 여부 검사 | 수동/단순 담당형 종결 비율 **< 20%**; 비직무 민감 개인정보 **0건** | Harvard MCS (`careerservices.fas.harvard.edu`, `[primary]`); Amazon (`aboutamazon.com`, `[primary]`); 토스 (`toss.im/career`, `[primary]`); 원티드 (`wanted.co.kr/resumeintro`, `[primary]`) |
| **9. 검증 가능한 외부 아티팩트 (GitHub·포트폴리오·블로그)** | GitHub/데모/논문/기술블로그 링크 존재 여부, HTTP 200 유효성, README·최근 커밋 활성도(방치 여부), 포트폴리오 내 아키텍처·성능 실험 재현 가능성 확인 | 개발·AI 직군 기준 유효 링크 **≥ 1개**; 깨진 링크 **0건**; 링크된 대표 저장소에 실행/아키텍처 설명(README) 포함 및 장기간 방치(예: 1년 이상 무활동 링크를 대표로 제시) 회피 | Google (2019, 코드 저장소/오픈소스 권장, `[primary]`); GitMeter 등 GitHub 기반 기술 채용 연구 (IEEE/arXiv, `[study]`); 카카오·네이버 현직자 가이드 (`[opinion]`) |

---

## 6. 검증 한계 및 미확인 사항 요약

1. **한국어 단어 수 임계값 미존재**: TalentWorks / Cultivated Culture의 `475–600 words` 기준은 영어 이력서 데이터이며, 한국어 개발자 이력서의 최적 글자 수·어절 수에 대한 피어리뷰 실증 연구는 확인되지 않았다(`[opinion]` 영역으로 캘리브레이션 필요).
2. **비피어리뷰 기업 리서치의 방법론 한계**: TheLadders(2018, $N=30$ 기반), ResumeGo(2018), Cultivated Culture(2020+), 사람인·잡코리아·원티드 자체 통계는 실무 참고 가치는 높으나 학술적 통제 실험(피어리뷰)이 아니므로, 루브릭 가중치 설계 시 피어리뷰 연구(Sterkens 2023, Pina 2023, Cole 2007, arXiv:2510.09722)와 기업 공식 1차 가이드에 더 높은 우선순위를 두어야 한다.
3. **국내 빅테크 비공개 정량 루브릭**: 카카오·네이버·토스·우아한형제들 모두 서류 평가의 내부 점수표나 합격 커트라인 수치는 공개하지 않으므로, 공식 확인된 정성 원칙과 채용 플랫폼 통계를 조합해 측정 가능한 프록시(proxy) 지표로 변환했다.
