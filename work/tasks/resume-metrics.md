# Task: resume metrics computed by code
ALLOW: src/resume-metrics/ src/scoring/ src/shared/
SCENARIOS:

Create the feature folder `src/resume-metrics/`. It may import only its own files, `src/shared/`, and external packages. Do not add dependencies. Do not edit anything under tests/. These are deterministic proxies for criteria in docs/evaluation-criteria-research.md (section 1) and section 4 of the same document; every proxy must be described by its function name and types only (no comments).

Use `findNumbers` and `findPeriods` from `src/shared/claim/find-values.ts` for number detection (read it first). The Block contract is `src/shared/document/block.ts`.

## 1. `achievementBullets(blocks: Block[]): AchievementReport` in `achievement-bullets.ts`
Input: line-merged Blocks of a resume. A "bullet" is a block whose text has at least 15 characters (code points) and contains at least one Hangul syllable, and that is not a pure period/heading line (does not match `/^[\d.\-/\s~현재]+$/`). An "achievement bullet" is a bullet that contains (a) at least one number from `findNumbers` and (b) an action verb: one of the stems `설계 구현 개발 개선 구축 도입 단축 절감 자동화 개편 전환 최적화 분석 해결 운영 리드 주도 달성 감소 증가 향상` followed by a verb ending `하 했 해 한 함 할 하여 하며 하고 됨 되`, or a quantified outcome verb ending "(으)로 단축/절감/감소/증가/향상/개선 했/하". Return `{ bulletCount, achievementCount, ratio, quantifiedCount, achievementBlockIds }` where `ratio = achievementCount / bulletCount` (0 when no bullets) and `quantifiedCount` is the total number of `findNumbers` values across all bullets.

## 2. `jobFit(blocks: Block[], requirements: Requirement[]): JobFitReport` in `job-fit.ts`
`Requirement = { id: string; keywords: string[]; required: boolean }`. The caller (an LLM that read the job posting) supplies the requirement list and, for each requirement, alternative keywords. For each requirement, find all blocks whose text contains any keyword: compare with whitespace removed, NFC-normalized, lowercased. A requirement is covered when at least one block matches. Return `{ items: { id, required, covered, evidenceBlockIds, matchedKeywords }[], requiredCoverage, overallCoverage, uncoveredRequiredIds }` where `requiredCoverage = covered required / total required` (1 when there are no required requirements) and `overallCoverage` is over all requirements. Throw an Error if a requirement has an empty keyword list or a duplicated id.

## 3. `problemSolvingEvidence(blocks: Block[]): ProblemSolvingReport` in `problem-solving.ts`
A block counts as problem-solving evidence when it contains BOTH a problem marker (one of `문제 원인 장애 병목 이슈 오류 지연 불편 한계 비용 누락 중복 실패`) AND a number from `findNumbers` AND an action verb (same stems and endings as in the achievement rule). Return `{ evidenceBlockIds, count }`. Report on the function name that this is a proxy (add the word `Proxy` in the type name `ProblemSolvingProxyReport`).

## 4. Shared move
`countQuantified` in `src/scoring/count-quantified.ts` is a measurement of Claim lists; leave it alone. Do not move anything unless you need to; keep the diff minimal. (`src/scoring/` and `src/shared/` are in ALLOW only so you can add shared helpers if you really need one; prefer not to.)

## Tests (colocated, src/resume-metrics/*.test.ts)
Cover each function with small fake Block lists, including: the g01 truth bullets (read `golden/pdf/g01-resume-row-pair.truth.json` `pairs[].bullets` and build fake Blocks; expect 5 bullets, achievementCount 5, ratio 1), a bullet without numbers (not achievement), a bullet without a verb, headings and periods excluded, empty input; jobFit covered/uncovered, case and whitespace tolerance, required vs optional coverage, errors on empty keywords and duplicated ids; problem-solving positive and negative cases.
