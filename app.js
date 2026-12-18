const SCREENS = [
  { id:'home',            name:'통합 홈' },
  { id:'marketing',       name:'마케팅 AI' },
  { id:'marketing-chat',  name:'마케팅 AI 대화' },
  { id:'content-chat',    name:'콘텐츠 AI 대화', lock:true },
  { id:'review',          name:'콘텐츠 검수함', badge:3 },
  { id:'sales',           name:'영업정산' },
  { id:'construction',    name:'시공정산' },
  { id:'manufacturing',   name:'제작정산' },
];
let current = 'home';
let memos = {};
let authorName = localStorage.getItem('ieum_author') || '';

function toast(msg){ const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200); }
function esc(s){ return String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function fmtDate(iso){ if(!iso) return ''; const d=new Date(iso); return d.toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}); }

async function api(path, opts={}){
  const res = await fetch(path, { headers:{'Content-Type':'application/json'}, ...opts });
  if (res.status === 401) { showGate(); throw new Error('unauthorized'); }
  return res.json();
}
function showGate(){ document.getElementById('gate').style.display='flex'; }
document.getElementById('gate-btn').onclick = async () => {
  const pw = document.getElementById('gate-pw').value;
  const res = await fetch('/api/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({password:pw}) });
  if (res.ok) { document.getElementById('gate').style.display='none'; init(); }
  else document.getElementById('gate-err').textContent = '비밀번호가 올바르지 않습니다.';
};
document.getElementById('gate-pw').addEventListener('keydown', e=>{ if(e.key==='Enter') document.getElementById('gate-btn').click(); });

const CONTENT = {
home: `
  <h1>통합 홈</h1><p class="sub">오늘의 처리 현황 · 마지막 갱신 09:10 · 아래 수치는 화면 설명용 예시</p>
  <div class="grid g4">
    <div class="card kpi"><div class="label">오늘 광고비</div><div class="value">82만 원</div><div class="src">광고 API</div></div>
    <div class="card kpi"><div class="label">유효 DB</div><div class="value">31건</div><div class="src">관리시스템 API</div></div>
    <div class="card kpi"><div class="label">검수 대기</div><div class="value" id="home-review-count">3건</div><div class="src">콘텐츠 검수함</div></div>
    <div class="card kpi"><div class="label">정산 확인</div><div class="value">4건</div><div class="src">영업정산 연결</div></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card menu-card" onclick="go('marketing')"><h3>마케팅 AI</h3><p>광고 성과 · AI 인사이트 · 콘텐츠 발행</p><div class="owner">박주황 팀장 · 이준호 팀장</div></div>
    <div class="card menu-card" onclick="go('content-chat')"><h3>콘텐츠 AI 대화 🔒</h3><p>채널별 초안 자동 생성 → 검수함 등록</p><div class="owner">박주황 팀장 · 이준호 팀장만 접근</div></div>
    <div class="card menu-card" onclick="go('sales')"><h3>영업정산</h3><p>기존 대시보드 연결</p><div class="owner">김찬우 과장</div></div>
    <div class="card menu-card" onclick="go('construction')"><h3>시공정산</h3><p>시공 건별 정산 · 마감</p><div class="owner">김종호 대리</div></div>
    <div class="card menu-card" onclick="go('manufacturing')"><h3>제작정산</h3><p>발주 · 제작 · 정산</p><div class="owner">이만철 차장</div></div>
  </div>`,
marketing: `
  <h1>마케팅 AI · 광고 성과</h1><p class="sub">최근 7일 · 예시 데이터</p>
  <div class="grid g4">
    <div class="card kpi"><div class="label">광고비</div><div class="value">582만 원</div><div class="src">매체별 지출</div></div>
    <div class="card kpi"><div class="label">유효 DB</div><div class="value">210건</div><div class="src">중복 제외</div></div>
    <div class="card kpi"><div class="label">정상 배정</div><div class="value">158건</div><div class="src">배정률 75.2%</div></div>
    <div class="card kpi"><div class="label">계약금 입금</div><div class="value">12건</div><div class="src">상담 대비 28.6%</div></div>
  </div>
  <div class="card" style="margin-top:14px"><h3 style="margin-bottom:14px">유입 이후 전환</h3>
    <div class="funnel">
      <div class="step">유효 DB<b>210건</b></div><div class="arrow">→</div>
      <div class="step">정상 배정<b>158건</b></div><div class="arrow">→</div>
      <div class="step">방문상담<b>42건</b></div><div class="arrow">→</div>
      <div class="step">계약금 입금<b>12건</b></div>
    </div>
  </div>
  <div class="card" style="margin-top:14px"><h3 style="margin-bottom:8px">AI 운영 브리핑</h3>
    <p style="font-size:14.5px;line-height:1.7"><b>배정률 하락 원인 점검</b> — 유효 DB 단가와 배정률을 함께 비교. 최근 캠페인의 중복·연락불가 집중 여부 확인.</p>
    <p style="margin-top:10px"><button class="btn ghost small" onclick="go('marketing-chat')">AI에게 질문하기</button></p>
    <p class="sub" style="margin:12px 0 0">AI는 원인 후보·카피·테스트안을 제안. 광고 변경은 마케팅 담당자가 승인</p>
  </div>`,
'marketing-chat': `
  <h1>마케팅 AI 대화</h1><p class="sub">광고 성과 분석 전용 · 최근 7일 · 메타 필터 적용 중 (예시)</p>
  <div class="card">
    <div class="chat" id="mchat">
      <div class="msg user">이번 주 메타 배정률이 왜 내려갔어?</div>
      <div class="msg ai"><b>정상 배정률 72.1% → 64.7% (−7.4%p).</b>
중복·연락불가 16건이 확인돼 캠페인별 분포를 비교할 수 있어요.

근거: 관리시스템 집계 · 최근 7일 · 예시</div>
    </div>
    <div class="chips">
      <button class="chip" onclick="askMarketing(this)">캠페인별 비교</button>
      <button class="chip" onclick="askMarketing(this)">개선 카피 초안</button>
      <button class="chip" onclick="askMarketing(this)">블로그 자동화 발행해줘</button>
    </div>
    <div class="chat-input"><input id="mchat-input" placeholder="성과·소재에 대해 질문해 보세요"><button class="btn" onclick="sendMarketing()">전송</button></div>
  </div>`,
'content-chat': `
  <h1>콘텐츠 AI 대화</h1><p class="sub">채널별 초안 자동 생성 → 콘텐츠 검수함 등록</p>
  <div class="perm">🔒 <span><b>박주황 팀장 · 이준호 팀장만 접근</b> — AI 자동화 콘텐츠자산 프로젝트 담당자 전용 화면입니다.</span></div>
  <div class="card">
    <div class="chat" id="cchat">
      <div class="msg ai">어떤 채널 콘텐츠를 만들까요? 명령하시면 초안을 만들어 <b>검수대기 상태로 콘텐츠 검수함</b>에 넣어드립니다. 발행은 검수 후 담당자가 승인해야 실행됩니다.</div>
    </div>
    <div class="chips">
      <button class="chip" onclick="askContent('공홈 시공사례 초안 만들어줘')">공홈 시공사례</button>
      <button class="chip" onclick="askContent('서울지점 사이트 콘텐츠 초안 만들어줘')">지점사이트</button>
      <button class="chip" onclick="askContent('블로그 자동화 발행해줘')">블로그 자동화 발행</button>
      <button class="chip" onclick="askContent('유튜브 숏츠 콘텐츠 초안 만들어줘')">유튜브 숏츠</button>
    </div>
    <div class="chat-input"><input id="cchat-input" placeholder="예: 블로그 자동화 발행해줘"><button class="btn" onclick="sendContent()">전송</button></div>
  </div>`,
review: `
  <h1>콘텐츠 검수함</h1><p class="sub">AI 초안 검수 → 승인 발행 → 공개 URL 확인까지 한 흐름으로</p>
  <div class="chips">
    <button class="chip" onclick="filterReview('all')">전체</button>
    <button class="chip" onclick="filterReview('공홈')">공홈</button>
    <button class="chip" onclick="filterReview('지점사이트')">지점사이트</button>
    <button class="chip" onclick="filterReview('블로그')">블로그</button>
    <button class="chip" onclick="filterReview('유튜브')">유튜브</button>
  </div>
  <div class="card"><table>
    <thead><tr><th>채널</th><th>검수 콘텐츠</th><th>발행 방식</th><th>상태</th><th></th></tr></thead>
    <tbody id="review-body"></tbody>
  </table></div>
  <p class="sub" style="margin-top:14px">승인본·게시물 ID·URL·시간을 기록. 실패는 실패 상태로 표시하고 재시도 중 중복 게시 방지</p>`,
sales: `
  <h1>영업정산</h1><p class="sub">기존 화면 연결 · 김찬우 과장 운영</p>
  <div class="grid g3">
    <div class="card kpi"><div class="label">확인 대기</div><div class="value">4건</div><div class="src">화면 예시</div></div>
    <div class="card kpi"><div class="label">정산 확정</div><div class="value">12건</div><div class="src">화면 예시</div></div>
    <div class="card kpi"><div class="label">지급 완료</div><div class="value">8건</div><div class="src">화면 예시</div></div>
  </div>
  <div class="card" style="margin-top:14px"><table>
    <thead><tr><th>확인 항목</th><th>진입 방식</th><th>검수 기준</th></tr></thead>
    <tbody>
      <tr><td>정산 대상 건</td><td>기존 영업정산 목록</td><td>담당자별 접근 정상</td></tr>
      <tr><td>공제·추가·예외</td><td>기존 권한과 업무 규칙</td><td>현행 결과 일치</td></tr>
      <tr><td>당월 마감</td><td>기존 정산 마감 화면</td><td>마감 결과 확인</td></tr>
    </tbody></table>
    <p style="margin-top:14px"><button class="btn" onclick="toast('기존 영업정산 화면으로 이동합니다 (목업)')">기존 화면 열기</button></p>
  </div>`,
construction: `
  <h1>시공정산</h1><p class="sub">견적서 API 연동 → 항목 확인 → 내부 정산 확정 → 시공팀 전달 · 김종호 대리</p>
  <div class="card"><table>
    <thead><tr><th>산정 항목</th><th>견적·정산 입력값</th><th>처리 기준</th></tr></thead>
    <tbody>
      <tr><td>창 규격 / 기본 시공비</td><td>창 사이즈·수량·단창/이중창</td><td>유형별 단가 적용</td></tr>
      <tr><td>부가시공 / 철거</td><td>견적서 텍스트·수량·철거 항목</td><td>담당자가 항목 확인</td></tr>
      <tr><td>장비대</td><td>장비 종류·금액·배분 기준</td><td>장비대 정산서 별도</td></tr>
      <tr><td>시공소장 / 시공팀</td><td>현장 담당, 배정 팀</td><td>팀별 정산서 묶음</td></tr>
    </tbody></table></div>
  <div class="grid g3" style="margin-top:14px">
    <div class="card"><h3>시공비 정산서</h3><p class="sub" style="margin:6px 0">기본·부가시공·철거</p><span class="pill amber">확정 대기</span></div>
    <div class="card"><h3>장비대 정산서</h3><p class="sub" style="margin:6px 0">장비 비용·부담 기준</p><span class="pill gray">미리보기</span></div>
    <div class="card"><h3>전달 이력</h3><p class="sub" style="margin:6px 0">확정일·담당·전달 상태</p><button class="btn small" id="construction-confirm" onclick="confirmConstruction()">정산 확정</button></div>
  </div>`,
manufacturing: `
  <h1>제작정산</h1><p class="sub">업체 매입가와 실제 청구 차이 비교 · 이만철 차장 · 예시</p>
  <div class="card"><h3 style="margin-bottom:8px">업체별 매입가 비교 (동일 사양)</h3><table>
    <thead><tr><th>제작업체</th><th>기준 사양</th><th class="num">매입 단가</th><th class="num">기준 대비</th></tr></thead>
    <tbody>
      <tr><td>제작업체 A</td><td>단창 · 동일 규격</td><td class="num">120,000원</td><td class="num">기준</td></tr>
      <tr><td>제작업체 B</td><td>단창 · 동일 규격</td><td class="num">128,000원</td><td class="num">+8,000원</td></tr>
      <tr><td>제작업체 C</td><td>단창 · 동일 규격</td><td class="num">116,000원</td><td class="num">−4,000원</td></tr>
    </tbody></table></div>
  <div class="card" style="margin-top:14px"><h3 style="margin-bottom:12px">제작사 정산서 대조</h3>
    <div class="grid g3">
      <div class="kpi"><div class="label">이음 예상액</div><div class="value">1,200,000원</div></div>
      <div class="kpi"><div class="label">업체 청구액</div><div class="value">1,260,000원</div></div>
      <div class="kpi"><div class="label">차액</div><div class="value" style="color:var(--red)">+60,000원</div></div>
    </div>
    <p class="sub" style="margin:12px 0 0">차액이 있는 품목부터 수량·단가·추가비를 확인. <span class="pill amber">차액 검토 대기</span></p>
  </div>`,
};

let reviewItems = [
  { channel:'공홈', title:'대전 34평 창호교체 시공사례', method:'API 자동 발행', status:'검수 대기', ai:true },
  { channel:'지점사이트', title:'용산구 창호 교체 전 체크 (서울지점)', method:'API 자동 발행', status:'발행 완료', ai:true },
  { channel:'블로그', title:'결로·외풍 점검 방법', method:'반자동 · 담당자 게시', status:'수동 게시 대기', ai:true },
  { channel:'유튜브', title:'창호 교체 전후 30초', method:'API 자동 발행', status:'영상 확인 중', ai:false },
];
let reviewFilter = 'all';
function statusPill(s){
  const cls = s==='발행 완료'?'green':s==='검수 대기'?'amber':s==='발행 중'?'blue':s==='발행 실패'?'red':'gray';
  return `<span class="pill ${cls}">${s}</span>`;
}
function renderReview(){
  const body = document.getElementById('review-body'); if(!body) return;
  body.innerHTML = reviewItems
    .map((it,i)=>({it,i}))
    .filter(({it})=>reviewFilter==='all'||it.channel===reviewFilter)
    .map(({it,i})=>{
      let action='';
      if(it.status==='검수 대기') action=`<button class="btn small" onclick="publishItem(${i})">검수완료 및 발행</button>`;
      else if(it.status==='발행 실패') action=`<button class="btn small ghost" onclick="publishItem(${i})">재시도</button>`;
      else if(it.status==='수동 게시 대기') action=`<button class="btn small ghost" onclick="blogUrl(${i})">게시 URL 입력</button>`;
      else if(it.status==='발행 완료') action=`<span style="font-size:12.5px;color:var(--muted)">공개 URL 확인됨</span>`;
      return `<tr><td><span class="pill blue">${it.channel}</span></td>
        <td>${esc(it.title)} ${it.ai?'<span class="pill gray">AI 자동화 초안</span>':''}</td>
        <td style="color:var(--muted);font-size:13px">${it.method}</td>
        <td>${statusPill(it.status)}</td><td style="text-align:right">${action}</td></tr>`;
    }).join('') || '<tr><td colspan="5" style="color:var(--muted)">항목이 없습니다.</td></tr>';
  updateReviewBadge();
}
function updateReviewBadge(){
  const n = reviewItems.filter(i=>i.status==='검수 대기').length;
  const badge = document.querySelector('[data-badge="review"]');
  if(badge){ badge.textContent=n; badge.style.display=n?'':'none'; }
  const home = document.getElementById('home-review-count');
  if(home) home.textContent = n+'건';
}
function filterReview(f){ reviewFilter=f; renderReview(); }
function publishItem(i){
  reviewItems[i].status='발행 중'; renderReview();
  setTimeout(()=>{
    if(reviewItems[i].channel==='유튜브' && !reviewItems[i].retried){ reviewItems[i].retried=true; reviewItems[i].status='발행 실패'; }
    else reviewItems[i].status='발행 완료';
    renderReview(); toast(reviewItems[i].status==='발행 완료'?'발행 완료 · 공개 URL 확인됨':'발행 실패 · 재시도할 수 있습니다');
  }, 900);
}
function blogUrl(i){
  const url = prompt('네이버 블로그에 게시한 글의 URL을 입력하세요.');
  if(url){ reviewItems[i].status='발행 완료'; renderReview(); toast('게시 URL이 기록됐습니다.'); }
}
function confirmConstruction(){
  const b=document.getElementById('construction-confirm');
  b.textContent='확정 완료'; b.disabled=true; toast('시공팀 정산서가 확정됐습니다 (목업)');
}

function addMsg(boxId, cls, text){
  const box=document.getElementById(boxId);
  const div=document.createElement('div'); div.className='msg '+cls; div.innerHTML=text;
  box.appendChild(div); div.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function askMarketing(btn){ marketingReply(btn.textContent.trim()); }
function sendMarketing(){
  const input=document.getElementById('mchat-input');
  if(!input.value.trim()) return;
  const q=input.value.trim(); input.value=''; marketingReply(q);
}
function marketingReply(q){
  addMsg('mchat','user',esc(q));
  setTimeout(()=>{
    if(/블로그|발행|콘텐츠|초안/.test(q)){
      addMsg('mchat','ai','콘텐츠 제작·발행 명령은 <b>콘텐츠 AI 대화</b>에서 처리합니다. (박주황·이준호 팀장 전용)\n<button class="btn small" style="margin-top:8px" onclick="go(\'content-chat\')">콘텐츠 AI 대화로 이동</button>');
    } else {
      addMsg('mchat','ai','최근 7일 기준 지표를 확인했어요. (예시 답변)\n근거 데이터가 부족하면 확인에 필요한 항목을 안내합니다.');
    }
  }, 500);
}
function askContent(cmd){ contentReply(cmd); }
function sendContent(){
  const input=document.getElementById('cchat-input');
  if(!input.value.trim()) return;
  const q=input.value.trim(); input.value=''; contentReply(q);
}
function contentReply(cmd){
  addMsg('cchat','user',esc(cmd));
  setTimeout(()=>{
    let channel='공홈', title='AI 자동화 초안';
    if(/블로그/.test(cmd)){ channel='블로그'; title='블로그 자동화 초안'; }
    else if(/지점|서울/.test(cmd)){ channel='지점사이트'; title='서울지점 콘텐츠 초안'; }
    else if(/유튜브|숏츠/.test(cmd)){ channel='유튜브'; title='유튜브 숏츠 초안'; }
    else if(/공홈|사례/.test(cmd)){ channel='공홈'; title='공홈 시공사례 초안'; }
    reviewItems.unshift({ channel, title, method: channel==='블로그'?'반자동 · 담당자 게시':'API 자동 발행', status:'검수 대기', ai:true });
    updateReviewBadge();
    addMsg('cchat','ai',`<b>${channel}</b> 초안을 만들어 <b>검수대기 상태로 콘텐츠 검수함</b>에 넣었습니다.\n검수 후 발행 버튼을 누르면 ${channel==='블로그'?'원고·이미지가 준비되고 담당자 게시 후 URL을 입력해 완료 처리합니다.':'API로 실제 발행되고 공개 URL까지 확인합니다.'}\n<button class="btn small" style="margin-top:8px" onclick="go('review')">콘텐츠 검수함에서 확인</button>`);
  }, 600);
}

function memoPanel(screenId){
  const memo = memos[screenId] || { content:'', author:'', updated_at:'' };
  return `
  <section class="memo-panel">
    <h2>화면 구성 메모 · 회의 기록</h2>
    <p class="hint">여기서 편집하면 서버에 저장되어 접속자 전원이 같은 내용을 봅니다. 회의 때 결정 사항을 기록해 두세요.</p>
    <textarea class="memo" id="memo-text">${esc(memo.content)}</textarea>
    <div class="memo-actions">
      <input class="author" id="memo-author" placeholder="작성자 이름" value="${esc(authorName)}">
      <button class="btn" onclick="saveMemo('${screenId}')">메모 저장</button>
      <span class="saved-info" id="memo-saved">${memo.updated_at?`마지막 저장: ${fmtDate(memo.updated_at)}${memo.author?' · '+esc(memo.author):''}`:''}</span>
    </div>
    <div class="notes">
      <h3>회의 기록</h3>
      <div id="notes-list"><p class="saved-info">불러오는 중…</p></div>
      <div class="note-form">
        <div class="row">
          <input class="author" id="note-author" placeholder="작성자 이름" value="${esc(authorName)}">
          <input id="note-content" placeholder="회의에서 결정한 내용을 입력하세요" style="flex:1">
          <button class="btn" onclick="addNote('${screenId}')">기록 추가</button>
        </div>
      </div>
    </div>
  </section>`;
}
async function saveMemo(screenId){
  const content = document.getElementById('memo-text').value;
  const author = document.getElementById('memo-author').value.trim();
  authorName = author; localStorage.setItem('ieum_author', author);
  const r = await api(`/api/memos/${screenId}`, { method:'PUT', body:JSON.stringify({content, author}) });
  memos[screenId] = { content, author, updated_at:r.updated_at };
  document.getElementById('memo-saved').textContent = `마지막 저장: ${fmtDate(r.updated_at)}${author?' · '+author:''}`;
  toast('메모가 저장됐습니다.');
}
async function loadNotes(screenId){
  const { notes } = await api(`/api/notes?screen=${screenId}`);
  const list = document.getElementById('notes-list'); if(!list) return;
  list.innerHTML = notes.length ? notes.map(n=>`
    <div class="note">
      <div class="meta"><span><b>${esc(n.author)}</b> · ${fmtDate(n.created_at)}</span>
      <button class="del" onclick="deleteNote(${n.id},'${screenId}')">삭제</button></div>
      <div>${esc(n.content)}</div>
    </div>`).join('') : '<p class="saved-info">아직 기록이 없습니다. 첫 회의 기록을 남겨보세요.</p>';
}
async function addNote(screenId){
  const author = document.getElementById('note-author').value.trim();
  const content = document.getElementById('note-content').value.trim();
  if(!author){ toast('작성자 이름을 입력하세요.'); return; }
  if(!content){ toast('기록 내용을 입력하세요.'); return; }
  authorName = author; localStorage.setItem('ieum_author', author);
  await api('/api/notes', { method:'POST', body:JSON.stringify({screen:screenId, author, content}) });
  document.getElementById('note-content').value='';
  loadNotes(screenId); toast('회의 기록이 추가됐습니다.');
}
async function deleteNote(id, screenId){
  if(!confirm('이 기록을 삭제할까요?')) return;
  await api(`/api/notes/${id}`, { method:'DELETE' });
  loadNotes(screenId); toast('삭제됐습니다.');
}

function renderNav(){
  document.getElementById('nav').innerHTML = SCREENS.map(s=>`
    <button class="${s.id===current?'active':''}" onclick="go('${s.id}')">
      ${s.name}${s.lock?' 🔒':''}${s.badge?`<span class="badge" data-badge="${s.id}">${s.badge}</span>`:''}
    </button>`).join('');
}
function go(screenId){
  current = screenId;
  renderNav();
  document.getElementById('main').innerHTML = CONTENT[screenId] + memoPanel(screenId);
  if(screenId==='review') renderReview();
  updateReviewBadge();
  loadNotes(screenId).catch(()=>{});
  window.scrollTo(0,0);
}
async function init(){
  try {
    const { memos: rows } = await api('/api/memos');
    memos = Object.fromEntries(rows.map(r=>[r.screen, r]));
    go(current);
  } catch(e) { /* 게이트 표시됨 */ }
}
init();
