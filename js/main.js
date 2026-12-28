import { createWorld } from './world.js?v=4';
import { sound } from './sound.js?v=4';
import { CONTACT, STOCK } from './config.js?v=4';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const root = document.documentElement, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = k => k * k * (3 - 2 * k);
if (fine) root.classList.add('can-hover');

/* ---------- pointer ---------- */
const P = { x: innerWidth * .72, y: innerHeight * .4, px: 0, py: 0, vx: 0, vy: 0, moved: false, el: null }; P.px = P.x; P.py = P.y;
const setP = (x, y) => { P.x = x; P.y = y; P.moved = true; };
addEventListener('pointermove', e => { setP(e.clientX, e.clientY); P.el = e.target; if (e.pointerType === 'mouse') root.classList.add('cursor-on'); }, { passive: true });
addEventListener('touchmove', e => { const t = e.touches[0]; if (t) setP(t.clientX, t.clientY); }, { passive: true });
document.addEventListener('pointerleave', () => root.classList.remove('cursor-on'));

/* ---------- the ride: one camera pose per section ----------
   az/el/dist orbit the target (tx,ty,tz); sx/sy move the scooter on screen (share of the width/height);
   m overrides on narrow screens; mk = distance multiplier there; tod = time of day; ride = wheels turning */
const POSES = {
  hero:    { az: .46, el: .06, dist: 6, tx: 0, ty: .72, tz: 0, sx: .2, sy: .165, tod: 0, ride: 1, mk: 1.45, m: { sx: 0, sy: .24 } },
  lineup:  { az: .3, el: .1, dist: 5.4, tx: 0, ty: .72, tz: 0, sx: .25, sy: .08, tod: 1, ride: 1, mk: 1.4, m: { sx: 0, sy: -.12 } },
  checks0: { az: -.12, el: .08, dist: 6.4, tx: 0, ty: .6, tz: 0, sx: .22, sy: .2, tod: 1.9, ride: 0, mk: 1.4, m: { sx: 0, sy: .16 } },
  c1: { az: .72, el: .34, dist: 3, tx: .22, ty: .42, tz: 0, sx: .14, sy: 0, tod: 2, ride: 0, mk: 1.25, m: { sx: 0, sy: -.16 } },
  c2: { az: -.1, el: .08, dist: 3, tx: -.3, ty: .42, tz: .1, sx: -.19, sy: 0, tod: 2.1, ride: 0, mk: 1.2, m: { sx: 0, sy: -.16 } },
  c3: { az: .45, el: .05, dist: 2.4, tx: .62, ty: .3, tz: 0, sx: .22, sy: 0, tod: 2.25, ride: 0, mk: 1.2, m: { sx: 0, sy: -.16 } },
  c4: { az: 1.05, el: .1, dist: 2.7, tx: .4, ty: .92, tz: 0, sx: -.16, sy: 0, tod: 2.45, ride: 0, mk: 1.3, m: { sx: 0, sy: -.16 } },
  c5: { az: -1.08, el: .12, dist: 2.7, tx: -.8, ty: .52, tz: 0, sx: .14, sy: 0, tod: 2.7, ride: 0, mk: 1.2, m: { sx: 0, sy: -.16 } },
  c6: { az: -.45, el: .5, dist: 3.1, tx: -.35, ty: .74, tz: 0, sx: -.16, sy: 0, tod: 2.9, ride: 0, mk: 1.2, m: { sx: 0, sy: -.16 } },
  how0: { az: 0, el: .05, dist: 9, tx: 0, ty: 1, tz: 0, sx: 0, sy: .24, tod: 3, ride: 1, mk: 1.05, m: { sx: 0, sy: .2 } },
  how1: { az: .12, el: .05, dist: 9, tx: 0, ty: 1, tz: 0, sx: 0, sy: .24, tod: 3.25, ride: 1, mk: 1.05, m: { sx: 0, sy: .2 } },
  faq0:    { az: -.62, el: .14, dist: 6.4, tx: .4, ty: .75, tz: 0, sx: -.2, sy: .1, tod: 4, ride: 1, mk: 1.6, m: { sx: 0, sy: -.29 } },
  faq:     { az: -.5, el: .12, dist: 6.4, tx: .4, ty: .75, tz: 0, sx: -.2, sy: .1, tod: 4, ride: 1, mk: 1.6, m: { sx: 0, sy: -.29 } },
  contact: { az: .5, el: .2, dist: 5, tx: 0, ty: .7, tz: 0, sx: .2, sy: .06, tod: 4, ride: .4, mk: 1.45, m: { sx: 0, sy: -.27 } },
  foot:    { az: .2, el: .05, dist: 7.4, tx: 0, ty: .8, tz: 0, sx: .14, sy: -.06, tod: 4, ride: .4, mk: 1.4, m: { sx: 0, sy: -.12 } },
};
const NUM = Object.keys(POSES.hero).filter(k => k !== 'm');
let keys = [], vh = innerHeight, max = 1;
function measure() {
  vh = innerHeight; max = Math.max(1, root.scrollHeight - vh); const nar = innerWidth <= 860, top = el => el.getBoundingClientRect().top + scrollY;
  const at = (el, f = .5) => clamp(top(el) + el.offsetHeight * f - vh / 2, 0, max), key = n => $(`[data-key="${n}"]`), out = [], put = (n, y) => out.push({ y, ...POSES[n], ...(nar ? POSES[n].m : {}) });
  put('hero', 0); const l = key('lineup'); put('lineup', top(l) + (nar ? 0 : vh * .1)); put('lineup', top(l) + l.offsetHeight - vh * 1.05);
  put('checks0', top(key('checks0'))); for (let i = 1; i < 7; i++) { const y = at(key('c' + i)); put('c' + i, y - vh * .16); put('c' + i, y + vh * .16); }
  const h = key('how'); put('how0', top(h)); put('how1', top(h) + h.offsetHeight - vh); const f = key('faq'); put('faq0', top(f) + (nar ? 0 : vh * .1)); put('faq', top(f) + f.offsetHeight - vh);
  put('contact', top(key('contact'))); put('contact', top(key('contact')) + key('contact').offsetHeight - vh); put('foot', max);
  for (let i = 1; i < out.length; i++) out[i].y = Math.max(out[i].y, out[i - 1].y + 1); keys = out;
}
const pose = { p: 0 };
function poseAt(y) { let i = 0; while (i < keys.length - 2 && y > keys[i + 1].y) i++; const a = keys[i], b = keys[i + 1], k = ss(clamp((y - a.y) / (b.y - a.y), 0, 1)); for (const n of NUM) pose[n] = lerp(a[n], b[n], k); pose.p = y / max; }

/* ---------- line-up ---------- */
const stockEl = $('#stock'), bikeSel = $('#fBike');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
stockEl.innerHTML = STOCK.map((b, i) => `<li><button class="bike" aria-expanded="false" aria-controls="b${i}" data-i="${i}" style="--p:${esc(b.paint)}"><span class="dot"></span><span class="nm">${esc(b.name)}</span><span class="pr">R ${esc(b.price)}</span></button>
<div class="more" id="b${i}"><div><div class="pad"><p>${esc(b.note)}</p><p class="facts"><span>Year ${esc(b.year)}</span><span>${esc(b.km)} km</span>${b.sample ? '<span class="sample">Sample listing</span>' : ''}</p><a class="btn ink" href="#contact" data-ask="${i}">Ask about this one</a></div></div></div></li>`).join('');
STOCK.forEach(b => bikeSel.add(new Option(b.name, b.name)));
if (!fine) $('#lineHint').textContent = 'Tap a scooter to see its colour on the road.';
let world = null, picked = 0;
const paint = i => world?.setPaint(STOCK[i].paint);
stockEl.addEventListener('pointerover', e => { const b = e.target.closest('.bike'); if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) { paint(+b.dataset.i); sound.tick(); } });
stockEl.addEventListener('pointerleave', () => paint(picked));
stockEl.addEventListener('focusin', e => { const b = e.target.closest('.bike'); if (b) paint(+b.dataset.i); });
stockEl.addEventListener('click', e => {
  const ask = e.target.closest('[data-ask]'); if (ask) { const b = STOCK[+ask.dataset.ask]; bikeSel.value = b.name; const m = $('#fMsg'); if (!m.value || m.dataset.auto) { m.value = `Hi, is the ${b.name} still available? I'd like to come and see it.`; m.dataset.auto = '1'; } return; }
  const b = e.target.closest('.bike'); if (!b) return; const open = b.getAttribute('aria-expanded') !== 'true'; picked = +b.dataset.i; paint(picked);
  $$('.bike').forEach(o => { const on = o === b && open; o.setAttribute('aria-expanded', on); $('#' + o.getAttribute('aria-controls')).classList.toggle('open', on); });
});
$('#fMsg').addEventListener('input', e => delete e.target.dataset.auto);

/* ---------- questions, menu ---------- */
$$('.qa button').forEach(b => b.addEventListener('click', () => { const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); $('#' + b.getAttribute('aria-controls')).classList.toggle('open', on); sound.tick(); }));
const nav = $('#nav'), mb = $('#menuBtn'), menu = on => { nav.classList.toggle('open', on); mb.setAttribute('aria-expanded', on); mb.textContent = on ? 'Close' : 'Menu'; };
mb.addEventListener('click', () => menu(!nav.classList.contains('open'))); nav.addEventListener('click', e => e.target.closest('a') && menu(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); mb.focus(); } });
new ResizeObserver(() => measure()).observe(document.body);

/* ---------- form: writes a WhatsApp message or email, stores nothing ---------- */
const send = $('#send'), fm = $('#formMsg'); if (!CONTACT.whatsapp && CONTACT.email) send.textContent = 'Send by email';
$('#ask').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, bad = ['name', 'message'].map(n => f.elements[n]).filter(i => { const b = !i.value.trim(); i.setAttribute('aria-invalid', b); return b; });
  if (bad.length) { fm.textContent = bad[0].name === 'name' ? 'Please add your name.' : 'Please write a short message.'; bad[0].focus(); return; }
  const text = `${f.elements.message.value.trim()}\n\n${f.elements.bike.value ? 'Scooter: ' + f.elements.bike.value + '\n' : ''}From: ${f.elements.name.value.trim()}`;
  if (CONTACT.whatsapp) { open(`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); fm.textContent = 'WhatsApp should open with your message ready to send.'; }
  else if (CONTACT.email) { location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent('Used Vespa')}&body=${encodeURIComponent(text)}`; fm.textContent = 'Your email app should open with your message ready to send.'; }
  else fm.textContent = "This is a preview, so nothing was sent. RA VESPAS's WhatsApp number still needs to be added.";
});

/* ---------- headline: letters widen near the cursor and with speed ---------- */
const letters = []; $$('.ln').forEach(l => { const t = l.textContent; l.textContent = ''; for (const ch of t) { const s = document.createElement('span'); s.textContent = ch === ' ' ? '\u00a0' : ch; l.append(s); letters.push({ s, w: 100, set: 100 }); } });
const h1 = $('h1'), big = $('#big'); let hBox = null; const boxes = () => { const y = scrollY; hBox = letters.map(l => { const r = l.s.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2 + y]; }); };
document.fonts?.ready.then(() => { boxes(); measure(); }); 
function headline(sp) {
  if (reduce) return; const y = scrollY;
  if (y < vh) { if (!hBox) boxes(); const R = innerWidth * .15; letters.forEach((l, i) => { const d = fine ? Math.hypot(P.x - hBox[i][0], (P.y + y - hBox[i][1]) * 1.2) : 1e4, t = 92 + 44 * Math.max(0, 1 - d / R) + Math.abs(sp) * 22; l.w += (t - l.w) * .14; if (Math.abs(l.w - l.set) > .6) { l.set = l.w; l.s.style.fontStretch = l.w.toFixed(1) + '%'; } }); h1.style.transform = `skewX(${(-sp * 9).toFixed(2)}deg)`; }
  if (y > max - vh * 1.5) big.style.transform = `skewX(${(-sp * 9).toFixed(2)}deg)`;
}

/* ---------- cursor, magnets ---------- */
const ring = $('.c-ring'), dot = $('.c-dot'), rt = ring.querySelector('span'), nd = ring.querySelector('i'), Rg = { x: P.x, y: P.y, a: -120 }, mags = $$('[data-mag]').map(el => ({ el, x: 0, y: 0 })), lit = $('#lit');
let hovS = false;
function cursor(sp) {
  if (!fine) return; Rg.x += (P.x - Rg.x) * .22; Rg.y += (P.y - Rg.y) * .22; dot.style.transform = `translate3d(${P.x}px,${P.y}px,0)`;
  const act = P.el?.closest?.('a,button'), txt = !!P.el?.closest?.('input,textarea,select'); hovS = !act && !txt && !P.el?.closest?.('.board,.note,.sign,.qa-list,.bar,.dash,#intro') && !!world?.overScooter();
  ring.style.transform = `translate3d(${Rg.x}px,${Rg.y}px,0) scale(${hovS ? 1.5 : act ? 1.25 : 1})`; ring.classList.toggle('label', hovS); ring.classList.toggle('over', !!act); ring.classList.toggle('text', txt); if (hovS) rt.textContent = 'Hoot';
  const a = -120 + 240 * Math.min(1, Math.abs(sp) + Math.hypot(P.vx, P.vy) / 90); Rg.a += (a - Rg.a) * .12; nd.style.transform = `rotate(${Rg.a.toFixed(1)}deg)`;
  for (const m of mags) { const r = m.el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) continue; const dx = P.x - (r.left + r.width / 2 - m.x), dy = P.y - (r.top + r.height / 2 - m.y), on = Math.hypot(dx, dy) < r.width / 2 + 50; m.x += ((on ? clamp(dx * .14, -6, 6) : 0) - m.x) * .16; m.y += ((on ? clamp(dy * .2, -6, 6) : 0) - m.y) * .16; m.el.style.transform = `translate3d(${m.x.toFixed(2)}px,${m.y.toFixed(2)}px,0)`; }
  if (P.moved) { const r = lit.getBoundingClientRect(); if (r.bottom > 0 && r.top < vh) { lit.style.setProperty('--bx', P.x - r.left + 'px'); lit.style.setProperty('--by', P.y - r.top + 'px'); } }
}

/* ---------- hooter and sound ---------- */
const hoot = () => { sound.hoot(); world?.flash(); }; $('#hoot').addEventListener('click', hoot);
addEventListener('pointerdown', e => { if (e.target.closest('a,button,input,textarea,select,.board,.note,.sign,.qa-list,#intro')) return; setP(e.clientX, e.clientY); setTimeout(() => { if (world?.overScooter()) hoot(); else world?.splash(e.clientX, e.clientY); }, 40); });
const snd = $('#snd'), setSound = v => { const on = sound.set(v); snd.setAttribute('aria-pressed', on); snd.textContent = on ? 'Sound on' : 'Sound off'; }; snd.addEventListener('click', () => setSound(!sound.on));

/* ---------- start screen ---------- */
const intro = $('#intro'), behind = [$('#bar'), $('main'), $('footer'), $('#dash'), $('.skip')];
if (!root.classList.contains('no-intro')) {
  behind.forEach(e => e.inert = true); root.style.overflow = 'hidden'; $('#startLoud').focus({ preventScroll: true });
  const lamp = $('.lamp i'); const go = loud => { if (intro.classList.contains('on')) return; try { sessionStorage.setItem('ra-intro', '1'); } catch (_) {} if (loud) { setSound(true); setTimeout(() => sound.hoot(), 350); } intro.classList.add('on');
    behind.forEach(e => e.inert = false); root.style.overflow = ''; const t0 = performance.now(), R = Math.hypot(innerWidth, innerHeight); const s = () => { const k = clamp((performance.now() - t0 - 260) / 1000, 0, 1); intro.style.setProperty('--hole', k * k * k * R + 'px'); k < 1 ? setTimeout(s, 16) : intro.classList.add('gone'); }; s(); };
  $('#startLoud').onclick = () => go(true); $('#startQuiet').onclick = () => go(false); addEventListener('keydown', e => e.key === 'Escape' && go(false));
  intro.addEventListener('pointermove', e => { lamp.style.setProperty('--lx', 25 + 50 * e.clientX / innerWidth + '%'); lamp.style.setProperty('--ly', 20 + 45 * e.clientY / innerHeight + '%'); });
}

/* ---------- reveals ---------- */
if (!reduce) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 }); $$('.board,.note,.checks-head h2,.checks-head .lead,.faq-in > *,.contact-in > *').forEach(e => { e.classList.add('rise'); io.observe(e); }); }

/* ---------- main loop ---------- */
try { world = createWorld($('#world'), { reduce }); } catch (e) { console.warn('3D is not available here', e); root.classList.add('no-gl'); }
measure(); let rw = innerWidth, rh = innerHeight; addEventListener('resize', () => { if (!fine && innerWidth === rw && Math.abs(innerHeight - rh) < 140) return; rw = innerWidth; rh = innerHeight; world?.resize(); measure(); hBox = null; });   // a phone's address bar sliding away is not a resize
const bar = $('#bar'), clock = $('#clock'), arc = $('#gaugeArc'), needle = $('#needle'), signs = $('#signs'), how = $('#how'); const HOURS = [7, 12, 16.5, 18.5, 21];
const dash = $('#dash'), solids = $$('.board,.qa-list,#ask,.note'); let tickN = 0;
let sy = scrollY, lastS = scrollY, lastT = performance.now(), v = 0, upAcc = 0, lastClock = '';
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) { lastT = now; return; }
  const dt = clamp((now - lastT) / 1000, .001, .05); lastT = now; P.vx = P.x - P.px; P.vy = P.y - P.py; P.px = P.x; P.py = P.y;
  const y = scrollY; sy = reduce ? y : lerp(sy, y, 1 - Math.exp(-dt * 8)); const sv = (sy - lastS) / dt; lastS = sy; poseAt(sy);
  const want = clamp((reduce ? 0 : 2.2) + sv * .011, -16, 24) * pose.ride; v += (want - v) * (1 - Math.exp(-dt * 6)); const sp = clamp((v - 2.2 * pose.ride) / 20, -1, 1);
  world?.frame({ dt, t: now / 1000, pose, v, P, ride: pose.ride }); sound.rev(clamp(Math.abs(v) / 22, 0, 1), Math.abs(v) > .5);
  document.body.classList.toggle('night', pose.tod > 3.45);
  const hr = how.getBoundingClientRect(); if (hr.top < vh && hr.bottom > 0) { const k = clamp(-hr.top / (hr.height - vh), -.3, 1), W = innerWidth; signs.style.transform = `translate3d(${lerp(W * .12, -(signs.scrollWidth - W * .5) , k)}px,0,0)`; }
  headline(sp); cursor(sp);
  const g = clamp(Math.abs(v) / 24, 0, 1); arc.style.strokeDasharray = `${g * 100} 200`; needle.setAttribute('transform', `rotate(${-136 + g * 272} 32 32)`);
  const ti = clamp(Math.floor(pose.tod), 0, 3), hrs = lerp(HOURS[ti], HOURS[ti + 1], pose.tod - ti), c = String(Math.floor(hrs)).padStart(2, '0') + ':' + String(Math.floor(hrs % 1 * 6) * 10).padStart(2, '0'); if (c !== lastClock) clock.textContent = lastClock = c;
  const d = y - upAcc; if (Math.abs(d) > 12) { bar.classList.toggle('up', d > 0 && y > 200 && !nav.classList.contains('open')); upAcc = y; }
  if (++tickN % 12 === 0) { const h = innerHeight, r = dash.getBoundingClientRect(), L = r.left, Rr = r.right; dash.classList.toggle('away', solids.some(s => { const b = s.getBoundingClientRect(); return b.top < h - 16 && b.bottom > h - 78 && b.right > L && b.left < Rr; })); }
  P.moved = false;
}
poseAt(sy); world?.frame({ dt: .016, t: 1, pose, v: 0, P, ride: 0 });   // draw at once, even in a background tab
performance.mark('first-frame');
requestAnimationFrame(loop);
