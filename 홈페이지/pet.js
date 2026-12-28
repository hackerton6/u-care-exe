// 울리니의 움직임: 걷기, 끌기, 떨어지기, 카드 위에 올라서기, 부위별 반응, 10초 놀기
(() => {
  const el = document.getElementById('pet');
  const bubble = document.getElementById('bubble');
  const ground = document.getElementById('ground');
  const hud = document.getElementById('hud');
  const WALK_R = [0, 1, 2, 3], FRONT = 8, HALF = 9, CLOSED = 10, WAVE = 11;
  const FOOT = 0.96; // 그림에서 발바닥이 있는 높이

  const load = (k, d) => { try { return JSON.parse(localStorage.getItem('ulini.' + k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem('ulini.' + k, JSON.stringify(v)); } catch { /* 저장이 막힌 브라우저 */ } };
  window.UliniStore = { load, save };

  const wrap = document.createElement('div');
  wrap.className = 'body-wrap';
  el.append(wrap);
  const addImg = (src, fit) => {
    const im = new Image();
    im.src = src; im.alt = ''; im.draggable = false;
    if (fit) im.className = 'fit';
    wrap.append(im);
    return im;
  };
  const frames = Array.from({ length: 12 }, (_, i) => addImg(`assets/anim${i}.png`));
  const outfits = {
    varsity: addImg('assets/outfit-varsity.png', true),
    graduation: addImg('assets/outfit-graduation.png', true),
  };

  // PC에서 애니메이션을 줄여 두었으면 서 있다가, 사용자가 ‘돌아다니기’를 누르면 움직입니다.
  const calm = () => reduced && !s.walking;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s = {
    x: 60, y: 0, vx: 0, vy: 0, mode: 'fall', dir: 1, target: null, ledge: null,
    t: 0, until: 0, blinkAt: 2, waveUntil: 0, active: performance.now(),
    walking: load('walking', !reduced), outfit: load('outfit', 'none'), game: null, bubbleUntil: 0,
  };
  if (!outfits[s.outfit]) s.outfit = 'none';

  const W = () => el.offsetWidth, H = () => el.offsetHeight;
  const floorY = () => innerHeight - ground.offsetHeight;
  const maxX = () => Math.max(0, document.documentElement.clientWidth - W());
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  let shown = null;
  function show(im) {
    if (im === shown) return;
    if (shown) shown.classList.remove('on');
    im.classList.add('on');
    shown = im;
  }

  function say(text, ms = 3500) {
    bubble.textContent = text;
    bubble.hidden = false;
    s.bubbleUntil = performance.now() + ms;
  }

  // 울리니가 설 수 있는 곳은 class="ledge"인 카드의 윗변입니다.
  function ledgeRect(node) {
    if (!node || !node.isConnected) return null;
    const r = node.getBoundingClientRect();
    return r.width && r.top > document.querySelector('.top').offsetHeight + H() * 0.5 && r.top < floorY() ? r : null;
  }
  function bounds() {
    const r = s.ledge && ledgeRect(s.ledge);
    if (!r) return [0, maxX()];
    const lo = clamp(r.left - W() * 0.25, 0, maxX());
    return [lo, clamp(r.right - W() * 0.75, lo, maxX())];
  }
  const rest = (a = 1.5, b = 4.5) => { s.mode = 'idle'; s.target = null; s.until = s.t + rand(a, b); };
  function walkTo(x) {
    const [lo, hi] = bounds();
    s.target = clamp(x, lo, hi);
    s.dir = s.target >= s.x ? 1 : -1;
    s.mode = 'walk';
  }
  function jump(v = 430) {
    if (s.mode === 'drag' || s.mode === 'fall') return;
    s.mode = 'fall'; s.vy = -v; s.vx = 0;
  }

  function step(dt, now) {
    s.t += dt;
    if (s.mode === 'drag') return;
    if (s.mode === 'fall') {
      const before = s.y;
      s.vy += 1700 * dt;
      s.y += s.vy * dt;
      s.x = clamp(s.x + s.vx * dt, 0, maxX());
      if (s.vy > 0) {
        const mid = s.x + W() / 2;
        let land = floorY(), on = null;
        for (const node of document.querySelectorAll('.ledge')) {
          const r = ledgeRect(node);
          if (r && mid > r.left && mid < r.right && before <= r.top + 2 && s.y >= r.top && r.top < land) { land = r.top; on = node; }
        }
        if (s.y >= land) { s.y = land; s.vy = 0; s.vx = 0; s.ledge = on; rest(0.6, 1.6); }
      }
      return;
    }
    // 스크롤하면 카드와 함께 움직이고, 카드가 사라지면 땅으로 떨어집니다.
    if (s.ledge) {
      const r = ledgeRect(s.ledge);
      if (!r) { s.ledge = null; s.y = Math.max(s.y, 0); s.vy = 0; s.mode = 'fall'; return; }
      s.y = r.top;
    } else s.y = floorY();
    const [lo, hi] = bounds();
    s.x = clamp(s.x, lo, hi);

    if (s.mode === 'walk') {
      const speed = s.game ? 430 : 58;
      const d = s.target - s.x;
      if (Math.abs(d) <= speed * dt) {
        s.x = s.target;
        if (s.game) { walkTo(rand(lo, hi)); if (Math.random() < 0.35) jump(560); } else rest();
      } else s.x += Math.sign(d) * speed * dt;
      return;
    }
    if (s.game) { walkTo(rand(lo, hi)); return; }
    if (s.mode === 'sleep') return;
    if (now - s.active > 90000 && s.walking) { s.mode = 'sleep'; say('음냐… 필요하면 불러 주세요.', 4000); return; }
    if (s.walking && s.t > s.until) {
      if (s.ledge && Math.random() < 0.2) { // 가끔은 카드에서 뛰어내립니다.
        const left = s.x - lo < hi - s.x;
        s.vx = left ? -190 : 190; s.dir = left ? -1 : 1; s.vy = -330; s.ledge = null; s.mode = 'fall';
      } else if (Math.random() < 0.25) { s.waveUntil = s.t + 1.2; s.until = s.t + rand(2, 4); }
      else { // 벽 쪽보다 넓은 쪽으로 더 자주 걷습니다.
        const goRight = Math.random() * (hi - lo) < hi - s.x;
        walkTo(s.x + rand(120, 420) * (goRight ? 1 : -1));
      }
    }
  }

  function draw(now) {
    let turn = 0, sx = 1, sy = 1;
    const costume = outfits[s.outfit];
    if (s.mode === 'walk') {
      const i = Math.floor(s.t * (s.game ? 16 : 7)) % 4;
      if (costume) { show(costume); turn = Math.sin(s.t * (s.game ? 26 : 11)) * 4; }
      else { show(frames[WALK_R[i]]); sx = s.dir > 0 ? 1 : -1; } // 왼쪽 그림은 장마다 크기가 달라 울렁거리므로 오른쪽 그림을 뒤집어 씁니다.
    } else if (costume) {
      show(costume);
      if (s.mode === 'sleep') sy = 1 + Math.sin(s.t * 2) * 0.015;
    } else if (s.mode === 'sleep') { show(frames[CLOSED]); sy = 1 + Math.sin(s.t * 2) * 0.015; }
    else if (s.mode === 'drag' || s.mode === 'fall' || s.t < s.waveUntil) show(frames[WAVE]);
    else {
      const b = s.t - s.blinkAt;
      if (b > 0.24) s.blinkAt = s.t + rand(2, 5);
      show(frames[b < 0 || calm() ? FRONT : b < 0.07 || b > 0.17 ? HALF : CLOSED]);
    }
    if (s.mode === 'drag') turn = Math.sin(s.t * 9) * 5;
    wrap.style.transform = `rotate(${turn}deg) scale(${sx}, ${sy})`;
    el.style.transform = `translate(${s.x}px, ${s.y - H() * FOOT}px)`;

    if (!bubble.hidden) {
      if (now > s.bubbleUntil) bubble.hidden = true;
      else {
        const bw = bubble.offsetWidth, vw = document.documentElement.clientWidth;
        const bx = clamp(s.x + W() / 2 - bw / 2, 8, Math.max(8, vw - bw - 8));
        const by = Math.max(8, s.y - H() - bubble.offsetHeight + 6);
        bubble.style.transform = `translate(${bx}px, ${by}px)`;
      }
    }
    if (s.game) {
      const left = (s.game.end - now) / 1000;
      if (left <= 0) endGame();
      else hud.textContent = `남은 시간 ${left.toFixed(1)}초 · ${s.game.score}번 잡음`;
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    step(dt, now);
    draw(now);
    requestAnimationFrame(loop);
  }

  const LINES = {
    head: ['뿔은 살살 만져 주세요!', '쓰다듬어 주니 힘이 나요.'],
    cheek: ['볼이 말랑말랑하죠?', '헤헤, 간지러워요.'],
    belly: ['배는 간지러워요!', '점심은 드셨어요?'],
    tail: ['앗, 꼬리는 깜짝 놀라요!'],
    feet: ['오늘도 부지런히 걸었어요.', '발바닥 간지러워요!'],
  };
  function zone(px, py) {
    if (py > 0.86) return 'feet';
    if (px > 0.8 && py > 0.62) return 'tail';
    if (py > 0.66) return 'belly';
    if (py > 0.46) return 'cheek';
    return 'head';
  }
  function touch(part) {
    if (s.game) { s.game.score++; walkTo(rand(...bounds())); return; }
    if (s.mode === 'sleep') { rest(); say('잘 잤어요! 무엇을 도와드릴까요?'); return; }
    const list = LINES[part];
    say(list[Math.floor(Math.random() * list.length)]);
    rest(2, 4);
    if (part === 'tail' || part === 'belly') { if (!calm()) jump(330); } else s.waveUntil = s.t + 1.4;
  }

  let grab = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const r = el.getBoundingClientRect();
    if (s.game) { touch('head'); return; }
    grab = { id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: e.clientX - s.x, dy: e.clientY - s.y, moved: false,
      part: zone((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    if (!grab.moved && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 6) {
      grab.moved = true; s.mode = 'drag'; s.ledge = null; el.classList.add('drag');
      say('우와, 높다!', 1500);
    }
    if (grab.moved) {
      s.x = clamp(e.clientX - grab.dx, 0, maxX());
      s.y = clamp(e.clientY - grab.dy, H() * 0.5, floorY());
    }
  });
  const release = (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab; grab = null;
    el.classList.remove('drag');
    if (g.moved) { s.mode = 'fall'; s.vy = 0; s.vx = 0; }
    else if (e.type === 'pointerup') touch(g.part);
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); touch('head'); }
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && s.mode !== 'fall') {
      e.preventDefault(); walkTo(s.x + (e.key === 'ArrowLeft' ? -90 : 90));
    }
  });
  ground.addEventListener('click', (e) => {
    if (s.game || s.mode === 'drag') return;
    if (s.ledge) { s.ledge = null; s.mode = 'fall'; s.vy = 0; return; }
    if (s.mode !== 'fall') walkTo(e.clientX - W() / 2);
  });
  for (const type of ['pointerdown', 'keydown', 'scroll']) {
    addEventListener(type, () => { s.active = performance.now(); if (s.mode === 'sleep' && type !== 'pointerdown') rest(); }, { passive: true });
  }

  function startGame() {
    if (s.game) return;
    s.ledge = null;
    s.mode = 'fall'; s.vy = 0;
    bubble.hidden = true;
    s.game = { score: 0, end: performance.now() + 10000 };
    hud.hidden = false;
  }
  function endGame() {
    const { score } = s.game;
    const best = Math.max(score, load('best', 0));
    save('best', best);
    s.game = null; hud.hidden = true;
    if (s.mode === 'walk') rest(3, 5);
    say(`${score}번 잡았어요! 최고 기록은 ${best}번이에요.`, 5000);
  }

  window.Ulini = {
    say, startGame,
    cheer(text) { say(text); if (s.mode === 'sleep') rest(); if (!calm() && !s.game) jump(); },
    get walking() { return s.walking; },
    setWalking(on) { s.walking = on; save('walking', on); if (!s.game && s.mode !== 'fall') rest(on ? 0.2 : 1, on ? 0.6 : 2); },
    get outfit() { return s.outfit; },
    setOutfit(v) { s.outfit = v; save('outfit', v); },
  };

  s.y = floorY() - 160;
  requestAnimationFrame(loop);
})();
