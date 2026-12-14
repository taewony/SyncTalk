/* manager-notice.js
 * 1) '링크 복사' → localhost 대신 PC의 LAN IPv4 로 복사
 * 2) 하단 공지 입력 → socket 'notice' 브로드캐스트
 */
(function () {
  'use strict';

  // manager.js 가 const socket = io() 를 전역 스코프에 선언했다면 그걸 재사용
  const sock = (typeof socket !== 'undefined' && socket) ? socket : io();

  /* ───────────── 1. LAN IP ───────────── */
  let cachedIp = null;

  const rank = (ip) =>
    ip.startsWith('192.168.') ? 0 :
    ip.startsWith('10.')      ? 1 :
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3;

  function webrtcIp() {
    return new Promise((resolve) => {
      let pc;
      try { pc = new RTCPeerConnection({ iceServers: [] }); }
      catch (e) { return resolve(null); }
      let done = false;
      const finish = (v) => { if (done) return; done = true; try { pc.close(); } catch (e) {} resolve(v); };
      pc.onicecandidate = (e) => {
        if (!e.candidate) return finish(null);
        const m = /\b(\d{1,3}(?:\.\d{1,3}){3})\b/.exec(e.candidate.candidate);
        if (m && !/^(127\.|0\.|169\.254\.)/.test(m[1])) finish(m[1]);
      };
      try {
        pc.createDataChannel('x');
        pc.createOffer().then(o => pc.setLocalDescription(o)).catch(() => finish(null));
      } catch (e) { finish(null); }
      setTimeout(() => finish(null), 1200);
    });
  }

  async function getLanIp() {
    if (cachedIp) return cachedIp;
    // (a) 서버 API 우선
    try {
      const r = await fetch('/api/net', { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        const list = (j.ips && j.ips.length ? j.ips : (j.ip ? [j.ip] : []))
          .filter(ip => ip && ip !== '127.0.0.1');
        list.sort((a, b) => rank(a) - rank(b));
        if (list[0]) return (cachedIp = list[0]);
      }
    } catch (e) { /* 무시 */ }
    // (b) WebRTC 폴백 (mDNS 로 막히는 브라우저에서는 null)
    const ip = await webrtcIp();
    if (ip) return (cachedIp = ip);
    return null;
  }

  function buildGuestUrl(ip) {
    const hint = document.getElementById('guest-url');
    let url;
    try {
      url = new URL((hint && hint.textContent.trim()) || location.origin, location.href);
    } catch (e) {
      url = new URL(location.href);
    }
    if (/\/manager(\.html)?$/i.test(url.pathname)) url.pathname = '/';
    if (ip) url.hostname = ip;
    return url.href;
  }

  async function copyShareLink() {
    const ip = await getLanIp();
    const href = buildGuestUrl(ip);

    let ok = false;
    try { await navigator.clipboard.writeText(href); ok = true; } catch (e) { /* fallback */ }
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = href;
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }

    const hint = document.getElementById('guest-url');
    if (hint) hint.textContent = href;

    const btn = document.getElementById('copy-url');
    if (btn) {
      const prev = btn.textContent;
      btn.textContent = ok ? '복사됨 ✓' : '복사 실패';
      setTimeout(() => { btn.textContent = prev; }, 1600);
    }
    if (!ok) window.prompt('아래 주소를 복사하세요:', href);
  }

  // manager.js 가 이미 붙인 click 핸들러를 제거하기 위해 버튼을 복제 후 교체
  const origBtn = document.getElementById('copy-url');
  if (origBtn) {
    const btn = origBtn.cloneNode(true);
    origBtn.replaceWith(btn);
    btn.addEventListener('click', (e) => { e.preventDefault(); copyShareLink(); });
  }

  // 페이지 로드 시 힌트(#guest-url)도 실제 IP 로 갱신
  getLanIp().then((ip) => {
    if (!ip) return;
    const hint = document.getElementById('guest-url');
    const txt = hint && hint.textContent.trim();
    if (!txt) return;
    try {
      const u = new URL(txt, location.href);
      u.hostname = ip;
      hint.textContent = u.href;
    } catch (e) {}
  });

  /* ───────────── 2. 공지사항 ───────────── */
  const form  = document.getElementById('notice-form');
  const input = document.getElementById('notice-input');
  const clear = document.getElementById('notice-clear');

  const sendNotice = (text) => sock.emit('notice', { text: String(text || '').slice(0, 200) });

  if (form && input) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = input.value.trim();
      if (!t) return;
      sendNotice(t);
      input.blur();
    });
    // Enter = 전송, Shift+Enter = 줄바꿈 (한글 조합 중에는 무시)
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (form.requestSubmit) form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
    });
  }

  if (clear) {
    clear.addEventListener('click', () => {
      if (input) input.value = '';
      sendNotice('');   // 빈 문자열 = 공지 내리기
    });
  }
})();