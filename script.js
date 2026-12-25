(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const GOLD = '#ffb52e', TEXT = '#f3eef4', DIM = '#8d8297';

/* ---------- menu ---------- */
const nav = $('#nav'), menuBtn = $('#menuBtn');
const setMenu = o => { nav.classList.toggle('open', o); menuBtn.setAttribute('aria-expanded', o); };
menuBtn.onclick = () => setMenu(!nav.classList.contains('open'));
$$('#menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

/* ---------- reveal ---------- */
const ro = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: .12 });
$$('.reveal').forEach(e => ro.observe(e));

/* ---------- videos: play only while on screen, each with a pause button ---------- */
const vo = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => {
  if (isIntersecting && !v.dataset.off) v.play().catch(() => {}); else v.pause();
}), { threshold: .25 });
$$('.vid:not([hidden]) video').forEach(v => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'vid-btn';
  if (calm) v.dataset.off = 1;
  const label = () => { b.textContent = v.dataset.off ? 'Play' : 'Pause'; b.classList.toggle('stay', !!v.dataset.off); b.setAttribute('aria-label', b.textContent + ' video'); };
  b.onclick = () => { if (v.dataset.off) { delete v.dataset.off; v.play().catch(() => {}); } else { v.dataset.off = 1; v.pause(); } label(); };
  label(); v.after(b); vo.observe(v);
});

/* ---------- YouTube player, loaded only on click ---------- */
const dlg = $('#player'), frame = $('#playerFrame');
$$('[data-yt]').forEach(b => b.onclick = () => {
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1`;
  f.title = b.textContent; f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true;
  frame.replaceChildren(f); dlg.showModal();
});
$('#playerClose').onclick = () => dlg.close();
dlg.addEventListener('close', () => frame.replaceChildren());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* ---------- timeline filter ---------- */
const items = $$('#tl li'), tl = $('#tl');
$$('.filters button').forEach(b => b.onclick = () => {
  $$('.filters button').forEach(x => x.setAttribute('aria-pressed', x === b));
  items.forEach(li => li.hidden = b.dataset.f !== 'all' && li.dataset.k !== b.dataset.f);
  onScroll();
});

/* ---------- spring schematic ---------- */
const sma = { L: $('#springL'), R: $('#springR'), wL: $('#wireL'), wR: $('#wireR') };
function coil(x, y0, y1) {
  const n = 9, h = (y1 - y0) / n; let d = `M${x} ${y0}`;
  for (let i = 0; i < n; i++) d += ` L${x + 13} ${y0 + h * (i + .25)} L${x - 13} ${y0 + h * (i + .75)}`;
  return d + ` L${x} ${y1}`;
}
const heat = k => `rgb(${Math.round(141 + 114 * k)},${Math.round(130 + 51 * k)},${Math.round(151 - 105 * k)})`;
function drawSMA(p) {
  // p: 0..1 through the four steps. Left spring is heated first, then the right one.
  const a = Math.sin(clamp(p / .62) * Math.PI / 2) - 2 * clamp((p - .66) / .34);   // 1 = left contracted, -1 = right contracted
  const hl = clamp(p / .18) * (1 - clamp((p - .6) / .1)), hr = clamp((p - .62) / .1);
  const deg = -34 * a, top = 306, cl = top - 46 * a, cr = top + 46 * a;
  $('#pulley').setAttribute('transform', `rotate(${deg} 240 232)`);
  sma.L.setAttribute('d', coil(166, cl + 34 * a * 2, 390)); sma.R.setAttribute('d', coil(314, cr - 34 * a * 2, 390));
  sma.wL.setAttribute('d', `M166 232 V${cl + 68 * a}`); sma.wR.setAttribute('d', `M314 232 V${cr - 68 * a}`);
  sma.L.style.stroke = heat(hl); sma.R.style.stroke = heat(hr);
  $('#labL').textContent = hl > .5 ? 'Heated' : 'Cooling'; $('#labR').textContent = hr > .5 ? 'Heated' : 'Cooling';
  const r = deg * Math.PI / 180, tilt = -10 * a * -1, t = tilt * Math.PI / 180;
  const px = 240 + 66 * Math.sin(r), py = 232 - 66 * Math.cos(r);
  $('#rod').setAttribute('d', `M${px} ${py} L${240 - 60 * Math.cos(t)} ${74 - 60 * Math.sin(t)}`);
  $('#plat').setAttribute('transform', `rotate(${tilt} 240 74)`);
  $('#beamG').setAttribute('transform', `rotate(${tilt * 1.6} 240 74)`);
}

/* ---------- everything driven by scroll ---------- */
const rail = $('#rail'), drone = $('#railDrone'), scrolly = $('#scrolly'), steps = $$('.steps li'), grows = $$('.grow');
const links = $$('#menu a'), secs = links.map(a => $(a.getAttribute('href')));
let lastY = scrollY, vel = 0, queued = false;
function onScroll() {
  queued = false;
  const H = innerHeight, max = document.documentElement.scrollHeight - H, p = clamp(scrollY / max);
  vel = scrollY - lastY; lastY = scrollY;
  nav.classList.toggle('solid', scrollY > 40);
  drone.style.transform = `translateY(${p * (rail.clientHeight - drone.clientHeight - 5)}px) rotate(${calm ? 0 : clamp(vel / 9, -14, 14)}deg)`;
  let cur = -1; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < H * .4) cur = i; });
  if (p > .995) cur = secs.length - 1;
  links.forEach((a, i) => { a.classList.toggle('on', i === cur); i === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
  const s = scrolly.getBoundingClientRect();
  if (s.top < H && s.bottom > 0) {
    drawSMA(clamp((H * .5 - s.top) / s.height));
    let best = 0, bd = 1e9;
    steps.forEach((li, i) => { const r = li.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - H * (innerWidth < 860 ? .72 : .5)); if (d < bd) { bd = d; best = i; } });
    steps.forEach((li, i) => li.classList.toggle('on', i === best));
  }
  if (!calm) grows.forEach(g => { const r = g.getBoundingClientRect(); if (r.top < H * 1.2 && r.bottom > -H) g.style.setProperty('--g', clamp((H - r.top) / (H * .75)).toFixed(3)); });
  const t = tl.getBoundingClientRect(), line = H * .7;
  tl.style.setProperty('--t', calm ? 1 : clamp((line - t.top) / t.height).toFixed(4));
  items.forEach(li => { if (!li.hidden) li.classList.toggle('hit', calm || li.getBoundingClientRect().top < line); });
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); addEventListener('load', queue);
let settle; addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(queue, 120); }, { passive: true });
drawSMA(0); steps[0].classList.add('on'); onScroll();

/* ---------- canvas helper: runs only while visible ---------- */
function stage(cv, frameFn, onSize) {
  const c = cv.getContext('2d'); let w, h, on = false, last = 0;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); onSize && onSize(w, h); if (calm) frameFn(c, w, h, 0); };
  const loop = t => { if (!on) return; const dt = Math.min((t - last) / 1000, .033); last = t; c.clearRect(0, 0, w, h); frameFn(c, w, h, dt); requestAnimationFrame(loop); };
  new ResizeObserver(size).observe(cv); size();
  if (!calm) new IntersectionObserver(([e]) => { if (e.isIntersecting && !on) { on = true; last = performance.now(); requestAnimationFrame(loop); } else if (!e.isIntersecting) on = false; }).observe(cv);
}

/* ---------- hero: planar quadrotor tracking and landing on a moving rover ---------- */
{
  const cv = $('#sim'), label = $('#simState');
  const q = { x: 120, y: 40, vx: 0, vy: 0, th: 0 }, r = { x: 400, v: 0, dir: 1 };
  let mode = 'Tracking', wait = 0, aim = null, clock = 0;
  cv.addEventListener('pointermove', e => { aim = e.clientX - cv.getBoundingClientRect().left; });
  cv.addEventListener('pointerleave', () => aim = null);
  const setMode = m => { if (m !== mode) { mode = m; label.textContent = m; } };
  stage(cv, (c, w, h, dt) => {
    const ground = h - 14, deck = ground - 34; clock += dt;
    // rover: rate limited towards the pointer, otherwise it patrols
    let want;
    if (aim !== null) want = clamp((aim - r.x) * 2.2, -210, 210);
    else { if (r.x > w * .8) r.dir = -1; if (r.x < w * .2) r.dir = 1; want = 62 * r.dir; }
    r.v += clamp(want - r.v, -340 * dt, 340 * dt); r.x = clamp(r.x + r.v * dt, 50, Math.max(60, w - 50));
    const ex = r.x - q.x, gap = deck - 13 - q.y;
    if (mode === 'Landed') {
      q.x = r.x; q.y = deck - 13; q.vx = r.v; q.vy = 0; q.th *= .85; wait += dt;
      if (wait > 2.6) { setMode('Climbing'); q.vy = -60; }
    } else {
      const high = 34, aligned = Math.abs(ex) < 26 && Math.abs(r.v - q.vx) < 45;
      if (mode === 'Climbing' && q.y < high + 14) setMode('Tracking');
      if (mode === 'Tracking' && aligned && (wait += dt) > .9) setMode('Descending');
      if (mode === 'Tracking' && !aligned) wait = 0;
      if (mode === 'Descending' && Math.abs(ex) > 62) { setMode('Tracking'); wait = 0; }
      // outer loop asks for a tilt, inner loop follows it with a lag
      const ax = clamp(5.2 * ex + 4.4 * (r.v - q.vx), -520, 520), th = Math.atan2(ax, 980);
      q.th += (th - q.th) * Math.min(1, dt * 9); q.vx += Math.tan(q.th) * 980 * dt; q.x += q.vx * dt;
      const vy = mode === 'Descending' ? (gap > 26 ? 52 : 26) : clamp((high + Math.sin(clock * 2) * 3 - q.y) * 2.4, -95, 95);
      q.vy += (vy - q.vy) * Math.min(1, dt * 5); q.y += q.vy * dt;
      if (mode === 'Descending' && gap < 2 && Math.abs(ex) < 26) { setMode('Landed'); wait = 0; }
      q.y = Math.min(q.y, deck - 13);
    }
    // draw
    c.lineCap = 'round'; c.lineWidth = 2; c.strokeStyle = '#352e40';
    c.beginPath(); c.moveTo(0, ground); c.lineTo(w, ground); c.stroke();
    if (mode !== 'Landed') { // camera cone
      c.fillStyle = 'rgba(255,181,46,.10)'; c.beginPath(); c.moveTo(q.x, q.y + 6); c.lineTo(r.x - 27, deck); c.lineTo(r.x + 27, deck); c.fill();
    }
    c.fillStyle = TEXT; c.beginPath(); c.roundRect(r.x - 38, deck + 4, 76, 18, 4); c.fill();
    c.fillStyle = GOLD; c.fillRect(r.x - 27, deck, 54, 4);
    [-24, 24].forEach(o => { c.save(); c.translate(r.x + o, ground - 9); c.rotate(r.x / 9); c.fillStyle = '#0b090f'; c.strokeStyle = DIM; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-5, 0); c.lineTo(5, 0); c.stroke(); c.restore(); });
    c.save(); c.translate(q.x, q.y); c.rotate(q.th); c.strokeStyle = TEXT; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-30, -3); c.lineTo(30, -3); c.moveTo(-9, 2); c.lineTo(-14, 12); c.moveTo(9, 2); c.lineTo(14, 12); c.stroke();
    c.fillStyle = GOLD; c.beginPath(); c.roundRect(-12, -8, 24, 12, 4); c.fill();
    const s = mode === 'Landed' ? 15 : 5 + 11 * Math.abs(Math.sin(clock * 42)); c.lineWidth = 2; c.strokeStyle = GOLD;
    [-30, 30].forEach(o => { c.beginPath(); c.moveTo(o - s, -9); c.lineTo(o + s, -9); c.stroke(); }); c.restore();
  }, w => { r.x = Math.min(r.x, w - 60); q.x = Math.min(q.x, w - 40); });
}

/* ---------- ankle bells: strings of ghungroo that swing with the pointer and the scroll ---------- */
{
  const cv = $('#bells'); let B = [], y0 = scrollY;
  let px = null;
  cv.addEventListener('pointermove', e => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (px !== null) B.forEach(s => { if ((s.x - px) * (s.x - x) <= 0 && y < s.len + 20) { const k = clamp((x - px) / 9, -4, 4); s.v += k; } });
    px = x;
  });
  cv.addEventListener('pointerleave', () => px = null);
  stage(cv, (c, w, h, dt) => {
    const dy = scrollY - y0; y0 = scrollY;
    B.forEach((s, i) => {
      s.v += (clamp(dy * .006, -.35, .35) * (i % 2 ? 1 : -1)) + (-26 * s.a - 1.5 * s.v) * dt; s.a = clamp(s.a + s.v * dt, -1, 1);
      c.strokeStyle = '#c9566f'; c.lineWidth = 2; const n = s.n;
      const pt = k => { const t = k / n, a = s.a * (.35 + .65 * t); return [s.x + Math.sin(a) * s.len * t, Math.cos(a) * s.len * t]; };
      c.beginPath(); c.moveTo(s.x, 0); for (let k = 1; k <= n; k++) c.lineTo(...pt(k)); c.stroke();
      for (let k = 1; k <= n; k++) { const [x, y] = pt(k); c.fillStyle = GOLD; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.strokeStyle = '#7a4a05'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 5, y + 3); c.lineTo(x + 5, y + 3); c.stroke(); c.beginPath(); c.arc(x, y + 3, 1.8, 0, 7); c.fillStyle = '#7a4a05'; c.fill(); }
    });
  }, (w, h) => { const m = Math.round(w / 46); B = Array.from({ length: m }, (_, i) => { const u = (i + .5) / m, n = 3 + Math.round(Math.pow(Math.abs(2 * u - 1), 1.5) * ((h - 24) / 24 - 3)); return { x: u * w, len: n * 24, n, a: 0, v: 0 }; }); });
}
})();
