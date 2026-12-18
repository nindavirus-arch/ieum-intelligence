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
  home: '목적: 오늘 확인할 업무부터 바로 진입\n컴포넌트: KPI 카드, 파트별 메뉴 카드(담당자·상태)\n데이터: 광고 API, 관리시스템 API, 콘텐츠 검수함, 영업정산 연결\n검수: 홈은 요약과 진입만 담당, 상세는 각 파트 화면에서',
  marketing: '목적: 광고 지출부터 계약금 입금까지 한 화면에서 확인\n컴포넌트: 퍼널(유효DB→배정→방문상담→계약금), 매체별 표, AI 브리핑\n데이터: 광고대시보드 + 관리시스템, UTM/원본 ID 연결\n검수: 광고비·DB 원장 일치, 중복·취소·재배정 기준',
  'marketing-chat': '목적: 성과 숫자를 보다가 바로 AI에게 질문\n범위: 광고 성과 분석 전용 (배정률·CPL·소재)\n데이터: 보고 있던 기간·매체 필터가 대화로 전달\n검수: 근거 수치 표시, 데이터 부족 시 안내',
  'content-chat': '목적: 채널별 콘텐츠 초안 자동 생성 명령\n권한: 박주황 팀장·이준호 팀장만 접근 (AI 자동화 콘텐츠자산 프로젝트)\n흐름: 명령 → AI 초안 → 검수대기 상태로 콘텐츠 검수함에 등록\n검수: 바로 발행 금지, 담당자 승인 후 발행',
  review: '목적: 검수한 글이 실제 채널에 올라가야 완료\n채널: 공홈·지점사이트·유튜브는 API 자동 발행, 네이버 블로그는 반자동(원고 준비→담당자 게시→URL 입력)\n흐름: 검수대기 → 검수완료 및 발행 → 발행 중 → 공개 URL 확인\n검수: 실패 이력, 재시도 시 중복 게시 방지, 공개 동의 범위',
  sales: '목적: 기존 영업정산 화면 연결\n담당: 김찬우 과장 (원장·예외 확인, 월 마감)\n검수: 기존 로그인·권한, 현행 마감 결과 일치',
  construction: '목적: 견적서에서 시공팀 정산서 생성\n담당: 김종호 대리\n흐름: 견적서 API 연동 → 항목 확인 → 내부 정산 확정 → 시공팀 전달\n필요: 단창/이중창 단가표, 장비대 양식, 예외 항목 기준',
  manufacturing: '목적: 업체 매입가와 실제 청구 차이 비교\n담당: 이만철 차장\n흐름: 동일 사양 업체별 원가 비교 → 예상액 vs 청구액 대조 → 차액 검토\n필요: 업체별 매입 단가표, 실제 제작 정산서, 차액 처리 기준',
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
