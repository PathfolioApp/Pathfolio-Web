const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { once } = require('node:events');
const test = require('node:test');

Object.assign(process.env, {
  NODE_ENV: 'test', USE_DATABASE: 'false', AI_PROVIDER: 'none', SMTP_HOST: '',
  CLOUDINARY_CLOUD_NAME: '', R2_ACCESS_KEY_ID: '', API_KEY: 'browser-fixture', SESSION_COOKIE_SECURE: 'false'
});
const app = require('../src/app');
const auth = require('../src/modules/auth/auth.service');
const students = require('../src/modules/students/studentStore');
const resumeStore = require('../src/modules/resumes/resumeStore');
const access = require('../src/modules/access/accessStore');

test('Users & Access, profile controls, and first sign-in in Chromium', { timeout: 60000 }, async t => {
  const frontend = path.resolve(__dirname, '../../frontend');
  const esbuild = require(path.join(frontend, 'node_modules/esbuild'));
  const build = await esbuild.build({
    stdin: {
      contents: "import React from 'react';import {createRoot} from 'react-dom/client';import App from './App';import './styles/global.css';createRoot(document.getElementById('root')).render(<App/>);",
      resolveDir: path.join(frontend, 'src'), loader: 'jsx'
    },
    write: false, outfile: 'browser-fixture.js', bundle: true, jsx: 'automatic',
    define: { 'import.meta.env': JSON.stringify({ VITE_API_KEY: 'browser-fixture' }), 'process.env.NODE_ENV': '"production"' }
  });
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/api/')) return app(req, res);
    if (req.url.startsWith('/browser-fixture.')) {
      const extension = req.url.endsWith('css') ? 'css' : 'js';
      res.setHeader('Content-Type', extension === 'css' ? 'text/css' : 'application/javascript');
      return res.end(build.outputFiles.find(file => file.path.endsWith('.' + extension)).contents);
    }
    res.setHeader('Content-Type', 'text/html');
    return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/browser-fixture.css"><div id="root"></div><script src="/browser-fixture.js"></script>');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const [{ default: puppeteer }, { getInstalledBrowsers }] = await Promise.all([import('puppeteer-core'), import('@puppeteer/browsers')]);
  const installed = await getInstalledBrowsers({ cacheDir: process.env.PUPPETEER_CACHE_DIR || path.resolve(__dirname, '../.cache/puppeteer') });
  const chrome = process.env.PUPPETEER_EXECUTABLE_PATH || installed.find(browser => browser.browser === 'chromium')?.executablePath;
  if (!chrome) return t.skip('Chromium is unavailable.');
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  t.after(() => browser.close());
  const make = (fullName, isAdmin, mustChangePassword = false) => students.saveStudent({
    personal: { fullName, email: fullName + '@example.test' },
    academic: { rollNumber: isAdmin ? 'ADMIN-999999' : fullName, department: 'Test', batchYear: isAdmin ? 'Operations' : '2030' },
    isAdmin, mustChangePassword, passwordHash: passwordHash, onboarding: { completed: true }
  });
  const passwordHash = await auth.hashPassword('old-fixture-password');
  const [admin, student, temporary] = await Promise.all([make('Admin', true), make('Student', false), make('Temporary', false, true)]);
  await resumeStore.create(student.id, { filename: 'Fixture Resume.pdf', filepath: 'fixture', extractedData: {} });
  const owner = await access.resolve(admin);
  const role = await access.role('student');
  await access.writeRole(owner, 'student', { ...role, permissions: role.permissions.filter(permission => permission !== 'resume.update') });
  const errors = [];
  async function newPage(user) {
    const context = await browser.createBrowserContext();
    await context.setCookie({ name: 'pf_session', value: await students.createSession(user.id), url: base, httpOnly: true });
    const page = await context.newPage();
    page.on('pageerror', error => { errors.push(error.message); console.log('Browser error:', error.message); });
    await page.evaluateOnNewDocument(() => window.localStorage.setItem('pathfolio_cookie_consent', 'minimal'));
    await page.setRequestInterception(true);
    page.on('request', request => request.url().startsWith(base) ? request.continue() : request.abort());
    return page;
  }
  const adminPage = await newPage(admin);
  await adminPage.setViewport({ width: 1280, height: 610 });
  await adminPage.goto(base + '/admin/users');
  await adminPage.waitForSelector('.pf-access-table tbody tr');
  assert.match(await adminPage.$eval('.pf-access-table', node => node.textContent), /Last seen/);
  const bottom = await adminPage.$eval('.pf-dashboard-side .pf-side-signout', node => node.getBoundingClientRect().bottom);
  assert.ok(bottom <= 610, 'Desktop sign out must remain visible below a scrolling nav.');
  assert.ok(await adminPage.$eval('.pf-portal-links__nav', node => node.scrollWidth <= node.clientWidth + 1));
  await adminPage.goto(base + '/admin/users?access=keys&view=documentation');
  await adminPage.waitForSelector('.pf-key-docs article');
  assert.match(await adminPage.$eval('.pf-key-docs', node => node.textContent), /Authorization: Bearer/);
  await adminPage.goto(base + '/profile');
  await adminPage.waitForSelector('.pf-profile-name', { timeout: 10000 });
  const profile = await adminPage.$eval('.pf-profile-view', node => node.textContent);
  assert.doesNotMatch(profile, /ADMIN-999999|Operations|profile complete/);
  await adminPage.setViewport({ width: 375, height: 740 });
  await adminPage.goto(base + '/admin/users');
  await adminPage.waitForSelector('.pf-access-table tbody tr');
  assert.ok(await adminPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

  const studentPage = await newPage(student);
  await studentPage.goto(base + '/resume');
  await studentPage.waitForFunction(() => document.body.textContent.includes('Fixture Resume'));
  assert.doesNotMatch(await studentPage.$eval('body', node => node.textContent), /Import to Studio|Edit in Studio/);
  await studentPage.goto(base + '/announcements');
  await studentPage.waitForFunction(() => document.body.textContent.includes('No updates yet'));

  const tempPage = await newPage(temporary);
  await tempPage.goto(base + '/dashboard');
  await tempPage.waitForSelector('input[autocomplete="current-password"]');
  assert.ok(tempPage.url().endsWith('/change-password'));
  await tempPage.type('input[autocomplete="current-password"]', 'old-fixture-password');
  const fields = await tempPage.$$('input[autocomplete="new-password"]');
  for (const field of fields) await field.type('new-fixture-password');
  const [response] = await Promise.all([
    tempPage.waitForResponse(result => result.url().endsWith('/api/auth/change-password'), { timeout: 10000 }),
    tempPage.click('.pf-auth-card button[type="submit"]')
  ]);
  assert.equal(response.status(), 200, await response.text());
  await tempPage.waitForFunction(() => location.pathname === '/dashboard', { timeout: 10000 });
  assert.deepEqual(errors, []);
});
