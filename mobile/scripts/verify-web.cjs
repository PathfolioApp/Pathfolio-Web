const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { resolve } = require('node:path');
const puppeteer = require('../../api/node_modules/puppeteer-core');

async function main() {
  const chromePath = process.env.CHROME_EXECUTABLE_PATH;
  if (!chromePath) throw new Error('Set CHROME_EXECUTABLE_PATH to an installed Chrome or Chromium executable.');
  const port = 15473;
  const origin = 'http://127.0.0.1:' + port;
  const fixture = spawn(process.execPath, ['mobile/scripts/local-fixture.cjs'], {
    env: { ...process.env, PORT: '15472', CLIENT_ORIGIN: origin }, stdio: ['ignore', 'pipe', 'inherit']
  });
  let server, browser;
  try {
    await Promise.race([
      once(fixture.stdout, 'data'), once(fixture, 'exit').then(() => { throw Error('Fixture exited early'); }),
      new Promise((_, reject) => setTimeout(() => reject(Error('Fixture failed to start')), 15000).unref())
    ]);
    const { createServer } = await import('../../frontend/node_modules/vite/dist/node/index.js');
    const { default: react } = await import('../../frontend/node_modules/@vitejs/plugin-react/dist/index.js');
    process.env.VITE_API_BASE_URL = '';
    process.env.VITE_API_KEY = '';
    server = await createServer({
      root: resolve('frontend'), configFile: false, envDir: resolve('mobile/scripts'), plugins: [react()],
      server: { host: '127.0.0.1', port, strictPort: true, proxy: { '/api': 'http://127.0.0.1:15472' } }
    });
    await server.listen();
    browser = await puppeteer.launch({ headless: true, executablePath: chromePath });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.goto(origin);
    const link = await page.waitForSelector('a.pf-android-download', { visible: true });
    assert.match(await link.evaluate(node => node.href), /releases\/download\/android-latest\/Pathfolio\.apk$/);
    await page.setViewport({ width: 1280, height: 824, isMobile: false, hasTouch: false });
    await page.reload();
    await page.waitForSelector('a.pf-android-download', { hidden: true });

    const login = async email => {
      const status = await page.evaluate(async email => {
        await fetch('/api/auth/logout', { method: 'POST' });
        return (await fetch('/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password: 'Pathfolio-local-fixture' })
        })).status;
      }, email);
      assert.equal(status, 200);
      await page.goto(origin + '/admin/students');
      await page.waitForSelector('.pf-student-card');
    };
    await login('admin@example.test');
    await page.evaluate(() => {
      const card = [...document.querySelectorAll('.pf-student-card')].find(node => node.textContent.includes('Student Fixture'));
      card.querySelector('button.pf-btn').click();
    });
    await page.waitForFunction(() => [...document.querySelectorAll('summary')].some(node => node.textContent.includes('Resumes (1)')));
    await page.evaluate(() => [...document.querySelectorAll('summary')].find(node => node.textContent.includes('Resumes (1)')).click());
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some(node => node.textContent === 'Download Student Fixture.pdf'));
    const pdf = await page.evaluate(async () => {
      const endpoint = (await (await fetch('/api/admin/students')).json()).students.find(item => item.fullName === 'Student Fixture').id;
      const record = (await (await fetch('/api/admin/students/' + endpoint + '/record')).json()).record;
      const file = await fetch(record.resumes[0].downloadUrl);
      return { status: file.status, bytes: (await file.text()).slice(0,5) };
    });
    assert.deepEqual(pdf, { status: 200, bytes: '%PDF-' });
    await page.goto(origin + '/admin/logs');
    await page.waitForFunction(() => document.body.innerText.includes('Student record opened'));
    await page.evaluate(() => [...document.querySelectorAll('.pf-logs-row')].find(row => row.textContent.includes('Student record opened')).querySelector('summary').click());
    await page.waitForFunction(() => document.body.innerText.includes('student.record.view'));
    await login('limited@example.test');
    assert.ok(!await page.evaluate(() => [...document.querySelectorAll('button')].some(node => node.textContent === 'Student details')));
    assert.deepEqual(errors, []);
    console.log('Verified mobile-only APK link, student record and resume PDF download, audit details, and limited-role controls.');
  } finally {
    await browser?.close();
    await server?.close();
    fixture.kill();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
