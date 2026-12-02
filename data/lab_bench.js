// Benchmarks every experiment in Claude's Lab: opens each one in headless
// Chromium at 1280×800, records the gap between animation frames for 4 s, and
// reads Chrome's own counters (DevTools Performance.getMetrics) for how much
// main-thread work each frame needed, out of a 16.7 ms budget at 60 fps.
// The browser renders WebGL on the CPU (SwiftShader), so the GPU-heavy
// fractal is far slower here than on a real graphics card.
// Run: node lab_bench.js path/to/page.html   -> writes lab_bench.json
const { chromium } = require('playwright');
const fs = require('fs');
const page_ = process.argv[2];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await page.goto('file://' + page_);
  const ids = await page.evaluate(() => [...document.querySelectorAll('.tab')].map(t => [t.dataset.id, t.querySelector('b').textContent]));
  const rows = [];
  for (const [id, name] of ids) {
    await page.evaluate(i => { location.hash = i; }, id);
    await page.waitForTimeout(1500);                       // let it warm up
    const m0 = await metric();
    const gaps = await page.evaluate(() => new Promise(res => {
      const g = []; let last = performance.now(); const end = last + 4000;
      const f = t => { g.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else res(g); };
      requestAnimationFrame(f);
    }));
    const m1 = await metric();
    const work = (m1.TaskDuration - m0.TaskDuration) * 1000 / gaps.length;   // seconds -> ms per frame
    const script = (m1.ScriptDuration - m0.ScriptDuration) * 1000 / gaps.length;
    gaps.sort((a, b) => a - b);
    const q = p => gaps[Math.min(gaps.length - 1, Math.floor(p * gaps.length))];
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    rows.push({ experiment: name, id, fps: +(1000 / mean).toFixed(1), frame_ms_median: +q(0.5).toFixed(1), frame_ms_p95: +q(0.95).toFixed(1), work_ms_per_frame: +work.toFixed(2), script_ms_per_frame: +script.toFixed(2), budget_used_pct: +(work / 16.667 * 100).toFixed(1), frames: gaps.length });
    console.log(name, rows[rows.length - 1]);
  }
  await browser.close();
  fs.writeFileSync(__dirname + '/lab_bench.json', JSON.stringify({
    rows,
    meta: [
      { label: 'lab_bench.js', value: fs.readFileSync(__filename, 'utf8'), type: 'code', lang: 'javascript' },
      { label: 'Browser', value: 'Headless Chromium, 1280×800, WebGL on CPU (SwiftShader), 4 CPU cores' },
      { label: 'Generated', value: new Date().toISOString() },
    ],
  }));
})();
