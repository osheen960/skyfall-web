/* Skyfall ball flight: a 3-D trajectory model (drag, Magnus lift, spin decay, wind that grows with height)
   in air whose density comes from temperature, humidity and pressure. Each club is calibrated so that, in
   standard air (21 °C, 50 % RH, 1013.25 hPa, calm), it carries exactly the distance in your bag; today's
   conditions are then flown through the same physics. Mirrors Android data/BallFlight.kt; keep the two in step. */
'use strict';
const BallFlight = (() => {
  const M = 0.04593, D = 0.04267, R = D / 2, A = Math.PI * R * R, G = 9.81, MPH = 0.44704;
  const STD = { t: 21, rh: 50, p: 1013.25 };

  /** Moist-air density (kg/m³): dry air plus water vapour at the given relative humidity. */
  function density(t, rh, p) { const es = 6.1078 * Math.pow(10, 7.5 * t / (t + 237.3)), pv = rh / 100 * es * 100, pd = p * 100 - pv, k = t + 273.15; return pd / (287.058 * k) + pv / (461.495 * k); }
  function viscosity(t) { const k = t + 273.15; return 1.716e-5 * Math.pow(k / 273.15, 1.5) * (273.15 + 110.4) / (k + 110.4); }
  /** Station pressure from sea-level pressure and elevation (barometric formula). */
  function station(pMsl, elev) { return pMsl * Math.pow(1 - 2.25577e-5 * (elev || 0), 5.25588); }

  /* Drag and lift for a dimpled ball: drag crisis near Re ≈ 75 000, both rising with spin factor S = rω/v. */
  function coeffs(v, w, mu, rho) { const S = R * w / Math.max(v, 1), Re = rho * v * D / mu; return [0.2 + 0.2 / (1 + Math.exp((Re - 75000) / 9000)) + 0.25 * S, S > 0 ? 0.5 * Math.pow(S, 0.4) : 0]; }

  /**
   * Flies one shot. head > 0: wind into your face (m/s at 10 m); cross > 0: wind from left to right.
   * Wind follows a power-law profile (α 0.143). Cold balls are slightly less lively (−0.08 % ball speed per °C below 21).
   * Returns carry, lateral drift (+ = right), apex (m), landing angle (°), hang time (s).
   */
  function fly(v0, launch, rpm, env, head = 0, cross = 0, dt = 0.005) {
    const rho = density(env.t, env.rh, env.p), mu = viscosity(env.t);
    v0 *= 1 - 0.0008 * (21 - env.t);
    let vx = v0 * Math.cos(launch * Math.PI / 180), vy = v0 * Math.sin(launch * Math.PI / 180), vz = 0, x = 0, y = 0, z = 0, w = rpm * 2 * Math.PI / 60, t = 0, apex = 0;
    while (t < 15) {
      const wf = Math.pow(Math.max(y, 1) / 10, 0.143), rx = vx + head * wf, ry = vy, rz = vz - cross * wf, rh = Math.hypot(rx, rz), vr = Math.hypot(rh, ry);
      const [cd, cl] = coeffs(vr, w, mu, rho), q = 0.5 * rho * A * vr / M;
      vx += (-q * cd * rx - q * cl * ry * (rx / Math.max(rh, 1e-6))) * dt;
      vy += (-q * cd * ry + q * cl * rh - G) * dt;
      vz += (-q * cd * rz - q * cl * ry * (rz / Math.max(rh, 1e-6))) * dt;
      x += vx * dt; y += vy * dt; z += vz * dt; t += dt; w *= Math.exp(-0.04 * dt); if (y > apex) apex = y;
      if (y < 0 && t > 0.2) break;
    }
    return { carry: x, drift: z, apex, land: Math.atan2(-vy, Math.hypot(vx, vz)) * 180 / Math.PI, hang: t };
  }

  /* Typical launch (°), spin (rpm) and ball speed (mph) per club, from published launch-monitor tour averages:
     the "male" set follows PGA TOUR averages, the "female" set LPGA Tour averages. Spin scales with ball speed. */
  const CLUBS = ['DRIVER', '3 WOOD', '5 WOOD', 'HYBRID', '3 IRON', '4 IRON', '5 IRON', '6 IRON', '7 IRON', '8 IRON', '9 IRON', 'P WEDGE', 'G WEDGE', 'S WEDGE', 'L WEDGE'];
  const TEMPLATE = {
    male: [[10.9, 2686, 167], [9.2, 3655, 158], [9.4, 4350, 152], [10.2, 4437, 146], [10.4, 4630, 142], [11.0, 4836, 137], [12.1, 5361, 132], [14.1, 6231, 127], [16.3, 7097, 120], [18.1, 7998, 115], [20.4, 8647, 109], [24.2, 9304, 102], [27, 9800, 95], [30, 10200, 88], [33, 10400, 80]],
    female: [[13.2, 2611, 140], [12.4, 3700, 132], [12.6, 4501, 128], [12.4, 4774, 125], [13.0, 4900, 122], [13.6, 5000, 120], [14.3, 5079, 119], [17.1, 5943, 114], [19.0, 6699, 110], [20.4, 7465, 104], [23.2, 7672, 98], [25.7, 8403, 86], [28, 8800, 80], [31, 9200, 74], [34, 9400, 68]],
  };
  /* Average carries (m) used for any club you haven't entered: Arccos on-course data (2025–26, 30M+ shots, ~74,000
     golfers; mid-age brackets), converted from total to carry with typical roll. Includes mishits. Women's long irons interpolated. */
  const AVERAGES = {
    male: [184, 139, 135, 129, 137, 135, 130, 125, 118, 113, 105, 93, 82, 65, 58],
    female: [147, 102, 98, 99, 99, 98, 98, 97, 89, 87, 81, 71, 68, 54, 53],
  };
  const DEFAULT_ON = { male: [1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0], female: [1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0] };
  /* carry null = not entered: the profile's average is used. */
  function defaultBag(profile = 'female') { return { profile, clubs: CLUBS.map((name, i) => ({ name, on: !!DEFAULT_ON[profile][i], carry: null })) }; }
  const carryOf = (bag, i) => bag.clubs[i].carry ?? AVERAGES[bag.profile][i];

  /** Ball speed (m/s) that carries exactly [carry] metres in standard air for this club's launch and spin. */
  const calCache = new Map();
  function calibrate(profile, i, carry) {
    const key = profile + i + ':' + carry; if (calCache.has(key)) return calCache.get(key);
    const [la0, spin0, bs] = TEMPLATE[profile][i], vt = bs * MPH; let lo = 8, hi = 95, v = vt;
    // Slower players launch higher with nearly the same spin (launch-monitor data across handicaps): +0.2° per mph slower, and relatively more spin.
    const shape = v => ({ la: Math.min(la0 + 9, la0 + Math.max(0, (vt - v) / MPH) * 0.2), rpm: spin0 * Math.max(1, vt / v) });
    for (let k = 0; k < 28; k++) { v = (lo + hi) / 2; const sh = shape(v), c = fly(v, sh.la, sh.rpm, STD, 0, 0, 0.01).carry; if (c < carry) lo = v; else hi = v; }
    const out = { v, ...shape(v) }; calCache.set(key, out); return out;
  }

  /**
   * Today's numbers for every club in the bag.
   * env: { t °C, rh %, pMsl hPa, elev m, wind km/h at 10 m, from ° (wind comes from), heading ° (your shot direction, optional) }.
   */
  function table(bag, env) {
    const air = { t: isNaN(env.t) ? STD.t : env.t, rh: env.rh ?? STD.rh, p: station(env.pMsl ?? STD.p, env.elev ?? 0) };
    const w = (env.wind || 0) / 3.6;
    const rho = density(air.t, air.rh, air.p), rho0 = density(STD.t, STD.rh, STD.p);
    let head = null, cross = null;
    if (env.heading != null && env.from != null) { const a = (env.from - env.heading) * Math.PI / 180; head = w * Math.cos(a); cross = -w * Math.sin(a); }
    const rows = bag.clubs.map((c, i) => ({ c, i })).filter(o => o.c.on).map(({ c, i }) => {
      const cv = carryOf(bag, i), k = calibrate(bag.profile, i, cv), f = (h, x) => fly(k.v, k.la, k.rpm, air, h, x);
      const calm = f(0, 0), into = f(w, 0), down = f(-w, 0), side = f(0, w), plays = head == null ? null : f(head, cross);
      return { club: c.name, stock: cv, custom: c.carry != null, calm: Math.round(calm.carry), into: Math.round(into.carry), down: Math.round(down.carry), drift: Math.round(Math.abs(side.drift)), apex: Math.round(calm.apex), land: Math.round(calm.land),
        plays: plays && Math.round(plays.carry), playsDrift: plays && Math.round(plays.drift) };
    });
    return { rows, air: { ...air, rho, densityPct: Math.round((rho / rho0 - 1) * 1000) / 10 }, head, cross };
  }

  /**
   * How each factor moves each club: carry change (m) for +10 °C, +30 % humidity, +500 m elevation, 10 km/h head/tail wind,
   * and drift (m) for 10 km/h crosswind, all from standard air. Plus today's change split by cause.
   */
  function explain(bag, env) {
    const W10 = 10 / 3.6, air = { t: isNaN(env.t) ? STD.t : env.t, rh: env.rh ?? STD.rh, p: station(env.pMsl ?? STD.p, env.elev ?? 0) };
    let head = 0, cross = 0; if (env.heading != null && env.from != null) { const a = (env.from - env.heading) * Math.PI / 180, w = (env.wind || 0) / 3.6; head = w * Math.cos(a); cross = -w * Math.sin(a); }
    return bag.clubs.map((c, i) => ({ c, i })).filter(o => o.c.on).map(({ c, i }) => {
      const k = calibrate(bag.profile, i, carryOf(bag, i)), f = (a, h = 0, x = 0) => fly(k.v, k.la, k.rpm, a, h, x), base = f(STD), d = r => Math.round((r.carry - base.carry) * 10) / 10;
      const tOnly = f({ ...STD, t: air.t }), rhOnly = f({ ...STD, rh: air.rh }), pOnly = f({ ...STD, p: air.p }), all = f(air), wind = f(air, head, cross);
      return { club: c.name, carry: Math.round(base.carry), apex: Math.round(base.apex), land: Math.round(base.land), hang: Math.round(base.hang * 10) / 10, launch: Math.round(k.la * 10) / 10, spin: Math.round(k.rpm / 50) * 50, speed: Math.round(k.v / MPH),
        warm: d(f({ ...STD, t: STD.t + 10 })), humid: d(f({ ...STD, rh: Math.min(100, STD.rh + 30) })), high: d(f({ ...STD, p: station(STD.p, 500) })),
        into: d(f(STD, W10)), down: d(f(STD, -W10)), drift: Math.round(Math.abs(f(STD, 0, W10).drift) * 10) / 10,
        today: { temp: d(tOnly), humid: d(rhOnly), press: d(pOnly), wind: env.heading != null ? Math.round((wind.carry - all.carry) * 10) / 10 : null, total: Math.round(((env.heading != null ? wind : all).carry - base.carry) * 10) / 10 } };
    });
  }

  return { CLUBS, TEMPLATE, AVERAGES, defaultBag, carryOf, explain, density, station, fly, calibrate, table, STD };
})();
if (typeof module !== 'undefined') module.exports = BallFlight;
