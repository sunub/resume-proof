# 합성 PDF 골든셋

`npm run golden:build` 로 `pdf/`를 재생성하고, `npm run golden:verify` 로 검증한다. 각 PDF 옆의 `*.truth.json`이 정답(원문 불릿, 짝, 결함 목록, 기대 게이트 판정)이다. `pdf/index.json`은 전체 목록이다.

## 한계 (중요)
- 합성이다. 구조 검증은 "PDF가 의도한 결함을 실제로 갖는가"만 확인한다. **추출기 품질을 증명하지 않는다.**
- 기준선(pdfjs-dist 단순 추출)이 g01·g02 짝 보존, g04 자간 제목에서 만점이 나온다. 합성 레이아웃이 실제 문서의 어려움을 재현하지 못한다는 뜻이므로 실물 PDF로 보강해야 한다.
- 리가처(ﬁ)와 Word/LaTeX 특유 인코딩은 Chromium으로 만들 수 없어 `pdf/strings.json` 문자열 픽스처로만 둔다.
- 게이트 임계값은 이 셋으로 정하지 않는다.
