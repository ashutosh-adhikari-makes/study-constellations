const KEY = 'study-constellations-v1';
const COLORS = ['#ffd27a', '#8fd3ff', '#ff9eb5', '#b9a3ff', '#8ff0c0', '#ffb36b'];
const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const tip = document.getElementById('tip');
let sessions = load();
let W = 0, H = 0, pts = [], bg = [];

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(sessions)); } catch {} }

// Deterministic random so every star always lands in the same spot
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rnd(seed) { let t = (seed + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

const today = () => new Date().toLocaleDateString('en-CA');
const subjects = () => [...new Set(sessions.map(s => s.subject))];
const colorOf = sub => COLORS[subjects().indexOf(sub) % COLORS.length];

function layout() {
  pts = sessions.map(s => {
    const k = hash(s.subject.toLowerCase());
    const cx = 0.15 + rnd(k) * 0.7, cy = 0.2 + rnd(k + 1) * 0.6;
    const x = Math.min(0.96, Math.max(0.04, cx + (rnd(s.id) - 0.5) * 0.3));
    const y = Math.min(0.94, Math.max(0.08, cy + (rnd(s.id + 7) - 0.5) * 0.4));
    return { ...s, x, y, r: Math.min(14, 3 + s.minutes / 12), color: colorOf(s.subject) };
  });
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bg = Array.from({ length: 110 }, (_, i) => ({ x: rnd(i * 3), y: rnd(i * 3 + 1), r: 1 + rnd(i * 3 + 2) * 1.2, sp: 0.5 + rnd(i) * 2, ph: rnd(i + 99) * 6 }));
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  for (const s of bg) {
    ctx.globalAlpha = reduce ? 0.5 : 0.25 + 0.5 * Math.abs(Math.sin(t / 1000 * s.sp + s.ph));
    ctx.fillRect(s.x * W, s.y * H, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'italic 14px Fraunces, serif';
  for (const sub of subjects()) {
    const group = pts.filter(p => p.subject === sub);
    const col = colorOf(sub);
    ctx.strokeStyle = col + '77'; ctx.lineWidth = 1;
    ctx.beginPath();
    group.forEach((p, i) => i ? ctx.lineTo(p.x * W, p.y * H) : ctx.moveTo(p.x * W, p.y * H));
    ctx.stroke();
    ctx.fillStyle = col; ctx.globalAlpha = 0.8;
    ctx.fillText(sub, group[0].x * W + 12, group[0].y * H - 12);
    ctx.globalAlpha = 1;
  }
  for (const p of pts) {
    ctx.shadowColor = p.color; ctx.shadowBlur = 16;
    ctx.fillStyle = p.color;
    const r = p.r * (reduce ? 1 : 1 + 0.06 * Math.sin(t / 700 + p.id));
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {           // 4-point star shape
      const a = i * Math.PI / 4, rad = i % 2 ? r * 0.35 : r;
      ctx.lineTo(p.x * W + Math.cos(a - Math.PI / 2) * rad, p.y * H + Math.sin(a - Math.PI / 2) * rad);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.shadowBlur = 0;
  requestAnimationFrame(draw);
}

function streak() {
  const days = new Set(sessions.map(s => s.date));
  let n = 0, d = new Date();
  if (!days.has(d.toLocaleDateString('en-CA'))) d.setDate(d.getDate() - 1);
  while (days.has(d.toLocaleDateString('en-CA'))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function render() {
  layout();
  const mins = sessions.reduce((a, s) => a + s.minutes, 0);
  document.getElementById('s-hours').textContent = (mins / 60).toFixed(1);
  document.getElementById('s-stars').textContent = sessions.length;
  document.getElementById('s-const').textContent = subjects().length;
  document.getElementById('s-streak').textContent = streak();
  document.getElementById('empty').hidden = sessions.length > 0;
  document.getElementById('subjects').innerHTML = subjects().map(s => `<option value="${s.replace(/"/g, '&quot;')}">`).join('');
  const list = document.getElementById('list');
  list.innerHTML = '';
  if (!sessions.length) list.innerHTML = '<li><small>No sessions yet.</small></li>';
  [...pts].reverse().slice(0, 8).forEach(p => {
    const li = document.createElement('li');
    const dot = document.createElement('i'); dot.style.background = p.color;
    const text = document.createElement('span'); text.textContent = `${p.subject} · ${p.minutes} min` + (p.note ? ` · ${p.note}` : '');
    const date = document.createElement('small'); date.textContent = p.date;
    const del = document.createElement('button'); del.className = 'ghost'; del.textContent = 'Remove'; del.setAttribute('aria-label', 'Remove this session');
    del.onclick = () => { sessions = sessions.filter(s => s.id !== p.id); save(); render(); };
    li.append(dot, text, date, del); list.append(li);
  });
}

document.getElementById('form').addEventListener('submit', e => {
  e.preventDefault();
  const subject = document.getElementById('subject').value.trim();
  const minutes = parseInt(document.getElementById('minutes').value, 10);
  if (!subject || !(minutes > 0)) return;
  const known = subjects().find(s => s.toLowerCase() === subject.toLowerCase());
  sessions.push({ id: Date.now(), subject: known || subject, minutes, note: document.getElementById('note').value.trim(), date: today() });
  save(); render();
  e.target.reset(); document.getElementById('minutes').value = 30;
});

document.getElementById('sample').onclick = () => {
  const demo = [['C Programming', 45], ['C Programming', 60], ['C Programming', 30], ['Mathematics', 90], ['Mathematics', 40], ['Physics', 50], ['Physics', 25]];
  demo.forEach(([subject, minutes], i) => sessions.push({ id: Date.now() + i, subject, minutes, note: '', date: today() }));
  save(); render();
};
document.getElementById('clear').onclick = () => { if (confirm('Remove every star from your sky?')) { sessions = []; save(); render(); } };

canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  const hit = pts.find(p => Math.hypot(p.x * W - mx, p.y * H - my) < p.r + 8);
  if (!hit) { tip.hidden = true; return; }
  tip.hidden = false;
  tip.textContent = `${hit.subject}: ${hit.minutes} min` + (hit.note ? ` — ${hit.note}` : '');
  tip.style.left = hit.x * W + 'px'; tip.style.top = hit.y * H + 'px';
});
canvas.addEventListener('mouseleave', () => { tip.hidden = true; });

addEventListener('resize', resize);
resize(); render(); requestAnimationFrame(draw);
