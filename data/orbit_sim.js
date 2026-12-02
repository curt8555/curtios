// Headless Orbit: the same rules and constants as the game in Claude's Lab,
// played by four bots. Writes orbit_games.json as {rows, meta}.
// Run: node orbit_sim.js [gamesPerBot]
const fs = require('fs');
const GAMES = +process.argv[2] || 2000;
const W = 800, H = 600, CX = W / 2, CY = H / 2 + 10, R = Math.min(W, H) * 0.3;
const MAX_FRAMES = 60 * 180;           // stop a game after 3 minutes
const COOLDOWN = 8;                    // frames between taps (~133 ms), for every bot
const TAU = Math.PI * 2;

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

function speedFor(score) { return 0.028 + Math.min(0.03, score * 0.0012); }
function willHit(S, dir, frames) {
  let ang = S.ang; const sp = speedFor(S.score);
  const near = S.comets.filter(m => Math.abs(Math.hypot(m.x - CX, m.y - CY) - R) <= Math.hypot(m.vx, m.vy) * frames + m.r + 40);
  if (!near.length) return 0;
  for (let f = 1; f <= frames; f++) {
    ang += dir * sp; const px = CX + Math.cos(ang) * R, py = CY + Math.sin(ang) * R;
    for (const m of near) { const mx = m.x + m.vx * f, my = m.y + m.vy * f; if (Math.hypot(mx - px, my - py) < m.r + 9 + 3) return f; }
  }
  return 0;
}
function towardSpark(S) {
  if (!S.sparks.length) return S.dir;
  let best = null; for (const s of S.sparks) { const d = angDiff(S.ang, s.a); if (!best || Math.abs(d) < Math.abs(best)) best = d; }
  return best >= 0 ? 1 : -1;
}
const BOTS = {
  'Never flips': () => null,
  'Random tapper': (S, r) => (r() < 0.02 ? -S.dir : null),
  'Spark chaser': S => towardSpark(S),
};
// Dodgers chase sparks but look N frames ahead along both directions; N is their foresight.
const dodger = N => S => {
  const want = towardSpark(S), other = -want;
  const hw = willHit(S, want, N), ho = willHit(S, other, N);
  if (!hw) return want; if (!ho) return other;
  return hw >= ho ? want : other;        // both doomed: pick the later impact
};
BOTS['Dodger, 0.17 s foresight'] = dodger(10);
BOTS['Dodger, 0.33 s foresight'] = dodger(20);
BOTS['Dodger, 0.75 s foresight'] = dodger(45);

function play(bot, seed) {
  const r = rng(seed);
  const S = { ang: -Math.PI / 2, dir: 1, score: 0, comets: [], sparks: [{ a: r() * TAU }], flips: 0 };
  let cool = 0, frame = 0;
  for (; frame < MAX_FRAMES; frame++) {
    if (cool > 0) cool--;
    else { const d = BOTS[bot](S, r); if (d !== null && d !== S.dir) { S.dir = d; S.flips++; cool = COOLDOWN; } }
    S.ang += S.dir * speedFor(S.score);
    const rate = 0.012 + Math.min(0.05, frame / 60000 + S.score * 0.0016);   // as in the game (time counted in frames)
    if (r() < rate) {
      const a = r() * TAU, D = Math.hypot(W, H) * 0.6, tx = CX + (r() - 0.5) * R * 1.6, ty = CY + (r() - 0.5) * R * 1.6;
      const X = CX + Math.cos(a) * D, Y = CY + Math.sin(a) * D, v = 2 + r() * 1.5 + S.score * 0.06, d = Math.hypot(tx - X, ty - Y);
      S.comets.push({ x: X, y: Y, vx: (tx - X) / d * v, vy: (ty - Y) / d * v, r: 7 + r() * 6, life: 0 });
    }
    const px = CX + Math.cos(S.ang) * R, py = CY + Math.sin(S.ang) * R;
    for (const m of S.comets) {
      m.x += m.vx; m.y += m.vy; m.life++;
      if (Math.hypot(m.x - px, m.y - py) < m.r + 9) return { bot, game: seed, score: S.score, seconds: +(frame / 60).toFixed(2), end: 'comet', flips: S.flips };
      if (Math.hypot(m.x - CX, m.y - CY) < 34) m.dead = true;
    }
    S.comets = S.comets.filter(m => !m.dead && m.life < 900);
    for (const s of S.sparks) { const X = CX + Math.cos(s.a) * R, Y = CY + Math.sin(s.a) * R; if (Math.hypot(X - px, Y - py) < 20) { s.got = true; S.score++; } }
    S.sparks = S.sparks.filter(s => !s.got);
    while (S.sparks.length < (S.score > 8 ? 2 : 1)) S.sparks.push({ a: S.ang + (1 + r() * 4) * (r() < 0.5 ? 1 : -1) });
  }
  return { bot, game: seed, score: S.score, seconds: +(frame / 60).toFixed(2), end: 'time limit', flips: S.flips };
}

const ONLY = process.argv[3];            // optional: one bot index, used to split work across processes
if (ONLY !== undefined) { const bot = Object.keys(BOTS)[+ONLY]; const part = []; for (let g = 1; g <= GAMES; g++) part.push(play(bot, g)); process.stdout.write(JSON.stringify(part)); process.exit(0); }

const { spawn } = require('child_process');
const t0 = Date.now();
const rows = [];

const procs = Object.keys(BOTS).map((_, i) => spawn(process.execPath, [__filename, String(GAMES), String(i)]));
Promise.all(procs.map(p => new Promise(res => { let out = ''; p.stdout.on('data', d => out += d); p.on('close', () => res(JSON.parse(out))); }))).then(parts => {
for (const part of parts) rows.push(...part);
const code = fs.readFileSync(__filename, 'utf8');
fs.writeFileSync(__dirname + '/orbit_games.json', JSON.stringify({
  rows,
  meta: [
    { label: 'orbit_sim.js', value: code, type: 'code', lang: 'javascript' },
    { label: 'Games per bot', value: String(GAMES) },
    { label: 'Field', value: `${W}×${H} px, orbit radius ${R} px, 60 frames per second` },
    { label: 'Generated', value: new Date().toISOString() },
  ],
}));
console.log(rows.length, 'games in', Date.now() - t0, 'ms');
for (const bot of Object.keys(BOTS)) { const s = rows.filter(r => r.bot === bot); const sc = s.map(r => r.score).sort((a, b) => a - b); console.log(bot.padEnd(18), 'mean', (sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(2), 'median', sc[sc.length >> 1], 'max', sc[sc.length - 1], 'mean secs', (s.reduce((a, b) => a + b.seconds, 0) / s.length).toFixed(1), 'timeouts', s.filter(r => r.end !== 'comet').length); }
});
