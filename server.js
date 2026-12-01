const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// 호스트(/manager) 라우팅
app.get('/manager', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'manager.html'));
});

// 인메모리 상태 저장소
// bubbles: Map<guestId, { guestId, text, updatedAt, socketId, disconnectTimer }>
const bubbles = new Map();
let poemMode = false;

const MAX_LEN = 140;
const STALE_TIMEOUT_MS = 1000 * 60 * 10; // 연결 끊긴 뒤 10분 후 말풍선 자동 정리

const norm = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, MAX_LEN) : '');

function broadcastStateToHosts() {
  const list = [...bubbles.values()]
    .filter((b) => b.text.length > 0)
    .map(({ guestId, text, updatedAt }) => ({ guestId, text, updatedAt }));
  io.to('hosts').emit('state', { bubbles: list, poemOn: poemMode });
}

io.on('connection', (socket) => {
  socket.on('join', ({ role, guestId } = {}) => {
    if (role === 'host') {
      socket.join('hosts');
      socket.data.role = 'host';
      broadcastStateToHosts();
      return;
    }

    if (role === 'guest' && typeof guestId === 'string' && guestId.trim()) {
      const id = guestId.trim().slice(0, 64);
      socket.join(`guest:${id}`);
      socket.data.role = 'guest';
      socket.data.guestId = id;

      const existing = bubbles.get(id);
      if (existing && existing.disconnectTimer) {
        clearTimeout(existing.disconnectTimer);
        existing.disconnectTimer = null;
      }

      socket.emit('mine', { text: existing ? existing.text : '' });
      socket.emit('poem', { on: poemMode });
    }
  });

  // 게스트 메시지 수신 및 Ack 응답
  socket.on('message', ({ text } = {}, ack) => {
    const id = socket.data.guestId;
    if (!id) {
      if (typeof ack === 'function') ack({ ok: false });
      return;
    }

    const clean = norm(text);
    const entry = bubbles.get(id) || { guestId: id, text: '', updatedAt: Date.now() };
    entry.text = clean;
    entry.updatedAt = Date.now();
    entry.socketId = socket.id;

    if (clean) {
      bubbles.set(id, entry);
    } else {
      bubbles.delete(id);
    }

    if (typeof ack === 'function') {
      ack({ ok: true, text: clean });
    }

    // 동일 guestId로 열린 다른 탭 동기화 및 호스트 화면 갱신
    socket.to(`guest:${id}`).emit('mine', { text: clean });
    broadcastStateToHosts();
  });

  // 호스트 제어: Poem 모드 전환
  socket.on('host:poem', ({ on } = {}) => {
    if (socket.data.role !== 'host') return;
    poemMode = Boolean(on);
    io.emit('poem', { on: poemMode });
    broadcastStateToHosts();
  });

  // 호스트 제어: 특정 게스트 말풍선 삭제
  socket.on('host:remove', ({ guestId } = {}) => {
    if (socket.data.role !== 'host' || !guestId) return;
    const entry = bubbles.get(guestId);
    if (entry && entry.disconnectTimer) clearTimeout(entry.disconnectTimer);
    bubbles.delete(guestId);

    io.to(`guest:${guestId}`).emit('mine', { text: '' });
    broadcastStateToHosts();
  });

  // 호스트 제어: 전체 말풍선 초기화
  socket.on('host:clear', () => {
    if (socket.data.role !== 'host') return;
    for (const [id, entry] of bubbles.entries()) {
      if (entry.disconnectTimer) clearTimeout(entry.disconnectTimer);
      io.to(`guest:${id}`).emit('mine', { text: '' });
    }
    bubbles.clear();
    broadcastStateToHosts();
  });

  socket.on('disconnect', () => {
    const id = socket.data.guestId;
    if (!id) return;
    const entry = bubbles.get(id);
    if (!entry) return;

    // 장시간 재접속하지 않으면 말풍선 제거 (재접속 시 guest.js가 자동 복구)
    entry.disconnectTimer = setTimeout(() => {
      bubbles.delete(id);
      broadcastStateToHosts();
    }, STALE_TIMEOUT_MS);
  });
});

server.listen(PORT, () => {
  console.log(`PopTalk server running on http://localhost:${PORT}`);
  console.log(`Host screen available at http://localhost:${PORT}/manager`);
});
