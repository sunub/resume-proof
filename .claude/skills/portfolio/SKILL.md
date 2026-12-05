---
name: portfolio
description: 한국어 개발자·AI 엔지니어 포트폴리오(PDF 또는 웹)를 이력서와의 정합성, 웹 성능 지표, UX·설득력·비전공 독자 이해도 3개 루프로 평가해 Markdown 리포트로 낸다. 포트폴리오 평가, 이력서와 포트폴리오 일치 점검 요청에 사용한다.
---

# 포트폴리오 평가

모든 명령은 저장소 루트에서 `node cli/main.ts <명령>`으로 실행한다. 출력은 JSON이다. 작업 파일은 `work/runs/<날짜>/`에 둔다.

## 지켜야 할 것

1. **정본은 사용자의 이력서다.** 정본을 고치지 않는다. 포트폴리오의 사실은 정본에서만 나온다. 정본을 바꾸고 싶으면 `canonical propose`로 변경 요청을 만들어 사용자에게 보인다.
2. **없는 사실을 만들지 않는다.** 설득력을 올리려고 수치, 기간, 회사명, 역할을 추가하지 않는다. 부족한 자료는 목록으로 사용자에게 돌려준다.
3. **사실 게이트와 정합성 게이트는 점수와 별개이고 끌 수 없다.** 둘 중 하나라도 불합격이면 총점과 무관하게 불합격이다.
4. 합격선 기본값은 4.0이다. 사용자가 바꾸면 `--threshold`로 넘기고 리포트의 변경 표시를 그대로 보인다.
5. 명령이 실패하면 오류를 그대로 전하고 우회하지 않는다.

## 절차

1. **정본 확인.** `canonical check <cv.md> <지문파일>`이 `blocked`면 사용자 확인을 먼저 받는다.
2. **텍스트 추출.** 포트폴리오가 PDF면 `extract <pdf>`로 블록을 뽑는다. 텍스트 PDF가 아니면 안내문만 전하고 멈춘다(OCR 없음). 웹이면 사용자가 본문 텍스트를 주거나 페이지를 읽어 블록 파일(`{ id, page, text, source, quote }`)로 정리하되, `quote`에는 원문을 그대로 넣는다.
3. **주장 추출.** 이력서와 포트폴리오 각각 `claims`를 실행한다. 회사명은 직접 읽어 `--supplied`로 넘긴다. `unmatched`는 사용자에게 보고한다.
4. **게이트.** `check-facts`(포트폴리오 주장 대 정본)와 `check-consistency`(이력서 주장 대 포트폴리오 주장)를 실행해 결과를 `gates.json`에 모은다. 경고(`warnings`, 역할 동사가 이력서보다 약함)는 리포트에 함께 적는다. 이 도구의 정합성 규칙은 포트폴리오의 모든 수치, 기간, 회사명이 이력서에 있어야 한다고 가정한다. 포트폴리오에만 있는 세부 수치도 위반으로 잡히므로 사용자에게 사실 확인을 요청한다.
5. **웹 지표.** 웹 포트폴리오면 `metrics-web <url> --runs 3`을 실행한다. 로컬에서 볼 수 있는 URL이어야 한다.
6. **판정 루프 3개.** `modes/ux.md`, `modes/persuasion.md`, `modes/cold-reader.md` 순서로 각각 3회 판정한다. 루프마다 `judge <history.json>`으로 반복 여부를 결정한다. 파생물(문구, 구성)만 고친다.
7. **점수.** `score .claude/skills/portfolio/rubric.json values.json --gates gates.json`을 실행하고 리포트를 그대로 보여 준다. `values.json`의 `lcp-seconds`는 `lcpMs.median / 1000`, `cls`는 `cls.median`, `mobile-fit`은 가로 스크롤이 있으면 1 아니면 0, `small-target-ratio`는 `smallTargets.below24 / smallTargets.total`(총계가 0이면 0)이다. 웹 URL이 없으면 `--exclude lcp-seconds,cls,mobile-fit,small-target-ratio`를 붙이고, 리포트의 "제외 항목" 줄을 사용자에게 그대로 보여 준다.
8. **종료.** `stagnated`나 `max-iterations`면 멈추고 부족한 자료를 사용자에게 돌려준다.

## 근거 수준

웹 지표(LCP, CLS)의 기준은 공식 기준 기반이다. 나머지 항목의 가중치와 임계값은 설계자의 제안값(`design-proposal`)이다.
