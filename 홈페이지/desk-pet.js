// 바탕화면 울리니 웹 데모. 설치 프로그램(울리니 v2.9)의 크기, 속도, 멈춤 시간, 눈 깜빡임, 부위별 반응 값을 그대로 옮겼습니다.
(() => {
  const SIZE = 196, AW = 128, AH = 512 / 3, M = [[148, 109, 244], [149, 105, 243], [148, 106, 243], [147, 109, 246], [147, 86, 244], [144, 85, 239], [158, 95, 241], [161, 94, 245], [152, 90, 246], [149, 97, 246], [156, 92, 246], [151, 96, 246]];
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem('ulini.demo.' + k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem('ulini.demo.' + k, JSON.stringify(v)); } catch { /* 저장이 막힌 브라우저 */ } };
  const calmPc = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const win = h('div', 'dp'), shadow = h('i', 'dp-shadow'), actor = h('div', 'dp-actor'), label = h('span', 'dp-label');
  win.append(shadow, actor, label);
  const frames = M.map((_, i) => { const im = new Image(); im.src = `assets/anim${i}.png`; im.alt = ''; im.draggable = false; actor.append(im); return im; });
  actor.tabIndex = 0; actor.setAttribute('role', 'button');
  actor.setAttribute('aria-label', '울리니. Enter를 누르면 안내 말풍선이 열려요.');
  actor.title = '한 번 누르기: 부위별 반응 · 두 번 누르기: 안내 · 끌기: 이동 · 오른쪽 클릭: 메뉴';
  const chat = h('section', 'dp-chat'), tail = h('i', 'dp-tail'), menu = h('div', 'dp-menu');
  chat.hidden = menu.hidden = true; chat.setAttribute('aria-label', '울리니 말풍선'); menu.setAttribute('role', 'menu');
  document.body.append(win, chat, menu);

  const now = () => performance.now() / 1000, rand = Math.random;
  const area = () => ({ w: document.documentElement.clientWidth, h: innerHeight });
  const p = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, pose: -1, dist: 0, right: true, until: now() + 2, blink: now() + 5, wave: 0,
    react: 0, start: 0, kind: '', paused: calmPc, pressed: false, drag: false };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  function clamp() { const a = area(); p.x = cl(p.x, 0, Math.max(0, a.w - SIZE)); p.y = cl(p.y, 0, Math.max(0, a.h - SIZE)); }
  function pick() { // 화면 아래쪽 40% 안에서 다음 목적지를 고릅니다.
    const a = area(), low = Math.max(0, a.h - SIZE), top = Math.min(low, a.h * 0.6);
    p.tx = rand() * Math.max(0, a.w - SIZE); p.ty = top + rand() * (low - top);
  }
  function pose(i) { if (p.pose === i) return; if (p.pose >= 0) frames[p.pose].classList.remove('on'); frames[i].classList.add('on'); p.pose = i; }

  const pulse = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)) ** 2);
  function motion(kind, t) {
    const S = Math.sin, PI = Math.PI, n = pulse(t, 0, 1); let r = 0, x = 0, y = 0;
    if (kind === 'head') { r = 1.7 * S(2 * PI * t) * n; x = 0.35 * S(2 * PI * t) * n; y = 1.25 * n; }
    else if (kind === 'cheek') { r = 3.3 * n; x = 1.7 * n; y = -0.45 * n; }
    else if (kind === 'belly') { const q = S(8 * PI * t), e = Math.exp(-1.25 * t); r = 3.6 * q * n * e; x = 2.2 * q * n * e; y = -1.8 * q * q * n * e; }
    else if (kind === 'tail') { const a = pulse(t, 0.03, 0.56), b = pulse(t, 0.56, 0.98); r = -3.5 * pulse(t, 0.03, 0.42) + 1.1 * pulse(t, 0.42, 0.98); x = -2.3 * a + 0.65 * b; y = -7.6 * a + 0.7 * b; }
    else if (kind === 'feet') { const a = pulse(t, 0.02, 0.46), b = pulse(t, 0.49, 0.89); r = 0.9 * a - 0.7 * b; x = 0.65 * a - 0.45 * b; y = -8 * a - 4 * b; }
    else if (kind === 'greet') { const q = S(2 * PI * t) * n; r = 3.1 * q; x = 1.4 * q; y = -0.6 * n; }
    else if (kind === 'win') { const a = pulse(t, 0.03, 0.45), b = pulse(t, 0.49, 0.93); r = 2.7 * a - 2.2 * b; x = 1.6 * a - 1.2 * b; y = -6.2 * a - 4.8 * b; }
    const d = p.right ? 1 : -1;
    return { r: cl(d * r, -4, 4), x: cl(d * x, -3, 3), y: cl(y, -10, 2), s: cl(0.14 + y * 0.0075, 0.08, 0.2) };
  }
  const CAPTION = { head: '✦ 쓰담 충전 완료', cheek: '♡ 반가워, 동료!', belly: '간지러워! ㅎㅎ', tail: '↻ 빙글! 잡았다', feet: '♪ 발맞춰 걸어요', win: '✦ NEW BEST!' };
  function zone(x, y) {
    if (y >= 166 && y < 230 && ((p.pose < 4 && x < 62) || (p.pose >= 4 && p.pose < 8 && x > 137) || (p.pose >= 8 && x > 138))) return 'tail';
    return y < 95 ? 'head' : y < 173 ? 'cheek' : y < 226 ? 'belly' : 'feet';
  }
  function react(kind, sec = 1.45) { p.kind = kind; p.start = now(); p.react = p.start + sec; label.textContent = CAPTION[kind]; p.vx = p.vy = 0; }
  const greet = () => { p.wave = now() + 1.1; };
  function roam() { // ‘돌아다니기’: 넓은 쪽으로 바로 출발합니다.
    closeChat(); p.paused = false; p.react = 0; p.vx = p.vy = 0; p.until = 0; pick();
    const max = Math.max(0, area().w - SIZE); p.tx = p.x < max / 2 ? max : 0;
  }

  let last = now();
  function step() {
    const t = now(), dt = Math.min(0.06, t - last); last = t;
    if (!p.drag) {
      clamp(); const a = area(); p.tx = cl(p.tx, 0, Math.max(0, a.w - SIZE)); p.ty = cl(p.ty, 0, Math.max(0, a.h - SIZE));
      const reacting = t < p.react, hold = p.paused || p.pressed || reacting || !menu.hidden || !chat.hidden || t < p.until;
      const dx = p.tx - p.x, dy = p.ty - p.y, len = Math.hypot(dx, dy); let gx = 0, gy = 0;
      if (!hold && len > 2) { const v = Math.min(45, Math.sqrt(130 * len)); gx = dx / len * v; gy = dy / len * v; }
      let ax = gx - p.vx, ay = gy - p.vy; const al = Math.hypot(ax, ay), lim = 85 * dt;
      if (al > lim) { ax *= lim / al; ay *= lim / al; }
      p.vx += ax; p.vy += ay;
      if (Math.abs(p.vx) > 3) p.right = p.vx >= 0;
      let sp = Math.hypot(p.vx, p.vy);
      if (hold && sp < 1) p.vx = p.vy = sp = 0;
      if (sp * dt > 0.01) { const ox = p.x, oy = p.y; p.x += p.vx * dt; p.y += p.vy * dt; clamp(); p.dist += Math.hypot(p.x - ox, p.y - oy); }
      if (!hold && len < 3 && sp < 7) { p.vx = p.vy = sp = 0; p.until = t + 2 + rand() * 4; pick(); }
      let r, x = 0, y, s = 0.12;
      if (sp > 3) {
        pose((p.vx >= 0 ? 0 : 4) + Math.floor(p.dist / 8) % 4);
        r = Math.sin(p.dist * Math.PI / 16) * 0.9; y = -Math.abs(Math.sin(p.dist * Math.PI / 16)) * 1.6;
      } else {
        r = Math.sin(t * 1.1) * 0.15; y = Math.sin(t * 1.8) * 0.35;
        if (t < p.wave) pose(11);
        else if (t >= p.blink && t < p.blink + 0.3) pose(t < p.blink + 0.09 || t > p.blink + 0.21 ? 9 : 10);
        else pose(8);
      }
      if (t >= p.blink + 0.3) p.blink = t + 4 + rand() * 5;
      if (reacting) {
        const q = (t - p.start) / (p.react - p.start);
        pose(p.kind === 'cheek' ? (q < 0.35 ? 10 : 11) : p.kind === 'tail' ? (q < 0.25 ? 4 : q < 0.5 ? 8 : q < 0.75 ? 0 : 8) : p.kind === 'head' ? 11 : 8);
        const m = motion(p.kind, q); r = m.r; x = m.x; y = m.y; s = m.s; label.style.opacity = Math.min(1, (p.react - t) / 0.25);
      } else {
        label.style.opacity = 0;
        if (t < p.wave) { const m = motion('greet', 1 - (p.wave - t) / 1.1); r += m.r; x = m.x; y += m.y; s = m.s; }
      }
      const [hw, hc, ft] = M[p.pose], k = 148 / hw;
      actor.style.transform = `translate(${(96 - hc) * 2 / 3 * k + x}px, ${(248 - ft) * 2 / 3 * k + y}px) rotate(${r}deg) scale(${k})`;
      shadow.style.opacity = s;
    }
    win.style.transform = `translate(${p.x}px, ${p.y}px)`;
    if (!chat.hidden) near();
    requestAnimationFrame(step);
  }

  // 끌기, 한 번 누르기, 두 번 누르기
  let g = null, lastTap = 0;
  actor.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const dbl = e.timeStamp - lastTap < 400; lastTap = dbl ? 0 : e.timeStamp;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX - p.x, oy: e.clientY - p.y, dbl }; p.pressed = true;
    actor.setPointerCapture(e.pointerId);
    if (dbl) { greet(); welcome(); }
  });
  actor.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!p.drag && Math.hypot(e.clientX - g.x, e.clientY - g.y) >= 4) { p.drag = true; lastTap = 0; p.vx = p.vy = 0; pose(8); const [hw, hc, ft] = M[8], k = 148 / hw; actor.style.transform = `translate(${(96 - hc) * 2 / 3 * k}px, ${(248 - ft) * 2 / 3 * k}px) scale(${k})`; win.classList.add('drag'); }
    if (p.drag) { p.x = e.clientX - g.ox; p.y = e.clientY - g.oy; }
  });
  const up = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const d = g; g = null; p.pressed = false;
    if (p.drag) { p.drag = false; win.classList.remove('drag'); clamp(); p.until = now() + 2; pick(); }
    else if (!d.dbl && e.type === 'pointerup') react(zone((e.clientX - p.x - 34) / AW * 192, (e.clientY - p.y - (SIZE - 8 - AH)) / AH * 256));
  };
  actor.addEventListener('pointerup', up); actor.addEventListener('pointercancel', up);
  actor.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); greet(); welcome(); } });

  // 오른쪽 클릭 메뉴
  const item = (text, fn) => { const b = h('button', '', text); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.onclick = () => { menu.hidden = true; fn(); }; return b; };
  const pauseItem = item('움직임 멈추기', () => { p.paused = true; });
  menu.append(item('울리니와 이야기하기', () => { greet(); welcome(); }), item('10초 놀기 · SPARK TAP', play), item('바탕화면 돌아다니기', roam), pauseItem);
  actor.addEventListener('contextmenu', (e) => {
    e.preventDefault(); pauseItem.disabled = p.paused; menu.hidden = false; const a = area();
    menu.style.left = Math.min(e.clientX, a.w - menu.offsetWidth - 8) + 'px'; menu.style.top = Math.min(e.clientY, a.h - menu.offsetHeight - 8) + 'px'; menu.firstChild.focus();
  });
  addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) menu.hidden = true; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!menu.hidden) menu.hidden = true; else if (!chat.hidden) roam(); } });

  // 말풍선
  const top = h('header'), body = h('div', 'dp-body'), foot = h('footer'), count = h('span');
  const icon = (t, name, fn) => { const b = h('button', '', t); b.type = 'button'; b.setAttribute('aria-label', name); b.onclick = fn; return b; };
  top.append(h('b', '', '울리니'), icon('⋯', '더보기', more), icon('×', '닫기', roam)); foot.append(icon('돌아다니기', '돌아다니기', roam), count); chat.append(top, body, foot, tail);
  function near() {
    const a = area(), w = chat.offsetWidth, ht = chat.offsetHeight, x = cl(p.x + SIZE / 2 - w / 2, 8, Math.max(8, a.w - w - 8)), y = cl(p.y - ht + 5, 8, Math.max(8, a.h - ht - 8));
    chat.style.transform = `translate(${x}px, ${y}px)`; tail.style.left = cl(p.x + SIZE / 2 - x - 14, 25, w - 55) + 'px';
  }
  let timer = 0;
  function show(...nodes) {
    clearInterval(timer); body.replaceChildren(...nodes); chat.hidden = false; if (p.kind !== 'win') p.react = 0;
    count.textContent = `${ITEMS.filter((i) => done[i.id]).length} / ${ITEMS.length} 확인했어요 · 이 브라우저에 저장`;
    p.y = Math.max(p.y, Math.min(area().h - SIZE, chat.offsetHeight - 5)); near(); // 말풍선이 머리를 가리지 않게 자리를 잡습니다.
  }
  function closeChat() { clearInterval(timer); chat.hidden = true; }
  const row = (...a) => { const d = h('div', 'dp-row'); for (let i = 0; i < a.length; i += 2) { const b = h('button', '', a[i]); b.type = 'button'; b.onclick = a[i + 1]; d.append(b); } return d; };
  const ITEMS = window.ULINI_ITEMS.filter((i) => !i.ref), done = load('done', {}); let later = {};
  const ASK = { contract: '근로계약서는 작성하셨나요?', uwin: 'UWIN에 로그인해 보셨나요?', photo: '직원증에 쓸 사진과 사번은 확인하셨나요?', 'staff-card': '직원증은 발급받으셨나요?', bank: '교내 경남은행에서 카드와 계좌 업무는 마치셨나요?', hours: '우리 부서 근무시간과 출퇴근 기록방법은 확인하셨나요?', salary: '급여 받을 계좌는 UWIN에 등록하셨나요?', 'access-request': '사무실 출입인가 신청은 하셨나요?', 'access-card': '출입인가 결재 후 직원증 카드도 등록하셨나요?', o365: '업무용 O365 계정은 준비하셨나요?', teams: 'Teams는 설치하고 로그인하셨나요?', rules: '취업규칙은 확인해 보셨나요?', approval: '전자결재 사용방법은 확인하셨나요?', manuals: '업무 매뉴얼은 열어보셨나요?', phone: '학교 전화 사용법은 확인하셨나요?', parking: '차량을 이용하신다면 정기주차권도 챙기셨나요?', education: '신규 직원 교육 일정은 확인하셨나요?' };
  function mark(i, v) { done[i.id] = v; save('done', done); greet(); welcome('잘 챙기셨어요! 다음 것도 볼까요?'); }
  function welcome(note) {
    const i = ITEMS.find((x) => !done[x.id] && !later[x.id]);
    if (!i) {
      const left = ITEMS.some((x) => !done[x.id]);
      return show(h('h3', '', left ? '잠깐 쉬었다가 또 챙겨요.' : '준비할 일을 모두 확인했어요!'), h('p', '', '수고하셨어요. 궁금할 때 저를 눌러 주세요.'),
        row('처음부터 다시 보기', () => { for (const k in done) delete done[k]; later = {}; save('done', done); welcome(); }));
    }
    show(h('h3', '', ASK[i.id] || i.t + ', 확인해 볼까요?'), h('p', '', typeof note === 'string' ? note : '한 가지씩 챙기면 돼요. 방법이 궁금하면 알려드릴게요.'),
      row('했어요 ✓', () => mark(i, 'done'), '방법 알려줘', () => how(i), '나중에', () => { later[i.id] = 1; welcome('이 일은 나중에 다시 챙길게요.'); }), i.opt ? row('저는 해당 없어요', () => mark(i, 'na')) : '');
  }
  function how(i) {
    const links = h('p', 'dp-links');
    for (const l of i.links || []) if (/^https?:/.test(l.u)) { const a = h('a', '', l.l); a.href = l.u; a.target = '_blank'; a.rel = 'noopener noreferrer'; links.append(a); }
    show(h('h3', '', i.t), h('p', '', i.b), i.contact ? h('p', '', '문의: ' + i.contact) : '', links, row('했어요 ✓', () => mark(i, 'done'), '뒤로', () => welcome()));
  }
  function more() { show(h('h3', '', '더보기'), row('할 일로 돌아가기', () => welcome(), '10초 놀기', play), h('p', '', '학교 AI 답변, 옷장, 알림은 설치 버전과 홈페이지에서 쓸 수 있어요.')); }
  function play() {
    const box = h('div', 'dp-game'), hud = h('p', ''), star = h('button', 'dp-star', '✦'), go = row('PLAY', start); let score = 0, end = 0, hit = 0;
    star.type = 'button'; star.hidden = true; star.setAttribute('aria-label', '잡기'); box.append(hud, star);
    const put = () => { star.style.left = rand() * (box.clientWidth - 48) + 'px'; star.style.top = 34 + rand() * (box.clientHeight - 86) + 'px'; };
    const text = () => { hud.textContent = `SCORE ${score}   BEST ${load('best', 0)}   ${Math.max(0, (end - now())).toFixed(1)}s`; };
    star.onclick = () => { if (now() - hit < 0.18) return; hit = now(); score++; put(); text(); };
    function start() {
      score = 0; end = now() + 10; star.hidden = false; go.hidden = true; put(); clearInterval(timer);
      timer = setInterval(() => { text(); if (now() < end) return; clearInterval(timer); star.hidden = true; go.hidden = false; go.firstChild.textContent = 'PLAY AGAIN'; if (score > load('best', 0)) { save('best', score); react('win', 1.8); } end = 0; hud.textContent = `TIME!  ${score}점`; }, 40);
    }
    show(h('h3', '', '10초만 쉬어가요 ✦'), box, go, row('안내로 돌아가기', () => welcome())); end = now() + 10; text();
  }

  window.UliniDesk = { get state() { return p; }, roam, welcome };
  { const a = area(); p.x = a.w - SIZE - 36; p.y = a.h - SIZE - 14; clamp(); pick(); greet(); pose(8); step(); }
})();
