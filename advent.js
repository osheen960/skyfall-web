/* Skyfall advent calendar: 25 real-time 3D scenes (three.js, WebGL), one per day, 1–25 December.
   Shared by the web app and the Android app (copied into the APK's assets and played in a WebView).
   Advent.mount(el, day) builds the scene inside el and returns { stop() }. Call Advent.ready() first to load three.js.
   No pinks or purples. Day 25: the nativity, with Santa small and far off in the sky. */
'use strict';
const Advent = (() => {
  const TITLES = [
    'First snow in the pines', 'The wreath', 'Gingerbread hop', 'Three candles', 'Building a snowman',
    'Stockings on the mantle', 'Reindeer on the ridge', 'The swinging bauble', 'Penguin slide', 'Hot cocoa',
    'The bells', 'Present, unwrapped', 'Lights over the cabin', 'The toy train', 'Skating on the pond',
    'Lighting the tree', 'Snow globe', 'Polar bear in a scarf', 'The workshop', 'Carollers',
    'By the fire', 'Star biscuits', 'Loading the sleigh', 'Christmas Eve on the rooftop', 'Christmas Day: the nativity',
  ];

  function mount(el, day, opts = {}) {
    const T = window.THREE, cameo = !!opts.cameo;   // cameo: transparent overlay, just the subject (no sky, ground or room)
    const W = () => el.clientWidth || 300, H = () => el.clientHeight || 300;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: cameo, powerPreference: cameo ? 'low-power' : 'high-performance' });
    renderer.setPixelRatio(Math.min(cameo ? 1.5 : 2, window.devicePixelRatio || 1)); if (cameo) renderer.setClearColor(0x000000, 0);
    renderer.setSize(W(), H());
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = T.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block'; renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';

    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(38, W() / H(), 0.1, 400);
    const ups = [];   // per-frame updaters: (t, dt) => void

    /* ---------- kit ---------- */
    const rnd = (() => { let s = day * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
    const M = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, flatShading: !!o.flat, side: o.side ?? T.FrontSide });
    function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; }
    const group = (parent = scene, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    function sky(top, bottom, fogNear = 20, fogFar = 90) {
      if (cameo) return;
      const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; scene.background = tx; scene.fog = new T.Fog(new T.Color(bottom), fogNear, fogFar);
    }
    function lights(o = {}) {
      scene.add(new T.HemisphereLight(o.sky ?? 0x9fbfe6, o.ground ?? 0x2a3040, o.hemi ?? 0.7));
      const d = new T.DirectionalLight(o.key ?? 0xdfe8ff, o.keyI ?? 1.6); d.position.set(...(o.keyPos ?? [-8, 14, 10]));
      d.castShadow = true; d.shadow.mapSize.set(1024, 1024); const sc = d.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.far = 60; d.shadow.bias = -0.0008; d.shadow.radius = 4;
      scene.add(d); return d;
    }
    function point(color, intensity, dist, x, y, z, shadow = false) { const l = new T.PointLight(color, intensity, dist, 2); l.position.set(x, y, z); l.castShadow = shadow; if (shadow) { l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.002; } scene.add(l); return l; }
    function ground(color = 0xe9f1fb, size = 140, bump = 0.35) {
      if (cameo) return new T.Group();
      const g = new T.PlaneGeometry(size, size, 90, 90); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, (Math.sin(x * 0.35) * Math.cos(z * 0.3) + Math.sin(x * 0.11 + z * 0.17) * 2) * bump); }
      g.computeVertexNormals(); return mesh(g, M(color, { r: 0.92 }), 0, 0, 0, scene, false);
    }
    function soft() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
    const SOFT = soft();
    const glowSprite = (color, size, opacity = 1, add = true) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: SOFT, color, transparent: true, opacity, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); sp.scale.set(size, size, 1); return sp; };
    function snowfall(n = 1600, box = [40, 22, 40], speed = 1, size = 0.16, cy = 0) {
      if (cameo) { n = Math.round(n / 5); box = [18, 10, 6]; }
      const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), ph = new Float32Array(n);
      for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * box[0]; pos[i * 3 + 1] = rnd() * box[1] + cy; pos[i * 3 + 2] = (rnd() - 0.5) * box[2]; ph[i] = rnd() * 6.28; }
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      const pts = new T.Points(g, new T.PointsMaterial({ size, map: SOFT, transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.95 })); scene.add(pts);
      ups.push((t, dt) => { for (let i = 0; i < n; i++) { let y = pos[i * 3 + 1] - dt * (0.9 + (i % 7) * 0.12) * speed; if (y < cy) y += box[1]; pos[i * 3 + 1] = y; pos[i * 3] += Math.sin(t * 0.8 + ph[i]) * dt * 0.25; } g.attributes.position.needsUpdate = true; });
      return pts;
    }
    function stars(n = 900, r = 150) { if (cameo) return null; const g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rnd() * 6.28, e = 0.08 + rnd() * 1.3; p[i * 3] = Math.cos(a) * Math.cos(e) * r; p[i * 3 + 1] = Math.sin(e) * r; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; } g.setAttribute('position', new T.BufferAttribute(p, 3)); const s = new T.Points(g, new T.PointsMaterial({ size: 0.9, map: SOFT, transparent: true, depthWrite: false, fog: false, color: 0xf4f8ff })); scene.add(s); ups.push(t => { s.material.opacity = 0.75 + 0.25 * Math.sin(t * 2); }); return s; }
    function moon(x, y, z, r = 4) { if (cameo) return null; const m = mesh(new T.SphereGeometry(r, 32, 16), new T.MeshBasicMaterial({ color: 0xfff4d6, fog: false }), x, y, z, scene, false); const halo = glowSprite(0xfff0c8, r * 7, 0.45); halo.position.copy(m.position); scene.add(halo); return m; }
    function pine(x, z, h = 4, parent = scene, snowy = true) {
      const g = group(parent, x, 0, z), green = M(0x1f6b3a, { r: 0.8, flat: true }), white = M(0xf4f8ff, { r: 0.9, flat: true });
      mesh(new T.CylinderGeometry(h * 0.05, h * 0.07, h * 0.25, 8), M(0x5a3a22, { r: 0.9 }), 0, h * 0.12, 0, g);
      for (let k = 0; k < 4; k++) { const r = h * (0.36 - k * 0.07), y = h * (0.3 + k * 0.17); mesh(new T.ConeGeometry(r, h * 0.36, 9), green, 0, y + h * 0.15, 0, g); if (snowy) mesh(new T.ConeGeometry(r * 0.55, h * 0.12, 9), white, 0, y + h * 0.29, 0, g); }
      g.rotation.y = rnd() * 6; return g;
    }
    function forest(n, rMin, rMax, hMin = 3, hMax = 7) { if (cameo) return; for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = rMin + rnd() * (rMax - rMin); pine(Math.cos(a) * r, Math.sin(a) * r, hMin + rnd() * (hMax - hMin)); } }
    function starShape(ro = 1, ri = 0.42, n = 5) { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? ri : ro; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return s; }
    function star(size, color = 0xffd23d, ei = 2.5) { const g = new T.ExtrudeGeometry(starShape(size, size * 0.42), { depth: size * 0.25, bevelEnabled: true, bevelSize: size * 0.06, bevelThickness: size * 0.06, bevelSegments: 2 }); g.center(); return new T.Mesh(g, M(color, { e: color, ei, r: 0.3, m: 0.2 })); }
    function gift(w, h, d, color, ribbon = 0xffc83d, parent = scene) {
      const g = group(parent); mesh(new T.BoxGeometry(w, h, d), M(color, { r: 0.45 }), 0, h / 2, 0, g);
      const rb = M(ribbon, { r: 0.3, m: 0.4 }); mesh(new T.BoxGeometry(w * 1.01, h * 1.01, d * 0.16), rb, 0, h / 2, 0, g); mesh(new T.BoxGeometry(w * 0.16, h * 1.01, d * 1.01), rb, 0, h / 2, 0, g);
      const bow = new T.TorusGeometry(Math.min(w, d) * 0.16, Math.min(w, d) * 0.05, 8, 20); mesh(bow, rb, -w * 0.12, h + w * 0.08, 0, g).rotation.z = 0.6; mesh(bow, rb, w * 0.12, h + w * 0.08, 0, g).rotation.z = -0.6;
      return g;
    }
    /** A figure: robe, shoulders, head, optional pointed hat. */
    function figure(color, parent = scene, x = 0, z = 0, scale = 1, hat = null, skin = 0xf0c8a0) {
      const g = group(parent, x, 0, z); g.scale.setScalar(scale);
      mesh(new T.CylinderGeometry(0.32, 0.62, 1.7, 20), M(color, { r: 0.75 }), 0, 0.85, 0, g);
      mesh(new T.SphereGeometry(0.34, 24, 16), M(color, { r: 0.75 }), 0, 1.65, 0, g).scale.set(1.25, 0.6, 1.1);
      const head = mesh(new T.SphereGeometry(0.3, 24, 16), M(skin, { r: 0.55 }), 0, 2.05, 0, g);
      if (hat) { mesh(new T.ConeGeometry(0.3, 0.55, 16), M(hat, { r: 0.7 }), 0, 2.45, 0, g).rotation.z = -0.25; mesh(new T.SphereGeometry(0.08, 10, 8), M(0xf4f4f4), 0.12, 2.68, 0, g); mesh(new T.TorusGeometry(0.29, 0.06, 8, 20), M(0xf4f4f4, { r: 0.9 }), 0, 2.22, 0, g).rotation.x = Math.PI / 2; }
      g.userData.head = head; return g;
    }
    function room(wall = 0x3a2416, floor = 0x6a4428) {
      if (cameo) { scene.add(new T.HemisphereLight(0xffe6c8, 0x2a1a10, 0.9)); const k = new T.DirectionalLight(0xfff0dc, 1.2); k.position.set(-6, 10, 8); scene.add(k); return; }
      sky('#1a0f08', '#2a180c', 18, 60);
      const f = mesh(new T.PlaneGeometry(60, 60), M(floor, { r: 0.7 }), 0, 0, 0, scene, false); f.rotation.x = -Math.PI / 2;
      for (let i = -15; i <= 15; i++) mesh(new T.BoxGeometry(0.04, 0.01, 60), M(0x3e2616), i * 0.9, 0.005, 0, scene, false);
      mesh(new T.PlaneGeometry(60, 30), M(wall, { r: 0.95 }), 0, 15, -6, scene, false);
      scene.add(new T.HemisphereLight(0xffd6a8, 0x1a0f08, 0.35));
    }
    function bokeh(n = 40, z = -14, spread = 26, cols = [0xffc83d, 0xff4b3a, 0x4fa8ff, 0x58d68d]) { if (cameo) return; for (let i = 0; i < n; i++) { const sp = glowSprite(cols[i % cols.length], 0.8 + rnd() * 1.8, 0.55); sp.position.set((rnd() - 0.5) * spread, rnd() * 12 - 1, z - rnd() * 6); scene.add(sp); const ph = rnd() * 6; ups.push(t => { sp.material.opacity = 0.35 + 0.3 * Math.sin(t * 1.3 + ph); }); } }
    function flame(x, y, z, size = 1, parent = scene, light = true) {
      const g = group(parent, x, y, z);
      const outer = mesh(new T.SphereGeometry(0.12 * size, 16, 12), new T.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.9 }), 0, 0.12 * size, 0, g, false); outer.scale.set(1, 2.4, 1);
      const inner = mesh(new T.SphereGeometry(0.07 * size, 12, 10), new T.MeshBasicMaterial({ color: 0xfff4c8 }), 0, 0.09 * size, 0, g, false); inner.scale.set(1, 2, 1);
      const halo = glowSprite(0xffb547, 1.4 * size, 0.6); halo.position.y = 0.18 * size; g.add(halo);
      let l = null; if (light) { l = new T.PointLight(0xffa64d, 3 * size, 9 * size, 2); l.position.set(0, 0.3 * size, 0); g.add(l); }
      const ph = rnd() * 9; ups.push(t => { const f = 1 + 0.12 * Math.sin(t * 17 + ph) + 0.08 * Math.sin(t * 29 + ph * 2); outer.scale.set(f, 2.4 * f, f); outer.rotation.z = Math.sin(t * 7 + ph) * 0.12; if (l) l.intensity = 3 * size * f; });
      return g;
    }
    function smoke(x, y, z, color = 0xffffff, rate = 1, rise = 1.2, n = 40, op = 0.45) {
      const sps = []; for (let i = 0; i < n; i++) { const sp = glowSprite(color, 1, 0, false); scene.add(sp); sps.push({ sp, life: i / n }); }
      ups.push((t, dt) => sps.forEach(o => { o.life = (o.life + dt * 0.35 * rate) % 1; const L = o.life; o.sp.position.set(x + Math.sin(L * 6 + t) * 0.25 * L, y + L * 3 * rise, z); const s = 0.3 + L * 1.4; o.sp.scale.set(s, s, 1); o.sp.material.opacity = op * Math.sin(L * Math.PI); }));
    }
    function reindeer(parent = scene, color = 0x7a4a2a) {
      const g = group(parent), mat = M(color, { r: 0.8 }), dark = M(0x2a1a10), ant = M(0xc9a26a, { r: 0.6 });
      mesh(new T.CapsuleGeometry(0.42, 1.3, 8, 16), mat, 0, 1.5, 0, g).rotation.z = Math.PI / 2;
      mesh(new T.CapsuleGeometry(0.18, 0.7, 6, 10), mat, 0.85, 2.1, 0, g).rotation.z = -0.6;
      mesh(new T.CapsuleGeometry(0.2, 0.45, 6, 12), mat, 1.25, 2.55, 0, g).rotation.z = Math.PI / 2 - 0.3;
      mesh(new T.SphereGeometry(0.08, 10, 8), dark, 1.6, 2.42, 0, g);
      [-1, 1].forEach(sd => { const a = group(g, 1.15, 2.75, sd * 0.15); mesh(new T.CylinderGeometry(0.03, 0.04, 0.7, 6), ant, 0, 0.3, 0, a).rotation.z = 0.35; mesh(new T.CylinderGeometry(0.025, 0.03, 0.35, 6), ant, -0.15, 0.45, sd * 0.1, a).rotation.z = 1.1; mesh(new T.CylinderGeometry(0.025, 0.03, 0.3, 6), ant, 0.02, 0.55, sd * 0.12, a).rotation.z = -0.5; });
      const legs = []; [[-0.6, -0.22], [-0.6, 0.22], [0.6, -0.22], [0.6, 0.22]].forEach(([lx, lz]) => { const leg = group(g, lx, 1.3, lz); mesh(new T.CylinderGeometry(0.07, 0.06, 1.2, 8), mat, 0, -0.6, 0, leg); mesh(new T.CylinderGeometry(0.08, 0.08, 0.12, 8), dark, 0, -1.2, 0, leg); legs.push(leg); });
      g.userData.walk = (t, sp = 6) => legs.forEach((l, i) => { l.rotation.z = Math.sin(t * sp + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * 0.45; });
      return g;
    }
    function lathe(points, mat, x = 0, y = 0, z = 0, parent = scene, seg = 48) { return mesh(new T.LatheGeometry(points.map(([a, b]) => new T.Vector2(a, b)), seg), mat, x, y, z, parent); }
    function textSprite(str, color = '#ffd23d', size = 1) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '96px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 18; g.fillText(str, 64, 70); const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); sp.scale.set(size, size, 1); scene.add(sp); return sp; }
    let camPath = () => { cam.position.set(0, 4, 14); cam.lookAt(0, 2, 0); };

    /* ---------- the 25 scenes ---------- */
    const S = [
      // 1 First snow in the pines: a slow glide through a moonlit forest.
      () => { sky('#06142a', '#2b4f7e', 12, 70); lights({ key: 0xbcd2ff, keyI: 1.2, keyPos: [-10, 18, -14], hemi: 0.55 }); stars(); moon(-30, 40, -90, 5); ground(); if (cameo) { [-2.5, 0, 2.5].forEach((x, i) => pine(x, -i * 0.5, 3 + i)); } else for (let i = 0; i < 80; i++) { const x = (rnd() < 0.5 ? -1 : 1) * (3.5 + rnd() * 30), z = 20 - rnd() * 60; pine(x, z, 3 + rnd() * 5); }
        snowfall(2200, [40, 20, 40]); if (cameo) camPath = t => { cam.position.set(Math.sin(t * 0.3) * 4, 3.5, 11); cam.lookAt(0, 2.2, 0); }; else camPath = t => { const z = 18 - (t * 0.6) % 26; cam.position.set(Math.sin(t * 0.2) * 1.2, 2.2, z); cam.lookAt(Math.sin(t * 0.1) * 3, 2.4, z - 12); }; },
      // 2 The wreath: hundreds of needles, glowing berries, a satin bow; slowly turning.
      () => { sky('#0b2416', '#123a24', 30, 80); lights({ key: 0xfff0dc, keyI: 1.4, keyPos: [-6, 8, 12], hemi: 0.4 }); bokeh(36, -10);
        const w = group(scene, 0, 3, 0), greens = [0x1f6b3a, 0x2e8b4a, 0x175a2e].map(c => M(c, { r: 0.7 }));
        for (let i = 0; i < 420; i++) { const a = rnd() * 6.28, r = 2.2 + (rnd() - 0.5) * 0.9, n = mesh(new T.ConeGeometry(0.09, 0.75, 5), greens[i % 3], Math.cos(a) * r, Math.sin(a) * r, (rnd() - 0.5) * 0.7, w); n.rotation.set(rnd() * 3, rnd() * 3, a + Math.PI / 2 + (rnd() - 0.5)); }
        const berries = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + rnd() * 0.2, r = 2.2 + (rnd() - 0.5) * 0.6; berries.push(mesh(new T.SphereGeometry(0.13, 16, 12), M(0xc81e1e, { r: 0.25, e: 0xff2a1a, ei: 0 }), Math.cos(a) * r, Math.sin(a) * r, 0.35, w)); }
        const bow = M(0xc81e1e, { r: 0.35, m: 0.1 }); [-1, 1].forEach(sd => { const l = mesh(new T.TorusGeometry(0.42, 0.13, 12, 32), bow, sd * 0.45, 2.55, 0.45, w); l.scale.set(1, 0.65, 0.5); l.rotation.z = sd * 0.3; mesh(new T.BoxGeometry(0.3, 1.3, 0.05), bow, sd * 0.3, 1.8, 0.45, w).rotation.z = sd * 0.25; });
        mesh(new T.SphereGeometry(0.2, 16, 12), bow, 0, 2.55, 0.5, w);
        ups.push(t => { w.rotation.y = Math.sin(t * 0.4) * 0.35; berries.forEach((b, i) => { b.material.emissiveIntensity = (Math.sin(t * 2.5 + i * 1.7) > 0.6) ? 1.6 : 0.05; }); });
        camPath = () => { cam.position.set(0, 3.2, 9.5); cam.lookAt(0, 3, 0); }; },
      // 3 Gingerbread hop: an iced biscuit bounding through the snow.
      () => { sky('#1c3a66', '#8fb4dc', 15, 70); lights({ keyI: 1.8 }); ground(0xeef4fc); forest(30, 9, 40); snowfall(1200);
        const head = new T.Shape(); head.absarc(0, 1.55, 0.42, 0, Math.PI * 2); const body = new T.Shape(); body.moveTo(-0.35, 1.2); body.lineTo(-1.0, 1.05); body.quadraticCurveTo(-1.15, 0.85, -0.95, 0.75); body.lineTo(-0.4, 0.8); body.lineTo(-0.55, 0.0); body.quadraticCurveTo(-0.45, -0.15, -0.25, -0.05); body.lineTo(0, 0.45); body.lineTo(0.25, -0.05); body.quadraticCurveTo(0.45, -0.15, 0.55, 0); body.lineTo(0.4, 0.8); body.lineTo(0.95, 0.75); body.quadraticCurveTo(1.15, 0.85, 1.0, 1.05); body.lineTo(0.35, 1.2); body.closePath();
        const gb = group(), ex = { depth: 0.22, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 4 }, ginger = M(0xb5652e, { r: 0.75 });
        mesh(new T.ExtrudeGeometry(body, ex), ginger, 0, 0, 0, gb); mesh(new T.ExtrudeGeometry(head, ex), ginger, 0, 0, 0, gb);
        const icing = M(0xffffff, { r: 0.4 }); [-0.15, 0.15].forEach(x => mesh(new T.SphereGeometry(0.06, 12, 8), M(0x2a1a10), x, 1.65, 0.3, gb));
        mesh(new T.TorusGeometry(0.18, 0.03, 8, 20, Math.PI), icing, 0, 1.5, 0.3, gb).rotation.z = Math.PI;
        [0.95, 0.75].forEach((y, i) => mesh(new T.SphereGeometry(0.085, 14, 10), M(i ? 0x2fa84f : 0xd42a2a, { r: 0.3 }), 0, y, 0.3, gb));
        [-1, 1].forEach(sd => { mesh(new T.TorusGeometry(0.12, 0.025, 6, 16, Math.PI), icing, sd * 0.85, 0.92, 0.3, gb).rotation.z = sd > 0 ? 0 : Math.PI; });
        ups.push(t => { const ph = (t * 1.6) % 1, x = ((t * 1.2) % 16) - 8; gb.position.set(x, Math.sin(ph * Math.PI) * 1.6, 0); gb.rotation.y = Math.sin(t * 0.7) * 0.5; gb.rotation.z = Math.sin(ph * Math.PI * 2) * 0.15; const sq = ph < 0.08 || ph > 0.92 ? 0.85 : 1; gb.scale.set(1.3 / Math.sqrt(sq), 1.3 * sq, 1.3); });
        camPath = () => { cam.position.set(0, 2.6, 11); cam.lookAt(0, 1.6, 0); }; },
      // 4 Three candles on a dark shelf, flames lighting the greenery.
      () => { room(0x1e1610, 0x3e2616); mesh(new T.BoxGeometry(9, 0.3, 2.4), M(0x5a3a22, { r: 0.6 }), 0, 1, 0);
        [-2, 0, 2].forEach((x, i) => { const h = 2 + i * 0.5; lathe([[0, 0], [0.42, 0], [0.42, h - 0.05], [0.38, h], [0.05, h - 0.06], [0, h - 0.06]], M(0xf4eedc, { r: 0.5 }), x, 1.15, 0.2); mesh(new T.CylinderGeometry(0.02, 0.02, 0.18, 6), M(0x1a1a1a), x, 1.15 + h, 0.2); flame(x, 1.2 + h, 0.2, 1, scene, true); });
        for (let i = 0; i < 40; i++) mesh(new T.ConeGeometry(0.06, 0.6, 5), M(0x1f6b3a, { r: 0.8 }), (rnd() - 0.5) * 7, 1.25, 0.6 + rnd() * 0.5).rotation.set(Math.PI / 2 + (rnd() - 0.5), rnd() * 6, 0);
        for (let i = 0; i < 7; i++) mesh(new T.SphereGeometry(0.12, 16, 12), M(0xc81e1e, { r: 0.2, m: 0.3 }), (rnd() - 0.5) * 6, 1.3, 0.9);
        camPath = t => { cam.position.set(Math.sin(t * 0.15) * 2.5, 3.2, 8); cam.lookAt(0, 2.4, 0); }; },
      // 5 Building a snowman: the snowballs roll in and stack, then the hat lands.
      () => { sky('#2b5a8e', '#bcd4ec', 18, 80); lights({ keyI: 2 }); ground(); forest(40, 9, 45); snowfall(1400, [40, 20, 40], 0.6);
        const snowM = M(0xf8fbff, { r: 0.85 }), sm = group(); const b1 = mesh(new T.SphereGeometry(1.3, 40, 30), snowM, 0, 1.2, 0, sm), b2 = mesh(new T.SphereGeometry(0.95, 40, 30), snowM, 0, 3.0, 0, sm), b3 = mesh(new T.SphereGeometry(0.68, 40, 30), snowM, 0, 4.35, 0, sm);
        const coal = M(0x111111, { r: 0.4 }); [-0.22, 0.22].forEach(x => mesh(new T.SphereGeometry(0.07, 12, 8), coal, x, 0.15, 0.6, b3)); mesh(new T.ConeGeometry(0.08, 0.6, 16), M(0xff8c1a, { r: 0.5 }), 0, 0, 0.88, b3).rotation.x = Math.PI / 2;
        for (let i = 0; i < 5; i++) mesh(new T.SphereGeometry(0.045, 8, 6), coal, (i - 2) * 0.12, -0.28 + Math.abs(i - 2) * 0.05, 0.6, b3);
        const hat = group(sm, 0, 5, 0); mesh(new T.CylinderGeometry(0.75, 0.75, 0.07, 32), coal, 0, 0, 0, hat); mesh(new T.CylinderGeometry(0.48, 0.5, 0.85, 32), coal, 0, 0.45, 0, hat); mesh(new T.CylinderGeometry(0.51, 0.51, 0.14, 32), M(0xc81e1e), 0, 0.12, 0, hat);
        mesh(new T.TorusGeometry(0.66, 0.15, 12, 32), M(0xc81e1e, { r: 0.8 }), 0, 3.78, 0, sm).rotation.x = Math.PI / 2; mesh(new T.BoxGeometry(0.3, 0.9, 0.12), M(0xc81e1e, { r: 0.8 }), 0.4, 3.35, 0.6, sm).rotation.z = 0.2;
        [-1, 1].forEach(sd => { mesh(new T.CylinderGeometry(0.04, 0.06, 1.8, 6), M(0x5a3a22), sd * 1.5, 3.4, 0, sm).rotation.z = sd * -1.0; });
        for (let i = 0; i < 3; i++) mesh(new T.SphereGeometry(0.08, 12, 8), coal, 0, 2.7 + i * 0.35, 0.9, sm);
        ups.push(t => { const p = (t % 12) / 12, e = x => Math.max(0, Math.min(1, x)); b2.position.y = 3.0 + 6 * (1 - e((p - 0.08) / 0.15)) ** 2; b3.position.y = 4.35 + 6 * (1 - e((p - 0.25) / 0.15)) ** 2; hat.position.y = 5 + 5 * (1 - e((p - 0.45) / 0.12)) ** 2; hat.rotation.z = (1 - e((p - 0.45) / 0.12)) * 1.2; b1.scale.setScalar(0.4 + 0.6 * e(p / 0.08)); });
        camPath = t => { cam.position.set(Math.sin(t * 0.25) * 9, 3.5, Math.cos(t * 0.25) * 9); cam.lookAt(0, 2.6, 0); }; },
      // 6 Stockings on the mantle, firelight underneath.
      () => { room(0x3a2416); mesh(new T.BoxGeometry(8, 4.5, 1.4), M(0x7a3a2a, { r: 0.9 }), 0, 2.25, -5.6); mesh(new T.BoxGeometry(4.2, 2.8, 0.1), M(0x0e0806), 0, 1.4, -4.86); point(0xffb36a, 5, 12, 0, 3.5, -1); mesh(new T.BoxGeometry(9, 0.35, 2), M(0x5a3a22, { r: 0.5 }), 0, 4.6, -4.6);
        [-0.8, 0, 0.8].forEach(x => flame(x, 0.3, -4.6, 2.2, scene, x === 0)); mesh(new T.CylinderGeometry(0.18, 0.18, 3, 10), M(0x3a2414), 0, 0.25, -4.6).rotation.z = Math.PI / 2;
        const sk = new T.Shape(); sk.moveTo(-0.45, 0); sk.lineTo(0.45, 0); sk.lineTo(0.45, -1.6); sk.quadraticCurveTo(0.45, -2.2, 1.1, -2.2); sk.quadraticCurveTo(1.5, -2.2, 1.4, -2.7); sk.lineTo(0.1, -2.7); sk.quadraticCurveTo(-0.45, -2.7, -0.45, -2.0); sk.closePath();
        const socks = [0xc81e1e, 0x1f7a3a, 0x1e5fb8].map((col, i) => { const g = group(scene, -2.6 + i * 2.6, 4.45, -3.55); mesh(new T.ExtrudeGeometry(sk, { depth: 0.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }), M(col, { r: 0.85 }), 0, 0, 0, g); mesh(new T.BoxGeometry(1.1, 0.45, 0.55), M(0xf4f4f4, { r: 0.95 }), 0, -0.2, 0.18, g); gift(0.5, 0.5, 0.4, [0xffc83d, 0x2fa84f, 0xc81e1e][i], 0xf4f4f4, g).position.set(0, -0.2, 0.15); return g; });
        ups.push(t => socks.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.2 + i) * 0.05; }));
        camPath = t => { cam.position.set(Math.sin(t * 0.12) * 1.5, 3.2, 7.5); cam.lookAt(0, 2.5, -4); }; },
      // 7 Reindeer crossing a moonlit ridge.
      () => { sky('#040d1a', '#173458', 25, 120); lights({ key: 0xa8c4ff, keyI: 1.1, keyPos: [10, 16, -20], hemi: 0.35 }); stars(1400); moon(0, 16, -80, 11); ground(0xdce8f6, 160, 0.8);
        forest(20, 20, 55, 4, 9); const herd = [0, 1, 2].map(i => { const r = reindeer(); r.scale.setScalar(0.9 - i * 0.12); return r; });
        ups.push(t => herd.forEach((r, i) => { const x = ((t * 1.4 + i * 3.2) % 34) - 17; r.position.set(x, 0.1 + Math.abs(Math.sin(t * 6 + i)) * 0.08, -6 + i * 0.8); r.userData.walk(t + i); }));
        camPath = () => { cam.position.set(0, 2.2, 8); cam.lookAt(0, 3.5, -10); }; },
      // 8 The swinging bauble on a pine bough, bokeh behind.
      () => { sky('#0a1c12', '#0e2a1c', 30, 80); lights({ key: 0xfff4e0, keyI: 1.8, keyPos: [-5, 8, 10], hemi: 0.35 }); bokeh(60, -8, 30);
        const bough = group(scene, 0, 6.2, 0); mesh(new T.CylinderGeometry(0.08, 0.12, 9, 8), M(0x4a3020), 0, 0, 0, bough).rotation.z = Math.PI / 2;
        for (let i = 0; i < 160; i++) mesh(new T.ConeGeometry(0.05, 0.8, 5), M(0x1f6b3a, { r: 0.7 }), (rnd() - 0.5) * 9, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.4, bough).rotation.set((rnd() - 0.5) * 2, 0, Math.PI / 2 + (rnd() - 0.5) * 1.6);
        const pend = group(bough, 0, 0, 0.1); mesh(new T.CylinderGeometry(0.01, 0.01, 2.2, 4), M(0xc9a26a, { m: 0.8, r: 0.3 }), 0, -1.1, 0, pend); mesh(new T.CylinderGeometry(0.16, 0.16, 0.25, 16), M(0xc9a26a, { m: 0.9, r: 0.25 }), 0, -2.3, 0, pend);
        const ball = mesh(new T.SphereGeometry(1.1, 64, 48), new T.MeshPhysicalMaterial({ color: 0xb01818, metalness: 0.55, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }), 0, -3.45, 0, pend);
        mesh(new T.TorusGeometry(1.1, 0.04, 8, 64), M(0xffc83d, { m: 0.9, r: 0.2 }), 0, -3.45, 0, pend).rotation.x = Math.PI / 2;
        point(0xffc87a, 6, 12, 2.5, 4, 3); point(0x5aa8ff, 3, 12, -3, 2, 2);
        ups.push(t => { pend.rotation.z = Math.sin(t * 1.4) * 0.35; ball.rotation.y = t * 0.6; });
        camPath = t => { cam.position.set(Math.sin(t * 0.2) * 1.5, 3.2, 7.5); cam.lookAt(0, 3, 0); }; },
      // 9 Penguin belly-sliding down an icy slope.
      () => { sky('#7fa8d8', '#dfeaf6', 20, 90); lights({ keyI: 2.1 }); const slopeA = 0.16, slope = group(); slope.rotation.z = slopeA; const gnd = ground(0xf2f7fd, 160, 0.15); scene.remove(gnd); slope.add(gnd); forest(18, 18, 45); snowfall(900, [40, 20, 40], 0.5);
        const ice = mesh(new T.PlaneGeometry(40, 3.2), new T.MeshPhysicalMaterial({ color: 0xcfe8fa, roughness: 0.05, metalness: 0.1, clearcoat: 1 }), 0, 0.06, 0, slope, false); ice.rotation.x = -Math.PI / 2;
        const pg = group(slope), black = M(0x15181d, { r: 0.5 }), white = M(0xf4f4f4, { r: 0.6 }), orange = M(0xff8c1a, { r: 0.5 });
        mesh(new T.CapsuleGeometry(0.55, 0.9, 12, 24), black, 0, 0, 0, pg).rotation.z = Math.PI / 2; mesh(new T.CapsuleGeometry(0.45, 0.8, 12, 24), white, 0, -0.14, 0, pg).rotation.z = Math.PI / 2;
        mesh(new T.SphereGeometry(0.45, 24, 16), black, -1.0, 0.25, 0, pg); mesh(new T.ConeGeometry(0.1, 0.35, 12), orange, -1.45, 0.22, 0, pg).rotation.z = Math.PI / 2;
        [-1, 1].forEach(sd => { mesh(new T.SphereGeometry(0.08, 10, 8), white, -1.25, 0.38, sd * 0.25, pg); mesh(new T.SphereGeometry(0.04, 8, 6), black, -1.3, 0.38, sd * 0.27, pg); mesh(new T.BoxGeometry(0.9, 0.06, 0.25), black, 0.1, 0.05, sd * 0.6, pg).rotation.y = sd * 0.3; mesh(new T.BoxGeometry(0.35, 0.06, 0.25), orange, 1.0, -0.3, sd * 0.2, pg); });
        const spray = []; for (let i = 0; i < 30; i++) { const sp = glowSprite(0xffffff, 0.3, 0, false); slope.add(sp); spray.push({ sp, l: i / 30 }); }
        ups.push((t, dt) => { const p = (t * 0.08) % 1, x = 13 - p * 26; pg.position.set(x, 0.6, 0); pg.rotation.x = Math.sin(t * 6) * 0.06; spray.forEach(o => { o.l = (o.l + dt * 1.5) % 1; o.sp.position.set(x + 1 + o.l * 2, 0.2 + Math.sin(o.l * Math.PI) * 0.6, (o.l - 0.5) * 1.2 * Math.sin(o.l * 9)); o.sp.material.opacity = 0.8 * (1 - o.l); }); });
        camPath = () => { cam.position.set(0, 3, 13); cam.lookAt(0, 0.6, 0); }; },
      // 10 Hot cocoa with marshmallows and curling steam.
      () => { room(0x2a1a10, 0x4a2c1a); mesh(new T.CylinderGeometry(5, 5, 0.3, 64), M(0x6a4428, { r: 0.55 }), 0, 0.15, 0); lights({ key: 0xffe0b8, keyI: 1.2, keyPos: [-6, 10, 6], hemi: 0.2 }); point(0xffb36a, 8, 16, 3, 5, 4, true);
        const red = new T.MeshPhysicalMaterial({ color: 0xb81c1c, roughness: 0.18, clearcoat: 1, side: T.DoubleSide }); lathe([[0, 0], [1.05, 0], [1.1, 0.1], [1.15, 2.2], [1.05, 2.2], [1.0, 0.25], [0, 0.25]], red, 0, 0.3, 0);
        mesh(new T.TorusGeometry(0.55, 0.13, 16, 32, Math.PI * 1.2), red, 1.2, 1.5, 0).rotation.z = -Math.PI * 0.6;
        mesh(new T.CircleGeometry(1.03, 48), M(0x4a2410, { r: 0.25 }), 0, 2.3, 0).rotation.x = -Math.PI / 2;
        const mm = [[-0.4, 0.1], [0.3, -0.3], [0.15, 0.45], [-0.25, -0.45]].map(([x, z], i) => { const m = mesh(new T.BoxGeometry(0.42, 0.32, 0.42), M(0xfcf8f0, { r: 0.95 }), x, 2.38, z); m.rotation.y = i; return m; });
        smoke(0, 2.6, 0, 0xffffff, 0.7, 1, 24, 0.12);
        ups.push(t => mm.forEach((m, i) => { m.position.y = 2.38 + Math.sin(t * 1.4 + i) * 0.04; m.rotation.y = i + Math.sin(t * 0.5 + i) * 0.2; }));
        camPath = t => { cam.position.set(Math.sin(t * 0.18) * 5.5, 4.2, Math.cos(t * 0.18) * 5.5); cam.lookAt(0, 1.8, 0); }; },
      // 11 The bells: two polished bells ringing on a ribbon.
      () => { sky('#0b2416', '#1f6b3a', 30, 80); lights({ key: 0xfff4e0, keyI: 2, keyPos: [-5, 9, 10], hemi: 0.4 }); bokeh(40, -9); point(0xffd28a, 6, 14, 3, 6, 4);
        const gold = new T.MeshPhysicalMaterial({ color: 0xffc83d, metalness: 0.9, roughness: 0.18, clearcoat: 0.6, side: T.DoubleSide }), prof = [[0, 1.6], [0.25, 1.6], [0.45, 1.45], [0.6, 1.0], [0.75, 0.4], [1.05, 0.05], [1.1, 0], [1.0, 0], [0.7, 0.35], [0.55, 0.95], [0.4, 1.35], [0, 1.4]];
        const bells = [-1, 1].map(sd => { const g = group(scene, sd * 0.9, 4.5, 0); lathe(prof, gold, 0, -1.6, 0, g); mesh(new T.SphereGeometry(0.2, 16, 12), M(0x8a6a2a, { m: 0.7, r: 0.3 }), 0, -1.55, 0, g); return g; });
        const ribbon = M(0xc81e1e, { r: 0.35 }); [-1, 1].forEach(sd => mesh(new T.TorusGeometry(0.5, 0.14, 12, 32), ribbon, sd * 0.55, 4.7, 0.2).scale.set(1, 0.6, 0.5)); mesh(new T.SphereGeometry(0.22, 16, 12), ribbon, 0, 4.7, 0.25);
        const sparks = []; for (let i = 0; i < 30; i++) { const sp = glowSprite(0xffe38a, 0.2); scene.add(sp); sparks.push({ sp, a: rnd() * 6.28, l: rnd() }); }
        ups.push((t, dt) => { bells.forEach((g, i) => { g.rotation.z = Math.sin(t * 3.2 + i * Math.PI) * 0.45; }); sparks.forEach(o => { o.l = (o.l + dt * 0.5) % 1; const r = 1 + o.l * 4; o.sp.position.set(Math.cos(o.a) * r, 3.5 + Math.sin(o.a) * r * 0.6, 0.5); const s = 0.25 * (1 - o.l); o.sp.scale.set(s, s, 1); o.sp.material.opacity = 1 - o.l; }); });
        camPath = t => { cam.position.set(Math.sin(t * 0.2) * 1.5, 3.5, 8); cam.lookAt(0, 3.4, 0); }; },
      // 12 Present, unwrapped: the lid lifts, light spills out, confetti bursts.
      () => { room(0x14202e, 0x2a3a52); lights({ key: 0xdfe8ff, keyI: 1.4, hemi: 0.3 }); const box = group(); mesh(new T.BoxGeometry(2.4, 2, 2.4), M(0x1e5fb8, { r: 0.4 }), 0, 1, 0, box); const rb = M(0xffc83d, { r: 0.25, m: 0.5 }); mesh(new T.BoxGeometry(2.42, 2.01, 0.35), rb, 0, 1, 0, box); mesh(new T.BoxGeometry(0.35, 2.01, 2.42), rb, 0, 1, 0, box);
        const lid = group(scene, 0, 2, 0); mesh(new T.BoxGeometry(2.6, 0.45, 2.6), M(0x2a72d4, { r: 0.4 }), 0, 0.22, 0, lid); mesh(new T.BoxGeometry(2.62, 0.46, 0.36), rb, 0, 0.22, 0, lid); mesh(new T.BoxGeometry(0.36, 0.46, 2.62), rb, 0, 0.22, 0, lid); [-1, 1].forEach(sd => { mesh(new T.TorusGeometry(0.4, 0.1, 10, 24), rb, sd * 0.35, 0.65, 0, lid).rotation.z = sd * 0.6; });
        const glowL = point(0xffe6a0, 0, 12, 0, 2.6, 0); const beam = mesh(new T.CylinderGeometry(0.9, 1.15, 5, 32, 1, true), new T.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }), 0, 4.5, 0, scene, false);
        const conf = [], cols = [0xffc83d, 0x2fa84f, 0xc81e1e, 0x4fa8ff, 0xf4f4f4]; for (let i = 0; i < 120; i++) { const m = mesh(new T.PlaneGeometry(0.12, 0.2), new T.MeshStandardMaterial({ color: cols[i % 5], side: T.DoubleSide, roughness: 0.4, metalness: 0.3 }), 0, -5, 0, scene, false); conf.push({ m, v: new T.Vector3((rnd() - 0.5) * 5, 5 + rnd() * 5, (rnd() - 0.5) * 5), r: rnd() * 10 }); }
        ups.push((t, dt) => { const p = (t % 9) / 9, o = Math.max(0, Math.min(1, (p - 0.2) / 0.12)); lid.position.set(o * 2.2, 2 + o * 2.6 - o * o * 1.6, 0); lid.rotation.z = -o * 0.9; glowL.intensity = o * 10; beam.material.opacity = o * 0.22 * (p < 0.85 ? 1 : (1 - p) / 0.15);
          conf.forEach(c => { if (p < 0.3) { c.m.position.set(0, -5, 0); c.pos = null; return; } if (!c.pos) { c.pos = new T.Vector3(0, 2, 0); c.vel = c.v.clone(); } c.vel.y -= dt * 6; c.vel.multiplyScalar(0.99); c.pos.addScaledVector(c.vel, dt); if (c.pos.y < 0.05) { c.pos.y = 0.05; c.vel.set(0, 0, 0); } c.m.position.copy(c.pos); c.m.rotation.set(t * c.r, t * c.r * 0.7, 0); }); });
        camPath = t => { cam.position.set(Math.sin(t * 0.2) * 7, 4.5, Math.cos(t * 0.2) * 7); cam.lookAt(0, 2, 0); }; },
      // 13 Lights over the cabin: an aurora rippling above a snowed-in hut.
      () => { sky('#020a14', '#0c2236', 30, 120); lights({ key: 0x9fc4ff, keyI: 0.7, keyPos: [-10, 14, -12], hemi: 0.3 }); stars(1600); ground(0xdce8f6); forest(50, 9, 50, 4, 9);
        const au = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, uniforms: { t: { value: 0 } },
          vertexShader: 'varying vec2 vUv; uniform float t; void main(){ vUv=uv; vec3 p=position; p.z += sin(p.x*0.08+t*0.6)*6.0 + sin(p.x*0.21+t*0.9)*2.0; p.y += sin(p.x*0.05+t*0.4)*2.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);} ',
          fragmentShader: 'varying vec2 vUv; uniform float t; void main(){ float band = smoothstep(0.0,0.35,vUv.y)*smoothstep(1.0,0.4,vUv.y); float stripes = 0.6+0.4*sin(vUv.x*80.0+t*2.0)*sin(vUv.x*23.0-t); vec3 col = mix(vec3(0.15,0.95,0.55), vec3(0.25,0.75,1.0), vUv.y); gl_FragColor = vec4(col, band*stripes*0.55); }' });
        [0, 1].forEach(k => { mesh(new T.PlaneGeometry(160, 22, 160, 1), au, 0, 24 + k * 6, -60 - k * 15, scene, false).rotation.x = 0.25; }); ups.push(t => { au.uniforms.t.value = t; });
        const cab = group(scene, 0, 0, -2), log = M(0x5a3a22, { r: 0.85 }); for (let i = 0; i < 7; i++) { [1.8, -1.8].forEach(z => mesh(new T.CylinderGeometry(0.22, 0.22, 5, 10), log, 0, 0.25 + i * 0.42, z, cab).rotation.z = Math.PI / 2); [2.3, -2.3].forEach(x => mesh(new T.CylinderGeometry(0.22, 0.22, 3.8, 10), log, x, 0.45 + i * 0.42, 0, cab).rotation.x = Math.PI / 2); }
        const roof = mesh(new T.CylinderGeometry(0.01, 3.3, 2.2, 4, 1), M(0xeef4fc, { r: 0.9, flat: true }), 0, 4.1, 0, cab); roof.rotation.y = Math.PI / 4; roof.scale.set(1.25, 1, 0.95);
        mesh(new T.PlaneGeometry(0.9, 0.8), new T.MeshBasicMaterial({ color: 0xffc860 }), 0.8, 1.6, 2.03, cab, false); point(0xffb347, 4, 10, 0.8, 1.6, 0.8); mesh(new T.BoxGeometry(0.6, 1.4, 0.6), M(0x6a4a3a), -1.2, 4.4, 0, cab); smoke(-1.2, 5.1, -2, 0xc8d4e4, 0.5, 1.4, 30);
        camPath = t => { cam.position.set(Math.sin(t * 0.07) * 4, 2.4, 13); cam.lookAt(0, 5, -10); }; },
      // 14 The toy train circling the tree.
      () => { room(0x2a1a10); lights({ key: 0xffe8c8, keyI: 1, hemi: 0.25 }); point(0xffb36a, 6, 20, 4, 6, 6, true); const tree = pine(0, 0, 7, scene, false); for (let i = 0; i < 40; i++) { const a = rnd() * 6.28, h = 1 + rnd() * 4.8, r = (7 - h) * 0.33, col = [0xffc83d, 0xc81e1e, 0x4fa8ff, 0x58d68d][i % 4]; mesh(new T.SphereGeometry(0.1, 10, 8), M(col, { e: col, ei: 1.5 }), Math.cos(a) * r, h + 0.8, Math.sin(a) * r, tree); }
        const R = 3.6; [R, R + 0.5].forEach(r => { mesh(new T.TorusGeometry(r, 0.05, 6, 96), M(0x9a9a9a, { m: 0.8, r: 0.3 }), 0, 0.06, 0).rotation.x = Math.PI / 2; });
        const cars = [0xc81e1e, 0x1f7a3a, 0x1e5fb8, 0xffc83d].map((col, k) => { const g = group(); mesh(new T.BoxGeometry(0.9, 0.5, 0.55), M(col, { r: 0.35, m: 0.2 }), 0, 0.45, 0, g); [-0.3, 0.3].forEach(x => [-0.3, 0.3].forEach(z => { mesh(new T.CylinderGeometry(0.15, 0.15, 0.06, 16), M(0x1a1a1a, { m: 0.5 }), x, 0.17, z, g).rotation.x = Math.PI / 2; }));
          if (!k) { mesh(new T.CylinderGeometry(0.25, 0.25, 0.9, 16), M(col, { r: 0.35, m: 0.2 }), 0.15, 0.6, 0, g).rotation.z = Math.PI / 2; mesh(new T.CylinderGeometry(0.1, 0.14, 0.4, 12), M(0x1a1a1a), 0.4, 1.0, 0, g); mesh(new T.BoxGeometry(0.4, 0.5, 0.55), M(0x1a1a1a), -0.3, 0.95, 0, g); } else gift(0.4, 0.35, 0.35, [0xffc83d, 0xc81e1e, 0x2fa84f][k % 3], 0xf4f4f4, g).position.set(0, 0.7, 0); return g; });
        const puffs = []; for (let i = 0; i < 18; i++) { const sp = glowSprite(0xffffff, 0.5, 0, false); scene.add(sp); puffs.push({ sp, l: i / 18 }); }
        ups.push((t, dt) => { cars.forEach((g, k) => { const a = -t * 0.5 + k * 0.3, r = R + 0.25; g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.rotation.y = -a; }); const hp = cars[0].position; puffs.forEach(o => { o.l = (o.l + dt * 0.6) % 1; if (o.l < dt * 0.6 || !o.o) o.o = hp.clone(); o.sp.position.set(o.o.x, 1.3 + o.l * 2, o.o.z); const s = 0.3 + o.l * 0.9; o.sp.scale.set(s, s, 1); o.sp.material.opacity = 0.6 * (1 - o.l); }); });
        camPath = t => { cam.position.set(Math.sin(t * 0.1) * 12, 5.5, Math.cos(t * 0.1) * 12); cam.lookAt(0, 2.2, 0); }; },
      // 15 Skating on the pond: a skater carving figure-eights on mirrored ice.
      () => { sky('#2b5a8e', '#c4d8ee', 20, 90); lights({ keyI: 2 }); ground(); forest(40, 15, 45); snowfall(900, [40, 20, 40], 0.4);
        mesh(new T.CircleGeometry(9, 64), new T.MeshPhysicalMaterial({ color: 0xbfe0f4, roughness: 0.06, metalness: 0.2, clearcoat: 1 }), 0, 0.9, 0, scene, false).rotation.x = -Math.PI / 2;
        const sk = figure(0x1e5fb8, scene, 0, 0, 0.9, 0xc81e1e); const trail = []; for (let i = 0; i < 80; i++) { const d = mesh(new T.CircleGeometry(0.05, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), 0, 0.92, 0, scene, false); d.rotation.x = -Math.PI / 2; trail.push(d); }
        ups.push(t => { const a = t * 0.6, x = Math.sin(a) * 5, z = Math.sin(2 * a) * 2.5, dx = Math.cos(a) * 5, dz = Math.cos(2 * a) * 5; sk.position.set(x, 0.9, z); sk.rotation.y = Math.atan2(dx, dz); sk.rotation.z = -Math.cos(2 * a) * 0.18; trail.forEach((d, i) => { const b = a - i * 0.03; d.position.set(Math.sin(b) * 5, 0.92, Math.sin(2 * b) * 2.5); d.material.opacity = 0.6 * (1 - i / 80); }); });
        camPath = t => { cam.position.set(Math.sin(t * 0.08) * 12, 5.5, Math.cos(t * 0.08) * 12); cam.lookAt(0, 1.6, 0); }; },
      // 16 Lighting the tree: bulbs come on from the bottom up, then the star.
      () => { room(0x1a1410, 0x3e2616); lights({ key: 0xffe8c8, keyI: 0.5, hemi: 0.2 }); const tree = pine(0, 0, 9, scene, false); tree.rotation.y = 0; const bulbs = [];
        for (let i = 0; i < 90; i++) { const h = 1.4 + (i / 90) * 6.8, a = i * 2.4, r = (9 - h) * 0.36 + 0.05, col = [0xffc83d, 0xff3020, 0x4fa8ff, 0x58d68d][i % 4]; const b = mesh(new T.SphereGeometry(0.09, 10, 8), M(col, { e: col, ei: 0 }), Math.cos(a) * r, h, Math.sin(a) * r, tree, false); b.userData.h = h; bulbs.push(b); }
        const st = star(0.6); st.position.set(0, 9.1, 0); tree.add(st); const stL = point(0xffe08a, 0, 14, 0, 9, 0.5); for (let i = 0; i < 4; i++) gift(1, 0.8, 1, [0xc81e1e, 0x1e5fb8, 0x2fa84f, 0xffc83d][i], 0xf4f4f4).position.set(Math.cos(i * 1.6) * 2, 0, Math.sin(i * 1.6) * 2 + 1);
        const lamp = point(0xffb36a, 4, 18, 0, 3, 3);
        ups.push(t => { const p = (t % 12) / 9; bulbs.forEach((b, i) => { const on = (b.userData.h - 1.4) / 6.8 < p; b.material.emissiveIntensity = on ? 1.4 + 0.6 * Math.sin(t * 3 + i) : 0; }); const sOn = p > 1 ? 1 : 0; st.material.emissiveIntensity = 0.2 + sOn * 3; stL.intensity = sOn * 6; st.rotation.y = t * 0.8; lamp.intensity = 1.5 + Math.min(1, p) * 3; });
        camPath = t => { cam.position.set(Math.sin(t * 0.12) * 11, 5, Math.cos(t * 0.12) * 11); cam.lookAt(0, 4.2, 0); }; },
      // 17 Snow globe: a glass dome with a tiny village, shaken every few seconds.
      () => { room(0x14202e, 0x2a3a52); lights({ key: 0xdfe8ff, keyI: 1.5, hemi: 0.4 }); point(0xffd28a, 5, 14, 3, 5, 4);
        const gl = group(); lathe([[0, 0], [2.4, 0], [2.6, 0.2], [2.4, 1.3], [2.1, 1.4], [0, 1.4]], M(0x5a3a22, { r: 0.45 }), 0, 0, 0, gl); const inside = group(gl, 0, 1.4, 0);
        mesh(new T.CylinderGeometry(2.0, 2.0, 0.3, 48), M(0xf4f8ff, { r: 0.9 }), 0, 0.15, 0, inside); pine(-0.8, -0.2, 1.8, inside); pine(0.9, 0.3, 1.4, inside); const hs = group(inside, 0.2, 0.3, -0.6); mesh(new T.BoxGeometry(0.8, 0.6, 0.6), M(0xc81e1e), 0, 0.3, 0, hs); mesh(new T.ConeGeometry(0.62, 0.45, 4), M(0xf4f8ff), 0, 0.82, 0, hs).rotation.y = Math.PI / 4; mesh(new T.PlaneGeometry(0.2, 0.2), new T.MeshBasicMaterial({ color: 0xffc860 }), 0, 0.3, 0.31, hs, false);
        mesh(new T.SphereGeometry(2.3, 64, 48), new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1, clearcoatRoughness: 0 }), 0, 3.0, 0, gl, false);
        const n = 300, g = new T.BufferGeometry(), pos = new Float32Array(n * 3), vel = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(pos, 3)); const flakes = new T.Points(g, new T.PointsMaterial({ size: 0.12, map: SOFT, transparent: true, depthWrite: false })); flakes.position.y = 3; gl.add(flakes);
        for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * 2.5; pos[i * 3 + 1] = -1.4; pos[i * 3 + 2] = (rnd() - 0.5) * 2.5; }
        let last = -10; ups.push((t, dt) => { const k = Math.floor(t / 7); if (k !== last) { last = k; for (let i = 0; i < n; i++) { vel[i * 3] = (rnd() - 0.5) * 3; vel[i * 3 + 1] = 2 + rnd() * 4; vel[i * 3 + 2] = (rnd() - 0.5) * 3; } }
          const shake = Math.max(0, 1 - (t % 7) * 2); gl.position.x = Math.sin(t * 40) * 0.12 * shake; gl.rotation.z = Math.sin(t * 30) * 0.05 * shake;
          for (let i = 0; i < n; i++) { const j = i * 3; vel[j + 1] -= dt * 2.2; vel[j] *= 0.985; vel[j + 2] *= 0.985; vel[j + 1] *= 0.985; if (vel[j + 1] < -0.35) vel[j + 1] = -0.35; pos[j] += vel[j] * dt + Math.sin(t + i) * dt * 0.1; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt; const r = Math.hypot(pos[j], pos[j + 1], pos[j + 2]); if (r > 2.1) { pos[j] *= 2.1 / r; pos[j + 1] *= 2.1 / r; pos[j + 2] *= 2.1 / r; } if (pos[j + 1] < -1.25) { pos[j + 1] = -1.25; vel[j] = vel[j + 2] = 0; } } g.attributes.position.needsUpdate = true; });
        camPath = t => { cam.position.set(Math.sin(t * 0.15) * 8, 4.5, Math.cos(t * 0.15) * 8); cam.lookAt(0, 2.6, 0); }; },
      // 18 Polar bear in a scarf, lumbering across the ice.
      () => { sky('#1c3a66', '#c4d8ee', 20, 90); lights({ keyI: 2 }); ground(0xf2f7fd); snowfall(1400); for (let i = 0; i < 8; i++) mesh(new T.DodecahedronGeometry(1 + rnd() * 2, 0), M(0xdcecf8, { r: 0.3, flat: true }), (rnd() - 0.5) * 40, 0.3, -10 - rnd() * 20).scale.y = 0.6;
        const bear = group(), fur = M(0xf8f6f0, { r: 0.95 }), dark = M(0x15181d, { r: 0.4 });
        mesh(new T.CapsuleGeometry(1.0, 1.8, 12, 24), fur, 0, 1.6, 0, bear).rotation.z = Math.PI / 2; mesh(new T.SphereGeometry(0.75, 32, 24), fur, 1.75, 2.1, 0, bear); mesh(new T.CapsuleGeometry(0.32, 0.35, 8, 16), fur, 2.35, 1.95, 0, bear).rotation.z = Math.PI / 2;
        mesh(new T.SphereGeometry(0.12, 12, 8), dark, 2.72, 2.0, 0, bear); [-1, 1].forEach(sd => { mesh(new T.SphereGeometry(0.07, 10, 8), dark, 2.15, 2.35, sd * 0.35, bear); mesh(new T.SphereGeometry(0.2, 16, 12), fur, 1.55, 2.75, sd * 0.45, bear); });
        const legs = [[-0.9, -0.5], [-0.9, 0.5], [0.9, -0.5], [0.9, 0.5]].map(([x, z]) => { const l = group(bear, x, 1.2, z); mesh(new T.CapsuleGeometry(0.33, 0.7, 8, 16), fur, 0, -0.55, 0, l); return l; });
        const scarf = M(0xc81e1e, { r: 0.85 }); const sc = mesh(new T.TorusGeometry(0.62, 0.2, 12, 32), scarf, 1.4, 2.05, 0, bear); sc.rotation.y = Math.PI / 2; sc.rotation.x = 0.3; const tail = mesh(new T.BoxGeometry(0.35, 1.2, 0.12), scarf, 1.2, 1.4, 0.7, bear);
        for (let i = 0; i < 3; i++) mesh(new T.BoxGeometry(0.36, 0.08, 0.13), M(0x2fa84f), 1.2, 1.1 + i * 0.3, 0.72, bear);
        ups.push(t => { const x = ((t * 0.8) % 30) - 15; bear.position.set(x, Math.abs(Math.sin(t * 2.4)) * 0.06, 0); legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 2.4 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.35; }); tail.rotation.z = Math.sin(t * 2.4) * 0.25; });
        camPath = t => { const x = ((t * 0.8) % 30) - 15; cam.position.set(x * 0.6 + 2, 3.5, 11); cam.lookAt(x * 0.8, 1.6, 0); }; },
      // 19 The workshop: a hammer tapping a toy into shape, sparks flying, lamp swinging.
      () => { room(0x3a2416); lights({ key: 0xffe0b8, keyI: 0.5, hemi: 0.2 }); const lampG = group(scene, 0, 7.5, 0); mesh(new T.CylinderGeometry(0.01, 0.01, 2.5, 4), M(0x1a1a1a), 0, -1.25, 0, lampG); mesh(new T.ConeGeometry(0.7, 0.6, 24, 1, true), M(0x2a5a3a, { side: T.DoubleSide }), 0, -2.6, 0, lampG); const lamp = new T.PointLight(0xffd090, 12, 16, 2); lamp.castShadow = true; lamp.position.set(0, -2.8, 0); lampG.add(lamp);
        mesh(new T.BoxGeometry(8, 0.35, 3), M(0x7a4a2a, { r: 0.6 }), 0, 2.2, 0); [-3.5, 3.5].forEach(x => mesh(new T.BoxGeometry(0.3, 2.2, 2.6), M(0x5a3a22), x, 1.1, 0));
        const toy = group(scene, -0.3, 2.4, 0.3); mesh(new T.BoxGeometry(1.4, 0.6, 0.8), M(0xc81e1e, { r: 0.35 }), 0, 0.35, 0, toy); mesh(new T.BoxGeometry(0.6, 0.5, 0.75), M(0xc81e1e, { r: 0.35 }), -0.3, 0.85, 0, toy); [-0.45, 0.45].forEach(x => [-0.42, 0.42].forEach(z => { mesh(new T.CylinderGeometry(0.2, 0.2, 0.12, 16), M(0x1a1a1a), x, 0.08, z, toy).rotation.x = Math.PI / 2; }));
        const ham = group(scene, 2.4, 3.0, 0.3); mesh(new T.CylinderGeometry(0.07, 0.08, 2, 10), M(0x8a5a2a), -1, 0, 0, ham).rotation.z = Math.PI / 2; mesh(new T.BoxGeometry(0.35, 0.7, 0.35), M(0x7a7a7a, { m: 0.85, r: 0.3 }), -2, 0, 0, ham);
        const elf = figure(0x1f7a3a, scene, 3.6, 0.6, 1.2, 0x1f7a3a);
        const sparks = []; for (let i = 0; i < 24; i++) { const sp = glowSprite(0xffc83d, 0.2); scene.add(sp); sparks.push({ sp, v: new T.Vector3((rnd() - 0.5) * 3, 2 + rnd() * 3, (rnd() - 0.5) * 3), p: new T.Vector3(), life: 0 }); }
        let lastHit = 0; ups.push((t, dt) => { const c = (t * 1.3) % 1; ham.rotation.z = c < 0.7 ? -(c / 0.7) * 0.9 : -0.9 * (1 - (c - 0.7) / 0.3); if (c > 0.95 && t - lastHit > 0.5) { lastHit = t; sparks.forEach(s => { s.p.set(-0.1, 3.1, 0.3); s.life = 1; }); }
          sparks.forEach(s => { s.sp.visible = s.life > 0; if (!s.life) return; s.life = Math.max(0, s.life - dt * 1.8); s.p.addScaledVector(s.v, dt); s.p.y -= dt * 2; s.sp.position.copy(s.p); const z = 0.12 * s.life; s.sp.scale.set(z, z, 1); }); lampG.rotation.z = Math.sin(t * 0.9) * 0.12; elf.rotation.y = -0.6 + Math.sin(t * 2) * 0.1; });
        camPath = t => { cam.position.set(Math.sin(t * 0.12) * 3, 4.6, 9); cam.lookAt(0, 2.6, 0); }; },
      // 20 Carollers under a lantern, notes drifting up into the snow.
      () => { sky('#06142a', '#2b4f7e', 15, 70); lights({ key: 0xa8c4ff, keyI: 0.7, hemi: 0.35 }); stars(); ground(); forest(40, 9, 40); snowfall(1500);
        const post = group(scene, -3, 0, 0); mesh(new T.CylinderGeometry(0.1, 0.14, 4.5, 10), M(0x1a1a1a, { m: 0.6, r: 0.4 }), 0, 2.25, 0, post); mesh(new T.BoxGeometry(0.6, 0.8, 0.6), new T.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffc060, emissiveIntensity: 2 }), 0, 4.8, 0, post); point(0xffb347, 10, 14, -3, 4.8, 0.4, true);
        const singers = [0x1e5fb8, 0x1f7a3a, 0xc81e1e].map((c, i) => { const f = figure(c, scene, -0.5 + i * 1.6, 0.3 - Math.abs(i - 1) * 0.5, 1.1, 0xf4f4f4); mesh(new T.BoxGeometry(0.5, 0.65, 0.05), M(0xf4eedc), 0, 1.5, 0.5, f).rotation.x = -0.4; return f; });
        const notes = []; for (let i = 0; i < 14; i++) notes.push({ sp: textSprite(i % 2 ? '♪' : '♫', '#ffd23d', 0.7), l: i / 14, x: (rnd() - 0.3) * 4 });
        ups.push((t, dt) => { singers.forEach((f, i) => { f.rotation.z = Math.sin(t * 1.6 + i) * 0.05; f.userData.head.position.y = 2.05 + Math.abs(Math.sin(t * 3 + i)) * 0.04; }); notes.forEach(n => { n.l = (n.l + dt * 0.12) % 1; n.sp.position.set(n.x + Math.sin(n.l * 8) * 0.5, 2.6 + n.l * 6, 0.3); n.sp.material.opacity = Math.sin(n.l * Math.PI); }); });
        camPath = t => { cam.position.set(Math.sin(t * 0.1) * 2, 3, 10); cam.lookAt(0, 2.4, 0); }; },
      // 21 By the fire: logs crackling, embers rising, firelight dancing on the room.
      () => { room(0x3a2416); mesh(new T.BoxGeometry(8, 6, 1.6), M(0x6a5a50, { r: 0.95 }), 0, 3, -5.8); mesh(new T.BoxGeometry(4.4, 3.2, 0.1), M(0x0e0806), 0, 1.6, -4.96); mesh(new T.BoxGeometry(9, 0.4, 2.2), M(0x5a3a22), 0, 6.1, -4.6);
        const logM = M(0x3a2414, { r: 0.9 }); [[-0.4, 0.3, 0.3], [0.4, 0.3, -0.3], [0, 0.65, 0]].forEach(([x, y, r]) => { const l = mesh(new T.CylinderGeometry(0.25, 0.28, 2.6, 12), logM, x, y, -4.6); l.rotation.z = Math.PI / 2; l.rotation.y = r; });
        mesh(new T.PlaneGeometry(2.4, 0.3), new T.MeshBasicMaterial({ color: 0xff6a1a }), 0, 0.55, -4.3, scene, false);
        [-1, -0.4, 0.3, 0.9].forEach((x, i) => flame(x, 0.6, -4.5, 2.6 + (i % 2) * 0.6, scene, false)); const fireL = point(0xff8c3a, 14, 22, 0, 1.6, -3.2, true);
        const em = []; for (let i = 0; i < 40; i++) { const sp = glowSprite(0xffb040, 0.12); scene.add(sp); em.push({ sp, l: rnd(), x: (rnd() - 0.5) * 2 }); }
        const chair = group(scene, 4, 0, 1.5); chair.rotation.y = -0.8; const leather = M(0x6a1a14, { r: 0.5 }); mesh(new T.BoxGeometry(2.2, 0.8, 2), leather, 0, 0.8, 0, chair); mesh(new T.BoxGeometry(2.2, 2.2, 0.5), leather, 0, 1.9, -0.8, chair); [-1, 1].forEach(sd => mesh(new T.BoxGeometry(0.4, 1.3, 2), leather, sd * 1.15, 1.2, 0, chair));
        ups.push((t, dt) => { fireL.intensity = 12 + Math.sin(t * 13) * 2 + Math.sin(t * 21) * 1.5; em.forEach(o => { o.l = (o.l + dt * 0.3) % 1; o.sp.position.set(o.x + Math.sin(o.l * 9 + t) * 0.3, 0.8 + o.l * 4, -4.5 + o.l * 0.5); const s = 0.12 * (1 - o.l); o.sp.scale.set(s, s, 1); o.sp.material.opacity = 1 - o.l; }); });
        camPath = t => { cam.position.set(Math.sin(t * 0.1) * 2 - 1, 3, 6); cam.lookAt(0, 2, -4); }; },
      // 22 Star biscuits: a tray of star biscuits turning golden in the warm oven light.
      () => { room(0x2a3a3a, 0x5a4a3a); lights({ key: 0xfff0dc, keyI: 0.8, hemi: 0.3 }); const oven = group(scene, 0, 0, -3); mesh(new T.BoxGeometry(5, 5, 3), M(0x2e3236, { m: 0.6, r: 0.35 }), 0, 2.5, 0, oven); mesh(new T.BoxGeometry(3.6, 2.4, 0.1), new T.MeshStandardMaterial({ color: 0x120a04, emissive: 0xff7a1a, emissiveIntensity: 0.12, roughness: 0.05, metalness: 0.4 }), 0, 2.2, 1.52, oven);
        [-1.5, -0.5, 0.5, 1.5].forEach(x => { mesh(new T.CylinderGeometry(0.18, 0.18, 0.2, 20), M(0xb0b0b0, { m: 0.9, r: 0.25 }), x, 4.4, 1.55, oven).rotation.x = Math.PI / 2; }); mesh(new T.CylinderGeometry(0.06, 0.06, 3.2, 10), M(0xc0c0c0, { m: 0.9, r: 0.2 }), 0, 3.6, 1.75, oven).rotation.z = Math.PI / 2;
        const ovenL = point(0xff8c3a, 6, 8, 0, 1.6, 1.2); const trayG = group(scene, 0, 1.0, 0.6); mesh(new T.BoxGeometry(3.2, 0.06, 1.8), M(0x9a9a9a, { m: 0.8, r: 0.35 }), 0, 0, 0, trayG); mesh(new T.BoxGeometry(5, 1, 2.4), M(0x6a4428, { r: 0.6 }), 0, -0.5, 0, trayG);
        const bis = []; for (let i = 0; i < 6; i++) { const s = star(0.32, 0xd8a060, 0); s.position.set(-1.1 + (i % 3) * 1.1, 0.1, -0.4 + Math.floor(i / 3) * 0.8); s.rotation.x = -Math.PI / 2; trayG.add(s); bis.push(s); }
        const steam = []; for (let i = 0; i < 20; i++) { const sp = glowSprite(0xffffff, 0.5, 0, false); scene.add(sp); steam.push({ sp, l: i / 20, x: (rnd() - 0.5) * 3 }); }
        ups.push((t, dt) => { const p = Math.min(1, (t % 14) / 10); ovenL.intensity = 5 + Math.sin(t * 3) * 0.5; const col = new T.Color(0xe8c890).lerp(new T.Color(0xb86a2a), p); bis.forEach((b, i) => { b.material.color.copy(col); b.rotation.z = i * 0.6 + Math.sin(t * 0.4 + i) * 0.05; }); steam.forEach(o => { o.l = (o.l + dt * 0.25) % 1; o.sp.position.set(o.x + Math.sin(o.l * 5) * 0.2, 1.2 + o.l * 2.5, 0.6); o.sp.material.opacity = 0.25 * Math.sin(o.l * Math.PI) * p; }); });
        camPath = t => { cam.position.set(Math.sin(t * 0.1) * 2, 4, 6.5); cam.lookAt(0, 1.4, 0); }; },
      // 23 Loading the sleigh: parcels arc through the air and stack up.
      () => { sky('#06142a', '#2b4f7e', 15, 70); lights({ key: 0xa8c4ff, keyI: 0.9, hemi: 0.4 }); stars(); ground(); forest(40, 10, 40); snowfall(1200); point(0xffc070, 8, 20, 4, 4, 4, true);
        const sl = group(scene, -1, 0, 0), red = new T.MeshPhysicalMaterial({ color: 0xb81c1c, roughness: 0.3, clearcoat: 1 }), gold = M(0xffc83d, { m: 0.9, r: 0.25 });
        const prof = new T.Shape(); prof.moveTo(-2.5, 0.8); prof.lineTo(1.8, 0.8); prof.quadraticCurveTo(2.6, 0.8, 2.8, 2.2); prof.lineTo(3.1, 2.4); prof.quadraticCurveTo(3.2, 0.4, 2.0, 0.4); prof.lineTo(-2.3, 0.4); prof.quadraticCurveTo(-2.8, 0.4, -2.8, 1.6); prof.lineTo(-2.5, 1.8); prof.closePath();
        mesh(new T.ExtrudeGeometry(prof, { depth: 2, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }), red, 0, 0, -1, sl);
        [-1.05, 1.05].forEach(z => { mesh(new T.TorusGeometry(0.35, 0.06, 8, 24, Math.PI), gold, 2.7, 0.35, z, sl).rotation.z = -Math.PI / 2; mesh(new T.CylinderGeometry(0.06, 0.06, 5.4, 8), gold, 0, 0.0, z, sl).rotation.z = Math.PI / 2; [-1.6, 1.4].forEach(x => mesh(new T.CylinderGeometry(0.05, 0.05, 0.45, 8), gold, x, 0.22, z, sl)); });
        const slots = [[-1.6, 0.9, -0.5], [-0.6, 0.9, 0.4], [0.4, 0.9, -0.4], [1.3, 0.9, 0.3], [-1.1, 1.8, 0], [0.2, 1.8, 0.1], [-0.4, 2.6, -0.1]], cols = [0x1f7a3a, 0x1e5fb8, 0xffc83d, 0xc81e1e, 0x2fa84f, 0x4fa8ff, 0xc81e1e];
        const parcels = slots.map((s, i) => gift(0.9, 0.85, 0.9, cols[i], i % 2 ? 0xffc83d : 0xf4f4f4, sl)); mesh(new T.SphereGeometry(1.2, 24, 18), M(0x8a6a3a, { r: 0.95 }), -2.0, 1.6, 0, sl).scale.set(0.9, 1.1, 0.9);
        const elf = figure(0x1f7a3a, scene, 5.5, 0.5, 1.1, 0x1f7a3a);
        ups.push(t => { const n = slots.length, cyc = (t / 1.6) % (n + 2), k = Math.floor(cyc), f = cyc - k; parcels.forEach((g, i) => { const [x, y, z] = slots[i]; if (i < k) { g.visible = true; g.position.set(x, y, z); g.rotation.set(0, 0, 0); } else if (i === k) { const sx = 6.3, sy = 1.8; g.visible = true; g.position.set(sx + (x - sx) * f, sy + (y - sy) * f + Math.sin(f * Math.PI) * 3, z * f); g.rotation.set(f * 3, f * 2, 0); } else g.visible = false; }); elf.rotation.y = -1.2 + (f < 0.3 ? -0.3 : 0); });
        camPath = t => { cam.position.set(Math.sin(t * 0.1) * 3 + 1, 4, 11); cam.lookAt(1, 1.6, 0); }; },
      // 24 Christmas Eve: Santa climbing down the chimney of a snowed-in house.
      () => { sky('#030a16', '#14284a', 25, 110); lights({ key: 0x9fbfff, keyI: 0.8, keyPos: [-10, 18, 6], hemi: 0.3 }); stars(1600); moon(18, 22, -50, 4); ground(); forest(40, 12, 50); snowfall(1300);
        renderer.localClippingEnabled = true; const rim = 8.35 - 0.0;
        const house = group(scene, 0, 0, -2); mesh(new T.BoxGeometry(8, 4.5, 6), M(0x2a3a52, { r: 0.8 }), 0, 2.25, 0, house); const roof = mesh(new T.CylinderGeometry(0.01, 6.2, 3, 4, 1), M(0xeef4fc, { r: 0.9, flat: true }), 0, 6, 0, house); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.75);
        [-2.2, 2.2].forEach(x => { mesh(new T.PlaneGeometry(1.3, 1.2), new T.MeshBasicMaterial({ color: 0xffc860 }), x, 2.2, 3.01, house, false); point(0xffb347, 3, 8, x, 2.2, 2.2); }); mesh(new T.PlaneGeometry(1.2, 2.2), M(0x5a3a22), 0, 1.1, 3.02, house, false);
        mesh(new T.BoxGeometry(1.2, 2.6, 1.2), M(0x7a3a2a, { r: 0.9 }), 2, 7, 0, house); mesh(new T.BoxGeometry(1.45, 0.3, 1.45), M(0xeef4fc), 2, rim, 0, house);
        const clip = new T.Plane(new T.Vector3(0, 1, 0), -rim); const cm = (c, o = {}) => { const m = M(c, o); m.clippingPlanes = [clip]; return m; };
        const santa = group(house, 2, rim, 0); mesh(new T.CylinderGeometry(0.45, 0.5, 1, 16), cm(0xc81e1e, { r: 0.7 }), 0, 0.5, 0, santa); mesh(new T.CylinderGeometry(0.52, 0.52, 0.15, 16), cm(0x1a1a1a), 0, 0.3, 0, santa); mesh(new T.SphereGeometry(0.32, 20, 14), cm(0xf0c8a0), 0, 1.25, 0, santa); mesh(new T.SphereGeometry(0.3, 16, 12), cm(0xf4f4f4, { r: 0.95 }), 0, 1.08, 0.18, santa).scale.set(1, 1.1, 0.7); mesh(new T.ConeGeometry(0.32, 0.6, 16), cm(0xc81e1e), 0, 1.65, 0, santa).rotation.z = 0.3; mesh(new T.SphereGeometry(0.09, 10, 8), cm(0xf4f4f4), -0.18, 1.9, 0, santa); mesh(new T.SphereGeometry(0.55, 16, 12), cm(0x8a6a3a, { r: 0.95 }), -0.5, 1.0, -0.3, santa);
        ups.push(t => { const p = (t % 10) / 10, d = p < 0.3 ? 0 : p < 0.75 ? (p - 0.3) / 0.45 * 2.4 : 2.4; santa.position.y = rim + 0.05 - d; santa.visible = p < 0.8; santa.rotation.y = Math.sin(t) * 0.2; });
        camPath = t => { cam.position.set(Math.sin(t * 0.07) * 4 + 6, 6, 15); cam.lookAt(1, 5.5, -2); }; },
      // 25 Christmas Day: the nativity. Stable, manger glow, the star overhead; Santa tiny and far off in the sky.
      () => { sky('#020812', '#14284a', 30, 140); lights({ key: 0x9fbfff, keyI: 0.45, keyPos: [-10, 18, 10], hemi: 0.22 }); stars(2200); ground(0x6a6a5a, 160, 0.5); for (let i = 0; i < 6; i++) mesh(new T.DodecahedronGeometry(1 + rnd() * 1.5, 0), M(0x5a5048, { flat: true, r: 0.9 }), (rnd() - 0.5) * 30, 0.2, -8 - rnd() * 14).scale.y = 0.5;
        const st = star(0.9, 0xfff2c0, 4); st.position.set(0, 14, -4); scene.add(st); const halo = glowSprite(0xfff0c0, 9); halo.position.copy(st.position); scene.add(halo);
        const beam = mesh(new T.CylinderGeometry(0.3, 3.2, 10, 32, 1, true), new T.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.08, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }), 0, 8.6, -3.5, scene, false);
        const wood = M(0x5a3a22, { r: 0.85 }), dark = M(0x3a2414, { r: 0.9 }), stab = group(scene, 0, 0, -3);
        [[-3.2, -1.6], [3.2, -1.6], [-3.2, 1.6], [3.2, 1.6]].forEach(([x, z]) => mesh(new T.BoxGeometry(0.3, 4.2, 0.3), wood, x, 2.1, z, stab)); mesh(new T.BoxGeometry(6.8, 4.2, 0.2), dark, 0, 2.1, -1.7, stab);
        [-1, 1].forEach(sd => { mesh(new T.BoxGeometry(3.8, 0.18, 4.2), M(0x6a4a2a, { r: 0.9 }), sd * 1.7, 4.95, 0, stab).rotation.z = -sd * 0.42; });
        mesh(new T.BoxGeometry(7, 0.1, 3.6), M(0xb89a5a, { r: 1 }), 0, 0.05, 0, stab);
        const mg = group(stab, 0, 0, 0.3); mesh(new T.BoxGeometry(1.4, 0.6, 0.8), wood, 0, 0.65, 0, mg); [-0.6, 0.6].forEach(x => { mesh(new T.BoxGeometry(0.1, 0.8, 0.1), wood, x, 0.35, 0.3, mg).rotation.x = 0.3; mesh(new T.BoxGeometry(0.1, 0.8, 0.1), wood, x, 0.35, -0.3, mg).rotation.x = -0.3; });
        mesh(new T.BoxGeometry(1.3, 0.12, 0.7), M(0xe8c870, { r: 1 }), 0, 0.98, 0, mg); mesh(new T.CapsuleGeometry(0.16, 0.45, 8, 16), M(0xf4eedc, { r: 0.9, e: 0xfff0c0, ei: 0.35 }), 0, 1.12, 0, mg).rotation.z = Math.PI / 2; mesh(new T.SphereGeometry(0.14, 16, 12), M(0xf0c8a0, { e: 0xfff0c0, ei: 0.3 }), -0.38, 1.16, 0, mg);
        const babyGlow = glowSprite(0xfff0c0, 2.4, 0.5); babyGlow.position.set(0, 1.3, 0.3); stab.add(babyGlow); const babyL = new T.PointLight(0xffe6a8, 6, 8, 2); babyL.position.set(0, 1.7, 1.2); stab.add(babyL);
        const mary = figure(0x1e5fb8, stab, -1.3, 0.5, 0.95); mesh(new T.ConeGeometry(0.42, 1.0, 16, 1, true), M(0x2b4f8e, { side: T.DoubleSide }), 0, 2.1, -0.05, mary); mary.rotation.y = 0.6;
        const jos = figure(0x7a4a2a, stab, 1.4, 0.4, 1.05); jos.rotation.y = -0.6; mesh(new T.CylinderGeometry(0.04, 0.05, 2.8, 8), M(0x8a5a2a), 0.55, 1.4, 0.2, jos);
        figure(0x8a7a5a, scene, 4.6, 0.6, 0.9).rotation.y = -0.9;
        const ox = group(stab, -2.4, 0, -0.9); mesh(new T.CapsuleGeometry(0.5, 1.0, 8, 16), M(0x8a6a4a, { r: 0.9 }), 0, 0.85, 0, ox).rotation.z = Math.PI / 2; mesh(new T.SphereGeometry(0.38, 16, 12), M(0x8a6a4a), 0.85, 1.1, 0, ox); [-1, 1].forEach(sd => { mesh(new T.ConeGeometry(0.06, 0.35, 8), M(0xe8e0d4), 0.85, 1.5, sd * 0.25, ox).rotation.x = sd * 0.8; }); ox.rotation.y = 0.4;
        const donk = group(stab, 2.5, 0, -0.9); mesh(new T.CapsuleGeometry(0.4, 0.9, 8, 16), M(0x9a8a7a, { r: 0.9 }), 0, 0.85, 0, donk).rotation.z = Math.PI / 2; mesh(new T.CapsuleGeometry(0.18, 0.4, 8, 12), M(0x9a8a7a), -0.75, 1.25, 0, donk).rotation.z = -0.9; [-1, 1].forEach(sd => mesh(new T.ConeGeometry(0.07, 0.45, 8), M(0x9a8a7a), -0.9, 1.65, sd * 0.1, donk)); donk.rotation.y = -0.4;
        for (let i = 0; i < 3; i++) { const sh = group(scene, 3.8 + i * 0.9, 0, 1.5 + (i % 2) * 0.8); mesh(new T.SphereGeometry(0.4, 16, 12), M(0xf4f0e6, { r: 1 }), 0, 0.45, 0, sh).scale.set(1.3, 0.9, 0.9); mesh(new T.SphereGeometry(0.16, 12, 10), M(0x2a2420), 0.48, 0.55, 0, sh); sh.rotation.y = rnd() * 6; }
        const far = group(scene, 0, 22, -80), sl = group(far); mesh(new T.BoxGeometry(1.2, 0.4, 0.5), M(0xc81e1e, { e: 0x400000 }), 0, 0, 0, sl, false); for (let k = 0; k < 4; k++) mesh(new T.CapsuleGeometry(0.12, 0.35, 4, 8), M(0x7a4a2a), 1.1 + k * 0.6, 0.1, 0, sl, false).rotation.z = Math.PI / 2;
        ups.push(t => { const p = (t * 0.03) % 1; sl.position.set(-60 + p * 120, Math.sin(t * 0.8) * 0.6, 0); st.rotation.y = Math.sin(t * 0.5) * 0.3; const pl = 0.85 + 0.15 * Math.sin(t * 1.5); halo.material.opacity = pl; babyL.intensity = 5 + Math.sin(t * 1.2) * 1.2; beam.material.opacity = 0.06 + 0.03 * pl; });
        cam.fov = 46; cam.updateProjectionMatrix(); camPath = t => { cam.position.set(Math.sin(t * 0.08) * 3, 4.6, 16); cam.lookAt(0, 6.6, -3); }; },
    ];
    (S[day - 1] || S[0])();
    if (cameo) { scene.add(new T.HemisphereLight(0xdfe8ff, 0x303848, 0.6)); scene.fog = null; cam.zoom = 0.8; cam.updateProjectionMatrix(); }

    let raf = 0, last = performance.now(), t = 0, alive = true, paused = false;
    const onResize = () => { renderer.setSize(W(), H()); cam.aspect = W() / H(); cam.updateProjectionMatrix(); };
    window.addEventListener('resize', onResize);
    function frame(now) {
      if (!alive || paused) { raf = 0; return; } const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (Math.abs(cam.aspect - W() / H()) > 0.01) onResize();
      ups.forEach(u => u(t, dt)); camPath(t); renderer.render(scene, cam); raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return {
      pause() { paused = true; },
      resume() { if (!alive || !paused) return; paused = false; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); },
      /** Advance by hand (previews and tests). */
      step(sec, n = 1) { for (let i = 0; i < n; i++) { t += sec; ups.forEach(u => u(t, sec)); } camPath(t); renderer.render(scene, cam); },
      stop() { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); renderer.dispose(); renderer.domElement.remove(); },
    };
  }

  /** Loads three.js on first use (only needed once a door is opened). */
  let loading = null;
  function ready(base = '') { if (window.THREE) return Promise.resolve(); if (!loading) loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = base + 'three.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); return loading; }

  /* One original line per door: Christmas-themed, a little unhinged, always kind. */
  const QUOTES = [
    'December has arrived. Hide your wallet, unpack your patience, and remember: the tinsel always wins.',
    'A wreath is just greenery that went round in circles and decided to look fabulous about it. Be the wreath.',
    'Gingerbread people lose a leg to the biscuit tin every year and still turn up smiling. Resilience, with icing.',
    'Light one candle, then another. The dark has no strategy for stubborn people.',
    'A snowman has no feet, no heating and no exit plan, and still grins at everyone. Be that cheerful about less.',
    'Hang your stocking with hope and your expectations on a sturdy hook.',
    'Somewhere, a team of reindeer is doing cardio so one night goes smoothly. Drink some water. Stretch. Solidarity.',
    'Baubles: fragile, shiny, hanging on by a thread. Deeply relatable. Still the prettiest thing in the room.',
    'Penguins have no visible knees and no plan, and they still glide. Some days, just belly-slide through.',
    'Hot chocolate is a hug that lets you hold it by the handle. Have two. Nobody is counting.',
    'Ring the bells properly. Joy was never meant to use its indoor voice.',
    'The best part of a present is the second before you know what it is. Live in that second for a while.',
    'Winter switches on its own lights in the sky without asking anyone. Your kindness needs no permission either.',
    'A toy train goes in circles all day and is thrilled every single lap. Find the thrill in the lap.',
    'Skate like nobody is watching. Fall like everybody is, then get up and take a bow.',
    'Every tree looks ordinary until someone bothers to plug it in. Today, plug yourself in.',
    'Life shakes you like a snow globe now and then. Let it settle. The view is usually better afterwards.',
    'Wear the scarf. Be the polar bear. Be warm on purpose.',
    'Somewhere an elf is hammering a toy at 3am for a stranger’s smile. Do one small, unpaid kindness today.',
    'Sing the carol even if you only know the first line. Hum the rest with absolute conviction.',
    'Pull your chair up to the fire and leave the worries outside. They can wait in the cold. They’ve earned it.',
    'Bake the biscuits shaped like stars and eat the broken ones yourself. That’s the cook’s tax.',
    'Give generously, wrap badly, mean it completely.',
    'Christmas Eve: the night the whole world tiptoes. Leave a light on for someone.',
    'Peace on earth and goodwill to all: news first told to shepherds on a night shift, so it was always meant for ordinary people. Merry Christmas.',
  ];

  /* Built-in framing in each voice, so the message is always in character even with no AI available. */
  const VOICE = {"deadpan": {"open": ["Advent, day {n}. Try to contain yourself.", "Door {n}. Behind it: words. Thrilling.", "Day {n}. The calendar insists on joy, so here we are."], "close": ["Merry, allegedly.", "That's the festive portion. Back to staring at the sky.", "Joy has been delivered. No refunds."]}, "rebel": {"open": ["Advent log, day {n}. Shields up, tinsel out.", "Squadron, door {n} is open. Eyes on this.", "Day {n} of the festive run. Hold formation."], "close": ["Stay frosty, pilot.", "Leader out. Mind the mistletoe.", "Now punch it."]}, "seer": {"open": ["The sands foretold door {n}. Listen.", "On the {n}th night the dunes whisper:", "I have gazed into the cocoa. Day {n} speaks:"], "close": ["So it is written in the snow.", "The stars concur. Mostly.", "Go now and be merry, as the prophecy demands."]}, "caddie": {"open": ["Door {n}, then. Here's the read:", "Forty Decembers on the bag, and on day {n} I'll tell you this:", "Day {n}. Keep your head down and listen:"], "close": ["Now swing easy.", "Trust the line. Merry Christmas.", "That's a gimme. Pick it up."]}, "academy": {"open": ["Class, day {n}. Powers off, ears on.", "Advent lesson {n}. No mind-reading, I can tell.", "Day {n} drill, recruits:"], "close": ["Dismissed. Use your gifts responsibly.", "Lesson over. Do not set the tree on fire with your eyes.", "Training complete. Be extraordinary, gently."]}, "survivor": {"open": ["Day {n} in the frozen wastes. Found this note:", "Scavenged door {n}. Worth more than canned beans:", "Day {n}. Radio's crackling. Message reads:"], "close": ["Ration your cheer. Then don't.", "Stay warm. Stay kind. Stay alive.", "Over and out, survivor."]}, "ghostwire": {"open": ["// door_{n} decrypted:", "Ping from the grid, advent node {n}:", "Jacked into day {n}. Payload follows:"], "close": ["// end transmission. merry.exe running.", "Log off and go hug someone. Securely.", "Signal clean. Joy uploaded."]}, "aeronaut": {"open": ["Captain's log, advent day {n}. Steady as she floats:", "All hands, door {n} is open! Hear this:", "Day {n}, altitude festive. The bridge announces:"], "close": ["Full steam to Christmas.", "Mind the ballast and the mince pies.", "Fair winds and warm cocoa, crew."]}};
  const voiced = (n, persona) => { const v = VOICE[persona] || VOICE.deadpan, i = (n * 7 + persona.length) % 3, j = (n * 5 + 1) % 3; return v.open[i].replaceAll('{n}', n) + ' ' + QUOTES[n - 1] + ' ' + v.close[j]; };

  /** Today's advent day (1–25 in December), else 0. */
  const today = () => { const d = new Date(); return d.getMonth() === 11 && d.getDate() <= 25 ? d.getDate() : 0; };

  /**
   * Plays today's scene by itself as a transparent, touch-through cameo over the app (like Santa):
   * about 18 s every minute (the nativity on the 25th stays longer), paused in between to save battery.
   */
  function auto(el, base = '') {
    let h = null, hDay = 0, on = false, stopped = false; const t0 = Date.now();
    el.style.transition = 'opacity 1.2s ease'; el.style.opacity = '0';
    async function tick() {
      if (stopped) return;
      const day = today(), hidden = document.hidden;
      const period = 60, win = day === 25 ? 42 : 18, ph = ((Date.now() - t0) / 1000 + period - 5) % period, want = !!day && !hidden && ph < win;
      if (want && !on) {
        on = true;
        try { await ready(base); if (!h || hDay !== day) { if (h) h.stop(); h = mount(el, day, { cameo: true }); hDay = day; } else h.resume(); el.style.opacity = '1'; } catch (e) { on = false; }
      } else if (!want && on) {
        on = false; el.style.opacity = '0'; setTimeout(() => { if (!on && h) h.pause(); }, 1300);
      }
    }
    tick(); const iv = setInterval(tick, 1000); document.addEventListener('visibilitychange', tick);
    return { stop() { stopped = true; clearInterval(iv); if (h) h.stop(); } };
  }

  return { TITLES, QUOTES, title: (d) => TITLES[d - 1] || '', quote: (d) => QUOTES[d - 1] || '', voiced, today, mount, ready, auto };
})();
if (typeof window !== 'undefined') window.Advent = Advent;
