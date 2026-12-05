// 합성 한국어 PDF 골든셋 생성기.
// 모든 인물·회사·연락처는 가상이다(example.com, 010-0000-xxxx). 실제 데이터 아님.
// 정답(truth)은 PDF를 만든 같은 원본 데이터에서 직접 만들므로 추출 결과 비교 기준이 정확하다.
import { chromium } from "playwright";
import { PDFDocument, degrees } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "pdf");
mkdirSync(OUT, { recursive: true });

// ---------- 공통 원본 데이터 ----------
const P = {
  name: "한도윤",
  email: "doyun.han@example.com",
  phone: "010-0000-1234",
  github: "https://github.com/doyun-han-sample",
  link: { text: "포트폴리오 사례 연구 전체 문서 보러 가기 링크", href: "https://example.com/portfolio/case-study" },
  jobs: [
    {
      company: "(주)가상테크", period: "2022.03 - 현재", role: "AI 엔지니어",
      bullets: [
        "사내 문서 검색 RAG 파이프라인을 설계해 검색 정확도(MRR)를 0.65에서 0.83으로 개선했습니다.",
        "응답 지연 p95를 1.2초에서 0.4초로 단축했고 월 추론 비용을 38% 절감했습니다.",
        "평가 데이터셋 120건을 구축하고 CI에서 회귀 평가를 자동화했습니다.",
      ],
    },
    {
      company: "(주)예시소프트", period: "2019.01 - 2022.02", role: "백엔드 개발자",
      bullets: [
        "주문 API를 Kotlin으로 재작성해 장애 건수를 월 14건에서 3건으로 줄였습니다.",
        "배치 정산 시간을 6시간에서 55분으로 단축했습니다.",
      ],
    },
  ],
  skills: ["Python", "TypeScript", "PyTorch", "Elasticsearch", "Kubernetes"],
  edu: "가상대학교 컴퓨터공학 학사 2015.03 - 2019.02",
};
const CLAIMS = [
  { text: "검색 정확도(MRR) 0.65에서 0.83", values: ["0.65", "0.83"] },
  { text: "응답 지연 p95 1.2초에서 0.4초", values: ["1.2초", "0.4초"] },
  { text: "월 추론 비용 38% 절감", values: ["38%"] },
  { text: "평가 데이터셋 120건", values: ["120건"] },
  { text: "장애 건수 월 14건에서 3건", values: ["14건", "3건"] },
  { text: "배치 정산 6시간에서 55분", values: ["6시간", "55분"] },
];
const PAIRS = P.jobs.map((j) => ({ company: j.company, period: j.period, role: j.role, bullets: j.bullets }));
const PII = [
  { kind: "name", value: P.name }, { kind: "email", value: P.email },
  { kind: "phone", value: P.phone }, { kind: "profile_url", value: P.github },
];

// ---------- HTML 조각 ----------
const CSS = `
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
body { margin:0; font-family: 'Pretendard Variable', 'Apple SD Gothic Neo', sans-serif; font-size: 11pt; color:#111; line-height:1.55 }
.page { width: 210mm; min-height: 297mm; padding: 16mm 15mm; page-break-after: always }
h1 { font-size: 22pt; margin: 0 0 2mm } h2 { font-size: 13pt; margin: 6mm 0 2mm; border-bottom: 1px solid #999 }
ul { margin: 1mm 0 3mm; padding-left: 5mm } .muted { color:#555 }
`;
const html = (body, extra = "") => `<!doctype html><meta charset="utf-8"><style>${CSS}${extra}</style><body>${body}`;
const bullets = (b) => `<ul>${b.map((x) => `<li>${x}</li>`).join("")}</ul>`;
const contact = `${P.email} · ${P.phone} · ${P.github}`;

const rowPair = () => html(`<div class="page"><h1>${P.name}</h1><div class="muted">AI 엔지니어 · ${contact}</div><h2>경력</h2>
${P.jobs.map((j) => `<div style="display:flex;gap:6mm;margin-bottom:4mm"><div style="width:24%"><b>${j.period}</b><br>${j.company}</div><div style="width:76%"><b>${j.role}</b>${bullets(j.bullets)}</div></div>`).join("")}
<h2>기술</h2><div>${P.skills.join(", ")}</div></div>`);

const sidebar = () => html(`<div style="display:flex;min-height:297mm"><aside style="width:32%;background:#eef1f5;padding:16mm 8mm"><h1 style="font-size:18pt">${P.name}</h1><div class="muted" style="font-size:9pt">${P.email}<br>${P.phone}<br>${P.github}</div><h2>기술</h2>${P.skills.join("<br>")}<h2>학력</h2>${P.edu}</aside>
<main style="width:68%;padding:16mm 10mm"><h2 style="margin-top:0">경력</h2>${P.jobs.map((j) => `<div style="margin-bottom:4mm"><b>${j.company}</b> · ${j.role}<div class="muted">${j.period}</div>${bullets(j.bullets)}</div>`).join("")}</main></div>`);

const single = () => html(`<div class="page"><h1>${P.name}</h1><div class="muted">${contact}</div>
<div style="width:70mm;border:1px solid #ccc;padding:2mm;margin:3mm 0">자세한 내용: <a href="${P.link.href}">${P.link.text}</a></div>
<h2>경력</h2>${P.jobs.map((j) => `<div><div style="display:flex;justify-content:space-between"><b>${j.company} · ${j.role}</b><span>${j.period}</span></div>${bullets(j.bullets)}</div>`).join("")}
<h2>학력</h2><div style="display:flex;justify-content:space-between"><span>가상대학교 컴퓨터공학 학사</span><span>2015.03 - 2019.02</span></div></div>`);

const letterspaced = () => html(`<div class="page"><h1 style="letter-spacing:.35em">${P.name}</h1>
<h2 style="letter-spacing:.3em">경 력 사 항</h2>${P.jobs.map((j) => `<div><b>${j.company}</b> ${j.period}${bullets(j.bullets)}</div>`).join("")}
<h2 style="letter-spacing:.3em">기 술 스 택</h2><div style="letter-spacing:.12em">${P.skills.join(" / ")}</div></div>`);

const slides = () => {
  const s = (inner) => `<section style="box-sizing:border-box;width:1280px;height:720px;padding:48px 64px;page-break-after:always;background:#fff">${inner}</section>`;
  const svgArch = `<svg width="1100" height="300" viewBox="0 0 1100 300" font-family="Pretendard Variable" font-size="22">
<rect x="10" y="100" width="200" height="80" fill="#e8f0ff" stroke="#345"/><text x="45" y="148">Client</text>
<rect x="300" y="100" width="220" height="80" fill="#e8f0ff" stroke="#345"/><text x="325" y="148">API Gateway</text>
<rect x="610" y="30" width="200" height="80" fill="#e8f0ff" stroke="#345"/><text x="660" y="78">Redis</text>
<rect x="610" y="170" width="260" height="80" fill="#e8f0ff" stroke="#345"/><text x="640" y="218">Vector Store</text>
<text x="930" y="148" font-size="26" font-weight="700">p95 12ms</text>
<line x1="210" y1="140" x2="300" y2="140" stroke="#345"/><line x1="520" y1="140" x2="610" y2="70" stroke="#345"/><line x1="520" y1="140" x2="610" y2="210" stroke="#345"/></svg>`;
  const svgChart = `<svg width="900" height="320" viewBox="0 0 900 320" font-family="Pretendard Variable" font-size="20">
<line x1="80" y1="20" x2="80" y2="270" stroke="#000"/><line x1="80" y1="270" x2="860" y2="270" stroke="#000"/>
<rect x="160" y="140" width="120" height="130" fill="#9bb"/><rect x="460" y="70" width="120" height="200" fill="#369"/>
<text x="160" y="300">개선 전</text><text x="470" y="300">개선 후</text><text x="10" y="30">MRR</text>
<text x="190" y="130">0.65</text><text x="490" y="60">0.83</text></svg>`;
  return `<!doctype html><meta charset="utf-8"><style>@page{size:1280px 720px;margin:0}body{margin:0;font-family:'Pretendard Variable',sans-serif}h1{font-size:44px;margin:0 0 16px}p{font-size:26px;line-height:1.5}</style><body>
${s(`<h1>사내 문서 검색 RAG 정확도 개선</h1><p>모델 정답이 흔들리는 문제를 평가 데이터셋 기반으로 해결한 사례입니다.</p>`)}
${s(`<h1>시스템 구조</h1><p>캐시와 벡터 검색을 분리해 지연을 낮췄습니다.</p>${svgArch}`)}
${s(`<h1>결과</h1><p>검색 정확도(MRR)가 0.65에서 0.83으로 개선되었습니다.</p>${svgChart}`)}`;
};

const jd = () => html(`<div class="page"><h1>AI 엔지니어 채용</h1><div class="muted">(주)가상커머스</div>
<h2>담당 업무</h2>${bullets(["LLM 기반 검색·추천 서비스 개발", "RAG 파이프라인 설계 및 평가 자동화"])}
<h2>자격 요건</h2>${bullets(["Python 및 PyTorch 실무 경험 3년 이상", "검색 또는 추천 시스템 운영 경험"])}
<h2>우대 사항</h2>${bullets(["Elasticsearch 운영 경험", "한국어 NLP 경험"])}
<h2>근무지</h2><div>서울특별시 가상구 예시로 123, 4층</div>
<h2>문의</h2><div>채용 담당자 박예시 · recruit@example.com · 02-0000-5678</div></div>`);

const wrap = () => html(`<div class="page"><h1>${P.name}</h1><h2>경력</h2>
<div style="width:46mm;word-break:break-all;border:1px solid #ccc;padding:2mm"><b>${P.jobs[0].company}</b><ul style="padding-left:4mm">${P.jobs[0].bullets.map((b) => `<li>${b}</li>`).join("")}</ul></div></div>`);

// NFD 자모 분해 헤딩 + 강희부수 혼입 + 라틴 리가처
const nfd = (s) => s.normalize("NFD");
// Chromium은 NFD 자모를 합쳐서 출력하므로 자모마다 inline-block으로 감싸야 텍스트 레이어에 자모가 남는다.
const jamoSpans = (s) => [...nfd(s)].map((c) => (c === " " ? " " : `<span style="display:inline-block">${c}</span>`)).join("");
const KANGXI_NOTE = "⽂서 ⼈공지능 ⼀부"; // ⽂(U+2F42) ⼈(U+2F08) ⼀(U+2F00)
const broken = () => html(`<div class="page"><h1>${P.name}</h1>
<h2>${jamoSpans("프로젝트 경험")}</h2><p>${jamoSpans("검색 정확도를 개선했습니다.")}</p>
<h2>강희부수 혼입</h2><p>${KANGXI_NOTE}</p></div>`);

const oversize = () => html(Array.from({ length: 31 }, (_, i) => `<div class="page"><h1>프로젝트 ${i + 1}</h1>${bullets(P.jobs[0].bullets)}</div>`).join(""));

// ---------- 렌더 ----------
const browser = await chromium.launch();
async function pdfOf(htmlStr) {
  const page = await browser.newPage();
  await page.setContent(htmlStr, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  await page.close();
  return buf;
}
async function pngOf(htmlStr) {
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
  await page.setContent(htmlStr, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const buf = await page.screenshot({ fullPage: false });
  await page.close();
  return buf;
}
const imagePagePdf = async (htmlStr) => pdfOf(html(`<img style="width:210mm;height:297mm;display:block" src="data:image/png;base64,${(await pngOf(htmlStr)).toString("base64")}">`));

const baseText = (blocks) => blocks.map((text, i) => ({ page: 1, text }));
const resumeBlocks = [P.name, ...P.jobs.flatMap((j) => [j.company, j.period, j.role, ...j.bullets]), P.skills.join(", ")];

const cases = [];
const add = (c) => cases.push(c);

async function main() {
  const w = (id, buf) => writeFileSync(join(OUT, `${id}.pdf`), buf);

  w("g01-resume-row-pair", await pdfOf(rowPair()));
  add({ id: "g01-resume-row-pair", docType: "resume", description: "좌측 날짜·회사, 우측 역할·불릿의 행 페어링 이력서",
    hazards: ["row_pairing"], gate: { status: "PASS", reasons: [] }, pairs: PAIRS, claims: CLAIMS, pii: PII,
    mustKeepAdjacent: PAIRS.map((p) => ({ anchor: p.company, followedBy: p.bullets[0] })) });

  w("g02-resume-sidebar", await pdfOf(sidebar()));
  add({ id: "g02-resume-sidebar", docType: "resume", description: "좌측 사이드바(연락처·기술·학력) + 우측 경력 2단",
    hazards: ["sidebar_two_column"], gate: { status: "PASS", reasons: [] }, pairs: PAIRS, claims: CLAIMS, pii: PII,
    mustKeepAdjacent: PAIRS.map((p) => ({ anchor: p.company, followedBy: p.bullets[0] })) });

  w("g03-resume-single-link", await pdfOf(single()));
  add({ id: "g03-resume-single-link", docType: "resume", description: "1단, 우측정렬 날짜, 두 줄로 줄바꿈되는 링크 주석",
    hazards: ["right_aligned_dates", "multiline_link"], gate: { status: "PASS", reasons: [] }, pairs: PAIRS, claims: CLAIMS, pii: PII,
    links: [{ text: P.link.text, href: P.link.href }] });

  w("g04-resume-letterspaced", await pdfOf(letterspaced()));
  add({ id: "g04-resume-letterspaced", docType: "resume", description: "자간이 넓은 의도적 제목('경 력 사 항'). 글리프 분절 게이트 오탐 검사용",
    hazards: ["letter_spacing_headings", "glyph_split_false_positive"], gate: { status: "PASS", reasons: [], note: "제목 공백은 결함이 아님" },
    pairs: PAIRS, claims: CLAIMS, headings: ["경력사항", "기술스택"] });

  w("g05-portfolio-slides", await pdfOf(slides()));
  add({ id: "g05-portfolio-slides", docType: "portfolio", description: "16:9 슬라이드. 아키텍처 다이어그램과 차트 축 라벨 텍스트 포함",
    hazards: ["slide_16_9", "diagram_text", "chart_labels"], gate: { status: "PASS", reasons: [], flags: ["HAS_VISUAL_EVIDENCE"] },
    claims: [CLAIMS[0]], diagramText: ["Client", "API Gateway", "Redis", "Vector Store", "p95 12ms", "개선 전", "개선 후", "MRR", "0.65", "0.83"],
    bodyText: ["사내 문서 검색 RAG 정확도 개선", "모델 정답이 흔들리는 문제를 평가 데이터셋 기반으로 해결한 사례입니다.", "캐시와 벡터 검색을 분리해 지연을 낮췄습니다.", "검색 정확도(MRR)가 0.65에서 0.83으로 개선되었습니다."] });

  w("g06-jd-contact", await pdfOf(jd()));
  add({ id: "g06-jd-contact", docType: "jd", description: "채용공고. 리크루터 연락처와 근무지 주소는 마스킹하면 안 됨",
    hazards: ["recruiter_contact", "workplace_address"], gate: { status: "PASS", reasons: [] },
    requirements: ["Python 및 PyTorch 실무 경험 3년 이상", "검색 또는 추천 시스템 운영 경험"],
    keep: ["recruit@example.com", "02-0000-5678", "서울특별시 가상구 예시로 123, 4층"] });

  const scanHtml = rowPair();
  w("g07-scanned-image-only", await imagePagePdf(scanHtml));
  add({ id: "g07-scanned-image-only", docType: "resume", description: "이미지만 있는 스캔본(텍스트 레이어 없음)",
    hazards: ["no_text_layer"], gate: { status: "FAIL_NEEDS_MARKDOWN", reasons: ["ALL_PAGES_EMPTY"] }, expectedTextPages: [] });

  {
    const a = await PDFDocument.load(await pdfOf(single()));
    const b = await PDFDocument.load(await imagePagePdf(rowPair()));
    const m = await PDFDocument.create();
    m.addPage((await m.copyPages(a, [0]))[0]);
    m.addPage((await m.copyPages(b, [0]))[0]);
    w("g08-partial-scan", Buffer.from(await m.save()));
    add({ id: "g08-partial-scan", docType: "resume", description: "1쪽은 텍스트, 2쪽은 이미지. 일부 페이지 침묵 누락 검사",
      hazards: ["partial_no_text_layer"], gate: { status: "WARN_PARTIAL_EXTRACTION", reasons: ["EMPTY_PAGES"], pages: [2] }, expectedTextPages: [1] });
  }

  w("g09-broken-encoding", await pdfOf(broken()));
  add({ id: "g09-broken-encoding", docType: "resume", description: "NFD 자모 분해 한글(NFC로 복구 가능) + 강희부수 혼입(복구 불가, 게이트 대상)",
    hazards: ["nfd_jamo", "kangxi_radicals"], gate: { status: "WARN_ENCODING", reasons: ["KANGXI_RADICAL"] },
    normalization: [{ raw: nfd("프로젝트 경험"), nfc: "프로젝트 경험" }, { raw: nfd("검색 정확도를 개선했습니다."), nfc: "검색 정확도를 개선했습니다." }],
    unrecoverable: [KANGXI_NOTE] });

  w("g10-hyphenless-wrap", await pdfOf(wrap()));
  add({ id: "g10-hyphenless-wrap", docType: "resume", description: "좁은 칸에서 한글 단어 중간 줄바꿈(하이픈 없음). 병합 시 원문 복원 검사",
    hazards: ["midword_linebreak"], gate: { status: "PASS", reasons: [] }, originalSentences: P.jobs[0].bullets });

  {
    const doc = await PDFDocument.load(await pdfOf(single()));
    doc.getPage(0).setRotation(degrees(90));
    w("g11-rotated-link", Buffer.from(await doc.save()));
    add({ id: "g11-rotated-link", docType: "resume", description: "페이지 Rotate=90 + 링크 주석 좌표 변환 검사",
      hazards: ["page_rotate_90", "multiline_link"], gate: { status: "PASS", reasons: [] }, links: [{ text: P.link.text, href: P.link.href }], claims: CLAIMS });
  }

  w("g13-oversize-31pages", await pdfOf(oversize()));
  add({ id: "g13-oversize-31pages", docType: "resume", description: "31쪽 문서. 이력서 페이지 상한(30쪽, 추정) 초과 검사",
    hazards: ["page_limit"], gate: { status: "REJECT_LIMIT", reasons: ["PAGE_LIMIT_EXCEEDED"], note: "상한 값은 추정이며 설정으로 변경 가능" } });

  // PDF로 합성할 수 없는 정규화 케이스(Chromium이 리가처를 두 글자로 매핑)는 문자열 픽스처로 둔다.
  writeFileSync(join(OUT, "strings.json"), JSON.stringify({
    note: "PDF 합성 불가 항목. 실제 PDF(LaTeX, Word 등)에서만 나타나므로 실물 골든셋으로 보강해야 한다.",
    normalization: [
      { id: "s01-latin-ligature", raw: "\uFB01ne-tuning, work\uFB02ow, e\uFB03cient, o\uFB00line", expected: "fine-tuning, workflow, efficient, offline" },
      { id: "s02-nfd-hangul", raw: "프로젝트 경험".normalize("NFD"), expected: "프로젝트 경험" },
    ],
  }, null, 2) + "\n");
  for (const c of cases) writeFileSync(join(OUT, `${c.id}.truth.json`), JSON.stringify(c, null, 2) + "\n");
  writeFileSync(join(OUT, "index.json"), JSON.stringify(cases.map(({ id, docType, description, hazards, gate }) => ({ id, docType, description, hazards, expected: gate.status })), null, 2) + "\n");
  console.log(`built ${cases.length} cases -> ${OUT}`);
}
await main();
await browser.close();
