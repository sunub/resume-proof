---
name: resume-eval
description: 한국어 개발자·AI 엔지니어 이력서를 코드로 텍스트 추출·사실 검증·지표 측정해 5점 만점으로 평가하고 개선 방향을 Markdown으로 낸다. 이력서 평가, 이력서 PDF 점검, 직무 적합성 확인 요청에 사용한다.
---

# 이력서 평가

모든 명령은 저장소 루트에서 `node cli/main.ts <명령>`으로 실행한다. 출력은 JSON이다. 작업 파일은 `work/runs/<날짜>/`에 둔다.

## 지켜야 할 것

1. **정본은 사용자의 것이다.** 정본(`cv.md`)을 직접 쓰거나 고치지 않는다. 고치고 싶은 내용은 `canonical propose`로 변경 요청을 만들어 사용자에게 보여 주고, 사용자가 직접 반영한다. `canonical confirm --yes`는 사용자가 "확인했다"고 말한 뒤에만 실행한다.
2. **없는 사실을 만들지 않는다.** 점수를 올리려고 수치, 기간, 회사명, 역할을 추가하지 않는다. 점수가 낮은 이유가 자료 부족이면 부족한 자료 목록을 사용자에게 돌려준다.
3. **게이트는 점수와 별개다.** 사실 게이트가 불합격이면 총점과 무관하게 불합격이다. 끌 수 없다.
4. **합격선은 기본 4.0이다.** 사용자가 바꾸면 `--threshold`로 넘기고 리포트의 변경 표시를 그대로 보여 준다.
5. 명령이 실패하면 오류 메시지를 그대로 사용자에게 전하고 다른 방법으로 우회하지 않는다.

## 절차

1. **입력 확인.** PDF면 `extract <pdf>`로 블록을 뽑는다. 결과의 `verdict`가 텍스트 PDF가 아니면(`guidance`가 안내문이다) 안내문만 전하고 멈춘다. 이 도구는 OCR을 하지 않는다. 사용자에게 텍스트나 텍스트 PDF를 요청한다.
2. **추출 결과는 파생물이다.** 사용자가 읽고 확인하기 전에는 정본이 아니다. 줄바꿈 병합이 틀렸을 수 있으니 의심 가는 부분을 사용자에게 보여 준다.
3. **정본 확인.** `canonical check <cv.md> <지문파일>`이 `blocked`이면 이유(`unconfirmed`, `changed`)를 알리고 사용자에게 확인을 요청한다. 확인 전에는 평가를 진행하지 않는다.
4. **주장 추출.** `claims <blocks.json> --supplied <supplied.json>`을 실행한다. `supplied.json`은 문서를 읽고 직접 뽑은 회사명과 기술명 목록(`{ "kind": "company", "value": "..." }`)이다. 결과의 `unmatched`는 문서에서 인용을 못 찾은 항목이므로 사용자에게 보고하고 사용하지 않는다.
5. **사실 게이트.** 평가 대상 초안의 주장과 정본의 주장을 `check-facts`로 비교해 `gates.json`에 모은다. 회사 별칭이 있으면 `--aliases`를 쓴다.
6. **지표 측정.** 채용 공고가 있으면 요구사항 목록(`{ id, keywords, required }`)을 만들어 `metrics-resume <blocks.json> --requirements <file>`을 실행한다. 키워드는 공고 문구와 동의어를 함께 넣는다. 공고가 없으면 `metrics-resume`에 `--requirements`를 주지 않고(`jobFit`은 `null`), 8단계의 `score`에 `--exclude job-fit-coverage`를 붙인다. 리포트의 "제외 항목" 줄과 남은 가중치가 다시 나뉘었다는 사실을 사용자에게 그대로 보여 준다.
7. **판정 항목.** 상단 스캔 가능성과 가독성은 `modes/judge.md`의 기준으로 각각 3회 판정한다. 3회 판정의 점수는 `judge`로 모은다.
8. **점수.** 지표 값과 판정 점수를 `values.json`에 모아 `score .claude/skills/resume-eval/rubric.json values.json --gates gates.json --require-gates fact`를 실행한다(공고가 없으면 `--exclude job-fit-coverage` 추가). 리포트 `report`를 그대로 사용자에게 보여 준다. 성취 비율과 문제해결 근거는 규칙 기반 대리 지표다. 텍스트를 직접 읽어 수치가 들어 있는 `-` 불릿 수를 세고, 직접 센 비율이 도구 값과 0.2보다 크게 다르면 두 점수를 모두 보고하면서 어느 쪽이 도구 값인지 밝힌다.
9. **개선 루프.** `finalPassed`가 false이고 파생물을 고칠 수 있는 항목이면 문장 표현만 고치고 7~8을 반복한다. 반복 판단은 `judge <history.json>`의 결과(`passed`, `stagnated`, `max-iterations`, `continue`)를 따른다. `stagnated`나 `max-iterations`면 멈추고 `missingMaterials`와 부족한 자료를 사용자에게 돌려준다.

## 항목과 근거 수준

`rubric.json`의 항목은 모두 설계자의 제안값이다(`design-proposal`). 임계값과 가중치의 학술적 근거는 없다. 성취 비율과 문제해결 근거는 규칙 기반 대리 지표이므로 판단의 유일한 근거로 쓰지 말고 문장을 직접 읽어 확인한다.
