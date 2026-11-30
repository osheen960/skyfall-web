/* Skyfall advent calendar: 25 original animated vignettes, one per day, 1–25 December.
   Shared by the web app and the Android app (copied into the APK's assets and played in a WebView).
   Advent.draw(ctx, W, H, t, day) paints one frame; t is seconds since the door opened. No pinks or purples. */
'use strict';
const Advent = (() => {
  const TAU = Math.PI * 2;
  const TITLES = [
    'First snow in the pines', 'The wreath', 'Gingerbread hop', 'Three candles', 'Building a snowman',
    'Stockings on the mantle', 'Reindeer on the ridge', 'The swinging bauble', 'Penguin slide', 'Hot cocoa',
    'The bells', 'Present, unwrapped', 'Lights over the cabin', 'The toy train', 'Skating on the pond',
    'Lighting the tree', 'Snow globe', 'Polar bear in a scarf', 'The workshop', 'Carollers',
    'By the fire', 'Star biscuits', 'Loading the sleigh', 'Christmas Eve on the rooftop', 'Christmas Day: the nativity',
  ];
  let c, W, H, s, t;
  const R = (a) => Math.sin(a * 12.9898 + 78.233) * 43758.5453 % 1, rnd = (i) => Math.abs(R(i));
  const X = (u) => W / 2 + u * s, Y = (v) => H / 2 + v * s;     // scene units: roughly -150…150 around the centre
  /* ---- Depth helpers: every solid shape is lit from the upper left, with a soft drop shadow, so nothing reads flat. ---- */
  function hex(col) { const m = /^#([0-9a-f]{6})$/i.exec(col); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function tone(col, f) { const h = hex(col); if (!h) return col; const k = f >= 0 ? h.map(x => x + (255 - x) * f) : h.map(x => x * (1 + f)); return `rgb(${k.map(x => Math.round(x)).join(',')})`; }
  let flat = false;   // sky, ground and effects switch shading off
  function shadowOn(on) { if (on && !flat) { c.shadowColor = 'rgba(0,0,0,0.38)'; c.shadowBlur = 10 * s; c.shadowOffsetX = 3 * s; c.shadowOffsetY = 5 * s; } else { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetX = 0; c.shadowOffsetY = 0; } }
  function fill(col) { c.fillStyle = col; }
  function line(col, w) { c.strokeStyle = col; c.lineWidth = w * s; c.lineCap = 'round'; c.lineJoin = 'round'; }
  function circ(u, v, r, col) {
    const x = X(u), y = Y(v), rr = r * s;
    if (flat || !hex(col) || rr < 2.5) { fill(col); c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); return; }
    const g = c.createRadialGradient(x - rr * 0.38, y - rr * 0.42, rr * 0.05, x, y, rr * 1.05);
    g.addColorStop(0, tone(col, 0.55)); g.addColorStop(0.35, tone(col, 0.12)); g.addColorStop(0.85, tone(col, -0.35)); g.addColorStop(1, tone(col, -0.55));
    shadowOn(true); c.fillStyle = g; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); shadowOn(false);
    // Specular glint.
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x - rr * 0.4, y - rr * 0.45, rr * 0.22, rr * 0.13, -0.6, 0, TAU); c.fill();
  }
  function ring(u, v, r, col, w) { line(col, w); c.beginPath(); c.arc(X(u), Y(v), r * s, 0, TAU); c.stroke(); }
  function rect(u, v, w, h, col) {
    const x = X(u), y = Y(v), ww = w * s, hh = h * s;
    if (flat || !hex(col)) { fill(col); c.fillRect(x, y, ww, hh); return; }
    // Box with a lit top edge, a shaded side and a vertical light falloff.
    const g = c.createLinearGradient(x, y, x + ww * 0.4, y + hh);
    g.addColorStop(0, tone(col, 0.22)); g.addColorStop(0.5, col); g.addColorStop(1, tone(col, -0.4));
    shadowOn(true); c.fillStyle = g; c.fillRect(x, y, ww, hh); shadowOn(false);
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(x, y, ww, Math.max(1, hh * 0.08));
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + ww * 0.82, y, ww * 0.18, hh);
  }
  function poly(pts, col) {
    c.beginPath(); pts.forEach(([u, v], i) => i ? c.lineTo(X(u), Y(v)) : c.moveTo(X(u), Y(v))); c.closePath();
    if (flat || !hex(col)) { fill(col); c.fill(); return; }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(([u, v]) => { x0 = Math.min(x0, X(u)); x1 = Math.max(x1, X(u)); y0 = Math.min(y0, Y(v)); y1 = Math.max(y1, Y(v)); });
    const g = c.createLinearGradient(x0, y0, x1 * 0.6 + x0 * 0.4, y1);
    g.addColorStop(0, tone(col, 0.25)); g.addColorStop(0.55, col); g.addColorStop(1, tone(col, -0.42));
    shadowOn(true); c.fillStyle = g; c.fill(); shadowOn(false);
  }
  function seg(u1, v1, u2, v2, col, w) { line(col, w); c.beginPath(); c.moveTo(X(u1), Y(v1)); c.lineTo(X(u2), Y(v2)); c.stroke(); }
  function glow(u, v, r, col, a) { const g = c.createRadialGradient(X(u), Y(v), 0, X(u), Y(v), r * s); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.beginPath(); c.arc(X(u), Y(v), r * s, 0, TAU); c.fill(); }
  /** Soft elliptical contact shadow on the ground under an object. */
  function contact(u, v, rx, ry = rx * 0.22) { const g = c.createRadialGradient(X(u), Y(v), 0, X(u), Y(v), rx * s); g.addColorStop(0, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(X(u), Y(v)); c.scale(1, ry / rx); c.translate(-X(u), -Y(v)); c.fillStyle = g; c.beginPath(); c.arc(X(u), Y(v), rx * s, 0, TAU); c.fill(); c.restore(); }
  function text(str, u, v, size, col) { fill(col); c.font = `${size * s}px sans-serif`; c.textAlign = 'center'; c.fillText(str, X(u), Y(v)); }
  function sky(top, bot) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(0.7, bot); g.addColorStop(1, tone(bot, 0.12)); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  function stars(n, seed = 1) { for (let i = 0; i < n; i++) { const a = 0.4 + 0.6 * Math.abs(Math.sin(t * (1 + rnd(i + seed)) + i)); fill(`rgba(240,246,255,${a})`); c.fillRect(rnd(i * 3 + seed) * W, rnd(i * 7 + seed) * H * 0.55, 1.6, 1.6); } }
  /* Three depth layers: far flakes small, dim and slow; near flakes big, soft-edged and fast (parallax). */
  function snow(n, speed = 1, seed = 3) {
    for (let i = 0; i < n; i++) {
      const z = rnd(i + seed), near = z > 0.85, sz = near ? 3 + z * 4 : 0.6 + z * 2.2, sp = (8 + 50 * z * z) * speed;
      const y = ((rnd(i * 5 + seed) * (H + 40) + t * sp * Math.max(1, s * 0.6)) % (H + 40)) - 20, x = (rnd(i * 11 + seed) * W + Math.sin(t * (0.5 + z) + i) * 14 * z * s + W) % W, r = sz * Math.max(1, s * 0.6);
      if (near) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(250,252,255,0.75)'); g.addColorStop(1, 'rgba(250,252,255,0)'); c.fillStyle = g; }
      else fill(`rgba(240,246,255,${0.3 + 0.6 * z})`);
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
  }
  function ground(v, col = '#E8F0FA') { const y = Y(v), g = c.createLinearGradient(0, y, 0, H); g.addColorStop(0, tone(col, -0.18)); g.addColorStop(0.25, col); g.addColorStop(1, tone(col, -0.12)); c.fillStyle = g; c.fillRect(0, y, W, H - y); const hz = c.createLinearGradient(0, y - 30 * s, 0, y + 8 * s); hz.addColorStop(0, 'rgba(220,232,246,0)'); hz.addColorStop(1, 'rgba(220,232,246,0.28)'); c.fillStyle = hz; c.fillRect(0, y - 30 * s, W, 38 * s); }
  function pine(u, v, h, col = '#1F6B3A') { contact(u, v + h * 0.08, h * 0.45); rect(u - h * 0.05, v - h * 0.02, h * 0.1, h * 0.1, '#5A3A22'); for (let k = 0; k < 4; k++) { const w = h * (0.52 - k * 0.11), y = v - h * (0.2 + k * 0.22); poly([[u - w, y + h * 0.3], [u + w, y + h * 0.3], [u, y - h * 0.1]], tone(col, k * 0.06)); flat = true; poly([[u - w, y + h * 0.3], [u - w * 0.55, y + h * 0.26], [u, y - h * 0.1]], 'rgba(0,0,0,0.18)'); flat = false; } }
  function hill(v, amp, col, ph = 0) { const g0 = c.createLinearGradient(0, Y(v - amp), 0, H); g0.addColorStop(0, tone(col, 0.1)); g0.addColorStop(1, tone(col, -0.3)); c.fillStyle = g0; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) c.lineTo(x, Y(v) + Math.sin(x / W * 4 + ph) * amp * s); c.lineTo(W, H); c.closePath(); c.fill(); }
  function moon(u, v, r) { glow(u, v, r * 3, 'rgba(255,240,200,A)', 0.25); circ(u, v, r, '#FFF4D6'); }
  function room() { sky('#24160C', '#3E2616'); flat = true; const y = Y(60), g = c.createLinearGradient(0, y, 0, H); g.addColorStop(0, '#3E2616'); g.addColorStop(1, '#6A4428'); c.fillStyle = g; c.fillRect(0, y, W, H - y); for (let i = -10; i <= 10; i++) seg(i * 14, 60, i * 60, 200, 'rgba(0,0,0,0.16)', 1.5); for (let k = 1; k < 6; k++) seg(-400, 60 + k * k * 5, 400, 60 + k * k * 5, 'rgba(0,0,0,0.08)', 1); flat = false; const wl = c.createRadialGradient(W / 2, Y(0), 0, W / 2, Y(0), W * 0.8); wl.addColorStop(0, 'rgba(255,170,90,0.12)'); wl.addColorStop(1, 'rgba(0,0,0,0.35)'); c.fillStyle = wl; c.fillRect(0, 0, W, H); }
  function person(u, v, col, hat) { circ(u, v - 26, 7, '#F0C8A0'); poly([[u - 9, v - 18], [u + 9, v - 18], [u + 12, v + 8], [u - 12, v + 8]], col); if (hat) poly([[u - 8, v - 30], [u + 8, v - 30], [u, v - 44]], hat); }
  const B = Math.sin;

  const scenes = [
    // 1 First snow in the pines
    () => { sky('#0A1830', '#1C3A66'); stars(40); moon(90, -95, 14); hill(70, 8, '#DCE8F6'); for (let i = 0; i < 9; i++) pine(-140 + i * 35, 75 + (i % 2) * 6, 70 + (i % 3) * 14); ground(95); snow(120); },
    // 2 The wreath
    () => { sky('#123A24', '#0A2216'); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; circ(B(a + Math.PI / 2) * 70, Math.cos(a + Math.PI / 2) * 70, 18, i % 2 ? '#1F6B3A' : '#2E8B4A'); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2, on = (Math.floor(t * 3) + i) % 3 === 0; circ(Math.cos(a) * 72, B(a) * 72, 5, on ? '#FF3B30' : '#A31F1A'); if (on) glow(Math.cos(a) * 72, B(a) * 72, 14, 'rgba(255,80,60,A)', 0.5); }
      poly([[-20, -78], [0, -66], [20, -78], [20, -58], [0, -66], [-20, -58]], '#D42A2A'); seg(0, -66, -10 + B(t * 2) * 3, -30, '#D42A2A', 5); seg(0, -66, 10 + B(t * 2 + 1) * 3, -30, '#D42A2A', 5); },
    // 3 Gingerbread hop
    () => { sky('#1C3A66', '#2B5A8E'); ground(60, '#E8F0FA'); const hop = Math.abs(B(t * 4)) * 40, x = ((t * 40) % 360) - 180, v = 30 - hop;
      circ(x, v - 32, 13, '#B5652E'); poly([[x - 14, v - 20], [x + 14, v - 20], [x + 16, v + 10], [x - 16, v + 10]], '#B5652E'); seg(x - 14, v - 14, x - 28, v - 22 + B(t * 8) * 6, '#B5652E', 8); seg(x + 14, v - 14, x + 28, v - 22 - B(t * 8) * 6, '#B5652E', 8);
      seg(x - 8, v + 8, x - 12, v + 28, '#B5652E', 9); seg(x + 8, v + 8, x + 12, v + 28, '#B5652E', 9); circ(x - 5, v - 34, 2, '#fff'); circ(x + 5, v - 34, 2, '#fff'); circ(x, v - 12, 2.4, '#2FA84F'); circ(x, v - 3, 2.4, '#D42A2A');
      line('#fff', 1.6); c.beginPath(); c.arc(X(x), Y(v - 30), 5 * s, 0.2, Math.PI - 0.2); c.stroke(); snow(40, 0.6); },
    // 4 Three candles
    () => { sky('#0E1624', '#1A2638'); rect(-120, 60, 240, 20, '#5A3A22'); [-60, 0, 60].forEach((u, i) => { const h = 70 + i * 10; rect(u - 12, 60 - h, 24, h, '#F4EEDC'); const f = B(t * 9 + i * 2) * 2; glow(u, 52 - h, 40, 'rgba(255,190,80,A)', 0.45); poly([[u - 6, 54 - h], [u + 6, 54 - h], [u + f, 30 - h]], '#FFB547'); poly([[u - 3, 54 - h], [u + 3, 54 - h], [u + f * 0.6, 40 - h]], '#FFF4C8'); }); },
    // 5 Building a snowman
    () => { sky('#2B5A8E', '#8FB4DC'); ground(70); const p = Math.min(1, (t % 9) / 6);
      circ(0, 45, 34, '#F4F8FF'); if (p > 0.3) circ(0, 0, 25, '#F4F8FF'); if (p > 0.6) { circ(0, -38, 17, '#F4F8FF'); circ(-6, -42, 2.2, '#1A1A1A'); circ(6, -42, 2.2, '#1A1A1A'); poly([[0, -37], [0, -33], [16, -35]], '#FF8C1A'); }
      if (p > 0.85) { rect(-14, -70, 28, 6, '#1A1A1A'); rect(-9, -92, 18, 22, '#1A1A1A'); seg(-20, -24, 20, -24, '#D42A2A', 6); seg(-22, -5, -55, -25, '#5A3A22', 3); seg(22, -5, 55, -25 + B(t * 3) * 6, '#5A3A22', 3); [-8, 2, 12].forEach(v => circ(0, v, 2.4, '#1A1A1A')); } snow(60, 0.5); },
    // 6 Stockings on the mantle
    () => { room(); rect(-140, -10, 280, 14, '#7A4A2A'); rect(-120, 4, 240, 80, '#4A2C1A'); glow(0, 60, 90, 'rgba(255,150,60,A)', 0.35 + 0.1 * B(t * 7));
      ['#D42A2A', '#2FA84F', '#1E6FD9'].forEach((col, i) => { const u = -70 + i * 70, sw = B(t * 1.5 + i) * 3; rect(u - 12 + sw, 4, 24, 40, col); poly([[u - 12 + sw, 40], [u + 12 + sw, 40], [u + 26 + sw, 54], [u + 4 + sw, 58]], col); rect(u - 14 + sw, 0, 28, 10, '#F4F4F4');
        const pop = Math.max(0, B(t * 2 - i)) * 10; rect(u - 6 + sw, -4 - pop, 12, 10, '#FFC83D'); }); },
    // 7 Reindeer on the ridge
    () => { sky('#06101E', '#173458'); stars(70); moon(-80, -80, 26); hill(50, 14, '#0B1A2C'); const x = ((t * 30) % 380) - 190, v = 40 + B(x / 60) * 8, j = Math.abs(B(t * 5)) * 8, D = '#0B1A2C';
      c.save(); poly([[x - 22, v - 18 - j], [x + 22, v - 18 - j], [x + 18, v - 4 - j], [x - 18, v - 4 - j]], D); seg(x + 18, v - 14 - j, x + 30, v - 34 - j, D, 6); circ(x + 32, v - 36 - j, 6, D);
      seg(x + 30, v - 42 - j, x + 26, v - 58 - j, D, 2); seg(x + 27, v - 52 - j, x + 18, v - 56 - j, D, 2); seg(x + 34, v - 42 - j, x + 40, v - 58 - j, D, 2); seg(x + 38, v - 52 - j, x + 46, v - 56 - j, D, 2);
      [-16, -8, 10, 18].forEach((o, k) => seg(x + o, v - 6 - j, x + o + B(t * 10 + k) * 6, v + 12 - j * 0.3, D, 3)); c.restore(); },
    // 8 The swinging bauble
    () => { sky('#0E2A1C', '#123A24'); const a = B(t * 1.6) * 0.5, px = 0, py = -120, L = 110, bx = px + B(a) * L, by = py + Math.cos(a) * L; seg(px, py, bx, by - 30, '#C9A26A', 1.5);
      rect(bx - 8, by - 36, 16, 8, '#C9A26A'); circ(bx, by, 30, '#D42A2A'); circ(bx - 10, by - 10, 9, 'rgba(255,255,255,0.35)'); seg(bx - 28, by + 4, bx + 28, by + 4, '#FFC83D', 3); for (let k = 0; k < 5; k++) circ(bx - 20 + k * 10, by + 4, 2, '#FFF4C8'); stars(30); },
    // 9 Penguin slide
    () => { sky('#8FB4DC', '#DCE8F6'); poly([[-200, 0], [200, 70], [200, 200], [-200, 200]], '#F4F8FF'); const p = (t * 0.2) % 1, x = -130 + p * 280, v = (x + 200) / 400 * 70 - 12, r = Math.atan2(70, 400);
      c.save(); c.translate(X(x), Y(v)); c.rotate(r + 1.45); c.scale(1.5, 1.5); c.translate(-X(x), -Y(v)); poly([[x - 12, v - 22], [x + 12, v - 22], [x + 14, v + 14], [x - 14, v + 14]], '#1A1A1A'); poly([[x - 8, v - 16], [x + 8, v - 16], [x + 9, v + 12], [x - 9, v + 12]], '#F4F4F4'); circ(x, v - 22, 10, '#1A1A1A'); circ(x - 3, v - 24, 1.8, '#fff'); poly([[x - 3, v - 18], [x + 3, v - 18], [x, v - 12]], '#FF8C1A'); c.restore();
      for (let k = 0; k < 6; k++) circ(x - 30 - k * 9, v + 8 - k * 1.6, 2.5 - k * 0.3, 'rgba(255,255,255,0.8)'); },
    // 10 Hot cocoa
    () => { room(); rect(-60, -10, 100, 80, '#D42A2A'); ring(52, 28, 18, '#D42A2A', 8); rect(-56, -6, 92, 8, '#5A2E14'); [[-30, -12], [-6, -14], [16, -11]].forEach(([u, v], i) => rect(u, v + B(t * 2 + i) * 1.5, 12, 10, '#F4F4F4'));
      for (let k = 0; k < 3; k++) { line(`rgba(255,255,255,${0.35 - 0.1 * k})`, 3); c.beginPath(); for (let j = 0; j <= 20; j++) { const v = -20 - j * 4, u = -20 + k * 20 + B(j / 3 + t * 2 + k) * 6; j ? c.lineTo(X(u), Y(v - ((t * 8) % 8))) : c.moveTo(X(u), Y(v)); } c.stroke(); } },
    // 11 The bells
    () => { sky('#123A24', '#1F6B3A'); [-1, 1].forEach(d => { const a = B(t * 3) * 0.4 * d, u = d * 35; c.save(); c.translate(X(u), Y(-40)); c.rotate(a); c.translate(-X(u), -Y(-40));
      circ(u + B(t * 3) * 6, 34, 7, '#8A6A2A'); c.beginPath(); c.moveTo(X(u - 32), Y(28)); c.bezierCurveTo(X(u - 22), Y(20), X(u - 24), Y(-10), X(u - 18), Y(-26)); c.bezierCurveTo(X(u - 12), Y(-44), X(u + 12), Y(-44), X(u + 18), Y(-26)); c.bezierCurveTo(X(u + 24), Y(-10), X(u + 22), Y(20), X(u + 32), Y(28)); c.closePath();
      const bg = c.createLinearGradient(X(u - 32), 0, X(u + 32), 0); bg.addColorStop(0, '#8A6A10'); bg.addColorStop(0.3, '#FFE38A'); bg.addColorStop(0.55, '#FFC83D'); bg.addColorStop(1, '#6A4E08'); shadowOn(true); c.fillStyle = bg; c.fill(); shadowOn(false);
      c.fillStyle = '#B8902A'; c.beginPath(); c.ellipse(X(u), Y(28), 32 * s, 5 * s, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(X(u), Y(29), 27 * s, 3 * s, 0, 0, TAU); c.fill(); c.restore(); });
      poly([[-20, -50], [0, -40], [20, -50], [20, -32], [0, -40], [-20, -32]], '#D42A2A'); const pulse = (t * 1.5) % 1; ring(0, 0, 60 + pulse * 70, `rgba(255,200,61,${0.5 * (1 - pulse)})`, 2); },
    // 12 Present, unwrapped
    () => { sky('#0E1624', '#1A2638'); const p = (t % 6) / 6, lid = Math.min(1, Math.max(0, (p - 0.3) / 0.2)); rect(-45, -10, 90, 70, '#1E6FD9'); rect(-6, -10, 12, 70, '#FFC83D');
      c.save(); c.translate(X(-50), Y(-10)); c.rotate(-lid * 1.2); c.translate(-X(-50), -Y(-10)); rect(-50, -26, 100, 18, '#2B7FE8'); rect(-6, -26, 12, 18, '#FFC83D'); c.restore();
      if (lid > 0.5) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = (p - 0.5) * 300; circ(Math.cos(a) * r * 0.6, -20 - Math.abs(B(a)) * r, 3, ['#FFC83D', '#2FA84F', '#D42A2A', '#F4F4F4'][i % 4]); } },
    // 13 Lights over the cabin (aurora)
    () => { sky('#04101C', '#0C2236'); stars(60); for (let k = 0; k < 3; k++) { const g = c.createLinearGradient(0, Y(-130), 0, Y(-20)); g.addColorStop(0, 'rgba(60,220,140,0)'); g.addColorStop(0.5, `rgba(60,220,${140 + k * 30},0.35)`); g.addColorStop(1, 'rgba(60,220,140,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, Y(-20));
      for (let x = 0; x <= W; x += 10) c.lineTo(x, Y(-80 + k * 15) + B(x / 70 + t * 0.7 + k) * 25 * s); c.lineTo(W, Y(-20)); c.closePath(); c.fill(); }
      hill(60, 6, '#DCE8F6'); poly([[-40, 40], [40, 40], [40, 70], [-40, 70]], '#5A3A22'); poly([[-50, 42], [50, 42], [0, 10]], '#3A2414'); rect(-12, 50, 14, 12, '#FFC83D'); glow(-5, 56, 30, 'rgba(255,200,80,A)', 0.4); pine(-100, 70, 70); pine(110, 70, 80); },
    // 14 The toy train
    () => { room(); pine(0, 20, 150); const r = 110, a = t * 0.9; for (let k = 0; k < 4; k++) { const b = a - k * 0.28, u = Math.cos(b) * r, v = 60 + B(b) * 22, sc2 = 1 + B(b) * 0.2;
      rect(u - 13 * sc2, v - 14 * sc2, 26 * sc2, 16 * sc2, ['#D42A2A', '#2FA84F', '#1E6FD9', '#FFC83D'][k]); circ(u - 7 * sc2, v + 3 * sc2, 4 * sc2, '#1A1A1A'); circ(u + 7 * sc2, v + 3 * sc2, 4 * sc2, '#1A1A1A'); if (!k) { rect(u - 4, v - 26 * sc2, 7, 12 * sc2, '#1A1A1A'); circ(u + Math.cos(a) * 4, v - 34 * sc2 - ((t * 20) % 15), 5, 'rgba(255,255,255,0.5)'); } } },
    // 15 Skating on the pond
    () => { sky('#2B5A8E', '#8FB4DC'); c.fillStyle = '#BFE0F4'; c.beginPath(); c.ellipse(X(0), Y(50), 160 * s, 45 * s, 0, 0, TAU); c.fill(); const a = t * 0.8, u = B(a) * 90, v = 50 + B(2 * a) * 20;
      for (let k = 1; k < 20; k++) { const b = a - k * 0.05; circ(B(b) * 90, 50 + B(2 * b) * 20 + 14, 1.2, 'rgba(255,255,255,0.6)'); } person(u, v, '#1E6FD9', '#D42A2A'); seg(u - 10, v - 10, u - 22, v - 2, '#1E6FD9', 4); seg(u + 10, v - 10, u + 22, v - 18, '#1E6FD9', 4); seg(u - 4, v + 8, u - 5, v + 14, '#1A1A1A', 3); seg(u + 4, v + 8, u + 8, v + 14, '#1A1A1A', 3); snow(50, 0.4); pine(-140, 10, 70); pine(140, 10, 60); },
    // 16 Lighting the tree
    () => { sky('#0A1830', '#14284A'); pine(0, 80, 230); const p = (t % 8) / 6; for (let i = 0; i < 30; i++) { const v = 70 - (i / 30) * 160, w = (80 - (i / 30) * 70) * (i % 2 ? 1 : -1) * 0.9 * rnd(i + 4), on = (70 - v) / 160 < p;
      if (on) { const col = ['rgba(255,200,61,A)', 'rgba(255,80,60,A)', 'rgba(80,170,255,A)', 'rgba(80,220,120,A)'][i % 4]; glow(w, v, 9, col, 0.7 + 0.3 * B(t * 5 + i)); circ(w, v, 2.6, '#FFF4C8'); } else circ(w, v, 2.2, '#24402E'); }
      if (p > 1) { glow(0, -98, 40, 'rgba(255,220,100,A)', 0.6); poly([0, 1, 2, 3, 4].flatMap(k => [[B(k * 1.2566) * 14, -98 - Math.cos(k * 1.2566) * 14], [B(k * 1.2566 + 0.628) * 6, -98 - Math.cos(k * 1.2566 + 0.628) * 6]]), '#FFD23D'); } },
    // 17 Snow globe
    () => { sky('#14284A', '#1C3A66'); rect(-60, 70, 120, 26, '#5A3A22'); const sh = B(t * 10) * Math.max(0, 1 - (t % 6)) * 6; c.save(); c.beginPath(); c.arc(X(sh), Y(0), 80 * s, 0, TAU); c.clip(); sky('#2B5A8E', '#8FB4DC');
      ground(50); pine(sh - 25, 55, 60); pine(sh + 25, 55, 45); rect(sh - 10, 30, 20, 20, '#D42A2A'); for (let i = 0; i < 70; i++) { const k = (t % 6), y = Y(-80 + ((rnd(i) * 160 + k * 25 * (0.5 + rnd(i + 9))) % 160)), x = X(sh - 80 + rnd(i * 3) * 160); fill('#fff'); c.fillRect(x, y, 2, 2); } c.restore();
      ring(sh, 0, 80, 'rgba(255,255,255,0.5)', 2); circ(sh - 30, -40, 12, 'rgba(255,255,255,0.18)'); },
    // 18 Polar bear in a scarf
    () => { sky('#1C3A66', '#8FB4DC'); ground(60); const b = B(t * 2) * 2; c.fillStyle = '#F4F4F4'; c.beginPath(); c.ellipse(X(0), Y(30 + b), 70 * s, 40 * s, 0, 0, TAU); c.fill(); circ(55, -5 + b, 26, '#F4F4F4'); circ(42, -26 + b, 7, '#F4F4F4'); circ(66, -28 + b, 7, '#F4F4F4');
      circ(62, -6 + b, 2.6, '#1A1A1A'); circ(76, 2 + b, 4, '#1A1A1A'); seg(36, 12 + b, 72, 14 + b, '#D42A2A', 9); seg(42, 14 + b, 30 + B(t * 3) * 6, 46 + b, '#D42A2A', 8); seg(40, 14 + b, 34, 22 + b, '#2FA84F', 2); [-45, -15, 15, 40].forEach(u => rect(u - 8, 55 + b, 16, 18, '#F4F4F4')); snow(60, 0.6); },
    // 19 The workshop
    () => { room(); rect(-120, 40, 240, 16, '#7A4A2A'); rect(-30, 14, 40, 26, '#D42A2A'); circ(-22, 42, 6, '#1A1A1A'); circ(2, 42, 6, '#1A1A1A'); const a = -0.6 + Math.abs(B(t * 5)) * 1.1;
      c.save(); c.translate(X(60), Y(-10)); c.rotate(a); c.translate(-X(60), -Y(-10)); seg(60, -10, 20, -10, '#8A5A2A', 6); rect(12, -22, 16, 24, '#5A5A5A'); c.restore(); if (Math.abs(B(t * 5)) < 0.15) for (let k = 0; k < 6; k++) circ(14 + B(k) * 16, 10 - Math.abs(Math.cos(k)) * 16, 2, '#FFC83D'); person(90, 20, '#2FA84F', '#2FA84F'); },
    // 20 Carollers
    () => { sky('#0A1830', '#1C3A66'); stars(40); ground(60); [-60, 0, 60].forEach((u, i) => { person(u, 40 + B(t * 2 + i) * 2, ['#1E6FD9', '#2FA84F', '#D42A2A'][i], '#F4F4F4'); rect(u - 8, 20, 16, 12, '#F4EEDC'); });
      for (let k = 0; k < 8; k++) { const p = ((t * 0.4 + k / 8) % 1), u = -80 + k * 22 + B(t + k) * 10, v = -10 - p * 120; text(k % 2 ? '\u266A' : '\u266B', u, v, 16, `rgba(255,220,100,${1 - p})`); } glow(-100, 30, 30, 'rgba(255,190,80,A)', 0.5); seg(-100, 30, -100, 60, '#3A2414', 3); },
    // 21 By the fire
    () => { room(); rect(-110, -40, 220, 120, '#7A4A2A'); rect(-80, -10, 160, 90, '#1A0E08'); glow(0, 60, 110, 'rgba(255,140,40,A)', 0.55 + 0.1 * B(t * 9));
      for (let k = 0; k < 7; k++) { const u = -45 + k * 15, h = 40 + 20 * Math.abs(B(t * (3 + k * 0.7) + k)); poly([[u - 12, 66], [u + 12, 66], [u + B(t * 6 + k) * 5, 66 - h]], k % 2 ? '#FF8C1A' : '#FFC83D'); } rect(-60, 64, 120, 12, '#5A3A22');
      for (let i = 0; i < 10; i++) { const p = (t * 0.6 + i / 10) % 1; circ(-30 + rnd(i) * 60 + B(t * 3 + i) * 6, 60 - p * 90, 1.6, `rgba(255,200,80,${1 - p})`); } },
    // 22 Star biscuits
    () => { room(); rect(-90, -60, 180, 140, '#3A3A3A'); rect(-70, -40, 140, 90, '#1A0E08'); glow(0, 5, 70, 'rgba(255,150,50,A)', 0.4 + 0.1 * B(t * 2)); rect(-60, 30, 120, 4, '#9A9A9A');
      for (let k = 0; k < 4; k++) { const u = -45 + k * 30, done = Math.min(1, t / 6), col = `rgb(${200 + 30 * done | 0},${150 - 40 * done | 0},${80 - 40 * done | 0})`; poly([0, 1, 2, 3, 4].flatMap(j => [[u + B(j * 1.2566) * 12, 18 - Math.cos(j * 1.2566) * 12], [u + B(j * 1.2566 + 0.628) * 5, 18 - Math.cos(j * 1.2566 + 0.628) * 5]]), col); }
      circ(70, -50, 5, '#FFC83D'); text(t > 6 ? 'DING' : '', 0, -70, 16, '#FFC83D'); },
    // 23 Loading the sleigh
    () => { sky('#0A1830', '#173458'); stars(50); ground(60); poly([[-80, 30], [40, 30], [60, 0], [70, 0], [60, 50], [-70, 50]], '#D42A2A'); seg(-80, 62, 70, 62, '#FFC83D', 3); seg(-60, 50, -60, 62, '#FFC83D', 3); seg(40, 50, 40, 62, '#FFC83D', 3);
      const n = Math.min(6, Math.floor(t / 1.2)); for (let k = 0; k < n; k++) rect(-70 + (k % 3) * 30, 6 - Math.floor(k / 3) * 20, 24, 20, ['#2FA84F', '#1E6FD9', '#FFC83D'][k % 3]);
      const p = (t % 1.2) / 1.2; if (n < 6) rect(120 - p * 150, -60 + Math.pow(p - 0.5, 2) * 160, 24, 20, ['#2FA84F', '#1E6FD9', '#FFC83D'][n % 3]); person(130, 40, '#2FA84F', '#2FA84F'); snow(40, 0.5); },
    // 24 Christmas Eve on the rooftop
    () => { sky('#06101E', '#14284A'); stars(80); moon(100, -100, 20); poly([[-150, 30], [150, 30], [110, -30], [-110, -30]], '#2A3A52'); rect(-160, 30, 320, 120, '#1E2A3C'); rect(-70, 60, 24, 22, '#FFC83D'); rect(40, 60, 24, 22, '#FFC83D'); rect(30, -70, 34, 50, '#7A3A2A');
      const p = (t % 8) / 8, v = p < 0.4 ? -110 + p * 100 : -70 + (p - 0.4) * 160; c.save(); c.beginPath(); c.rect(0, 0, W, Y(-70)); c.clip(); rect(36, v - 24, 22, 24, '#D42A2A'); circ(47, v - 30, 8, '#F0C8A0'); poly([[39, v - 34], [55, v - 34], [60, v - 48]], '#D42A2A'); circ(60, v - 48, 3, '#F4F4F4'); rect(36, v - 14, 22, 4, '#F4F4F4'); c.restore();
      rect(26, -74, 42, 8, '#8A4A32'); snow(70, 0.6); },
    // 25 Christmas Day: the nativity first, Santa small in the far sky
    () => { sky('#04101C', '#14284A'); stars(90, 7); const pulse = 0.6 + 0.4 * B(t * 1.5); glow(0, -115, 90, 'rgba(255,230,150,A)', 0.5 * pulse);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; seg(Math.cos(a) * -18, -115 + B(a) * -18, Math.cos(a) * 18, -115 + B(a) * 18, '#FFF4C8', 2); } circ(0, -115, 6, '#FFF8E0'); line('rgba(255,240,180,0.18)', 22); c.beginPath(); c.moveTo(X(0), Y(-110)); c.lineTo(X(0), Y(20)); c.stroke();
      // Distant Santa crossing high above, kept small so the stable stays the focus.
      const sp = (t * 0.06) % 1, su = -190 + sp * 380, sv = -150 + B(t) * 3; rect(su - 6, sv - 3, 12, 5, '#D42A2A'); circ(su + 1, sv - 6, 2.2, '#D42A2A'); for (let k = 0; k < 3; k++) circ(su + 10 + k * 7, sv - 2, 2, '#7A4A2A'); seg(su + 4, sv - 2, su + 26, sv - 2, 'rgba(255,200,61,0.6)', 0.6);
      hill(70, 6, '#0B1A2C'); poly([[-110, 0], [110, 0], [0, -60]], '#5A3A22'); rect(-95, 0, 190, 80, '#3E2616'); rect(-80, 10, 160, 70, '#2A1A10'); glow(0, 50, 80, 'rgba(255,190,90,A)', 0.45);
      rect(-26, 52, 52, 16, '#8A6A2A'); seg(-30, 52, 30, 52, '#C9A26A', 3); circ(0, 48, 7, '#F0C8A0'); rect(-10, 46, 20, 8, '#F4EEDC'); glow(0, 48, 24, 'rgba(255,240,180,A)', 0.4 * pulse);
      person(-48, 62, '#1E6FD9', null); poly([[-58, 32], [-38, 32], [-36, 46], [-60, 46]], '#2B5A8E'); person(48, 62, '#7A4A2A', null); seg(62, 30, 66, 72, '#8A5A2A', 3);
      c.fillStyle = '#9A8A7A'; c.beginPath(); c.ellipse(X(-80), Y(70), 16 * s, 9 * s, 0, 0, TAU); c.fill(); circ(-94, 64, 6, '#9A8A7A'); c.fillStyle = '#E8E0D4'; c.beginPath(); c.ellipse(X(82), Y(72), 14 * s, 8 * s, 0, 0, TAU); c.fill(); circ(94, 68, 5, '#E8E0D4'); },
  ];

  return {
    TITLES,
    title: (d) => TITLES[d - 1] || '',
    /** Paint day [day] (1–25) at time t (seconds). */
    draw(ctx, w, h, time, day) { c = ctx; W = w; H = h; t = time; s = Math.min(W, H) / 320; flat = false; c.save(); (scenes[day - 1] || scenes[0])(); shadowOn(false); c.restore();
      // Lens: vignette for depth.
      const v = c.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)'); c.fillStyle = v; c.fillRect(0, 0, W, H); },
  };
})();
if (typeof window !== 'undefined') window.Advent = Advent;
