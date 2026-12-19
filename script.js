/* Birthday Quest - a pixel-art birthday game.
   Everything is drawn from code on a tiny canvas that is scaled up with
   crisp pixels. The names and message come only from the page link. */
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================= the wish (from the link) ================= */
  const clean = (s, n) =>
    (s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const qs = new URLSearchParams(location.search);
  const wish = {
    to: clean(qs.get('to'), 20),
    from: clean(qs.get('from'), 20),
    msg: clean(qs.get('msg'), 240),
    age: parseInt(qs.get('age'), 10),
  };
  if (!(wish.age > 0 && wish.age <= 120)) wish.age = 0;
  const hasWish = wish.to.length > 0;
  const NAME = wish.to.toUpperCase();
  const DEFAULT_MSG =
    'Thank you for being such an awesome friend! I hope this year is full of laughs, ' +
    'good luck and everything you wish for. Eat a LOT of cake today!';

  /* ================= sound (tiny chiptune synth) ================= */
  let ac = null, master = null, noiseBuf = null, soundOn = true;
  function audio() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
      master = ac.createGain();
      master.gain.value = soundOn ? 0.6 : 0;
      master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  const now = () => (audio() ? ac.currentTime : 0);
  function tone(f, t0, d, type, v, slideTo) {
    if (!audio()) return;
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + d);
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(v || 0.07, t0 + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(gn); gn.connect(master);
    o.start(t0); o.stop(t0 + d + 0.05);
  }
  function noise(t0, d, v) {
    if (!audio()) return;
    const s = ac.createBufferSource(), gn = ac.createGain();
    s.buffer = noiseBuf;
    gn.gain.setValueAtTime(v || 0.1, t0);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(gn); gn.connect(master);
    s.start(t0); s.stop(t0 + d);
  }
  const sfx = {
    collect() { const n = now(); tone(660, n, 0.07); tone(990, n + 0.06, 0.1); },
    blip() { tone(520 + Math.random() * 60, now(), 0.04, 'square', 0.03); },
    blow() { const n = now(); noise(n, 0.35, 0.1); tone(220, n, 0.25, 'triangle', 0.05, 90); },
    boom() { const n = now(); noise(n, 0.5, 0.09); tone(120, n, 0.3, 'sine', 0.12, 40); },
    clear() { const n = now(); [523, 659, 784, 1047].forEach((f, i) => tone(f, n + i * 0.1, 0.16)); },
  };
  // The traditional birthday tune (public domain): [frequency Hz, beats]
  const SONG = [
    [392, .75], [392, .25], [440, 1], [392, 1], [523, 1], [494, 2],
    [392, .75], [392, .25], [440, 1], [392, 1], [587, 1], [523, 2],
    [392, .75], [392, .25], [784, 1], [659, 1], [523, 1], [494, 1], [440, 1],
    [698, .75], [698, .25], [659, 1], [523, 1], [587, 1], [523, 2],
  ];
  function playSong() {
    if (!audio()) return;
    let t0 = ac.currentTime + 0.15;
    const beat = 0.42;
    for (const [f, b] of SONG) {
      tone(f, t0, b * beat * 0.92, 'square', 0.04);
      tone(f / 2, t0, b * beat * 0.92, 'triangle', 0.05);
      t0 += b * beat;
    }
  }

  /* ================= pixel sprites ================= */
  const PAL = {
    k: '#1a1c2c', w: '#f4f4f4', r: '#e43b44', d: '#a22633', o: '#f77622', y: '#feae34',
    Y: '#fee761', g: '#63c74d', G: '#3e8948', b: '#0099db', B: '#124e89', c: '#2ce8f5',
    p: '#b55088', P: '#ff8fb1', v: '#68386c', n: '#733e39', l: '#c0cbdc', s: '#8b9bb4',
    a: '#e43b44', A: '#a22633',
  };
  // Turns rows of letters into a small canvas, with an automatic dark outline.
  function sprite(rows, map, outline) {
    const h = rows.length, w = rows[0].length, pal = Object.assign({}, PAL, map || {});
    const c = document.createElement('canvas');
    c.width = w + 2; c.height = h + 2;
    const x = c.getContext('2d');
    const solid = (i, j) => i >= 0 && j >= 0 && i < h && j < w && rows[i][j] !== '.';
    for (let i = -1; i <= h; i++) {
      for (let j = -1; j <= w; j++) {
        if (solid(i, j)) {
          x.fillStyle = pal[rows[i][j]]; x.fillRect(j + 1, i + 1, 1, 1);
        } else if (outline !== false && (solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1))) {
          x.fillStyle = PAL.k; x.fillRect(j + 1, i + 1, 1, 1);
        }
      }
    }
    return c;
  }
  const GIFT = [
    '...yy..yy...', '..y..yy..y..', '...yyyyyy...',
    'aaaaayyaaaaa', 'aaaaayyaaaaa',
    '.AAAAyyAAAA.', '.AAAAyyAAAA.', '.AAAAyyAAAA.', '.AAAAyyAAAA.', '.AAAAyyAAAA.', '.AAAAyyAAAA.',
  ];
  const COLORS2 = [
    ['#e43b44', '#a22633'], ['#0099db', '#124e89'], ['#63c74d', '#3e8948'],
    ['#b55088', '#68386c'], ['#f77622', '#a23e1a'], ['#2ce8f5', '#0099db'],
  ];
  const gifts = COLORS2.map(([a, A]) => sprite(GIFT, { a, A }));
  const BALLOON = [
    '..aaaaa..', '.aaaaaaa.', 'aawaaaaaa', 'aawaaaaaa', 'aaaaaaaaa', 'aaaaaaaaa',
    '.aaaaaaa.', '.aaaaaaa.', '..aaaaa..', '...aaa...', '....A....',
  ];
  const balloonSprites = COLORS2.map(([a, A]) => sprite(BALLOON, { a, A }));
  const heartSpr = sprite(['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...']);
  const starSpr = sprite(['...y...', '...Y...', 'yyYYYyy', '.yYYYy.', '..yYy..', '.yY.Yy.', '.y...y.']);
  const CLOUD = [
    '......wwww..........', '....wwwwwwww..www...', '..wwwwwwwwwwwwwwww..',
    '.wwwwwwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwwwwwww', '.llllllllllllllllll.',
  ];
  const cloudSpr = sprite(CLOUD, {}, false);
  const BUDDY = [
    '.......o.......', '......rrr......', '.....rwrwr.....', '....rrrrrrr....',
    '...YYYYYYYYY...', '..YYYYYYYYYYY..', '.YYYkYYYYYkYYY.', '.YYYkYYYYYkYYY.',
    '.YPPYYYYYYYPPY.', '.YYYYkYYYkYYYY.', '.YYYYYkkkYYYYY.', '..YYYYYYYYYYY..',
    '...YYYYYYYYY...', '....YYYYYYY....',
  ];
  const buddyA = sprite(BUDDY.concat(['...oo.....oo...']));
  const buddyB = sprite(BUDDY.concat(['..oo.......oo..']));
  const flameA = sprite(['.o.', 'oYo', 'oYo', '.y.'], {}, false);
  const flameB = sprite(['.o.', '.Yo', 'oYo', '.y.'], {}, false);

  /* ================= scene ================= */
  const cv = $('#scene'), g = cv.getContext('2d');
  let W = 0, H = 0, scale = 4, groundY = 0;
  let stars = [], clouds = [], flowers = [], balloons = [];
  let t = 0, skyT = 0, skyTarget = 0;
  let state = 'builder';

  const DAY = ['#5fcde4', '#74d4e8', '#8adbec', '#a3e3f0', '#bbeaf4'];
  const NIGHT = ['#0f1226', '#171a38', '#20244a', '#2c3160', '#3a4272'];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => {
    const A = hex(a), B = hex(b);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')';
  };
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.floor(x), Math.floor(y), w, h); };
  const spr = (s, x, y) => g.drawImage(s, Math.floor(x), Math.floor(y));
  function disc(cx, cy, r, c) {
    g.fillStyle = c;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
      g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }

  const game = { x: 0, tx: null, score: 0, goal: 10, items: [], spawn: 0, keys: {}, done: false, walk: 0, hop: 0 };

  function fit() {
    scale = innerWidth < 640 ? 3 : 4;
    W = Math.ceil(innerWidth / scale);
    H = Math.ceil(innerHeight / scale);
    cv.width = W; cv.height = H;
    cv.style.width = W * scale + 'px';
    cv.style.height = H * scale + 'px';
    g.imageSmoothingEnabled = false;
    groundY = H - 16;
    stars = Array.from({ length: Math.floor((W * H) / 260) }, () => ({
      x: (rand(0, W)) | 0, y: (rand(0, groundY * 0.7)) | 0, ph: rand(0, 6.28),
    }));
    clouds = Array.from({ length: Math.max(3, Math.floor(W / 60)) }, () => ({
      x: rand(-20, W), y: (rand(6, groundY * 0.45)) | 0, sp: rand(2, 6),
    }));
    flowers = Array.from({ length: Math.floor(W / 9) }, () => ({
      x: (rand(0, W)) | 0, c: pick(['#e43b44', '#feae34', '#f4f4f4', '#ff8fb1']),
    }));
    balloons = Array.from({ length: clamp(Math.floor(W / 30), 5, 12) }, () => ({
      x: rand(0, W), y: rand(0, H + 30), vy: rand(7, 14), ph: rand(0, 6.28), i: (Math.random() * COLORS2.length) | 0,
    }));
    game.x = clamp(game.x || W / 2, 10, W - 10);
  }

  function drawSky() {
    const n = DAY.length, bandH = Math.ceil(groundY / n);
    for (let i = 0; i < n; i++) {
      const y = i * bandH, c = mix(DAY[i], NIGHT[i], skyT);
      g.fillStyle = c;
      g.fillRect(0, y, W, bandH + 1);
      if (i > 0) { // checkerboard dither where one band meets the next
        for (let x = 0; x < W; x += 2) { g.fillRect(x, y - 1, 1, 1); g.fillRect(x + 1, y - 2, 1, 1); }
      }
    }
    g.fillStyle = mix(DAY[n - 1], NIGHT[n - 1], skyT);
    g.fillRect(0, groundY, W, H - groundY);
    // sun fades into moon
    const sx = (W * 0.82) | 0, sy = 22;
    g.globalAlpha = 1 - skyT;
    disc(sx, sy, 9, '#feae34'); disc(sx, sy, 7, '#fee761');
    g.globalAlpha = skyT;
    disc(sx, sy, 8, '#c0cbdc'); px(sx - 3, sy - 3, 2, 2, '#8b9bb4'); px(sx + 2, sy + 1, 3, 2, '#8b9bb4');
    g.globalAlpha = 1;
  }
  function drawStars() {
    if (skyT < 0.15) return;
    g.globalAlpha = skyT;
    for (const s of stars) {
      const tw = Math.sin(t * 2 + s.ph) > 0.2;
      px(s.x, s.y, 1, 1, '#ffffff');
      if (tw) { px(s.x - 1, s.y, 3, 1, '#fee761'); px(s.x, s.y - 1, 1, 3, '#fee761'); }
    }
    g.globalAlpha = 1;
  }
  function drawClouds() {
    g.globalAlpha = 1 - 0.75 * skyT;
    for (const c of clouds) spr(cloudSpr, c.x, c.y);
    g.globalAlpha = 1;
  }
  function drawHills() {
    const layers = [[0.05, 0.9, 10, '#4aa05a', '#1f3b3a', 18], [0.09, 2.2, 6, '#63c74d', '#2a5a3f', 8]];
    for (const [fq, ph, amp, dc, nc, up] of layers) {
      g.fillStyle = mix(dc, nc, skyT);
      for (let x = 0; x < W; x++) {
        const y = Math.floor(groundY - up + Math.sin(x * fq + ph) * amp * 0.5 + Math.sin(x * fq * 2.3 + ph) * amp * 0.25);
        g.fillRect(x, y, 1, groundY - y + 1);
      }
    }
  }
  function drawGround() {
    px(0, groundY, W, 3, mix('#63c74d', '#2e6b3c', skyT));
    px(0, groundY + 3, W, 2, mix('#3e8948', '#1f4d2b', skyT));
    px(0, groundY + 5, W, H - groundY - 5, mix('#733e39', '#3a2224', skyT));
    g.fillStyle = mix('#5a2f2b', '#2a1819', skyT);
    for (let y = groundY + 7; y < H; y += 4) for (let x = ((y / 4) % 2) * 3; x < W; x += 6) g.fillRect(x, y, 2, 1);
    for (const f of flowers) { px(f.x, groundY - 2, 1, 2, '#3e8948'); px(f.x, groundY - 3, 1, 1, f.c); }
  }
  function drawBalloons() {
    for (const b of balloons) {
      const x = b.x + Math.sin(t * 1.2 + b.ph) * 3;
      g.fillStyle = 'rgba(244,244,244,.55)';
      g.fillRect(Math.floor(x) + 5, Math.floor(b.y) + 13, 1, 12);
      spr(balloonSprites[b.i], x, b.y);
    }
  }

  /* ---- particles ---- */
  const fx = [];
  function spawn(x, y, vx, vy, life, c, s, grav) {
    fx.push({ x, y, vx, vy, life, max: life, c, s: s || 1, grav: grav || 0 });
  }
  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.life -= dt;
      if (p.life <= 0) { fx.splice(i, 1); continue; }
      p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  function drawFx() {
    for (const p of fx) {
      if (p.life / p.max < 0.3 && ((p.life * 20) | 0) % 2) continue; // blink out
      px(p.x, p.y, p.s, p.s, p.c);
    }
  }
  const SPARK = ['#fee761', '#ffffff', '#ff8fb1', '#2ce8f5'];
  function sparkle(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.283), sp = rand(15, 45);
      spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.4, 0.8), pick(SPARK), 1, 60);
    }
  }

  /* ---- fireworks + confetti ---- */
  const FW = ['#e43b44', '#feae34', '#fee761', '#63c74d', '#2ce8f5', '#ff8fb1', '#b55088'];
  const rockets = [];
  let fwOn = false, fwTimer = 0, conf = 0;
  function launchRocket() {
    rockets.push({ x: rand(W * 0.12, W * 0.88), y: groundY - 4, vy: -rand(110, 150), ty: rand(H * 0.1, H * 0.4), c: pick(FW) });
  }
  function burst(x, y, c) {
    const n = reduce ? 18 : 40, cols = [c, '#f4f4f4', pick(FW)];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rand(-0.1, 0.1), sp = rand(20, 50);
      spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.9, 1.5), pick(cols), Math.random() < 0.3 ? 2 : 1, 38);
    }
    sfx.boom();
  }
  function updateRockets(dt) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.y += r.vy * dt;
      spawn(r.x, r.y, rand(-3, 3), rand(5, 15), 0.3, '#feae34', 1, 0);
      px(r.x, r.y, 1, 2, '#ffffff');
      if (r.y <= r.ty) { burst(r.x, r.y, r.c); rockets.splice(i, 1); }
    }
  }
  const CONF = ['#e43b44', '#feae34', '#fee761', '#63c74d', '#0099db', '#2ce8f5', '#ff8fb1', '#f4f4f4'];

  /* ---- title / builder scene ---- */
  const drawBuddy = (x, lift, alt) => spr(alt ? buddyB : buddyA, x - 8, groundY - 15 - lift);
  function drawIdle() {
    const cx = (W / 2) | 0;
    spr(gifts[1], cx - 34, groundY - 11); spr(gifts[2], cx + 24, groundY - 11);
    spr(gifts[3], cx - 48, groundY - 11); spr(gifts[4], cx + 38, groundY - 11);
    drawBuddy(cx, Math.abs(Math.sin(t * 3)) * 2, false);
  }

  /* ---- level 1: catch the gifts ---- */
  function renderHud() {
    const bar = $('#bar');
    if (bar.children.length !== game.goal) {
      bar.textContent = '';
      for (let i = 0; i < game.goal; i++) bar.appendChild(document.createElement('i'));
    }
    Array.from(bar.children).forEach((el, i) => el.classList.toggle('on', i < game.score));
    $('#score').textContent = game.score + '/' + game.goal;
  }
  function resetGame() {
    game.score = 0; game.items = []; game.spawn = 0.4; game.done = false;
    game.tx = null; game.x = W / 2; game.hop = 0; game.walk = 0;
    $('#clear').hidden = true;
    renderHud();
  }
  function caught(it) {
    game.score++; game.hop = 0.14;
    sparkle(it.x, groundY - 16, 8);
    sfx.collect();
    renderHud();
    if (game.score >= game.goal) {
      game.done = true;
      $('#clear').hidden = false;
      sfx.clear();
      setTimeout(enterCake, 1500);
    }
  }
  function updateCatch(dt) {
    if (game.done) return;
    const move = (game.keys.right ? 1 : 0) - (game.keys.left ? 1 : 0);
    let walking = false;
    if (move) {
      game.x += move * 110 * dt; game.tx = null; walking = true;
    } else if (game.tx != null) {
      const d = game.tx - game.x;
      if (Math.abs(d) > 1) { game.x += Math.sign(d) * Math.min(Math.abs(d), 200 * dt); walking = true; }
    }
    game.x = clamp(game.x, 10, W - 10);
    if (walking) game.walk += dt * 10;
    game.hop = Math.max(0, game.hop - dt);
    game.spawn -= dt;
    if (game.spawn <= 0) {
      game.spawn = rand(0.55, 0.9) * (reduce ? 1.3 : 1);
      game.items.push({
        kind: pick(['gift', 'gift', 'gift', 'heart', 'star']),
        x: rand(10, W - 10), y: -14, vy: rand(32, 52) * (reduce ? 0.7 : 1), c: (Math.random() * gifts.length) | 0,
      });
    }
    const top = groundY - 15;
    for (let i = game.items.length - 1; i >= 0; i--) {
      const it = game.items[i];
      it.y += it.vy * dt;
      const bottom = it.y + 12;
      if (bottom >= top + 2 && Math.abs(it.x - game.x) < 13) { caught(it); game.items.splice(i, 1); continue; }
      if (bottom >= groundY) { sparkle(it.x, groundY - 2, 3); game.items.splice(i, 1); }
    }
  }
  function drawCatch() {
    for (const it of game.items) {
      const s = it.kind === 'gift' ? gifts[it.c] : it.kind === 'heart' ? heartSpr : starSpr;
      spr(s, it.x - s.width / 2, it.y);
    }
    drawBuddy(game.x, game.hop > 0 ? 3 : 0, Math.floor(game.walk) % 2 === 1);
  }

  /* ---- level 2: the cake ---- */
  const cake = { out: [false, false, false], fin: false };
  const cakeTop = () => groundY - 52;
  const candleXs = () => { const cx = (W / 2) | 0; return [cx - 8, cx, cx + 8]; };
  function blowCandle(i) {
    if (cake.out[i]) return;
    cake.out[i] = true;
    const x = candleXs()[i], y = cakeTop() - 10;
    sfx.blow();
    for (let k = 0; k < 8; k++) spawn(x + rand(-1, 1), y, rand(-4, 4), rand(-18, -8), rand(0.8, 1.4), '#8b9bb4', 2, -2);
    if (cake.out.every(Boolean)) allOut();
  }
  function allOut() {
    cake.fin = true; fwOn = true; fwTimer = 0.2;
    $('#blow').hidden = true;
    $('#wish-prompt').textContent = 'YOUR WISH WILL COME TRUE!';
    sfx.clear();
    setTimeout(enterFinale, 2400);
  }
  function drawCake() {
    const cx = (W / 2) | 0, y0 = cakeTop(), ink = '#1a1c2c';
    // table
    px(cx - 31, y0 + 33, 62, 4, ink); px(cx - 30, y0 + 34, 60, 2, '#a2663a'); px(cx - 30, y0 + 36, 60, 1, '#733e39');
    px(cx - 28, y0 + 37, 4, groundY - y0 - 37, '#733e39'); px(cx + 24, y0 + 37, 4, groundY - y0 - 37, '#733e39');
    // plate
    px(cx - 25, y0 + 28, 50, 5, ink); px(cx - 24, y0 + 29, 48, 3, '#c0cbdc'); px(cx - 24, y0 + 31, 48, 1, '#8b9bb4');
    // bottom tier
    px(cx - 18, y0 + 11, 36, 18, ink); px(cx - 17, y0 + 12, 34, 16, '#ff8fb1'); px(cx - 17, y0 + 26, 34, 2, '#b55088');
    px(cx - 17, y0 + 12, 34, 2, '#f4f4f4');
    for (let x = cx - 16; x < cx + 15; x += 5) px(x, y0 + 14, 2, 3, '#f4f4f4');
    const sp = ['#e43b44', '#0099db', '#feae34', '#63c74d', '#ffffff'];
    for (let i = 0; i < 14; i++) px(cx - 15 + ((i * 7) % 29), y0 + 18 + ((i * 5) % 7), 2, 1, sp[i % sp.length]);
    // top tier
    px(cx - 12, y0 - 1, 24, 14, ink); px(cx - 11, y0, 22, 12, '#fee761'); px(cx - 11, y0 + 10, 22, 2, '#feae34');
    px(cx - 11, y0, 22, 2, '#f4f4f4');
    for (let x = cx - 10; x < cx + 9; x += 6) px(x, y0 + 2, 2, 3, '#f4f4f4');
    // candles
    candleXs().forEach((x, i) => {
      px(x - 2, y0 - 8, 5, 8, ink); px(x - 1, y0 - 7, 3, 7, '#f4f4f4');
      px(x - 1, y0 - 6, 3, 1, '#e43b44'); px(x - 1, y0 - 4, 3, 1, '#e43b44'); px(x - 1, y0 - 2, 3, 1, '#e43b44');
      if (!cake.out[i]) {
        // warm light, added on top of the sky (so it glows instead of turning muddy)
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.10 + 0.05 * skyT; disc(x, y0 - 10, 7, '#ff9d3c');
        g.globalAlpha = 0.07; disc(x, y0 - 10, 12, '#ff9d3c');
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        spr(Math.floor(t * 8 + i) % 2 ? flameA : flameB, x - 2, y0 - 13);
      }
    });
  }

  /* ---- finale ---- */
  function drawFinale() {
    const cx = (W / 2) | 0;
    for (let i = 0; i < game.goal; i++) {
      const side = i % 2 ? 1 : -1, k = (i / 2) | 0;
      spr(gifts[i % gifts.length], cx + side * (24 + k * 13) - 6, groundY - 11);
    }
    drawBuddy(cx, Math.abs(Math.sin(t * 6)) * 4, Math.sin(t * 6) > 0);
  }

  /* ---- frame loop ---- */
  function update(dt) {
    skyT += (skyTarget - skyT) * Math.min(1, dt * 1.6);
    for (const c of clouds) { c.x += c.sp * dt; if (c.x > W + 4) c.x = -24; }
    for (const b of balloons) { b.y -= b.vy * dt; if (b.y < -30) { b.y = H + 10; b.x = rand(0, W); } }
    if (state === 'catch') updateCatch(dt);
    if (fwOn) {
      fwTimer -= dt;
      if (fwTimer <= 0) { launchRocket(); fwTimer = rand(0.5, 1) * (reduce ? 2 : 1); }
    }
    updateRockets(dt);
    if (state === 'finale' || cake.fin) {
      conf += dt * (reduce ? 4 : 14);
      while (conf >= 1) { conf -= 1; spawn(rand(0, W), -2, rand(-4, 4), rand(14, 28), rand(5, 8), pick(CONF), 2, 0); }
    }
    updateFx(dt);
  }
  function render() {
    drawSky(); drawStars(); drawClouds(); drawHills(); drawGround(); drawBalloons();
    if (state === 'builder' || state === 'title') drawIdle();
    else if (state === 'catch') drawCatch();
    else if (state === 'cake') drawCake();
    else if (state === 'finale') drawFinale();
    drawFx();
  }
  let last = 0;
  function frame(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts; t += dt;
    update(dt); render();
    requestAnimationFrame(frame);
  }

  /* ================= screens and text ================= */
  function setState(s) {
    state = s;
    document.body.dataset.state = s;
    $$('.screen').forEach((el) => el.classList.toggle('on', el.dataset.screen === s));
    const on = $('.screen.on');
    if (on) on.scrollTop = 0;
  }
  // big colourful letters; lines = [[text, className], ...]
  function rainbow(el, lines) {
    el.textContent = '';
    let i = 0;
    lines.forEach(([txt, cls]) => {
      const line = document.createElement('span');
      line.className = 'line' + (cls ? ' ' + cls : '');
      for (const ch of txt) {
        if (ch === ' ') { line.appendChild(document.createTextNode('\u00a0')); continue; }
        const s = document.createElement('span');
        s.className = 'l'; s.style.setProperty('--i', i++); s.textContent = ch;
        line.appendChild(s);
      }
      el.appendChild(line);
    });
  }
  let typing = null, typeText = '', typeDone = null;
  function finishTyping() {
    if (!typing) return;
    clearInterval(typing); typing = null;
    $('#msg').textContent = typeText;
    if (typeDone) typeDone();
  }
  function typeMessage(text, done) {
    clearInterval(typing); typing = null;
    typeText = text; typeDone = done;
    const el = $('#msg');
    el.textContent = '';
    if (reduce) { el.textContent = text; done(); return; }
    let i = 0;
    typing = setInterval(() => {
      i++;
      el.textContent = text.slice(0, i);
      if (i % 3 === 0) sfx.blip();
      if (i >= text.length) { clearInterval(typing); typing = null; done(); }
    }, 32);
  }

  function enterTitle() {
    fwOn = false; skyTarget = 0;
    $('#for-line').textContent = 'A WISH FOR ' + NAME + (wish.from ? ' FROM ' + wish.from.toUpperCase() : '');
    setState('title');
  }
  function startGame() {
    audio(); sfx.collect();
    resetGame();
    skyTarget = 0;
    setState('catch');
  }
  function enterCake() {
    if (state !== 'catch') return;
    cake.out = [false, false, false]; cake.fin = false;
    $('#blow').hidden = false;
    $('#wish-prompt').textContent = 'MAKE A WISH, ' + NAME + '! TAP EACH CANDLE TO BLOW IT OUT.';
    skyTarget = 1;
    setState('cake');
  }
  function enterFinale() {
    if (state !== 'cake') return;
    skyTarget = 1; fwOn = true;
    setState('finale');
    const head = $('#headline');
    rainbow(head, [['HAPPY'], ['BIRTHDAY'], [NAME + '!', 'name']]);
    const nameLine = head.querySelector('.name');
    if (nameLine) nameLine.style.setProperty('--n', Math.max(4, NAME.length + 1));
    $('#lvl').textContent = wish.age ? 'LEVEL ' + wish.age + ' UNLOCKED!' : 'NEW LEVEL UNLOCKED!';
    $('#sig').textContent = '';
    $('#dialog').classList.remove('done');
    $('#copy-note').textContent = '';
    sfx.clear(); playSong();
    typeMessage(wish.msg || DEFAULT_MSG, () => {
      $('#sig').textContent = wish.from ? '- ' + wish.from : '';
      $('#dialog').classList.add('done');
    });
  }
  function replay() {
    clearInterval(typing); typing = null;
    fx.length = 0; rockets.length = 0; fwOn = false;
    cake.out = [false, false, false]; cake.fin = false;
    enterTitle();
  }

  /* ================= link building and copying ================= */
  function buildLink() {
    const p = new URLSearchParams();
    const to = clean($('#f-to').value, 20), from = clean($('#f-from').value, 20);
    const age = parseInt($('#f-age').value, 10), msg = clean($('#f-msg').value, 240);
    if (to) p.set('to', to);
    if (from) p.set('from', from);
    if (age > 0 && age <= 120) p.set('age', age);
    if (msg) p.set('msg', msg);
    return location.origin + location.pathname + '?' + p.toString();
  }
  async function copyText(txt) {
    try { await navigator.clipboard.writeText(txt); return true; }
    catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch (e2) { return false; }
    }
  }

  /* ================= wiring ================= */
  function pointerX(e) { return e.clientX / scale; }
  function onPointer(e) {
    if (state === 'catch') {
      if (e.target.closest && e.target.closest('.btn, .box')) return;
      game.tx = clamp(pointerX(e), 10, W - 10);
    } else if (state === 'cake' && e.type === 'pointerdown') {
      if (e.target.closest && e.target.closest('.btn, .box')) return;
      const x = pointerX(e), y = e.clientY / scale, y0 = cakeTop();
      if (y < y0 - 26 || y > y0 + 8) return;
      let best = -1, bd = 11;
      candleXs().forEach((cxn, i) => { const d = Math.abs(x - cxn); if (!cake.out[i] && d < bd) { bd = d; best = i; } });
      if (best >= 0) blowCandle(best);
    }
  }
  addEventListener('pointerdown', onPointer);
  addEventListener('pointermove', onPointer);
  addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') game.keys.left = true;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') game.keys.right = true;
    else return;
    if (state === 'catch') e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') game.keys.left = false;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') game.keys.right = false;
  });
  addEventListener('resize', fit);

  $('#start').addEventListener('click', startGame);
  $('#skip').addEventListener('click', () => { game.done = true; audio(); setTimeout(enterCake, 0); });
  $('#blow').addEventListener('click', () => {
    audio();
    [0, 1, 2].forEach((i) => setTimeout(() => blowCandle(i), i * 260));
  });
  $('#dialog').addEventListener('click', finishTyping);
  $('#replay').addEventListener('click', replay);
  $('#again').addEventListener('click', () => { location.href = location.pathname; });
  $('#copy').addEventListener('click', async () => {
    const ok = await copyText(location.href);
    $('#copy-note').textContent = ok ? 'LINK COPIED! SEND IT TO A FRIEND.' : 'COPY THE LINK FROM YOUR ADDRESS BAR.';
  });
  $('#sound').addEventListener('click', () => {
    soundOn = !soundOn;
    if (master) master.gain.value = soundOn ? 0.6 : 0;
    const b = $('#sound');
    b.textContent = 'SOUND: ' + (soundOn ? 'ON' : 'OFF');
    b.setAttribute('aria-pressed', String(soundOn));
  });

  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!clean($('#f-to').value, 20)) {
      $('#b-note').textContent = 'TYPE YOUR FRIEND\'S NAME FIRST!';
      $('#f-to').focus();
      return;
    }
    location.href = buildLink();
  });
  $('#b-copy').addEventListener('click', async () => {
    if (!clean($('#f-to').value, 20)) {
      $('#b-note').textContent = 'TYPE YOUR FRIEND\'S NAME FIRST!';
      $('#f-to').focus();
      return;
    }
    const ok = await copyText(buildLink());
    $('#b-note').textContent = ok ? 'LINK COPIED! SEND IT TO YOUR FRIEND.' : 'COULD NOT COPY. USE PLAY IT, THEN COPY THE ADDRESS.';
  });

  /* ================= go ================= */
  $$('[data-rainbow]').forEach((el) => rainbow(el, el.dataset.rainbow.split('|').map((s) => [s])));
  fit();
  resetGame();
  if (hasWish) enterTitle(); else setState('builder');
  requestAnimationFrame(frame);
})();
