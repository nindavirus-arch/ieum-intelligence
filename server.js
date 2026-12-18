// 이음 통합 AI 인텔리전스 UI 목업 + 회의 기록 서버
// 외부 패키지 없이 Node.js 내장 모듈만 사용합니다. (Node 22.5+ 필요, node:sqlite)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const PASSWORD = process.env.SITE_PASSWORD || '';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'app.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS memos (
    screen TEXT PRIMARY KEY,
    content TEXT NOT NULL,
    author TEXT,
    updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    screen TEXT NOT NULL,
    author TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

// 화면별 구성 메모 초기값 (첫 실행 시 1회만 삽입, 이후 편집본 유지)
const SEED_MEMOS = {
  "home": "화면 구성 메모 · 통합 홈 · 기획 메모\n\n목적\n- 팀마다 흩어진 업무의 진입점을 한 화면으로 모음\n- 오늘 처리할 업무와 담당자를 한눈에 확인\n\n주요 컴포넌트\n- 오늘의 처리 현황 KPI 4종 (광고비·유효 DB·검수 대기·정산 확인)\n- 파트별 메뉴 카드 + 담당자·상태 칩\n- 오늘 확인할 업무 큐 (담당자별 우선 항목)\n\n데이터 출처\n- 광고비: 광고 API / 유효 DB: 관리시스템 API\n- 검수 대기: 콘텐츠 검수함 / 정산 확인: 영업정산 연결 상태\n- 갱신 시각과 동기화 실패 여부 표시\n\n검수 포인트\n- 메뉴별 책임자와 운영 상태가 함께 표시되는가\n- 영업정산은 기존 사이트로 이동하고 권한은 기존 화면에서 검증\n- 역할별 데이터 접근 범위 적용 여부\n- 콘텐츠 AI 대화는 박주황·이준호 팀장 계정에만 메뉴 노출",
  "marketing": "화면 구성 메모 · 마케팅 AI · 기획 메모\n\n목적\n- 광고비가 실제 계약으로 이어졌는지 한 화면에서 확인\n- 변동 원인과 다음 액션을 AI 브리핑으로 제안\n\n주요 컴포넌트\n- 퍼널 KPI 5종 + 유입 이후 전환 퍼널 차트\n- 매체별 표 (광고비·유효 DB·DB 단가·배정률·상담·계약금)\n- AI 운영 브리핑 카드 + 데이터 정합성 상태\n\n데이터 출처\n- 광고대시보드: 지출·매체·캠페인·소재\n- 관리시스템: 유효 DB·배정·상담·입금\n- 공통 집계: 원본 ID·UTM·상태 기준 정합성 검증\n\n검수 포인트\n- 선택 날짜의 광고비·유효 DB·정상 배정·입금 건수를 원장과 대조\n- 유입일·발생일 기준을 화면에 명시\n- 광고비·DB가 늦게 들어오는 구간은 이상 징후 판단에서 제외 후 재집계\n- AI 제안과 실제 광고 변경 승인 주체 분리\n- 성과 질문은 마케팅 AI 대화, 콘텐츠 제작 명령은 콘텐츠 AI 대화로 분리",
  "marketing-chat": "화면 구성 메모 · 마케팅 AI 대화 · 기획 메모\n\n목적\n- 성과 화면을 보던 맥락 그대로 질문하고 근거와 함께 답변받기\n- 콘텐츠 제작·발행 명령은 콘텐츠 AI 대화로 분리해 성과 분석에만 집중\n\n주요 컴포넌트\n- 좌측 성과 패널 (필터·KPI·분포 차트)\n- 우측 대화 패널 + 예시 질문 칩 + 근거 보기\n- 답변마다 출처·기간·집계 기준 표기\n\n데이터 출처\n- 관리시스템 집계 (유효 DB·배정 상태)\n- 광고 API (지출·캠페인·소재)\n- 고객 개인정보·정산 원본은 AI 입력 최소화\n\n검수 포인트\n- 기간·매체 필터가 대화 컨텍스트로 정확히 전달되는가\n- 근거 부족 시 단정 대신 확인 항목을 안내하는가\n- 콘텐츠 제작·발행 명령이 들어오면 콘텐츠 AI 대화로 안내하는가",
  "content-chat": "화면 구성 메모 · 콘텐츠 AI 대화 · 기획 메모\n\n목적\n- 채널별 콘텐츠 제작·자동화 발행 명령을 한 대화에서 처리\n- AI 초안은 바로 발행하지 않고 검수대기 상태로 검수함에 적재\n\n주요 컴포넌트\n- 권한 배너 (박주황·이준호 팀장만 접근)\n- 자동화 발행 파이프라인 스테퍼 + 채널별 발행 방식 카드\n- 명령 대화 + 채널별 명령 칩 + 검수함 이동 버튼\n\n데이터 출처\n- 시공사례·사진·후기 원본, 채널별 템플릿·규격\n- 공홈·지점 게시 API, 유튜브 채널 권한 (연동 가정)\n- 네이버 블로그는 원고 준비 후 담당자 게시 + URL 입력\n\n검수 포인트\n- 두 팀장 외 계정에는 메뉴 자체가 노출되지 않는가\n- 명령 시 초안이 검수대기로 적재되고 발행은 되지 않는가\n- 성과 질문은 마케팅 AI 대화로 분리되는가\n- 채널·지점 지정 명령이 대상 설정에 정확히 반영되는가",
  "review": "화면 구성 메모 · 콘텐츠 검수함 · 기획 메모\n\n목적\n- 콘텐츠 AI 대화가 만든 자동화 초안을 검수대기 상태로 받아 검수\n- 승인본을 실제 채널에 발행하고 공개 URL까지 확인\n- 공개 URL과 실패 이력까지 확인해 완료 처리\n\n주요 컴포넌트\n- 채널별 검수 목록 (채널 칩·상태·초안 시각)\n- 채널 미리보기 (브라우저 프레임·전/후 사진)\n- 발행 대상 설정 (대상 채널·지점 선택 + 발행 방식 표시)\n- 발행 단계 스테퍼 + ‘검수완료 및 발행’ 버튼\n\n데이터 출처\n- AI 초안 / 담당자 원고, 시공 사진·후기 원본\n- 공홈·지점 게시 API, 유튜브 채널 권한\n- 네이버 블로그는 반자동 — 원고 준비 후 담당자 게시 + URL 입력\n\n검수 포인트\n- 승인한 공홈 사례가 실제로 게시되고 공개 URL이 열리는가\n- 사례 사진·주소·금액의 공개 동의 범위 확인\n- 검수완료 및 발행 → 발행 중 → 공개 URL 확인 상태 흐름 표시\n- 발행 실패 사유 표시와 재시도 시 중복 게시 방지\n- AI 자동화 초안 배지로 생성 출처 구분\n- 수정·비공개가 기존 게시글에 반영되는가",
  "sales": "화면 구성 메모 · 영업정산 · 기획 메모\n\n목적\n- 기존 영업정산 대시보드를 통합 홈에서 바로 진입하게 연결\n- 확인 대기·확정·지급 상태를 홈에서 요약 확인\n\n주요 컴포넌트\n- 상태 KPI 3종 (확인 대기·정산 확정·지급 완료)\n- 기존 화면 연결 개념 프레임 + ‘기존 화면 열기’ 버튼\n- 1차 작업 범위와 운영 담당 카드\n\n데이터 출처\n- 기존 영업정산 목록·마감 화면 (원본 유지)\n- 요약 수치는 기존 시스템에서 읽어 표시\n\n검수 포인트\n- 담당자별 접근 권한이 기존과 동일하게 동작하는가\n- 공제·추가·예외 결과가 현행과 일치하는가\n- 당월 마감 결과가 기존 마감 화면과 같은가\n- 개발 착수 시 실제 데이터와 연결 경로 확인",
  "construction": "화면 구성 메모 · 시공정산 · 기획 메모\n\n목적\n- 견적서를 근거로 현장별 시공비를 산정해 팀별 정산서로 확정·전달\n- 어느 건이 확정됐고 무엇이 남았는지 확인\n\n주요 컴포넌트\n- 처리 흐름 스테퍼 (견적 원본 → 항목 확인 → 확정 → 전달)\n- 견적 연동 항목 표 (입력값·처리 기준)\n- 시공팀 정산서 미리보기 + 팀·현장 선택\n\n데이터 출처\n- 관리시스템 견적서 API (창 규격·수량·철거 항목)\n- 이음 내부 단가표·장비대 기준 (김종호 대리 취합)\n\n검수 포인트\n- 단창/이중창 단가표와 시공소장 기준 확정 여부\n- 부가시공·철거 텍스트 항목을 담당자가 확인하는 흐름\n- 장비대 정산서 별도 양식과 배분 기준\n- 확정·수정 이력과 전달 상태 기록",
  "manufacturing": "화면 구성 메모 · 제작정산 · 기획 메모\n\n목적\n- 동일 사양 업체별 매입가를 비교해 예상 제작원가 산정\n- 이음 예상액과 제작사 청구액의 차액을 품목별로 검토\n\n주요 컴포넌트\n- 업체별 매입가 비교 표 + 단가 수준 바\n- 정산서 대조 히어로 (예상액 → 청구액 = 차액)\n- 차액 품목 검토 표 (사유·금액·확인 방법·상태)\n\n데이터 출처\n- 업체별 매입 단가표 (이만철 차장 취합)\n- 제작사 실제 정산서, 발주·납품 기록\n\n검수 포인트\n- 부가세·배송비·가공비 포함 조건을 맞춘 뒤 비교하는가\n- 차액 사유별 확인 방법과 처리 기준이 정의됐는가\n- 정산서 원본과 내부 검수 기록을 건별로 보관하는가",
  "sales-overview": "화면 구성 메모 · 영업 현황 · 기획 메모\n\n목적\n- 영업 파트 전체 현황을 한 화면에서 확인\n- 상담·계약·프로젝트 흐름의 병목 파악\n\n데이터 출처\n- 관리시스템 API (영업/프로젝트)\n\n검수 포인트\n- 관리시스템 수치와 일치하는가\n- 담당자별 조회 범위 적용 여부",
  "sales-consulting": "화면 구성 메모 · 컨설팅·상담 관리 · 기획 메모\n\n목적\n- 상담 단계별 진행 상황과 담당자 배정 확인\n\n데이터 출처\n- 관리시스템 API (상담/컨설팅)\n\n검수 포인트\n- 상태값이 관리시스템과 동일한가\n- 고객 개인정보 노출 범위",
  "sales-project": "화면 구성 메모 · 견적·프로젝트 현황 · 기획 메모\n\n목적\n- 견적 발송부터 계약·프로젝트 진행까지 추적\n\n데이터 출처\n- 관리시스템 API (견적/프로젝트)\n\n검수 포인트\n- 견적 금액·상태 동기화 여부\n- 시공·제작 파트로 넘어가는 시점 표시",
  "construction-schedule": "화면 구성 메모 · 시공 현황·스케줄 · 기획 메모\n\n목적\n- 현장별 시공 일정과 시공팀 배정 확인\n\n데이터 출처\n- 관리시스템 API (시공/프로젝트)\n\n검수 포인트\n- 일정 변경이 실시간 반영되는가\n- 시공팀별 조회 범위",
  "construction-as": "화면 구성 메모 · 미수금·A/S 현황 · 기획 메모\n\n목적\n- 미수금과 A/S 접수·처리 현황 관리\n\n데이터 출처\n- 관리시스템 API (미수금/A/S)\n\n검수 포인트\n- 금액 수치 원장 대조\n- A/S 처리 상태 흐름",
  "manufacturing-order": "화면 구성 메모 · 제작 발주 현황 · 기획 메모\n\n목적\n- 제작 발주부터 납품까지 진행 상황 추적\n\n데이터 출처\n- 관리시스템 API (제작/발주)\n\n검수 포인트\n- 발주 상태·납기 동기화 여부\n- 업체별 조회 범위",
  "manufacturing-master": "화면 구성 메모 · 자재·원가 마스터 · 기획 메모\n\n목적\n- 자재 단가와 원가 기준을 한곳에서 관리\n\n데이터 출처\n- 관리시스템 API / 제작 파트 기준 데이터\n\n검수 포인트\n- 단가 변경 이력 기록\n- 제작정산 계산 기준과 연결되는가"
};
const seed = db.prepare('INSERT OR IGNORE INTO memos (screen, content, author, updated_at) VALUES (?, ?, ?, ?)');
for (const [screen, content] of Object.entries(SEED_MEMOS)) {
  seed.run(screen, content, '초기 구성 메모', new Date().toISOString());
}

// --- 비밀번호 게이트 ---
function sessionToken() {
  return crypto.createHmac('sha256', PASSWORD).update('ieum-session').digest('hex');
}
function isAuthed(req) {
  if (!PASSWORD) return true;
  const cookie = req.headers.cookie || '';
  const match = cookie.match(/ieum_auth=([a-f0-9]+)/);
  return match && crypto.timingSafeEqual(Buffer.from(match[1]), Buffer.from(sessionToken()));
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); } });
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // 로그인
  if (pathname === '/api/login' && req.method === 'POST') {
    const { password } = await readBody(req);
    if (!PASSWORD || password === PASSWORD) {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Set-Cookie': `ieum_auth=${sessionToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`,
      });
      return res.end(JSON.stringify({ ok: true }));
    }
    return sendJson(res, 401, { ok: false, error: '비밀번호가 올바르지 않습니다.' });
  }

  // API 인증
  if (pathname.startsWith('/api/')) {
    if (!isAuthed(req)) return sendJson(res, 401, { error: '로그인이 필요합니다.' });

    if (pathname === '/api/memos' && req.method === 'GET') {
      const rows = db.prepare('SELECT screen, content, author, updated_at FROM memos').all();
      return sendJson(res, 200, { memos: rows });
    }
    const memoMatch = pathname.match(/^\/api\/memos\/([\w-]+)$/);
    if (memoMatch && req.method === 'PUT') {
      const { content, author } = await readBody(req);
      if (typeof content !== 'string') return sendJson(res, 400, { error: 'content가 필요합니다.' });
      const now = new Date().toISOString();
      db.prepare(`INSERT INTO memos (screen, content, author, updated_at) VALUES (?, ?, ?, ?)
                  ON CONFLICT(screen) DO UPDATE SET content=excluded.content, author=excluded.author, updated_at=excluded.updated_at`)
        .run(memoMatch[1], content, author || '', now);
      return sendJson(res, 200, { ok: true, updated_at: now });
    }
    if (pathname === '/api/notes' && req.method === 'GET') {
      const screen = url.searchParams.get('screen');
      const rows = screen
        ? db.prepare('SELECT * FROM notes WHERE screen = ? ORDER BY id DESC').all(screen)
        : db.prepare('SELECT * FROM notes ORDER BY id DESC').all();
      return sendJson(res, 200, { notes: rows });
    }
    if (pathname === '/api/notes' && req.method === 'POST') {
      const { screen, author, content } = await readBody(req);
      if (!screen || !author || !content) return sendJson(res, 400, { error: 'screen, author, content가 필요합니다.' });
      const now = new Date().toISOString();
      const info = db.prepare('INSERT INTO notes (screen, author, content, created_at) VALUES (?, ?, ?, ?)')
        .run(screen, author, content, now);
      return sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid), created_at: now });
    }
    const noteMatch = pathname.match(/^\/api\/notes\/(\d+)$/);
    if (noteMatch && req.method === 'DELETE') {
      db.prepare('DELETE FROM notes WHERE id = ?').run(Number(noteMatch[1]));
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 404, { error: '없는 API입니다.' });
  }

  // 정적 파일
  const filePath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = path.join(__dirname, 'public', path.normalize(filePath));
  if (!fullPath.startsWith(path.join(__dirname, 'public'))) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(fullPath, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fullPath)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`이음 인텔리전스 목업 서버 실행 중: http://localhost:${PORT}`);
  if (!PASSWORD) console.log('주의: SITE_PASSWORD가 없어 비밀번호 없이 열립니다. 배포 시 꼭 설정하세요.');
});
