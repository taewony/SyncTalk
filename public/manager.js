(() => {
  const clusterEl = document.getElementById('cluster');
  const emptyHintEl = document.getElementById('empty-hint');
  const guestUrlEl = document.getElementById('guest-url');
  const countEl = document.getElementById('count');
  const copyUrlBtn = document.getElementById('copy-url');
  const togglePoemBtn = document.getElementById('toggle-poem');
  const playAllBtn = document.getElementById('play-all');
  const clearAllBtn = document.getElementById('clear-all');

  const guestUrl = location.origin + '/';
  guestUrlEl.textContent = guestUrl;

  let poemOn = false;
  const nodes = new Map();

  const socket = io();
  socket.on('connect', () => {
    socket.emit('join', { role: 'host' });
  });

  socket.on('state', ({ bubbles, poemOn: serverPoem }) => {
    poemOn = Boolean(serverPoem);
    syncPoemUI();
    syncBubbles(bubbles || []);
  });

  // scale 애니메이션에 영향받지 않는 실제 레이아웃 크기(offsetWidth/Height) 측정
  function measureNode(node) {
    node.w = node.el.offsetWidth || 160;
    node.h = node.el.offsetHeight || 64;
  }

  function syncPoemUI() {
    togglePoemBtn.setAttribute('aria-pressed', String(poemOn));
    playAllBtn.hidden = !poemOn || nodes.size === 0;
    if (!poemOn) {
      window.PoemSynth.stop();
      for (const n of nodes.values()) n.el.classList.remove('singing');
    }
  }

  function syncBubbles(list) {
    const incomingIds = new Set(list.map((b) => b.guestId));

    // 사라진 말풍선 제거
    for (const [id, node] of nodes.entries()) {
      if (!incomingIds.has(id)) {
        if (node.singingVoice) node.singingVoice.stop();
        node.el.remove();
        nodes.delete(id);
      }
    }

    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2 - 20;

    // 신규 생성 또는 텍스트 갱신
    list.forEach(({ guestId, text }) => {
      let node = nodes.get(guestId);
      if (!node) {
        const el = document.createElement('div');
        el.className = 'bubble';
        el.style.setProperty('--bg', window.PopColors.colorFor(guestId));

        const textSpan = document.createElement('span');
        textSpan.className = 'msg';
        textSpan.textContent = text;

        const closeBadge = document.createElement('span');
        closeBadge.className = 'close-badge';
        closeBadge.textContent = '✕';
        closeBadge.title = '말풍선 지우기';

        el.append(textSpan, closeBadge);
        clusterEl.appendChild(el);

        // 기존 말풍선들과 겹치지 않도록 바깥쪽 궤도에서 진입
        const angle = Math.random() * Math.PI * 2;
        const dist = 180 + Math.random() * 140;

        node = {
          guestId,
          text,
          el,
          textSpan,
          x: cx + Math.cos(angle) * dist,
          y: cy + Math.sin(angle) * dist,
          vx: 0,
          vy: 0,
          w: 160,
          h: 64,
          singingVoice: null,
        };

        measureNode(node);

        el.addEventListener('click', (e) => {
          if (e.target === closeBadge || !poemOn) {
            socket.emit('host:remove', { guestId });
            return;
          }
          playBubble(node);
        });

        nodes.set(guestId, node);
      } else if (node.text !== text) {
        node.text = text;
        node.textSpan.textContent = text;
        measureNode(node);

        node.el.classList.remove('updated');
        void node.el.offsetWidth;
        node.el.classList.add('updated');
      }
    });

    // 폰트 로딩 직후 너비 보정
    requestAnimationFrame(() => {
      for (const node of nodes.values()) measureNode(node);
    });

    countEl.textContent = String(nodes.size);
    emptyHintEl.classList.toggle('hidden', nodes.size > 0);
    playAllBtn.hidden = !poemOn || nodes.size === 0;
  }

  function playBubble(node) {
    if (node.singingVoice) {
      node.singingVoice.stop();
      node.singingVoice = null;
      node.el.classList.remove('singing');
      return;
    }
    node.el.classList.add('singing');
    node.singingVoice = window.PoemSynth.play(node.text, {
      onEnd: () => {
        node.singingVoice = null;
        node.el.classList.remove('singing');
      },
    });
  }

  // 말풍선 간 겹침을 확실하게 밀어내는 물리 시뮬레이션 루프
  function tick() {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2 - 20;
    const list = [...nodes.values()];
    const GAP = 18; // 말풍선 사이의 최소 여백(px)

    // 1. 중앙을 향한 부드러운 인력 적용
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      a.vx += (cx - a.x) * 0.008;
      a.vy += (cy - a.y) * 0.01;
      a.vx *= 0.8;
      a.vy *= 0.8;
      a.x += a.vx;
      a.y += a.vy;
    }

    // 2. 다중 패스(6회 반복) 충돌 해결로 겹침 완전 제거 및 간격 확보
    for (let iter = 0; iter < 6; iter++) {
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;

          // 두 말풍선 중심이 완전히 일치할 경우 미세한 무작위 방향으로 분리
          if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) {
            dx = (Math.random() - 0.5) * 2;
            dy = (Math.random() - 0.5) * 2;
          }

          const minDistX = (a.w + b.w) * 0.5 + GAP;
          const minDistY = (a.h + b.h) * 0.5 + GAP;

          const overlapX = minDistX - Math.abs(dx);
          const overlapY = minDistY - Math.abs(dy);

          if (overlapX > 0 && overlapY > 0) {
            // 겹침이 덜한 축(최소 침투 깊이)으로 양쪽 말풍선을 절반씩 즉시 밀어냄
            if (overlapX < overlapY) {
              const shift = overlapX * 0.5 * (dx >= 0 ? 1 : -1);
              a.x -= shift;
              b.x += shift;
              a.vx -= shift * 0.15;
              b.vx += shift * 0.15;
            } else {
              const shift = overlapY * 0.5 * (dy >= 0 ? 1 : -1);
              a.y -= shift;
              b.y += shift;
              a.vy -= shift * 0.15;
              b.vy += shift * 0.15;
            }
          }
        }
      }

      // 화면 경계 밖으로 밀려나지 않도록 클램핑
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        const padX = a.w * 0.5 + 24;
        const padY = a.h * 0.5 + 24;
        a.x = Math.max(padX, Math.min(window.innerWidth - padX, a.x));
        a.y = Math.max(padY, Math.min(window.innerHeight - padY - 64, a.y));
      }
    }

    // 3. 최종 좌표 렌더링
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      a.el.style.transform = `translate3d(${(a.x - a.w * 0.5).toFixed(1)}px, ${(a.y - a.h * 0.5).toFixed(1)}px, 0)`;
    }

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // 창 크기 변경 및 웹폰트 로드 완료 시 크기 재측정
  const remeasureAll = () => {
    for (const node of nodes.values()) measureNode(node);
  };
  window.addEventListener('resize', remeasureAll);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(remeasureAll);
  }

  // UI 버튼 이벤트
  copyUrlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(guestUrl);
      const prev = copyUrlBtn.textContent;
      copyUrlBtn.textContent = '복사됨 ✓';
      setTimeout(() => { copyUrlBtn.textContent = prev; }, 1500);
    } catch {
      prompt('참여 링크를 복사하세요:', guestUrl);
    }
  });

  togglePoemBtn.addEventListener('click', () => {
    socket.emit('host:poem', { on: !poemOn });
  });

  playAllBtn.addEventListener('click', () => {
    window.PoemSynth.stop();
    for (const node of nodes.values()) {
      playBubble(node);
    }
  });

  clearAllBtn.addEventListener('click', () => {
    if (nodes.size === 0) return;
    socket.emit('host:clear');
  });
})();
