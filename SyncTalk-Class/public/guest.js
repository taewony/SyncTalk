const socket = io();
const nameInput = $('#name');
nameInput.value = localStorage.getItem('synctalk-name') || '';

const join = () => socket.emit('join', { role: 'student', name: nameInput.value });
socket.on('connect', join);
nameInput.onchange = () => {
  localStorage.setItem('synctalk-name', nameInput.value.trim());
  join();
};

function add(m) {
  const title = m.kind === 'share' ? `${m.name} 학생의 공유 자료` : m.to ? '교수님 답장 (나에게)' : '교수님';
  const item = el('article', `card ${m.kind}`);
  const head = el('h3', '', title);
  head.append(el('time', '', clock(m.t)));
  const open = el('button', '', '크게');
  open.onclick = () => zoom(title, m);
  item.append(head, body(m), open);
  $('#feed').append(item);
  item.scrollIntoView({ block: 'nearest' });
}
socket.on('history', (list) => { $('#feed').replaceChildren(); list.forEach(add); });
socket.on('feed', add);

composer((data, done) => socket.timeout(5000).emit('post', data, done));
