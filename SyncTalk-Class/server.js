const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 5e6 });
const PORT = process.env.PORT || 3000;

const DATA = path.join(__dirname, 'data');
const UPLOADS = path.join(DATA, 'uploads');
const LOG = path.join(DATA, 'log.jsonl');   // 모든 메시지가 한 줄씩 저장됨
fs.mkdirSync(UPLOADS, { recursive: true });

const students = new Map(); // 이름 -> 최신 메시지
const feed = [];            // 교수 메시지, 공유 자료

function apply(m) {
  if (m.kind === 'student') students.set(m.name, m);
  else if (m.kind === 'remove') students.delete(m.name);
  else feed.push(m);
}
if (fs.existsSync(LOG)) {
  for (const line of fs.readFileSync(LOG, 'utf8').split('\n')) {
    try { apply(JSON.parse(line)); } catch {}
  }
}
function save(m) {
  apply(m);
  fs.appendFileSync(LOG, JSON.stringify(m) + '\n');
}

// 교수 기능은 이 PC(localhost)에서만 허용
const isLocal = (ip) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip);
const urls = () => Object.values(os.networkInterfaces()).flat()
  .filter((n) => n.family === 'IPv4' && !n.internal).map((n) => `http://${n.address}:${PORT}`);

app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOADS));
app.get('/manager', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'manager.html')));

app.get('/export.csv', (req, res) => {
  if (!isLocal(req.socket.remoteAddress)) return res.sendStatus(403);
  const cell = (v = '') => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean) : [];
  const rows = lines.map((l) => JSON.parse(l)).map((m) =>
    [new Date(m.t).toLocaleString('ko-KR'), m.kind, m.name, m.to, m.text, m.image].map(cell).join(','));
  res.attachment('class-log.csv').send('\ufeff시간,구분,이름,받는사람,내용,이미지\n' + rows.join('\n'));
});

function saveImage(data) {
  const r = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/.exec(data || '');
  if (!r) return '';
  const file = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${r[1]}`;
  fs.writeFileSync(path.join(UPLOADS, file), Buffer.from(r[2], 'base64'));
  return `/uploads/${file}`;
}
const content = (d) => ({
  text: String(d?.text || '').slice(0, 8000),
  image: saveImage(d?.image),
});
const feedFor = (name) => feed.filter((m) => !m.to || m.to === name).slice(-50);

function updateHosts() {
  io.to('hosts').emit('state', {
    students: [...students.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko')),
    last: feed[feed.length - 1],
    urls: urls(),
  });
}
function publish(m) {
  save(m);
  io.to(m.to ? `s:${m.to}` : 'students').emit('feed', m);
  updateHosts();
}

io.on('connection', (socket) => {
  const local = isLocal(socket.handshake.address);
  let host = false, name = '';
  const reply = (ack, ok) => typeof ack === 'function' && ack({ ok });

  socket.on('join', (d) => {
    if (d?.role === 'host') {
      if (!local) return socket.emit('denied');
      host = true;
      socket.join('hosts');
      return updateHosts();
    }
    if (name) socket.leave(`s:${name}`);
    name = String(d?.name || '').trim().slice(0, 30);
    socket.join('students');
    if (name) socket.join(`s:${name}`);
    socket.emit('history', feedFor(name));
  });

  socket.on('post', (d, ack) => {
    const c = content(d);
    if (!name || (!c.text && !c.image)) return reply(ack, false);
    save({ t: Date.now(), kind: 'student', name, ...c });
    updateHosts();
    reply(ack, true);
  });

  socket.on('say', (d, ack) => {
    const c = content(d);
    if (!host || (!c.text && !c.image)) return reply(ack, false);
    publish({ t: Date.now(), kind: 'prof', name: '교수', to: String(d.to || ''), ...c });
    reply(ack, true);
  });

  socket.on('share', (who) => {
    const s = students.get(who);
    if (host && s) publish({ ...s, t: Date.now(), kind: 'share' });
  });

  socket.on('remove', (who) => {
    if (!host || !students.has(who)) return;
    save({ t: Date.now(), kind: 'remove', name: who });
    updateHosts();
  });
});

server.listen(PORT, () => {
  console.log(`교수 화면: http://localhost:${PORT}/manager`);
  console.log(`학생 접속: ${urls().join('  ')}`);
});
