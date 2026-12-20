// Scroll-driven solar system background (Canvas API)
(() => {
  const cv = document.getElementById('space'), ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  let W = 0, H = 0, S = 0, k = 1, cur = window.scrollY;

  function rnd(seed) { let t = (seed * 2654435761 + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

  const stars = Array.from({ length: 240 }, (_, i) => ({ x: rnd(i + 1), y: rnd(i + 400), z: 0.2 + rnd(i + 800) * 0.8, c: ['#ffffff', '#cfe0ff', '#ffe9c4'][i % 3], ph: rnd(i + 1200) * 6 }));
  const belt = Array.from({ length: 650 }, (_, i) => ({ a: rnd(i + 2000) * TAU, r: 0.325 + rnd(i + 3000) * 0.085, s: 0.6 + rnd(i + 4000) * 1.1, b: 0.25 + rnd(i + 5000) * 0.6 }));

  // a = orbit size, r = drawn radius, T = orbital period (compressed), p = start angle
  const PL = [
    { n: 'Mercury', a: .10, r: 2.2, T: .34, p: 0.5, c: '#9b948b', land: [[-.3, -.2, .2, .2, 'rgba(60,55,50,.6)'], [.35, .25, .25, .22, 'rgba(60,55,50,.5)'], [.1, .5, .15, .15, 'rgba(60,55,50,.5)']] },
    { n: 'Venus', a: .15, r: 4.0, T: .70, p: 2.1, c: '#e3c68b', bands: [[-.6, .25, '#d3b074'], [-.1, .25, '#efd7a1'], [.4, .3, '#d9b97c']], atm: 'rgba(255,225,160,.6)' },
    { n: 'Earth', a: .21, r: 4.3, T: 1, p: 4.0, c: '#2c5fb8', atm: 'rgba(120,180,255,.8)', moon: true,
      land: [[-.3, -.1, .38, .3, '#3f7d3a'], [.4, .3, .25, .22, '#4f8c40'], [.1, -.65, .35, .1, '#eef3f8'], [0, .85, .4, .1, '#eef3f8'], [-.1, .1, .7, .07, 'rgba(255,255,255,.4)'], [.2, -.35, .5, .06, 'rgba(255,255,255,.35)']] },
    { n: 'Mars', a: .27, r: 3.1, T: 1.6, p: 1.0, c: '#b8512f', land: [[-.2, -.1, .35, .25, 'rgba(90,35,20,.55)'], [.2, .4, .3, .2, 'rgba(120,60,35,.5)'], [0, -.85, .3, .1, '#f4ece6']] },
    { n: 'Jupiter', a: .50, r: 11, T: 6, p: 3.3, c: '#d8b890', bands: [[-.8, .18, '#a9744d'], [-.5, .14, '#e6cfae'], [-.3, .2, '#b17c55'], [.05, .18, '#c89a6b'], [.3, .2, '#9c6b45'], [.62, .18, '#bf8c5e']], land: [[.3, .42, .2, .1, '#a8452e']] },
    { n: 'Saturn', a: .63, r: 9.5, T: 12.8, p: 5.5, c: '#e3cf9f', bands: [[-.6, .2, '#cdb67f'], [-.15, .2, '#d9c590'], [.3, .22, '#c7ad78']], rings: true },
    { n: 'Uranus', a: .75, r: 6, T: 27, p: 0.8, c: '#9fe0e6', atm: 'rgba(170,240,245,.5)' },
    { n: 'Neptune', a: .86, r: 5.8, T: 49, p: 2.6, c: '#3f64d8', bands: [[-.3, .15, '#2f4fb8']], land: [[.2, -.2, .3, .06, 'rgba(255,255,255,.35)']], atm: 'rgba(90,130,255,.6)' }
  ];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.max(W, H) * 0.6; k = S / 700;
  }

  // Draw a sphere lit from the sun's direction (dx, dy)
  function sphere(P, px, py, r, dx, dy) {
    ctx.save();
    ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.clip();
    ctx.fillStyle = P.c; ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
    (P.bands || []).forEach(([o, h, c]) => { ctx.fillStyle = c; ctx.fillRect(px - r, py + o * r, 2 * r, h * r); });
    (P.land || []).forEach(([ox, oy, w, h, c]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(px + ox * r, py + oy * r, w * r, h * r, 0, 0, TAU); ctx.fill(); });
    const gx = px + dx * r * 0.5, gy = py + dy * r * 0.5;
    const g = ctx.createRadialGradient(gx, gy, r * 0.5, gx, gy, r * 1.6);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,.94)');
    ctx.fillStyle = g; ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
    ctx.restore();
    if (P.atm) { ctx.strokeStyle = P.atm; ctx.globalAlpha = 0.45; ctx.lineWidth = Math.max(1, r * 0.12); ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  }

  function frame(t) {
    cur += (window.scrollY - cur) * 0.08;               // eased scroll position
    const T = cur * 0.0012 + (reduce ? 0 : t * 0.00002);  // orbital clock: scroll + slow idle drift
    const tilt = 0.3 + 0.2 * Math.sin(cur / 650);         // viewing angle changes as you scroll
    const roll = -0.3 + cur * 0.00022;                    // whole system rotates on screen
    const zoom = 1 + 0.12 * Math.sin(cur / 1100);
    const cx = W * (0.5 + 0.14 * Math.sin(cur / 1500 + 1)), cy = H * (0.5 + 0.06 * Math.cos(cur / 900));
    const cR = Math.cos(roll), sR = Math.sin(roll);
    const proj = (x, z) => { const y = z * tilt; return [cx + x * cR - y * sR, cy + x * sR + y * cR]; };

    ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);

    // stars drift sideways at different speeds (parallax)
    for (const s of stars) {
      const x = (((s.x * W - cur * 0.05 * s.z) % W) + W) % W;
      ctx.globalAlpha = reduce ? 0.7 : 0.4 + 0.5 * Math.abs(Math.sin(t / 1200 * s.z + s.ph));
      ctx.fillStyle = s.c; ctx.fillRect(x, s.y * H, s.z * 1.8, s.z * 1.8);
    }
    ctx.globalAlpha = 1;

    const R = S * 0.05 * zoom * (1 + 0.01 * Math.sin(t / 400));
    let g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 7);
    g.addColorStop(0, 'rgba(255,190,80,.55)'); g.addColorStop(0.25, 'rgba(255,140,40,.16)'); g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 7, 0, TAU); ctx.fill();

    // orbit paths
    ctx.strokeStyle = 'rgba(140,160,230,.14)'; ctx.lineWidth = 1;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(roll);
    for (const P of PL) { ctx.beginPath(); ctx.ellipse(0, 0, P.a * S * zoom, P.a * S * zoom * tilt, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();

    // asteroid belt between Mars and Jupiter
    ctx.fillStyle = '#b8aea0';
    for (const b of belt) {
      const ang = b.a + T * 2.6, [x, y] = proj(Math.cos(ang) * b.r * S * zoom, Math.sin(ang) * b.r * S * zoom);
      ctx.globalAlpha = b.b; ctx.fillRect(x, y, b.s * k * 0.8, b.s * k * 0.8);
    }
    ctx.globalAlpha = 1;

    // sort sun and planets by depth so they pass in front of / behind each other
    const items = [{ sun: true, z: 0 }];
    for (const P of PL) {
      const ang = P.p + T * TAU / P.T, x = Math.cos(ang) * P.a * S * zoom, z = Math.sin(ang) * P.a * S * zoom;
      items.push({ P, x, z, ang });
    }
    items.sort((a, b) => a.z - b.z);

    ctx.font = '11px "Instrument Sans", sans-serif';
    for (const it of items) {
      if (it.sun) {
        const sg = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.1, cx, cy, R);
        sg.addColorStop(0, '#fffbe6'); sg.addColorStop(0.5, '#ffd36b'); sg.addColorStop(1, '#ff8a1e');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,225,170,.7)'; ctx.fillText('Sun', cx + R + 8, cy + 4);
        continue;
      }
      const { P } = it, [px, py] = proj(it.x, it.z), r = P.r * k * (P.rings ? 1 : 1);
      const dx0 = cx - px, dy0 = cy - py, d = Math.hypot(dx0, dy0) || 1, dx = dx0 / d, dy = dy0 / d;
      const ring = (a0, a1) => {
        ctx.save(); ctx.lineCap = 'butt';
        [[1.4, .5], [1.6, .38], [1.8, .6], [2.05, .3]].forEach(([m, al]) => {
          ctx.strokeStyle = '#cdb88a'; ctx.globalAlpha = al; ctx.lineWidth = r * 0.2;
          ctx.beginPath(); ctx.ellipse(px, py, r * m, r * m * (0.28 + tilt * 0.5), roll - 0.45, a0, a1); ctx.stroke();
        });
        ctx.restore();
      };
      if (P.rings) ring(Math.PI, TAU);         // far half of rings
      sphere(P, px, py, r, dx, dy);
      if (P.rings) ring(0, Math.PI);           // near half of rings
      if (P.moon) {
        const ma = T * 40, mx = px + Math.cos(ma) * r * 3.2, my = py + Math.sin(ma) * r * 3.2 * Math.max(tilt, 0.25);
        sphere({ c: '#b5b2ad', land: [[-.2, -.1, .3, .25, 'rgba(70,70,70,.5)']] }, mx, my, r * 0.27, dx, dy);
      }
      ctx.fillStyle = 'rgba(200,210,255,.55)'; ctx.fillText(P.n, px + r * (P.rings ? 2.2 : 1) + 6, py + 4);
    }
    requestAnimationFrame(frame);
  }

  addEventListener('resize', resize);
  resize(); requestAnimationFrame(frame);
})();
