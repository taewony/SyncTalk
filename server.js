const path = require('path');
const express = require('express');
const http = require('http');
const os = require('os');                      // ★ 추가
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/manager', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'manager.html'));
});

// ★ 매니저 '링크 복사'용 LAN IPv4 조회
app.get('/api/net', (_req, res) => {
  const ips = [];
  for (const name of Object.keys(os.networkInterfaces())) {
    for (const ni of os.networkInterfaces()[name] || []) {
      const isV4 = (ni.family === 'IPv4' || ni.family === 4);
      if (isV4 && !ni.internal && !ni.address.startsWith('169.254.')) {
        ips.push(ni.address);
      }
    }
  }
  const rank = (ip) =>
    ip.startsWith('192.168.') ? 0 :
    ip.startsWith('10.')      ? 1 :
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3;
  ips.sort((a, b) => rank(a) - rank(b));
  res.json({ ip: ips[0] || null, ips });
});

// 인메모리 상태
const bubbles = new Map();
let poemMode = false;
let lastNotice = '';                            // ★ 추가: 마지막 공지 보관

const MAX_LEN = 140;
const STALE_TIMEOUT_MS = 1000 * 60 * 10;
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

  socket.on('message', ({ text } = {}, ack) => { /* 기존과 동일 */ });

  socket.on('host:poem', ({ on } = {}) => { /* 기존과 동일 */ });
  socket.on('host:remove', ({ guestId } = {}) => { /* 기존과 동일 */ });
  socket.on('host:clear', () => { /* 기존과 동일 */ });

  // ★ 공지 브로드캐스트 (호스트만 발신 가능)
  socket.on('notice', (payload) => {
    if (socket.data.role !== 'host') return;
    const text = String((payload && payload.text) || '').slice(0, 200);
    lastNotice = text;
    io.emit('notice', { text });      // 모든 guest + host
  });

  // ★ 늦게 접속한 guest 가 마지막 공지 수신
  socket.on('notice:sync', () => {
    if (lastNotice) socket.emit('notice', { text: lastNotice });
  });

  socket.on('disconnect', () => { /* 기존과 동일 */ });
});

server.listen(PORT, () => { /* 기존과 동일 */ });