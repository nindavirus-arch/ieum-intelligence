// 비밀번호 게이트 + 화면별 메모 편집·회의 기록 (/api/memos, /api/notes 연동)
// 원본 목업 화면·인터랙션은 index.html에 그대로 있으며, 이 파일은 각 화면 하단에 회의 패널만 얹습니다.
(function () {
  "use strict";
  var PAGE_TO_SCREEN = {
    home: "home",
    marketing: "marketing",
    chat: "marketing-chat",
    "content-chat": "content-chat",
    content: "review",
    "sales-overview": "sales-overview",
    "sales-consulting": "sales-consulting",
    "sales-project": "sales-project",
    sales: "sales",
    "construction-schedule": "construction-schedule",
    "construction-as": "construction-as",
    construction: "construction",
    "manufacturing-order": "manufacturing-order",
    "manufacturing-master": "manufacturing-master",
    manufacturing: "manufacturing"
  };
  var memos = {};
  var authorName = localStorage.getItem("ieum_author") || "";
  var loadedNotes = {};

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("on");
    setTimeout(function () { t.classList.remove("on"); }, 2600);
  }
  async function api(path, opts) {
    opts = opts || {};
    var res = await fetch(path, Object.assign({ headers: { "Content-Type": "application/json" } }, opts));
    if (res.status === 401) { showGate(); throw new Error("unauthorized"); }
    return res.json();
  }
  function showGate() { document.getElementById("gate").style.display = "flex"; }
  function hideGate() { document.getElementById("gate").style.display = "none"; }

  document.getElementById("gate-btn").addEventListener("click", async function () {
    var pw = document.getElementById("gate-pw").value;
    var res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw })
    });
    if (res.ok) { hideGate(); init(); }
    else document.getElementById("gate-err").textContent = "비밀번호가 올바르지 않습니다.";
  });
  document.getElementById("gate-pw").addEventListener("keydown", function (e) {
    if (e.key === "Enter") document.getElementById("gate-btn").click();
  });

  function panelHtml(screenId) {
    return '' +
    '<section class="meeting-panel" data-meeting-panel="' + screenId + '">' +
      '<h2>화면 구성 메모 편집 · 회의 기록</h2>' +
      '<p class="hint">여기서 편집하면 서버에 저장되어 접속자 전원이 같은 내용을 봅니다. 회의 때 결정 사항을 기록해 두세요.</p>' +
      '<textarea class="memo-text" id="memo-text-' + screenId + '" aria-label="화면 구성 메모"></textarea>' +
      '<div class="memo-actions">' +
        '<input class="author" id="memo-author-' + screenId + '" placeholder="작성자 이름" value="' + esc(authorName) + '">' +
        '<button class="btn btn-primary" data-save-memo="' + screenId + '">메모 저장</button>' +
        '<span class="saved-info" id="memo-saved-' + screenId + '"></span>' +
      '</div>' +
      '<div class="notes">' +
        '<h3>회의 기록</h3>' +
        '<div id="notes-list-' + screenId + '"><p class="saved-info">불러오는 중…</p></div>' +
        '<div class="note-form">' +
          '<input class="author" id="note-author-' + screenId + '" placeholder="작성자 이름" value="' + esc(authorName) + '">' +
          '<input class="note-input" id="note-content-' + screenId + '" placeholder="회의에서 결정한 내용을 입력하세요">' +
          '<button class="btn btn-primary" data-add-note="' + screenId + '">기록 추가</button>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function buildPanels() {
    Object.keys(PAGE_TO_SCREEN).forEach(function (page) {
      var section = document.getElementById("page-" + page);
      if (!section || section.querySelector("[data-meeting-panel]")) return;
      section.insertAdjacentHTML("beforeend", panelHtml(PAGE_TO_SCREEN[page]));
    });
    document.querySelectorAll("[data-save-memo]").forEach(function (b) {
      b.addEventListener("click", function () { saveMemo(b.dataset.saveMemo); });
    });
    document.querySelectorAll("[data-add-note]").forEach(function (b) {
      b.addEventListener("click", function () { addNote(b.dataset.addNote); });
    });
    document.querySelectorAll(".note-input").forEach(function (input) {
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") addNote(input.id.replace("note-content-", ""));
      });
    });
  }

  function fillMemos() {
    Object.keys(PAGE_TO_SCREEN).forEach(function (page) {
      var screenId = PAGE_TO_SCREEN[page];
      var memo = memos[screenId] || { content: "", author: "", updated_at: "" };
      var ta = document.getElementById("memo-text-" + screenId);
      if (ta) ta.value = memo.content || "";
      var saved = document.getElementById("memo-saved-" + screenId);
      if (saved) saved.textContent = memo.updated_at
        ? "마지막 저장: " + fmtDate(memo.updated_at) + (memo.author ? " · " + memo.author : "")
        : "";
    });
  }

  async function saveMemo(screenId) {
    var content = document.getElementById("memo-text-" + screenId).value;
    var author = document.getElementById("memo-author-" + screenId).value.trim();
    authorName = author;
    localStorage.setItem("ieum_author", author);
    var r = await api("/api/memos/" + screenId, {
      method: "PUT",
      body: JSON.stringify({ content: content, author: author })
    });
    memos[screenId] = { content: content, author: author, updated_at: r.updated_at };
    document.getElementById("memo-saved-" + screenId).textContent =
      "마지막 저장: " + fmtDate(r.updated_at) + (author ? " · " + author : "");
    toast("메모가 저장됐습니다.");
  }

  async function loadNotes(screenId) {
    var data = await api("/api/notes?screen=" + encodeURIComponent(screenId));
    loadedNotes[screenId] = true;
    var list = document.getElementById("notes-list-" + screenId);
    if (!list) return;
    list.innerHTML = data.notes.length ? data.notes.map(function (n) {
      return '<div class="note"><div class="meta"><span><b>' + esc(n.author) + "</b> · " +
        fmtDate(n.created_at) + '</span><button class="del" data-delete-note="' + n.id +
        '" data-screen="' + screenId + '">삭제</button></div><div>' + esc(n.content) + "</div></div>";
    }).join("") : '<p class="saved-info">아직 기록이 없습니다. 첫 회의 기록을 남겨보세요.</p>';
    list.querySelectorAll("[data-delete-note]").forEach(function (b) {
      b.addEventListener("click", function () { deleteNote(b.dataset.deleteNote, b.dataset.screen); });
    });
  }

  async function addNote(screenId) {
    var author = document.getElementById("note-author-" + screenId).value.trim();
    var contentEl = document.getElementById("note-content-" + screenId);
    var content = contentEl.value.trim();
    if (!author) { toast("작성자 이름을 입력하세요."); return; }
    if (!content) { toast("기록 내용을 입력하세요."); return; }
    authorName = author;
    localStorage.setItem("ieum_author", author);
    await api("/api/notes", {
      method: "POST",
      body: JSON.stringify({ screen: screenId, author: author, content: content })
    });
    contentEl.value = "";
    await loadNotes(screenId);
    toast("회의 기록이 추가됐습니다.");
  }

  async function deleteNote(id, screenId) {
    if (!confirm("이 기록을 삭제할까요?")) return;
    await api("/api/notes/" + id, { method: "DELETE" });
    await loadNotes(screenId);
    toast("삭제됐습니다.");
  }

  function currentScreen() {
    var on = document.querySelector(".page.on");
    if (!on) return "home";
    return PAGE_TO_SCREEN[on.id.replace("page-", "")] || "home";
  }
  function loadCurrentNotes() {
    var screenId = currentScreen();
    if (!loadedNotes[screenId]) loadNotes(screenId).catch(function () {});
  }

  async function init() {
    buildPanels();
    try {
      var data = await api("/api/memos");
      memos = {};
      data.memos.forEach(function (r) { memos[r.screen] = r; });
      fillMemos();
      hideGate();
      loadCurrentNotes();
    } catch (e) { /* 게이트 표시됨 */ }
  }

  // 원본 목업의 화면 전환(해시·클릭)에 맞춰 해당 화면 회의 기록을 불러옵니다.
  window.addEventListener("hashchange", function () { setTimeout(loadCurrentNotes, 0); });
  document.addEventListener("click", function () { setTimeout(loadCurrentNotes, 0); });

  init();
})();
