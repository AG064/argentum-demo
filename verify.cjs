// Verify the Argentum demo dashboard with puppeteer.
// Usage: node verify.cjs [baseUrl]

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

(async () => {
  const baseUrl = process.argv[2] || 'http://127.0.0.1:3000';
  const outDir = path.join(__dirname, 'snaps');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const launchOpts = {
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  };
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    launchOpts.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const browser = await puppeteer.launch(launchOpts);
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });

  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console.error: ' + msg.text());
  });

  console.log('Loading', baseUrl);
  await page.goto(baseUrl, { waitUntil: 'networkidle0', timeout: 30000 });

  // Wait for stats to render
  await page.waitForSelector('#s-active');
  await new Promise((r) => setTimeout(r, 1500));

  // ── 1. Overview ───────────────────────────────────────────────────────
  await page.screenshot({ path: path.join(outDir, '01-overview.png'), fullPage: false });
  console.log('  01-overview.png saved');

  // Verify stats populated
  const stats = await page.evaluate(() => ({
    uptime: document.querySelector('#s-uptime').textContent,
    active: document.querySelector('#s-active').textContent,
    cpu: document.querySelector('#s-cpu').textContent,
    mem: document.querySelector('#s-mem').textContent,
    rpm: document.querySelector('#s-rpm').textContent,
    tasks: document.querySelector('#s-tasks').textContent,
  }));
  console.log('  stats:', stats);
  if (stats.active === '--' || stats.cpu === '--') {
    throw new Error('Stats did not populate');
  }

  // ── 2. Agents tab ────────────────────────────────────────────────────
  await page.click('.nav-item[data-tab="agents"]');
  await page.waitForSelector('.agent', { visible: true });
  await new Promise((r) => setTimeout(r, 500));
  await page.screenshot({ path: path.join(outDir, '02-agents.png'), fullPage: false });
  const agentCount = await page.$$eval('.agent', (els) => els.length);
  console.log('  agents rendered:', agentCount);
  if (agentCount !== 4) throw new Error('Expected 4 agents, got ' + agentCount);

  // ── 3. Skills ─────────────────────────────────────────────────────────
  await page.click('.nav-item[data-tab="skills"]');
  await page.waitForSelector('.skill', { visible: true });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: path.join(outDir, '03-skills.png'), fullPage: false });
  const skillCount = await page.$$eval('.skill', (els) => els.length);
  console.log('  skills rendered:', skillCount);

  // ── 4. Channels ───────────────────────────────────────────────────────
  await page.click('.nav-item[data-tab="channels"]');
  await page.waitForSelector('.channel', { visible: true });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: path.join(outDir, '04-channels.png'), fullPage: false });

  // ── 5. Memory ─────────────────────────────────────────────────────────
  await page.click('.nav-item[data-tab="memory"]');
  await page.waitForSelector('.memory', { visible: true });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: path.join(outDir, '05-memory.png'), fullPage: false });

  // ── 6. Logs ───────────────────────────────────────────────────────────
  await page.click('.nav-item[data-tab="logs"]');
  await page.waitForSelector('.log-row', { visible: true });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: path.join(outDir, '06-logs.png'), fullPage: false });
  const logRows = await page.$$eval('.log-row', (els) => els.length);
  console.log('  log rows:', logRows);

  // ── 7. Chat ───────────────────────────────────────────────────────────
  await page.click('.nav-item[data-tab="chat"]');
  await page.waitForSelector('#chat-input', { visible: true });
  await new Promise((r) => setTimeout(r, 400));
  await page.type('#chat-input', 'hi, what features does argentum have?');
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => {
    const typing = document.querySelectorAll('.msg.bot.typing');
    const bots = document.querySelectorAll('.msg.bot:not(.typing)');
    return document.querySelectorAll('.msg.user').length >= 1
      && typing.length === 0
      && bots.length >= 2;
  }, { timeout: 8000 });
  await new Promise((r) => setTimeout(r, 500));
  await page.screenshot({ path: path.join(outDir, '07-chat.png'), fullPage: false });

  // Verify chat reply
  const lastBot = await page.evaluate(() => {
    const bots = document.querySelectorAll('.msg.bot');
    return bots[bots.length - 1].textContent;
  });
  console.log('  chat reply:', lastBot.slice(0, 80));
  if (lastBot.length < 10) throw new Error('Chat reply empty or too short');

  // ── 8. Settings ───────────────────────────────────────────────────────
  await page.click('.nav-item[data-tab="settings"]');
  await page.waitForSelector('.setting', { visible: true });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: path.join(outDir, '08-settings.png'), fullPage: false });

  // ── 9. Em-dash check ──────────────────────────────────────────────────
  const html = await page.content();
  if (html.includes('\u2014') || html.includes('\u2013')) {
    throw new Error('Em-dash or en-dash found in dashboard');
  }
  console.log('  em-dash check: passed');

  // ── Done ──────────────────────────────────────────────────────────────
  if (errors.length) {
    console.log('  JS errors:', errors);
    throw new Error('JS errors during run');
  }

  await browser.close();
  console.log('\nAll checks passed. Screenshots in snaps/');
})().catch((err) => {
  console.error('FAIL:', err.message);
  process.exit(1);
});
