(() => {
  const clusterEl   = document.getElementById('cluster');
  const emptyHintEl = document.getElementById('empty-hint');
  const guestUrlEl  = document.getElementById('guest-url');
  const countEl     = document.getElementById('count');
  const copyUrlBtn  = document.getElementById('copy-url');
  const togglePoemBtn = document.getElementById('toggle-poem');
  const playAllBtn  = document.getElementById('play-all');
  const clearAllBtn = document.getElementById('clear-all');

  // ★ 공지 UI 엘리먼트
  const noticeForm  = document.getElementById('notice-form');
  const noticeInput = document.getElementById('notice-input');
  const noticeClear = document.getElementById('notice-clear');

  const guestUrl = location.origin + '/';
  guestUrlEl.textContent = guestUrl;

  // ★ LAN IP 조회 & 공유 URL 변환
  let cachedLanIp = null;
  async function getLanIp() {
    if (cachedLanIp) return cachedLanIp;
    try {
      const r = await fetch('/api/net', { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (j.ip && j.ip !== '127.0.0.1') cachedLanIp = j.ip;
      }
    } catch { /* ignore */ }
    return cachedLanIp;
  }
  async function resolveShareUrl() {
    const ip = await getLanIp();
    try {
      const u = new URL(guestUrl);
      if (ip && (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]')) {
        u.hostname = ip;
      }
      return u.href;
    } catch { return guestUrl; }
  }
  // 페이지 로드 시 힌트도 LAN URL 로 갱신
  resolveShareUrl().then((href) => { guestUrlEl.textContent = href; });

  let poemOn = false;
  const nodes = new Map();
  const socket = io();
  socket.on('connect', () => socket.emit('join', { role: 'host' }));

  socket.on('state', ({ bubbles, poemOn: serverPoem }) => {
    poemOn = Boolean(serverPoem);
    syncPoemUI();
    syncBubbles(bubbles || []);
  });

  function measureNode(node) {
    node.w = node.el.offsetWidth || 160;
    node.h = node.el.offsetHeight || 64;
  }
  function syncPoemUI() { /* 기존과 동일 */ }
  function syncBubbles(list) { /* 기존과 동일 */ }
  function playBubble(node) { /* 기존과 동일 */ }
  function tick() { /* 기존과 동일 */ }
  requestAnimationFrame(tick);

  const remeasureAll = () => { for (const n of nodes.values()) measureNode(n); };
  window.addEventListener('resize', remeasureAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasureAll);

  // ★ 수정: LAN IP 로 복사
  copyUrlBtn.addEventListener('click', async () => {
    const href = await resolveShareUrl();
    let ok = false;
    try { await navigator.clipboard.writeText(href); ok = true; } catch {}
    if (!ok) {
      // http 환경 등 클립보드 API 차단 시 폴백
      const ta = document.createElement('textarea');
      ta.value = href;
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch {}
      ta.remove();
    }
    guestUrlEl.textContent = href;
    if (ok) {
      const prev = copyUrlBtn.textContent;
      copyUrlBtn.textContent = '복사됨 ✓';
      setTimeout(() => { copyUrlBtn.textContent = prev; }, 1500);
    } else {
      prompt('참여 링크를 복사하세요:', href);
    }
  });

  togglePoemBtn.addEventListener('click', () => socket.emit('host:poem', { on: !poemOn }));
  playAllBtn.addEventListener('click', () => {
    window.PoemSynth.stop();
    for (const n of nodes.values()) playBubble(n);
  });
  clearAllBtn.addEventListener('click', () => {
    if (nodes.size === 0) return;
    socket.emit('host:clear');
  });

  // ★ 공지 전송
  if (noticeForm && noticeInput) {
    noticeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = noticeInput.value.trim();
      if (!t) return;
      socket.emit('notice', { text: t });
      noticeInput.blur();
    });
    // Enter 전송 / Shift+Enter 줄바꿈 (한글 조합 중에는 무시)
    noticeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (noticeForm.requestSubmit) noticeForm.requestSubmit();
        else noticeForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
    });
  }
  if (noticeClear) {
    noticeClear.addEventListener('click', () => {
      if (noticeInput) noticeInput.value = '';
      socket.emit('notice', { text: '' });   // 빈 문자열 = 공지 내리기
    });
  }
})();