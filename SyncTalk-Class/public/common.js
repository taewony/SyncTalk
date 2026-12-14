const $ = (s) => document.querySelector(s);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const clock = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });

function body(m) {
  const box = el('div', 'body');
  if (m.image) {
    const img = el('img');
    img.src = m.image;
    img.alt = '분석 결과 이미지';
    box.append(img);
  }
  if (m.text) box.append(el('pre', '', m.text));
  return box;
}

function zoom(title, m) {
  const dialog = $('#zoom');
  const close = el('button', '', '닫기');
  close.onclick = () => dialog.close();
  dialog.replaceChildren(el('h2', '', title), body(m), close);
  dialog.showModal();
}

// 글, 코드, 이미지(붙여넣기/첨부), 텍스트 파일 전송
function composer(send) {
  const form = $('#form'), text = $('#text'), file = $('#file'), attached = $('#attached'), status = $('#status');
  let image = '';
  const clearImage = () => { image = ''; file.value = ''; attached.textContent = ''; };
  attached.onclick = clearImage;

  async function attach(f) {
    if (!f) return;
    if (f.type.startsWith('image/')) {
      if (f.size > 3e6) return (status.textContent = '이미지는 3MB 이하만 가능합니다');
      const reader = new FileReader();
      reader.onload = () => { image = reader.result; attached.textContent = '이미지 첨부됨 ✕'; };
      reader.readAsDataURL(f);
    } else {
      if (f.size > 1e5) return (status.textContent = '텍스트 파일은 100KB 이하만 가능합니다');
      text.value += await f.text();
      file.value = '';
    }
  }
  file.onchange = () => attach(file.files[0]);
  text.addEventListener('paste', (e) => {
    const f = e.clipboardData.files[0];
    if (f) { e.preventDefault(); attach(f); }
  });
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing) form.requestSubmit();
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!text.value.trim() && !image) return;
    send({ text: text.value, image }, (err, res) => {
      if (err || !res?.ok) return (status.textContent = '전송 실패. 이름과 연결 상태를 확인하세요');
      text.value = '';
      clearImage();
      status.textContent = `${clock(Date.now())} 전송됨`;
    });
  };
}
