const socket = io();
const SEATS = 15;
const seen = new Map();
let to = '';

function setTarget(name) {
  to = name;
  $('#target').textContent = `받는 사람: ${name || '전체'}`;
}
$('#target').onclick = () => setTarget('');

function button(label, onclick) {
  const b = el('button', '', label);
  b.onclick = onclick;
  return b;
}

function card(s) {
  const c = el('article', 'card');
  c.style.borderTopColor = PopColors.colorFor(s.name);
  if (seen.size && seen.get(s.name) !== s.t) c.classList.add('fresh');
  const head = el('h3', '', s.name);
  head.append(el('time', '', clock(s.t)));
  const actions = el('div', 'actions');
  actions.append(
    button('크게', () => zoom(s.name, s)),
    button('전체 공유', () => socket.emit('share', s.name)),
    button('답장', () => { setTarget(s.name); $('#text').focus(); }),
    button('삭제', () => confirm(`${s.name} 카드를 지울까요?`) && socket.emit('remove', s.name)),
  );
  c.append(head, body(s), actions);
  return c;
}

socket.on('connect', () => socket.emit('join', { role: 'host' }));
socket.on('denied', () => alert('교수 화면은 서버 PC에서 http://localhost:3000/manager 로 접속하세요.'));
socket.on('state', ({ students, last, urls }) => {
  $('#count').textContent = `${students.length}명 제출`;
  $('#url').textContent = urls.join('  ');
  $('#last').textContent = last ? `최근 전달 ${clock(last.t)} → ${last.to || '전체'}: ${last.text || '이미지'}` : '';
  const cards = students.map(card);
  for (let i = cards.length; i < SEATS; i++) cards.push(el('div', 'seat', '대기 중'));
  $('#grid').replaceChildren(...cards);
  students.forEach((s) => seen.set(s.name, s.t));
});

composer((data, done) => socket.timeout(5000).emit('say', { ...data, to }, done));
