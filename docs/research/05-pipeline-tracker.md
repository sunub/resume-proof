# `career-ops` 심층 분석: Pipeline, Tracker, Batch & Automation

> **조사 범위**: `scan*.mjs`, `tracker*.mjs`, `merge-tracker.mjs`, `pipeline-lock.mjs`, `lib/dir-lock.mjs`, `batch/`, `dashboard/`, `followup*.mjs`, `apply-scope.mjs`, `prepare-application.mjs`, `reconcile-pipeline.mjs`, `sync-batch-input.mjs`, `reserve-report-num.mjs`, `set-status.mjs`, `verify-pipeline.mjs`, `docs/AUTOMATION.md`, `docs/SCRIPTS.md`
>
> **목적**: `resume skill`과 `portfolio skill` 설계 시 그대로 재사용할 수 있는 **상태 관리, 멱등성, 크로스-프로세스 락킹, TSV 드롭박스 병합, 배치 오케스트레이션 메커니즘과 함정(Pitfalls)**을 구현 수준에서 정리한다.

---

## 1. 전체 아키텍처와 데이터 흐름

`career-ops`는 **로컬 퍼스트(Local-First) + 마크다운/TSV 단일 진실 원천(SoT)** 구조를 취하며, 모든 코드와 사용자 데이터를 명확히 분리한다.

### 1.1 Code Layer vs User Data Root (`path-resolver.mjs`)
- **우선순위**: `CAREER_OPS_ROOT` > `CAREER_OPS_DATA_DIR` > `.career-ops-data` 마커 파일 > (Claude Code 플러그인 설치 복사본 내부일 경우) `~/career-ops-data` > 코드베이스 루트(`__dirname`).
- **플러그인 안전장치 (`UnsafeDataRootError`)**: `~/.claude/plugins/{cache,marketplaces,synced}` 내부로 데이터 루트가 지정되면 플러그인 업데이트 시 데이터 유실을 막기 위해 즉시 거부한다 (`path-resolver.mjs#L79-L120`).
- **경로 불변식**: `templates/states.yml`, `tracker-aliases.json`, `modes/*.md` 같은 **System Layer**는 반드시 `import.meta.url` 기준(`CODE_ROOT`)에서 읽고, `data/`, `reports/`, `output/`, `config/profile.yml`, `batch/tracker-additions/` 같은 **User Layer**는 `getCareerOpsRoot()`(`DATA_ROOT`)에서 읽는다.
- **모듈 스코프 env 고정 금지**: CLI 진입점에서만 `process.env`를 읽고, 핵심 로직(`mergeTracker(options)`, `runTracker()`)은 경로를 인자로 주입받아 ESM 캐싱으로 인한 다중 호출/테스트 오염(#3506, #4758)을 차단한다.

### 1.2 End-to-End 파이프라인 상태 흐름

```mermaid
flowchart LR
    S["Scanners (Zero-token)<br/>scan.mjs / scan-ats-full.mjs / scan-*.mjs"] -->|withPipelineLock + dedup| P["data/pipeline.md<br/>(## Pending / ## Processed)"]
    S -->|withPipelineLock| SH["data/scan-history.tsv<br/>data/scan-runs.tsv"]
    P -->|sync-batch-input.mjs<br/>+ temp dir-lock| BI["batch/batch-input.tsv"]
    BI --> BR["batch/batch-runner.sh<br/>(PID lock + flock/mkdir state lock)"]
    BR <-->|update_state / recovery.d| BS["batch/batch-state.tsv"]
    BR -->|reserve-report-num.mjs<br/>O_CREAT+O_EXCL sentinel| R["reports/NNN-*.md<br/>output/*.pdf"]
    BR -->|워커 Drop-box 1건=1파일| TA["batch/tracker-additions/{id}.tsv"]
    TA -->|merge-tracker.mjs<br/>tracker-lock + 5-tier dedup| APP["data/applications.md (SoT)"]
    TA -->|적용 성공분만 이동| TM["batch/tracker-additions/merged/"]
    BS -->|reconcile-pipeline.mjs<br/>withPipelineLock| P
    APP -->|set-status.mjs / status-hooks| SL["data/status-log.tsv (전이 원장)"]
    APP -->|followup-seed.mjs| FU["data/follow-ups.md (핀+로그)"]
    APP & SL -->|tracker.mjs sync<br/>sha256 자동 갱신| DB["data/applications.db (파생 SQLite)"]
    APP & SL & P & BS -->|Read-only + CLI 위임| TUI["dashboard/ (Go Bubble Tea TUI)"]
    APP & R & TA & FU -->|18개 무결성 검증| VP["verify-pipeline.mjs"]
```

---

## 2. 상태 관리 메커니즘 (State Management)

### 2.1 단일 상태 정의서 (`templates/states.yml`)
- 모든 쓰기/읽기 도구(`merge-tracker.mjs`, `set-status.mjs`, `tracker.mjs`, `followup-cadence.mjs`, `tracker-sync-check.mjs`, `dedup-tracker.mjs`, `verify-pipeline.mjs`)는 하드코딩 대신 `templates/states.yml` 하나를 파싱한다.
- **라이프사이클 순서 모델**: `terminal: true`가 없는 상태들은 YAML 배열 순서가 단방향 진행 순서(`evaluated → speculative → applied → responded → assessment → interview`)를 정의하며, `terminal: true` 상태(`offer`, `rejected`, `discarded`, `skip`, `hired`)는 모든 비종료 상태를 상회하지만 종료 상태끼리는 비교 불가(Tier 2 인간 검토)로 처리한다 (`tracker-sync-check.mjs#L110-L201`).
- **다국어·유니코드 정규화**: `foldStatusInput()`과 `stripStatusDecoration()`으로 볼드(`**`), 뒤따르는 날짜(`YYYY-MM-DD`), 터키어 dotted `İ` 결합 문자(U+0307)까지 일관되게 접는다 (`followup-cadence.mjs#L168-L176`).

### 2.2 헤더 이름 기반 마크다운 테이블 파싱 & 라운드트립 (`tracker-parse.mjs`, `tracker-aliases.json`)
- 사용자가 `Location`, `Via`, `URL` 또는 임의 커스텀 컬럼(`Apply Link`, `Follow-up`, `Priority`)을 추가·재배치해도 깨지지 않도록 **고정 인덱스 대신 헤더 이름으로 컬럼 맵(`COLMAP`)을 감지**한다.
- **헤더 판정 엄격화 (`headerSchemaMap`)**: 필수 5개 필드(`num`, `company`, `role`, `score`, `status`)가 모두 `tracker-aliases.json` 별칭 테이블로 매핑될 때만 헤더로 인정한다. 데이터 행에 `"Company"`라는 회사명이나 `---`가 포함된 URL 슬러그가 있어도 오인하지 않도록 구분선도 `SEPARATOR_ROW_RE` (`^\|(?:\s*:?-+:?\s*\|)+\s*$`)로 구조 검증한다 (`tracker-parse.mjs#L95-L158`).
- **행 재구성 시 사용자 컬럼 보존 (`merge-tracker.mjs` `buildRow`)**: 기존 행(`o.raw`)을 먼저 셀 배열로 복사하고, `HEADER_WIDTH` 폭을 유지한 채 `career-ops`가 소유한 컬럼만 `put(key, val)`으로 덮어쓴다. 알 수 없는 사용자 커스텀 컬럼이나 헤더보다 넓은 초과 셀도 유지된다 (`merge-tracker.mjs#L983-L1051`).
- **셀 살균 단일화 (`tracker-utils.mjs` `cell()`)**: 파이프(`|`)는 `\|` 이스케이프 대신 ` / `로 치환(마크다운 `split('|')`는 `\|`도 자르기 때문), 줄바꿈은 공백 치환, 비가시 제어문자(`CONTROL_CHARS`, C0/DEL/C1)는 삭제한다 (`tracker-utils.mjs#L360-L409`).

### 2.3 단일 쓰기 경로 & 낙관적 동시성 제어 (`set-status.mjs`, `lib/status-hooks.mjs`)
- 에이전트·TUI·웹 UI 모두 `applications.md`를 직접 편집하지 않고 `set-status.mjs`를 호출한다.
- **이중 번호 공간 분리**: 트래커 행 번호(`--row N`)와 리포트 번호(`--report N`, `--report-link N`)는 독립 카운터이므로 백필 행이 생기면 영구히 어긋난다. 맨 숫자 인자 대신 명시적 플래그를 우선한다 (`set-status.mjs#L27-L43`).
- **락 내부 낙관적 동시성 가드(CAS)**:
  - `--expect-tracker <sha256>`: 파일 전체 해시 일치 검증
  - `--expect-row <sha256>`: Status를 제외한 모든 셀의 해시(`trackerRowIdentity()`) 일치 검증
  - `--expect-status <state>`: TUI/웹이 사용자에게 보여준 시점의 상태 일치 검증
  - 락 획득 **후** 재읽기 시점에 검증하므로, UI 표시 후 다른 세션이 행 번호를 바꾼 경우 오변경을 차단한다 (`set-status.mjs#L173-L179`, `dashboard/internal/data/status_writer.go#L141-L154`).
- **부수 효과 후크 분리 (`lib/status-hooks.mjs`)**:
  - 모든 후크는 **트래커 커밋 후 비치명적(advisory)**으로 실행되어 부수 작업 실패가 이미 완료된 상태 변경을 망치지 않는다.
  - `status-log.tsv` 추가(`num\tdate\tfrom\tto\tsource\tnote`)는 **트래커 락 내부**에서 수행해 줄 인터리빙을 막고, `--undo`는 직전 상태를 복원하면서 원장에 `to="-"` retraction 행을 추가한다.
  - `followup-seed.mjs` 호출은 **트래커 락 해제 후** 별도 follow-ups 락을 획득해 데드락(락 순서 역전)을 원천 차단한다 (`lib/status-hooks.mjs#L127-L131`).
  - `Interview` 전이 시 `archive-posting.mjs`를 `--detach-jd-archive`로 백그라운드 실행해 TUI/웹의 30초 타임아웃을 회피한다.

### 2.4 파생 SQLite 인덱스 (`tracker.mjs`)
- Node 22.13+ 내장 `node:sqlite` (`DatabaseSync`)를 사용해 외부 의존성 없이 `data/applications.db`를 구축한다.
- **SoT 원칙**: `applications.md` + `status-log.tsv`가 원본이며 `.db`는 언제든 삭제·재생성 가능하다. `query`/`history` 실행 시 `meta` 테이블의 `md_sha256`, `ledger_sha256`, `schema_version`을 대조해 변경이 있으면 자동 재동기화한다 (`tracker.mjs#L776-L794`).
- **손상 감지 + 비파괴 정규화**: 동기화 시 UTF-8→GBK→UTF-8 mojibake(`鈥?`), stray pipes, status 컬럼에 들어간 점수 등을 감지해 리포트하되 원본 마크다운은 건드리지 않는다 (`tracker.mjs#L558-L618`).
- **역변환(`export`) 무손실 구조 보존**: 스키마 외 컬럼은 `applications.extras` JSON으로 위치별 저장하고, 테이블 앞뒤의 주석/제목(`md_prologue`, `md_epilogue`), 줄바꿈(`md_eol`), 다중 테이블 여부(`md_interior`, `md_secondary_from`)까지 `meta`에 기록해 덮어쓰기 손실을 막는다 (`tracker.mjs#L400-L522`).

### 2.5 교차 파일 무결성 검증 (`verify-pipeline.mjs`, `tracker-sync-check.mjs`)
- **`verify-pipeline.mjs`**: 18개 항목(정규 상태, 중복, 깨진 리포트 링크, 점수 형식/볼드 금지, 미병합 TSV 잔류, 만료 예약 센티넬 GC, 고아 리포트, Via 일관성, `#` 번호 중복, `active-interviews.md` 동기화, `follow-ups.md` 스키마, `portals.yml` 미인식 프로바이더, 제어문자, JD 아카이브, 출력 파일명 규칙)을 일괄 점검하고 오류 유형당 1회 `→ fix:` 복구 명령을 출력한다.
- **`tracker-sync-check.mjs`**: `applications.md` ↔ `active-interviews.md` 드리프트를 읽기 전용으로 진단한다. `#N in tracker` 하드 매칭 후 1:1 유일 퍼지 매칭만 허용(복수 후보는 추측 없이 `unmatched` 처리)하고, Tier 1(단방향 전진)과 Tier 2(모호함 → `git blame -L` 타임스탬프 첨부)로 분류한다.

---

## 3. 크로스-프로세스 락킹 & 원자적 영속성 (Locking & Atomicity)

### 3.1 단일 디렉토리 락 프로토콜 (`lib/dir-lock.mjs`, `lib/lock-path.mjs`)
초기에는 4개 락 모듈이 복붙되면서 버그 수정이 서로 누락되는 드리프트가 발생해, 전체 프로토콜을 **`lib/dir-lock.mjs` 하나로 통합**하고 CI 테스트(`tests/lock-rm-contention.test.mjs`)로 중복 락 루프 생성을 금지했다 (`lib/dir-lock.mjs#L1-L20`). `web/src/lib/core/dir-lock.mjs`는 바이트 단위 동일 복사본을 테스트로 강제한다.

| 구성 요소 | 구현 메커니즘 | 방지하는 장애 모드 |
|---|---|---|
| **경로 정규화** (`lib/lock-path.mjs`) | `realpathSync` + 미존재 파일은 최대 16-hop 심볼릭 링크 추적 후 최근접 실존 부모 `realpath` 결합 | 상대 경로·심볼릭 링크·`/var` vs `/private/var`로 서로 다른 락 디렉토리를 잡는 무효 락(#4957/#5358) |
| **원자적 획득** (`attemptDirLock`) | `mkdirSync(lockDir)` → `statForIdentity` → `owner.json` (`flag: 'wx'`, pid/token/started_at) | `O_EXCL` 없는 일반 쓰기가 타 프로세스의 락 토큰을 덮어써 이중 진입하는 레이스(#5389) |
| **사후 스탬프 확인** (`confirmStamp`) | `owner.json`을 다시 읽어 토큰 일치 + `sameLockDirectory(dev, ino, birthtimeMs)` 확인 (Windows 경합 시 10ms×5회 재시도) | `owner.json` 작성 직후 타 프로세스가 락을 삭제·재생성한 뒤 양쪽이 동시 진입하는 무음 레이스 |
| **2단계 Stale 회수** | `<lockDir>.recover` 가드 디렉토리로 decide-then-delete 직렬화 + 회수 직전 `sameLockDirectory` 재확인 | 두 대기자가 동시에 stale 판정 후 두 번째 `rmSync`가 첫 번째의 새 락을 삭제하는 TOCTOU |
| **3-값 회수 판정** (`lockRecoveryVerdict`) | `RECOVER_STALE` / `RECOVER_VANISHED` / `RECOVER_LIVE` 구분. PID 생존 우선, 소유자 없는 락은 `max(staleMs, OWNERLESS_GRACE_MS[1s])` 경과 필수. `stat` 실패(Windows `EPERM`)는 `LIVE`로 보수 판정 | `VANISHED`(방금 사라짐)에 `rmSync`를 날려 방금 획득한 타 프로세스 락을 파괴하는 사고(#2777); 공격적 `staleMs`로 `mkdir`~`owner.json` 틈새를 탈취하는 사고 |
| **동일 PID 자가 고착 방지** | 모듈 내 `activeTokens` Set으로 현재 보유 중인 토큰 추적 | 장기 실행 프로세스(웹 서버)가 release 중 Windows 경합으로 남긴 락을 자기 살아있는 PID 때문에 영구 `LIVE`로 오판(#5390) |
| **대기 정책** (`createLockWaitPolicy`) | ① 지터 백오프(`retryMs * (0.5..1.5)`) ② Progress-extended per-holder deadline(`lockFingerprint = token\|ino\|birthtimeMs` 변경 시 타임아웃 연장) ③ 절대 상한 `ceiling` (`maxWaitMs`, 기본 `10 * timeoutMs`, `0` 허용, `NaN` 거부) | 고정 재시도의 lockstep 경쟁(20회 중 12회 손실→지터 후 2회, #2506); 정상 회전 중인 바쁜 락에서 억울한 타임아웃(#2835); 무한 대기 |
| **Windows 경합 대응** | `isMkdirContention` (`EEXIST/EPERM/EACCES`), `isRmContention` (`EPERM/EACCES/EBUSY/ENOTEMPTY`), `lib/rename-retry.mjs` (`renameSyncWithRetry`: `[1,2,5,10,25,50,100]ms` `Atomics.wait` 동기 재시도) | Windows 백신·인덱서·동시 프로세스의 일시적 파일 핸들 점유로 인한 즉사 및 쓰기 유실(#2777, #3006) |

### 3.2 락 도메인별 배치 및 교차 언어(Go↔Node) 호환
- **파일 옆 락**: `pipeline-lock.mjs` (`<canonical(pipeline.md)>.lock`, timeout 8s / stale 30s), `portal-health-lock.mjs` (`<canonical(portal-health.tsv)>.lock`).
- **OS 임시 디렉토리 해시 락**:
  - `tracker-utils.mjs` `trackerLockDirFor`: `<tmpdir>/career-ops-merge-tracker-<sha256(storedSpelling(appsFile)).slice(0,16)>.lock` (timeout 60s / stale 10m).
  - `followup-seed.mjs`: `<tmpdir>/career-ops-followups-<sha256>.lock` (비재진입, `withFollowupsLock` 단일 export로 웹 대시보드와 공유).
  - `sync-batch-input.mjs`: `<tmpdir>/career-ops-batch-input-locks-<uid>/<sha256>` (공유 `/tmp`에서 타 계정의 `0755` 디렉토리 권한 충돌 방지).
- **Go 대시보드와의 락 일치 (`dashboard/internal/data/tracker_lock.go` & `path-resolver.mjs#L232-L267`)**:
  - Go의 `filepath.EvalSymlinks`는 Windows 8.3 단축 경로(`RUNNER~1`)를 긴 이름으로 확장하고 드라이브 문자를 대문자화하지만, Node의 `realpathSync`는 입력 철자를 유지한다. 두 언어가 같은 경로 문자열의 SHA-256을 해시하도록 Node에 `storedSpelling()`을 구현해 락 디렉토리 분기를 방지했다(#4957).
  - 환경변수 `CAREER_OPS_TRACKER_LOCK`은 `rmSync(..., {recursive: true})` 대상이므로 **절대경로 + OS temp 내부 + `career-ops-merge-tracker-` 접두사** 3중 검증을 통과해야만 허용한다.

### 3.3 원자적 파일 교체와 백업 (`tracker-utils.mjs`, `scan.mjs`)
- **`writeFileAtomic`** (`tracker-utils.mjs#L749-L768`): 같은 디렉토리에 `.{name}.{pid}.{ts}.{uuid}.tmp`를 `flush: true`(fsync)로 작성하고 `mode`를 적용한 뒤 `renameSyncWithRetry`로 교체한다. 실패 시 임시 파일 삭제.
- **`scan.mjs` `atomicWriteFile`** (`scan.mjs#L237-L267`): 심볼릭 링크 타깃을 보존(`lstatSync` → `realpathSync`)해 링크가 일반 파일로 덮어써지는 문제를 막고, `openSync(..., 'wx', 0o600)` + `fchmodSync` + `fsyncSync(fd)` + 디렉토리 `fsyncSync`까지 수행한다.
- **`backupFileAtomically`** (`tracker-utils.mjs#L781-L791`): `.bak` 복사도 임시 파일 → rename으로 수행해 복사 도중 크래시로 기존 백업까지 망가지는 사고를 방지한다. `merge-tracker.mjs`는 내용이 실제 바뀐 경우에만 `.bak`을 갱신한다 (`writeTrackerReplacing`).

### 3.4 크로스-프로세스 원자적 ID 예약 (`reserve-report-num.mjs`)
- **문제**: 병렬 배치 워커와 대화형 세션이 동시에 다음 번호(`max + 1`)를 계산하면 동일 리포트 번호 충돌이 발생한다.
- **구현**:
  1. 트래커 락(`acquireTrackerLock`) 획득.
  2. **5개 소스에서 점유 번호 수집 (`collectOccupied`)**: `reports/` 파일 접두사(`YYYY-MM-DD.md` 단순 날짜 파일은 제외!), `applications.md`의 `#` 및 `Report` 링크, `batch-state.tsv`의 `failed` 행 번호(재발급 시 `merge-tracker`와 충돌 방지), 삭제된 행의 이력이 남은 4개 원장(`status-log.tsv`, `follow-ups.md`, `salary-observations.tsv`, `contacts.tsv`).
  3. `highestNumber(occupied) + 1`부터 `count`개에 대해 `reports/{NNN}-RESERVED.md`를 `flag: 'wx'` (`O_CREAT|O_EXCL`)로 원자적 생성 (내용은 `{pid, token, created_at}` JSON).
  4. 중간 슬롯 충돌 시 이미 잡은 슬롯을 자기 `token`으로 롤백 후 재시도(최대 50회).
  5. 4시간 초과 + PID 사망 센티넬은 `--gc` 또는 `verify-pipeline.mjs` Check 8에서 자동 수거.

---

## 4. TSV 드롭박스 병합 패턴 & 다단계 중복 제거 (`merge-tracker.mjs`)

**가장 재사용 가치가 높은 핵심 패턴**이다. 다수의 병렬 LLM 워커가 단일 마크다운 테이블(`applications.md`)을 동시에 수정하면 포맷 파괴·레이스·환각 덮어쓰기가 필연적이므로, **워커는 1건당 1개 TSV 파일을 drop-box(`batch/tracker-additions/{id}.tsv`)에 쓰고, 단일 직렬 스크립트(`merge-tracker.mjs`)가 검증·중복 제거·정렬·아카이브를 전담**한다.

### 4.1 TSV 스키마 진화: Headerless → Headed 강제 (#3517)
- **초기 문제**: 배치 TSV는 `status` 다음 `score` 순서였고 `applications.md`는 `score` 다음 `status` 순서였다. 이를 내용으로 구분(`resolveScoreStatus`)했으나, 평가 불가+폐기 행은 양쪽 셀 모두 `—`여서 **결정 불가능(undecidable)** 사례가 발생했다.
- **해결**:
  - 기본 동작은 **헤더 행이 있는 TSV(`TSV_ADDITION_HEADER`)만 허용**하고 headerless는 거부한다 (`--allow-headerless`로만 레거시 허용).
  - 헤더 감지와 유효성 검증을 분리(`looksLikeTsvHeaderRow` → `resolveTsvColumns`): 헤더처럼 보이지만 필수 컬럼 누락/중복 라벨이 있으면 위치 기반 폴백으로 넘어가지 않고 즉시 거부한다.
  - **파일 끝 trim 금지**: 파일 전체를 `.trim()`하면 마지막 빈 옵셔널 셀(`…\tnotes\t`)의 탭이 날아가 컬럼 밀림으로 오판되므로 원본 줄 분할 후 처리한다 (`merge-tracker.mjs#L1351-L1356`).
  - **오배치 URL 탐지**: 옵셔널 `url` 셀이 비어 있는데 다른 옵셔널 컬럼에 `https://...`가 들어 있으면 컬럼 밀림으로 간주하고 거부한다 (`merge-tracker.mjs#L1289-L1297`).
  - **1파일 = 1행 불변식**: 데이터 행이 2줄 이상이면 첫 줄만 합치고 나머지를 조용히 버리지 않고 파일 전체를 거부한다.

### 4.2 조작(Fabricated) 결과 차단 및 실패 격리
- **Batch-state 교차 검증 (`loadFailedReportNumbers`)**: JD 추출에 실패한 LLM 워커가 `0.0/5` 같은 가짜 점수로 정상 형식 TSV를 써버린 실제 사고(2026-07-30)를 막기 위해, `batch-state.tsv`에서 `status === 'failed'`로 기록된 `report_num`의 TSV는 병합을 거부한다 (`merge-tracker.mjs#L107-L139, #L2041-L2049`).
- **안전한 아카이브 격리**: 파싱 거부(`refusedAdditions`)되거나 트래커 행 갱신에 실패(`failedAdditions`)한 TSV는 `merged/`로 옮기지 않고 `tracker-additions/`에 남긴다. 테이블 구분선이 손상된 경우(`mergeInsertIndex < 0`)에는 단 한 바이트도 쓰지 않고 전체 중단해 수정 후 멱등 재실행이 가능하다 (`merge-tracker.mjs#L2656-L2706`).

### 4.3 5단계 중복 제거 & 3-값 논리(Three-Valued Logic)
병합 루프는 **동일 실행 내에서 방금 추가된 행(`newLines`)도 즉시 `existingApps`에 등록**해(`addedThisRun: true`) 한 배치 안의 중복까지 잡는다 (`merge-tracker.mjs#L2631-L2648`).

| 단계 | 매칭 키 | 불일치 차단 가드 (False Positive 방지) | 제목/회사 갱신 권한 |
|---|---|---|---|
| **Pass 0** | 정규화 posting URL (`normalizeUrl`, 셀 부재 시 리포트 `**URL:**` 헤더 폴백) | 최우선 확정 키 | 회사·제목 모두 갱신 허용 |
| **Pass 0.5** | 리포트 링크가 가리키는 디스크 상 동일 파일 경로 (`resolveReportPath`) | `!urlDiffers` (회사명 표기가 달라도 동일 리포트면 병합, #4506) | 회사·제목 모두 갱신 허용 |
| **Tier 1** | 리포트 번호(`[N]`) + 회사 일치 (`companiesMatch`, 비라틴 스크립트 빈 키 폴백 포함) | `!urlDiffers` (결측 키는 `UNKNOWN`으로 간주해 차단 안 함) | 회사·제목 모두 갱신 허용 |
| **Tier 2** | 트래커 `#` + 회사 일치 | `!urlBlocksHeuristic`, `!reqNumDiffers`, `!jdRefDiffers`, 동일 실행 행이면 `roleFuzzyMatch` 필수, 제출 완료 행 보호 | 기존 제목 유지 |
| **Tier 3** | 회사(1차 정확 → 2차 법인 접미사 prefix-tail `companiesMatchIgnoringCorporateForm`) + `roleFuzzyMatch` + `senioritiesAgree` | 위 가드 + 교차 채널(`via`) + **방향성 req 번호 가드**(새 추가분에 req가 있는데 기존 행에 없으면 차단, 역방향은 재평가 허용) + 제출 완료(`Applied` 이상) 행 리타게팅 금지(`wouldRetargetSubmittedRow`) | 기존 회사·제목 모두 유지 (보수적) |

- **3-값 논리 핵심**: URL이나 req 번호가 한쪽에 **없는(missing)** 것은 "다르다"가 아니라 `UNKNOWN`이다. 특히 Aggregator(LinkedIn/Indeed) URL과 고용주 ATS URL이 다를 때는 "다른 보드"일 뿐 다른 공고의 증거가 아니며, **같은 Aggregator 내의 공고 ID가 다를 때만** 별개 공고로 분리한다 (`merge-tracker.mjs#L2111-L2165`).
- **고용주 URL 우선 규칙 (#6621)**: 이미 고용주 직영 URL을 가진 행에 Aggregator 재평가 TSV가 들어오면 URL 키를 강등하지 않고 기존 고용주 URL을 유지하며, Aggregator URL은 Notes에 `Also listed at ...`로만 남긴다.
- **법인 접미사 Prefix-Tail 규칙 (`tracker-utils.mjs#L265-L357`)**: 단순 접미사 제거는 `"Acme Solutions"`와 `"Acme Technologies"`를 둘 다 `"acme"`로 합쳐버리는 치명적 오병합을 일으킨다. 대신 **짧은 이름이 긴 이름의 토큰 접두사(prefix)**이고, 남은 꼬리(tail)가 전부 `LEGAL_SUFFIXES ∪ GENERIC_DESCRIPTORS`일 때만 동일 회사로 인정한다(`MIN_STEM_CHARS = 3`).

### 4.4 재평가 갱신 불변식 & 멱등 마이그레이션
- **양방향 점수 반영 (#2411)**: 과거에는 `newScore > oldScore`일 때만 갱신해 하향 재평가가 버려졌으나, 이제는 하향/동일 점수도 반영하되 `isUnscoreable` (`N/A`/`—`/`-`)은 기존 실점수를 덮어쓰지 않고 스킵한다(#2803). 하향 시 Notes에 `Superseded report [old]`를 남긴다.
- **Notes 절(Clause) 단위 병합 (`mergeNotes`)**: 기존 Notes를 **원본 그대로 앞쪽에 유지**하고 뒤에 `Re-eval {date} ({old}→{new}): {new}`를 붙인다. 이유: `parseAppliedDate()`와 `extractReqNumber()`가 **첫 번째 매치**를 사용하므로 기존 지원일과 req ID가 절대 덮이지 않게 하기 위함. 동일 절 반복 추가도 `. ` 경계 단위로 중복 방지한다 (`merge-tracker.mjs#L676-L737`).
- **URL 링크 사후조건 검증 (`formatUrlCell`)**: 긴 URL을 `[vendor](href)`로 감싸되 파이프·백슬래시·불균형 괄호가 있으면 원문 유지하며, 최종적으로 `normalizeUrl(extractCellUrl(rendered)) === normalizeUrl(href)` 라운드트립을 검증해 깨지면 원문으로 폴백한다 (`merge-tracker.mjs#L292-L347`).
- **쓰기 시점 자동 정렬 (`sortTrackerRowsInPlace`)**: 병합 때마다 테이블 데이터 블록을 `#` 오름차순으로 정렬(비숫자 센티넬 행은 상대 순서 유지하며 하단 배치).
- **멱등 마이그레이션 플래그**: `--migrate`(상대 리포트 링크), `--migrate-via`, `--migrate-urls`, `--backfill-urls`(Expand-then-fill, 전체 행 폭 검증 후 일괄 적용) 모두 `--dry-run`과 반복 실행을 지원한다.

---

## 5. 스캐너, 배치 오케스트레이션, 자동화, 후속조치 & 대시보드

### 5.1 Zero-Token 스캐너 & 장기 스윕 체크포인트 (`scan.mjs`, `scan-ats-full.mjs`, `scan-local-lib.mjs`)
- **다층 멱등성과 락 내부 재읽기**: `appendToPipeline()`과 `appendToScanHistory()`는 `withPipelineLock` 안에서 대상 파일과 `scan-history.tsv`를 **다시 읽어** 중복을 걸러낸다. 두 스캔이 동시에 같은 공고를 새 것으로 판정해도 두 번째 쓰기가 첫 번째의 기록을 보고 스킵한다 (`scan.mjs#L4534-L4677`).
- **스킵 버킷 비증식 (`appendUnrecordedToScanHistory`)**: 필터링으로 탈락한 공고를 매 스캔마다 다시 기록하지 않고 이미 해당 상태로 기록된 URL은 건너뛰어 히스토리 파일의 무한 성장을 막는다.
- **모니터링 친화적 종료 코드**: 모든 타깃이 실패(네트워크 단절 등)했을 때만 `exit 2`, 하나라도 읽었으면 `exit 0`을 반환해 OS 스케줄러 알림 노이즈를 제거한다 (`docs/AUTOMATION.md#L46-L52`).
- **체크포인트 & 설정 지문 검증 (`scan-ats-full.mjs#L158-L316`)**:
  - 500개 보드마다 `data/cache/ats-full-checkpoint.json`을 임시 파일 → `renameSyncWithRetry`로 원자적 저장하고 완료 시 삭제.
  - `--resume` 시 CLI 플래그(`--ats`, `--limit`, `--include-undated`, `--shuffle` 불가)와 `portals.yml` 필터 6종을 키 정렬 후 해시한 `filterFingerprints`가 일치하지 않으면 **exit 1로 거부하고 체크포인트를 덮어쓰지 않는다**.
  - 체크포인트/dead-board 쓰기 실패는 예외를 삼키고 경고만 출력(best-effort): 체크포인트 저장 실패가 수 시간 동안 모은 메모리 내 매칭 결과를 날리지 않게 한다.
- **공통 조립 라이브러리 (`scan-local-lib.mjs`)**: `scan-seek.mjs`, `scan-hn.mjs`, `scan-topdev.mjs`, `scan-dayforce.mjs`, `scan-interamt.mjs` 같은 독립 스캐너들이 `createAdmissionGate` + `companyRoleDedupKey` + `writeRunLog`를 공유해 중복 기준이 어긋나지 않는다.

### 5.2 배치 러너 (`batch/batch-runner.sh`, `sync-batch-input.mjs`, `reconcile-pipeline.mjs`)
- **단일 인스턴스 락**: `(set -C; printf '%s\n' "$MAIN_PID" > "$LOCK_FILE")` (noclobber 원자적 생성) + `kill -0` stale 회수 + `trap release_lock EXIT` (공유 Playwright PDF 서버도 함께 종료).
- **하이브리드 상태 락 + 최후 복구 디렉토리 (`batch-state-recovery.d/`)**:
  - `select_state_lock()`이 `flock` 가용성을 검사해 커널 락을 우선 사용(Ubuntu 26.04 uutils `mkdir` 0.11.0 미만의 비원자성 버그 우회, #6362), 미지원 환경(macOS 기본/Git Bash)에서는 `mkdir` + 고유 `owner.XXXXXX` 파일 프로토콜로 폴백.
  - 락 타임아웃이 3회 재시도 후에도 실패하면 워커가 `set -e`로 조용히 죽지 않고 `batch-state-recovery.d/rec-XXXXXX`(`mktemp` = `O_CREAT|O_EXCL`)에 1건=1파일로 덤프한다.
  - 다음 실행 시작 시(단일 스레드) `reconcile_recovery_records()`가 이를 병합하되, **`recovery_record_is_superseded` 가드**로 이미 `completed`/`skipped`/`needs_confirmation`에 도달한 행은 과거 실패 레코드가 롤백하지 못하게 차단한다 (`batch-runner.sh#L931-L1071`).
- **Bash TSV 빈 필드 붕괴 함정 회피**: `IFS=$'\t' read`는 연속된 탭을 하나의 공백 구분자로 뭉개 빈 컬럼 뒤의 모든 필드를 왼쪽으로 밀어버린다. `batch-runner.sh`는 줄을 통째로 읽은 뒤 탭을 비공백 제어문자 `\x1f`(Unit Separator)로 치환해 분리한다 (`batch-runner.sh#L896-L905, #L1036-L1043`).
- **프롬프트 캐싱 최적화 (`batch/README.md#L106`)**: 시스템 프롬프트(`batch-prompt.md`)의 `{{URL}}`, `{{REPORT_NUM}}` 등을 실제 값이 아니라 고정 라벨(`<URL from the job message>`)로 치환해 모든 워커에서 시스템 프롬프트를 바이트 단위로 동일하게 유지하고, 동적 값은 per-job 사용자 메시지로 전달한다.
- **적응형 Rate-limit & 자동 직렬화**: `Retry-After` 헤더(정수 초만 화이트리스트 awk 파싱, 코드 평가 금지) 또는 지수 백오프(`30s * 2^retry`, 상향 지터 0~20%, `--rate-limit-sleep` 상한) 적용. Rate limit 발생 시 `THROTTLE_FILE` 생성으로 남은 배치를 `--parallel 1`로 자동 하향하고, 세션 한도 또는 상한 초과 `Retry-After` 시 `paused_rate_limit`으로 안전 정지(`--resume-paused`로 재개).
- **워커 하드 게이트 (`batch-prompt.md`)**:
  - Step 1: JD 확보 실패 시 리포트·TSV 일절 금지 + 마지막 fenced ` ```json ` 블록에 실패 출력.
  - Step 1.5: 에이전시/헤드헌터 의심 시 임의 평가 금지 → `needs_confirmation` 반환 (CLI 재시도 플래그로도 절대 우회 불가).
  - Step 1.6: Dealbreaker/최소 연봉 위반이 JD 원문에 명시된 경우 전체 평가 생략 → `SKIP` TSV 1줄만 작성.
- **3-Way 후처리 체인 (`merge_tracker()`)**: 워커 완료 후 `merge-tracker.mjs` → `reconcile-pipeline.mjs`(URL 정규화 키로 `Pendientes`→`Procesadas` 이동, 리포트 파일 미존재 시 보류) → `verify-pipeline.mjs`를 순차 실행한다. 병렬 워커 중 치명적 실패(`parallel_rc != 0`)가 있으면 병합을 건너뛴다.
- **대안 네이티브 배치 러너**: `batch-evaluate-gemini.mjs`는 Bash+CLI 대신 Node 내에서 Playwright+SDK+동시성 제한+인라인 `withPipelineLock` 업데이트를 직접 수행하며, `batch-tailor.mjs`는 `batch-state.tsv`의 고득점 완료 건만 골라 `modes/pdf.md` 시스템 프롬프트로 이력서 PDF를 일괄 생성한다.

### 5.3 자동화 & 최소 권한 Headless 실행 (`docs/AUTOMATION.md`, `scripts/followup-sweep.sh`)
- **OS 스케줄러 우선 원칙**: CLI 내장 세션 스케줄러(`/loop` 등)는 세션 종료 시 소멸하고 만료 기간이 있어, cron / macOS `launchd` (잠자기 복구 + `caffeinate -i`) / Windows Task Scheduler를 사용한다. 웹 UI 스케줄러는 15분마다 실행되는 단일 OS 큐 워커(`web/scripts/install-scan-schedule.*`)가 `data/scheduled-jobs.json`의 due 작업을 회당 최대 1건 실행하고 `.tick` 파일로 헬스 체크를 남긴다.
- **비용 계층화**: ① Zero-token 스캔(`scan.mjs`) → ② Zero-web Read/Write-only 트리아지 프롬프트(`data/shortlist.md`, Prompt Injection 방어 명시) → ③ 선별된 항목만 토큰 소모 평가.
- **Draft-Only 권한 샌드박스 (`scripts/followup-sweep.sh#L53-L82`)**:
  - `follow_ups.enabled: false`이면 LLM 호출 전 조기 종료(토큰 0).
  - `claude -p --permission-mode dontAsk --allowedTools ... --disallowedTools ...`로 읽기 전용 분석 스크립트 4종과 당일 드래프트 파일(`output/followup-drafts-{date}.md`) 편집만 허용하고, `set-status.mjs`, `followup-seed.mjs`, `Edit(data/**)`는 명시적 deny로 봉쇄한다.

### 5.4 후속조치(`followup-cadence.mjs`, `followup-seed.mjs`) & 지원 준비(`apply-scope.mjs`, `prepare-application.mjs`)
- **발송 로그 vs 예약 핀 분리**: `data/follow-ups.md`에서 마크다운 테이블 행은 "실제 발송한 후속 연락"을 의미하고, `- next #42 YYYY-MM-DD (set YYYY-MM-DD)` 핀 디렉티브는 "예정일"을 의미한다. `followup-seed.mjs`는 핀만 기록하며 이미 핀이나 발송 행이 있으면 영구 no-op(`already-seeded`)이다.
- **날짜 출처 태깅(`appDateSource`)**: `explicit` > `notes` > `status-change`/`status-log` > `evaluation-date-fallback` > `today` 순으로 지원일을 해석하며, 추측값(평가일/오늘)을 실측값과 혼동하지 않도록 항상 출처 라벨을 동반한다.
- **Notes 절 모델(`citedDateOffsets`)**: `"Applied 2026-11-13 ... same day as #267"`처럼 형제 공고를 인용한 Notes에서 타 공고 날짜를 자기 지원일로 오귀속하는 버그(#2607, #4953)를 막기 위해, 문장/세미콜론 절 분할 + 괄호 깊이 파싱 + 방향성 소유 규칙으로 인용 날짜를 제외한다.
- **지원 보안 경계 (`apply-scope.mjs`, `prepare-application.mjs`)**:
  - `apply-scope.mjs`: `pathIsInsideCanonical()`로 프로젝트/데이터 루트 외부 파일 접근 차단 + `freshLaunchOptions()`로 `--remote-debugging-port`/`--user-data-dir` 같은 기존 사용자 브라우저 세션 부착 시도 차단.
  - `prepare-application.mjs`: `ALLOWED_HOSTS`(Greenhouse/Ashby/Lever) 화이트리스트 + `https:` 강제 + `output/` 내부 PDF 확인 후 폼 필드 프리필 요약만 출력하며 절대 자동 `POST`/제출하지 않는다.

### 5.5 Go TUI 대시보드 (`dashboard/`)
- Node 코어와 빌드 의존성이 전혀 없는 독립 Go Bubble Tea 바이너리로, `applications.md`, `status-log.tsv`, `data/pipeline.md`, `batch-*.tsv`를 직접 읽는다.
- **모든 상태 변이는 Node CLI에 위임**: 상태 변경(`set-status.mjs --expect-status --detach-jd-archive --json`), 배치 큐잉(`sync-batch-input.mjs --url`), 스킵(`inbox-skip.mjs`), 랭킹(`rank-pipeline.mjs`).
- **부분 실패 복구 (`status_writer.go` `pendingRepairs`)**: `Applied` 저장은 성공했으나 `status-log.tsv`나 `follow-ups.md` 시딩이 실패한 경우, 해당 행(회사+직무+셀렉터로 식별)의 재시도 시에만 `--repair-status-log` / `--repair-followup` 플래그를 전달해 복구한다.

---

## 6. `resume skill` / `portfolio skill` 설계를 위한 재사용 패턴 & 함정

### 6.1 즉시 재사용해야 할 핵심 패턴

| 패턴 | `career-ops` 출처 | `resume` / `portfolio` 스킬 적용 방안 |
|---|---|---|
| **Code Layer vs Data Root 분리** | `path-resolver.mjs` | 스킬 프롬프트·템플릿·스키마는 스킬 디렉토리(`CODE_ROOT`), 사용자의 마스터 이력서·프로젝트 원장·생성물·트래커는 별도 워크스페이스(`DATA_ROOT`)에 배치. 플러그인 캐시 경로 쓰기 차단 필수. |
| **Drop-Box + 직렬 병합기** | `batch/tracker-additions/*.tsv` + `merge-tracker.mjs` | 여러 공고용 이력서/포트폴리오 변형을 병렬 생성할 때 에이전트가 마스터 인덱스(`resumes.md` / `portfolio-index.md`)를 직접 편집하지 못하게 하고, 1건=1개 **Headed TSV**를 drop-box에 쓴 뒤 결정론적 병합 스크립트가 락 하에 병합·정렬·아카이브. |
| **단일 디렉토리 락 모듈** | `lib/dir-lock.mjs` + `lib/lock-path.mjs` | 파일당 개별 락 구현을 복사하지 말고 하나의 `dir-lock` 모듈을 공유 (`mkdir` + `owner.json` `wx` + `confirmStamp` + `.recover` 가드 + `OWNERLESS_GRACE_MS` + 지터/progress 대기 정책 + `renameSyncWithRetry`). |
| **원자적 ID 예약 센티넬** | `reserve-report-num.mjs` | 이력서 버전 ID / 포트폴리오 케이스스터디 ID를 병렬 생성할 때 `O_CREAT\|O_EXCL` 센티넬로 선점하고, 삭제된 항목의 원장 이력까지 점유 집합에 포함해 번호 재사용·이력 오염 차단. |
| **단일 상태 정의서 + 헤더 매핑** | `templates/states.yml`, `tracker-aliases.json`, `tracker-parse.mjs` | 이력서/포트폴리오 상태(예: `Draft → Reviewed → Tailored → Sent → Archived`)와 컬럼 별칭을 단일 YAML/JSON에 선언하고 모든 스크립트가 공유. 사용자 커스텀 컬럼은 `HEADER_WIDTH` 기반으로 보존. |
| **SoT 마크다운 + 파생 인덱스/원장** | `applications.md` + `status-log.tsv` + `tracker.mjs` | 사람이 읽고 편집할 수 있는 마크다운 표를 SoT로 두고, 변경 이력은 append-only TSV 원장에 기록, 복잡한 필터/집계는 해시 검증 기반 파생 SQLite(`node:sqlite`)로 처리. |
| **낙관적 동시성 + 비치명적 후크** | `set-status.mjs`, `lib/status-hooks.mjs` | 상태 변경 CLI에 `--expect-row`/`--expect-status`와 `--dry-run`/`--json`을 기본 제공하고, PDF 재생성·링크 동기화 같은 부수 작업은 메인 락 해제 후 비치명적 후크로 실행. |
| **프롬프트 캐시 친화적 배치 구조** | `batch/batch-runner.sh` + `batch-prompt.md` | 다수 공고/프로젝트 일괄 생성 시 시스템 프롬프트에 동적 값을 넣지 않고 고정 라벨로 유지해 프롬프트 캐시 적중률을 극대화하고, 건별 데이터만 user 메시지로 주입. |
| **설정 지문 기반 체크포인트** | `scan-ats-full.mjs` | 긴 포트폴리오 리포지토리 스캔/다건 생성 작업은 주기적 원자적 체크포인트 + 입력 설정/필터 해시 대조로 `--resume` 안전성 확보. |
| **권한 샌드박스 자동화** | `scripts/followup-sweep.sh` | 주기적 이력서/포트폴리오 점검 자동화 시 `--permission-mode dontAsk` + 명시적 `--allowedTools` / `--disallowedTools`로 드래프트 출력만 허용. |

### 6.2 처음부터 피해야 할 함정 (Pitfalls Learned the Hard Way)

1. **Headerless 위치 기반 TSV 금지**: LLM 에이전트는 옵셔널 컬럼을 빠뜨리거나 순서를 바꾸기 쉽고, 빈 값 센티넬(`—`)이 여러 컬럼에서 겹치면 복구가 불가능하다. **첫날부터 Headed TSV + 필수 컬럼 비어있음 거부 + 1파일 1행**을 강제해야 한다.
2. **LLM의 "실패 시 가짜 출력" 차단**: 소스(JD/레포)를 읽지 못한 워커가 그럴듯한 플레이스홀더(`0.0/5`, `Unknown`)를 써서 병합되는 사고가 실제로 발생했다. 오케스트레이터의 상태 파일(`batch-state.tsv`)에서 실패로 기록된 ID는 병합기가 무조건 거부하는 이중 검증이 필요하다.
3. **비라틴(한글/CJK) 키 소멸**: `[^a-z0-9]` 정규식은 한글 회사명·직무명·프로젝트명을 전부 빈 문자열 `""`로 만들어 서로 다른 항목을 중복으로 덮어쓴다. 반드시 Unicode property escape(`\p{L}\p{M}\p{N}`) + `NFKC` 정규화를 써야 한다 (`tracker-parse.mjs` `normalizeTextKey`).
4. **결측치(Missing)를 불일치(Different)로 취급하는 버그**: 중복 제거 가드에서 한쪽에 URL/ID가 없는 경우를 "다른 항목"으로 판정하면 재실행 시마다 중복 행이 무한 생성된다. 반드시 3-값 논리(양쪽 다 존재하고 다를 때만 불일치)를 적용해야 한다.
5. **Bash TSV 파싱의 `IFS=$'\t'` 함정**: 셸 오케스트레이터에서 `IFS=$'\t' read`를 쓰면 빈 셀이 붕괴되어 뒤 컬럼이 왼쪽으로 밀린다. Node/Python으로 상태 파일을 다루거나 `\x1f` 치환을 사용해야 한다.
6. **플래그 오타의 무음 라이브 실행**: `--dryrun` 같은 오타를 무시하고 실제 쓰기를 실행하면 치명적이다. 모든 CLI 진입점 최상단에 `validateFlags()`(알려지지 않은 플래그·누락된 피연산자 즉시 거부)를 두어야 한다.
7. **마크다운 테이블의 `|`와 `---` 함정**: 셀 내 `|`는 `\|`로 이스케이프해도 `split('|')`를 깨므로 쓰기 경계(`cell()`)에서 치환해야 하며, 구분선 감지에 `line.includes('---')`를 쓰면 슬러그에 `---`가 들어간 정상 데이터 행이 누락된다.
8. **무백업 덮어쓰기 및 체크포인트 실패 시 작업 유실**: gitignore된 사용자 트래커는 덮어쓰기 직전 `backupFileAtomically`로 `.bak`을 남기되 변경이 있을 때만 갱신해야 하며, 장기 배치의 체크포인트 저장 실패는 전체 결과를 버리지 않도록 best-effort로 격리해야 한다.
9. **자식 프로세스/락의 데드락과 Windows 경합**: 락은 절대 재진입을 가정하지 말고(락을 잡은 채 같은 락을 잡는 CLI를 spawn 금지), 락 내부에서는 장시간 작업(브라우저 렌더링/네트워크)을 피하며, Windows의 `EPERM`/`EBUSY`는 치명적 에러가 아닌 일시적 경합으로 재시도해야 한다.
