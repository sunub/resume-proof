# 토론 주제: PDF로 주어지는 입력 데이터 처리 방식

## 프로젝트 맥락
- Node 단일 스택. 한국어 이력서·포트폴리오 평가 스킬(resume/portfolio), 출력은 Markdown. PDF 완성은 사용자 몫.
- 입력으로 사용자가 PDF(기존 이력서, 포트폴리오 PDF, 채용공고 PDF)를 줄 수 있다.
- 한국어 분석은 정규식+사전을 쓰다가 미등록어·부정확성 문제를 겪었고, 형태소 분석기(Kiwi)를 쓰기로 결정함(이미 결정, 토론 대상 아님).
- 근거 자료(읽어볼 것): /Users/sunub/workspace/obsidian-mcp-server/docs/search-quality-evaluation.md (Kiwi 0.817/0.840/0.780 등 비교, Kiwi WASM 비용, BM25F+2-gram, nori 비교), docs/rag-study/lab/tokenize.mjs, src/shared/vault-ops/types.ts (.pdf 처리 여부), docs/rag-study-guide.md.
- 이 프로젝트의 앞선 조사: /Users/sunub/workspace/resume-ops/docs/career-ops-analysis.md, docs/research/02-resume.md(PDF 텍스트 레이어 문제), 09-academic-evaluation-evidence.md(claim 검증).

## 토론 대상 주장 (THESIS)
"PDF는 '레이아웃 보존 텍스트 추출 → 한글 정규화(NFC, 자모 분리·리가처·하이픈 줄바꿈 복원) → 섹션/불릿 분할 → Kiwi 형태소 분석으로 claim 추출' 순서로 처리한다.
모든 claim은 원본 PDF의 페이지·줄 오프셋을 보존한다. 추출 품질 게이트(깨진 글자 비율, 읽기 순서 이상, 스캔본 여부)를 통과하지 못하면 자동 진행하지 않고 사용자에게 Markdown 변환본을 요청한다. OCR은 기본 비활성이다."

## 반드시 다룰 쟁점
1. 추출 도구 선택(Node 호환성: pdfjs-dist, pdf-parse, poppler pdftotext 외부 바이너리, mupdf 등)과 한국어 PDF에서의 실제 품질
2. 다단·표·아이콘·링크 등 이력서 특유 레이아웃에서 읽기 순서 복원
3. 스캔본/이미지 PDF와 OCR 포함 여부
4. 추출 품질 게이트의 지표와 임계값(근거 있는 것만, 추정은 '추정' 표기)
5. 형태소 분석기(kiwi-nlp WASM) 도입 비용(obsidian 프로젝트 실측: 힙·지연시간)과 PDF 추출 결과와의 결합
6. 원문 오프셋(provenance) 보존 방법
7. 개인정보(PDF 내 연락처 등) 처리

## 규칙
- 파일: docs/research/debate/debate.md 에 턴마다 `## Round N — <PRO|CON>` 섹션을 추가(append)한다. 기존 내용은 수정·삭제 금지.
- 주장은 확인 가능한 근거(파일 경로, 실측 수치, 공식 문서)와 함께. 확인 못 한 것은 '미확인'. 로컬 설치 여부는 직접 확인해도 된다(읽기 전용 명령만, 프로젝트 외 파일 수정 금지).
- 매 턴 마지막 줄은 정확히 `STATUS: HOLD` 또는 `STATUS: CONVINCED(<상대의 어떤 논거에 설득됐는지>)` 중 하나.
- 상대의 논거가 타당하면 인정하고 설득되어도 된다. 반대를 위한 반대 금지, 타당한 입장은 양보하지 말 것.
- 작업 후 'DONE' 한 단어로 답한다.
