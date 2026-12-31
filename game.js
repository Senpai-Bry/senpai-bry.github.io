// ================================================
// ROOFTOP SAMURAI
// A small endless runner. Jump the gaps, slash the drones.
// Everything is drawn on a <canvas>, which is like a blank sheet
// that JavaScript repaints about 60 times a second.
// ================================================
{
  // ----- 1. SETTINGS: change these numbers to change how the game feels -----
  const GRAVITY = 1750;       // how hard you get pulled down
  const JUMP = 640;           // how strong a jump is
  const SPEED_UP = 5;         // how much faster you get each second
  const SLASH_TIME = 0.24;    // how long a slash lasts, in seconds
  const DRONE_POINTS = 50;    // points for slashing a drone
  const ORB_POINTS = 10;      // points for grabbing a pink orb

  const el = id => document.getElementById(id);
  const canvas = el('game');
  const ctx = canvas.getContext('2d');
  const H = 360;              // the game world is always 360 tall
  let W = 800;                // and gets narrower on phones

  // ----- 2. THE GAME'S MEMORY -----
  let state = 'ready';        // ready, playing, paused or over
  let hero, roofs, things, bits, speed, meters, bonus, time;
  let best = 0;
  try { best = Number(localStorage.getItem('bry-game-best')) || 0; } catch {}

  const rand = (a, b) => a + Math.random() * (b - a);
  const score = () => Math.floor(meters) + bonus;
  const rain = Array.from({ length: 46 }, () => ({ x: rand(0, 900), y: rand(0, H), s: rand(0.6, 1.2) }));

  function reset() {
    speed = W < 600 ? 235 : 290;
    hero = { x: W * 0.2, y: 250, vy: 0, jumps: 0, slash: 0, wait: 0, onRoof: true };
    roofs = [{ x: -20, w: W + 260, y: 250 }];
    things = [];              // vents, drones and orbs
    bits = [];                // sparks that fly off when something breaks
    meters = 0; bonus = 0; time = 0;
    while (lastEdge() < W * 2) addRoof();
  }

  const lastEdge = () => { const r = roofs[roofs.length - 1]; return r.x + r.w; };

  // ----- 3. BUILD THE CITY AS YOU RUN -----
  // Gaps and roofs are sized by speed, so they stay fair as the game gets faster.
  function addRoof() {
    const last = roofs[roofs.length - 1];
    const gap = speed * rand(0.28, 0.5);
    const roof = { x: lastEdge() + gap, w: speed * rand(1.9, 3.1), y: Math.max(190, Math.min(290, last.y + rand(-48, 48))) };
    roofs.push(roof);

    // An arc of orbs shows the path over the gap
    if (Math.random() < 0.6) {
      for (let i = 0; i < 3; i++) {
        things.push({ kind: 'orb', x: roof.x - gap + gap * (i + 0.5) / 3, y: Math.min(last.y, roof.y) - 84 - (i === 1 ? 16 : 0), r: 8 });
      }
    }
    // Vents to jump and drones to slash, with room to react in between
    let x = roof.x + speed * 0.75;
    while (x < roof.x + roof.w - speed * 0.5) {
      const kind = Math.random();
      if (kind < 0.42) things.push({ kind: 'vent', x, y: roof.y - 28, w: 30, h: 28 });
      else if (kind < 0.86) things.push({ kind: 'drone', x, y: roof.y - 46, w: 38, h: 24 });
      x += speed * rand(0.9, 1.3);
    }
  }

  // ----- 4. CONTROLS -----
  function jump() {
    if (state !== 'playing' || hero.jumps >= 2) return;   // two jumps before landing
    hero.vy = hero.jumps ? -JUMP * 0.86 : -JUMP;
    hero.jumps++; hero.onRoof = false;
  }
  function slash() {
    if (state !== 'playing' || hero.wait > 0) return;
    hero.slash = SLASH_TIME; hero.wait = 0.36;
  }
  function start() {
    reset(); state = 'playing';
    el('game-menu').hidden = true;
    canvas.focus({ preventScroll: true });
  }
  function pause() {
    if (state !== 'playing') return;
    state = 'paused';
    menu('Paused', 'Your run is waiting for you.', 'Keep Running');
  }
  function resume() { state = 'playing'; el('game-menu').hidden = true; canvas.focus({ preventScroll: true }); }

  function gameOver() {
    if (state === 'over') return;   // only end the run once
    state = 'over';
    const isBest = score() > best;
    if (isBest) { best = score(); try { localStorage.setItem('bry-game-best', best); } catch {} }
    menu(isBest ? 'New Best!' : 'Wiped Out', `You scored ${score()}. Your best is ${best}.`, 'Run It Back');
    el('game-copy').hidden = false;
    // After half a second, Space or Enter starts a new run
    setTimeout(() => { if (state === 'over') el('game-start').focus({ preventScroll: true }); }, 500);
  }
  function menu(title, text, button) {
    el('game-title').textContent = title;
    el('game-text').textContent = text;
    el('game-start').textContent = button;
    el('game-copy').hidden = true;
    el('game-menu').hidden = false;
  }

  el('game-start').onclick = () => state === 'paused' ? resume() : start();
  el('game-copy').onclick = async () => {
    const line = `I scored ${score()} in Rooftop Samurai! Beat me: https://senpai-bry.github.io/#play`;
    try { await navigator.clipboard.writeText(line); el('game-copy').textContent = 'Copied!'; }
    catch { el('game-text').textContent = line; }
    setTimeout(() => { el('game-copy').textContent = 'Copy My Score'; }, 1800);
  };

  // Keyboard. Keys only count while you're playing, so the page still scrolls normally.
  addEventListener('keydown', e => {
    if (state !== 'playing' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'w'].includes(k)) { e.preventDefault(); if (!e.repeat) jump(); }
    else if (['f', 'j', 'x', 'arrowright', 'd'].includes(k)) { e.preventDefault(); if (!e.repeat) slash(); }
    else if (['escape', 'p'].includes(k)) pause();
  });
  // Mouse: click anywhere to slash. Touch: left half slashes, right half jumps, like the buttons.
  canvas.addEventListener('pointerdown', e => {
    if (state !== 'playing') return;
    e.preventDefault();
    const box = canvas.getBoundingClientRect();
    if (e.pointerType === 'mouse' || e.clientX - box.left < box.width / 2) slash(); else jump();
  });
  // Controller: A (or Cross) jumps, X (or Square) slashes, Start pauses.
  // Controllers don't send events, so we check the buttons on every frame.
  let held = [];
  function readPad() {
    let pad = null;
    try { pad = [...navigator.getGamepads()].find(Boolean); } catch {}
    if (!pad) return;
    const now = pad.buttons.map(b => b.pressed), fresh = i => now[i] && !held[i];
    if (state === 'playing') {
      if (fresh(0)) jump();
      if (fresh(2) || fresh(5) || fresh(7)) slash();
      if (fresh(9)) pause();
    } else if (canvasOnScreen && (fresh(0) || fresh(9))) el('game-start').click();
    held = now;
  }
  let canvasOnScreen = false;

  const press = (id, act) => el(id).addEventListener('pointerdown', e => { e.preventDefault(); act(); });
  press('game-jump', jump); press('game-slash', slash);

  // Pause by itself when you scroll away or switch tabs
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new IntersectionObserver(list => { canvasOnScreen = list[0].isIntersecting; if (!canvasOnScreen) pause(); }, { threshold: 0.2 }).observe(canvas);

  // ----- 5. MOVE EVERYTHING (dt is the time since the last step, in seconds) -----
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  function spark(x, y, color, n) {
    for (let i = 0; i < n; i++) bits.push({ x, y, vx: rand(-60, 260), vy: rand(-260, 120), life: rand(0.25, 0.6), color });
  }

  function step(dt) {
    time += dt;
    speed = Math.min(speed + SPEED_UP * dt, W < 600 ? 390 : 580);
    const move = speed * dt;
    meters += move / 40;
    for (const r of roofs) r.x -= move;
    for (const t of things) t.x -= move + (t.kind === 'drone' ? 26 * dt : 0);
    while (roofs[0].x + roofs[0].w < -60) roofs.shift();
    while (lastEdge() < W * 2) addRoof();

    // Falling and landing
    const feetBefore = hero.y;
    hero.vy += GRAVITY * dt; hero.y += hero.vy * dt; hero.onRoof = false;
    for (const r of roofs) {
      const over = hero.x + 12 > r.x && hero.x - 12 < r.x + r.w;
      if (over && hero.vy >= 0 && feetBefore <= r.y + 6 && hero.y >= r.y) {
        hero.y = r.y; hero.vy = 0; hero.jumps = 0; hero.onRoof = true;
      }
    }
    // Walking off an edge uses up the first jump
    if (!hero.onRoof && hero.jumps === 0) hero.jumps = 1;

    hero.slash = Math.max(0, hero.slash - dt); hero.wait = Math.max(0, hero.wait - dt);
    const body = { x: hero.x - 11, y: hero.y - 46, w: 22, h: 44 };       // a bit smaller than the drawing, to be kind
    const blade = { x: hero.x - 6, y: hero.y - 78, w: 86, h: 82 };

    things = things.filter(t => {
      if (t.x < -60) return false;
      if (t.kind === 'orb') {
        if (Math.hypot(t.x - hero.x, t.y - (hero.y - 26)) < 34) { bonus += ORB_POINTS; spark(t.x, t.y, '#ff7ac0', 5); return false; }
        return true;
      }
      if (t.kind === 'drone' && hero.slash > 0 && hit(blade, t)) {
        bonus += DRONE_POINTS; spark(t.x + 18, t.y + 12, '#8ff3ff', 12); spark(t.x + 18, t.y + 12, '#ff7ac0', 8); return false;
      }
      if (hit(body, t)) { spark(hero.x, hero.y - 26, '#fbf5ff', 14); gameOver(); }
      return true;
    });
    if (hero.y > H + 60 && state === 'playing') gameOver();

    bits = bits.filter(b => { b.life -= dt; b.x += b.vx * dt - move * 0.4; b.y += b.vy * dt; b.vy += 700 * dt; return b.life > 0; });
  }

  // ----- 6. DRAW EVERYTHING -----
  const box = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const dot = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const round = (x, y, w, h, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };

  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1d0b45'); sky.addColorStop(0.6, '#6a2bd9'); sky.addColorStop(1, '#d9489b');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.22; dot(W * 0.76, 84, 84, '#ff7ac0'); ctx.globalAlpha = 1;
    dot(W * 0.76, 84, 56, '#ffd3ea'); dot(W * 0.76 + 16, 66, 9, '#f2a9d0'); dot(W * 0.76 - 20, 96, 12, '#f2a9d0');

    // Two rows of far buildings. The back row slides slower, which makes the city look deep.
    const run = meters * 40;
    for (const [slow, base, color] of [[0.12, 150, '#4a1f8f'], [0.3, 205, '#35156e']]) {
      const wide = 64, off = run * slow, first = Math.floor(off / wide);
      for (let i = first; i <= first + W / wide + 1; i++) {
        const tall = (Math.abs(Math.sin(i * 12.9 + base)) * 80) | 0;
        box(Math.floor(i * wide - off), base - tall + 40, wide - 6, H, color);
      }
    }

    // Rooftops with a neon edge and windows
    for (const r of roofs) {
      if (r.x > W) break;
      box(r.x, r.y, r.w, H - r.y, '#170b2e'); box(r.x, r.y, r.w, 4, '#ff7ac0');
      ctx.fillStyle = '#7d4bd0';
      for (let wx = 18; wx < r.w - 14; wx += 34) for (let wy = r.y + 24; wy < H; wy += 30) {
        if (r.x + wx > -10 && r.x + wx < W) ctx.fillRect(r.x + wx, wy, 9, 12);
      }
    }

    for (const t of things) {
      if (t.x > W + 40) continue;
      if (t.kind === 'orb') { const y = t.y + Math.sin(time * 5 + t.x / 40) * 3; dot(t.x, y, 8, '#ff7ac0'); dot(t.x - 2, y - 2, 3, '#fff'); }
      if (t.kind === 'vent') { round(t.x, t.y, t.w, t.h, 3, '#d5c4ee'); box(t.x + 5, t.y + 7, 20, 3, '#5a22bd'); box(t.x + 5, t.y + 13, 20, 3, '#5a22bd'); box(t.x + 5, t.y + 19, 20, 3, '#5a22bd'); }
      if (t.kind === 'drone') {
        const y = t.y + Math.sin(time * 9) * 2;
        round(t.x + 5, y + 6, 28, 16, 7, '#170b2e'); dot(t.x + 12, y + 14, 5, '#ff3d6e'); dot(t.x + 11, y + 13, 1.8, '#fff');
        const spin = 5 + Math.abs(Math.sin(time * 40)) * 8;
        box(t.x + 6 - spin / 2, y + 1, spin + 6, 3, '#fbf5ff'); box(t.x + 28 - spin / 2, y + 1, spin + 6, 3, '#fbf5ff');
      }
    }
    drawHero();
    for (const b of bits) box(b.x, b.y, 4, 4, b.color);

    ctx.strokeStyle = 'rgba(243,232,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (const d of rain) {
      const y = (d.y + time * 520 * d.s) % (H + 30) - 20, x = ((d.x - time * 210 * d.s) % (W + 40) + W + 40) % (W + 40);
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();

    ctx.fillStyle = '#fbf5ff'; ctx.textBaseline = 'top'; ctx.font = '26px "Dela Gothic One", sans-serif';
    ctx.textAlign = 'left'; ctx.fillText(score(), 16, 12);
    ctx.font = '700 15px "Zen Kaku Gothic New", sans-serif'; ctx.fillText('Best ' + best, 17, 44);
  }

  function drawHero() {
    const { x, y } = hero, swing = hero.onRoof ? Math.sin(time * speed / 17) : 0.7;
    ctx.save(); ctx.translate(x, y);
    // Scarf
    ctx.strokeStyle = '#ff7ac0'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -30);
    ctx.quadraticCurveTo(-20, -34 + Math.sin(time * 14) * 5, -36, -28 + Math.sin(time * 14 + 1.5) * 7); ctx.stroke();
    // Legs
    ctx.strokeStyle = '#170b2e'; ctx.lineWidth = 7; ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(swing * 11, -3); ctx.moveTo(0, -16); ctx.lineTo(-swing * 11, -3); ctx.stroke();
    // Hoodie, hood, face, visor and headphones
    round(-10, -34, 20, 21, 7, '#170b2e');
    dot(1, -42, 13, '#33186a'); dot(4, -41, 9, '#a8663f'); round(0, -46, 15, 7, 2, '#8ff3ff');
    ctx.strokeStyle = '#fbf5ff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, -42, 14, 3.5, 5.9); ctx.stroke();
    round(-7, -46, 8, 12, 4, '#fbf5ff');
    // Katana: held low, or swung in an arc while slashing
    const t = hero.slash > 0 ? 1 - hero.slash / SLASH_TIME : 0;
    if (hero.slash > 0) {
      ctx.strokeStyle = 'rgba(143,243,255,.55)'; ctx.lineWidth = 16; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(4, -28, 58, -1.7, -1.7 + t * 2.4); ctx.stroke();
    }
    ctx.translate(7, -24); ctx.rotate(hero.slash > 0 ? -1.7 + t * 2.4 : 2.6);
    round(-4, -2.5, 12, 5, 2, '#8ff3ff'); box(9, -5, 3, 10, '#ff7ac0');
    ctx.fillStyle = '#fbf5ff'; ctx.beginPath(); ctx.moveTo(12, -2.5); ctx.quadraticCurveTo(38, -4, 56, 3); ctx.quadraticCurveTo(36, 3, 12, 2.5); ctx.fill();
    ctx.restore();
  }

  // ----- 7. FIT THE SCREEN, THEN KEEP REPAINTING -----
  function fit() {
    const b = canvas.getBoundingClientRect();
    if (!b.width) return;
    const sharp = Math.min(devicePixelRatio || 1, 2);
    const newW = Math.round(H * b.width / b.height);
    canvas.width = b.width * sharp; canvas.height = b.height * sharp;
    ctx.setTransform(canvas.height / H, 0, 0, canvas.height / H, 0, 0);
    if (newW !== W || !hero) { W = newW; if (state === 'playing') pause(); if (state === 'ready' || !hero) reset(); }
    draw();
  }
  new ResizeObserver(fit).observe(canvas);
  document.fonts?.ready.then(draw);
  fit();

  let before = 0, extra = 0;
  function loop(now) {
    const passed = Math.min((now - before) / 1000, 0.1); before = now;
    readPad();
    if (state === 'playing') {
      extra += passed;
      // Small fixed steps keep the game the same speed on every screen
      while (extra >= 1 / 120 && state === 'playing') { step(1 / 120); extra -= 1 / 120; }
      draw();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
