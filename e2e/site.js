// Checks the LightSpeed documentation site in a real browser and keeps a picture of each thing it checked.
//   node e2e/site.js <outdir>          (the site on http://localhost:3000, or UI=<address>)
// With AXE=<path to axe.min.js> it also runs the axe WCAG 2 A and AA rules on every page.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const UI = process.env.UI || 'http://localhost:3000';
const out = process.argv[2] || 'site-check';
fs.mkdirSync(out, { recursive: true });
const axeSource = process.env.AXE ? fs.readFileSync(process.env.AXE, 'utf8') : null;

const PAGES = [
  ['/', 'home'], ['/tutorial', 'tutorial-overview'], ['/tutorial/concepts', 'tutorial-concepts'],
  ['/tutorial/resource-type', 'tutorial-step-1'], ['/tutorial/credentials', 'tutorial-step-2'],
  ['/tutorial/create-workflow', 'tutorial-step-3'], ['/tutorial/use-the-resource', 'tutorial-step-4'],
  ['/tutorial/run', 'tutorial-run'], ['/tutorial/sandbox-and-promote', 'tutorial-sandbox'],
  ['/tutorial/reference', 'tutorial-reference'], ['/tutorial/faq', 'tutorial-faq'],
  ['/api-docs', 'api-overview'], ['/api-docs/authentication', 'api-authentication'], ['/api-docs/reference', 'api-reference'],
];

const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); }
  catch (e) { results.push({ name, ok: false, why: String(e.message || e).split('\n')[0] }); console.log('FAIL', name, '-', e.message); }
};
const expect = (cond, why) => { if (!cond) throw new Error(why); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/screens\/.*\.png|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const go = async (u) => { await p.goto(UI + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(300); };
  const shot = (name, opts = {}) => p.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 82, ...opts });

  for (const [url, name] of PAGES) {
    await check(`${url} opens with one main heading, a named tab and the shell around it`, async () => {
      await go(url);
      expect((await p.locator('h1').count()) === 1, 'expected exactly one h1');
      expect((await p.title()).includes('LightSpeed'), 'tab title does not name the site');
      expect(await p.locator('header.ls-bar').isVisible(), 'no brand bar');
      expect(await p.locator('nav#site-nav').isVisible(), 'no navigation');
      await shot(name);
      await shot(name + '-full', { fullPage: true });
    });
    if (axeSource) {
      await check(`${url} has no WCAG 2 A or AA violation that axe can find`, async () => {
        await p.evaluate(axeSource);
        const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
        expect(r.violations.length === 0, r.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0].target}`).join('; '));
      });
    }
  }

  await check('Home leads to the tutorial and to the API documentation', async () => {
    await go('/');
    await p.getByRole('link', { name: 'Start the tutorial' }).first().click();
    await p.waitForURL('**/tutorial');
    await go('/');
    await p.getByRole('link', { name: 'Read the API documentation' }).click();
    await p.waitForURL('**/api-docs');
  });

  await check('The tutorial is walked page by page with Next, from the overview to the FAQ', async () => {
    await go('/tutorial');
    const seen = [];
    for (let i = 0; i < 9; i++) {
      seen.push(new URL(p.url()).pathname);
      await p.locator('.ls-pager a.is-next').click();
      await p.waitForTimeout(200);
    }
    seen.push(new URL(p.url()).pathname);
    expect(seen.join(' ') === PAGES.slice(1, 11).map((x) => x[0]).join(' '), 'order was ' + seen.join(' '));
    expect((await p.locator('.ls-pager a.is-next').count()) === 0, 'the last page still offers Next');
  });

  await check('A step page shows the four steps, marks the current one and the ones done', async () => {
    await go('/tutorial/create-workflow');
    const trail = p.getByRole('navigation', { name: 'Tutorial steps' });
    expect((await trail.getByRole('link').count()) === 4, 'expected four steps');
    expect((await trail.locator('[aria-current="step"]').innerText()).includes('Create workflow'), 'current step not marked');
    expect((await trail.locator('.is-done').count()) === 2, 'steps 1 and 2 should read as done');
    await trail.getByRole('link', { name: /Use the resource/ }).click();
    await p.waitForURL('**/tutorial/use-the-resource');
  });

  await check('"On this page" lists the sections of a step and jumps to one', async () => {
    await go('/tutorial/resource-type');
    const toc = p.locator('.ls-toc');
    expect((await toc.getByRole('link').count()) === 6, 'expected six sections');
    await toc.getByRole('link', { name: 'Add the outputs' }).click();
    await p.waitForTimeout(300);
    const top = await p.locator('#add-outputs').evaluate((el) => el.getBoundingClientRect().top);
    expect(top > 60 && top < 200, 'heading is at ' + top);
    await shot('on-this-page');
  });

  await check('Search finds a page by a word in its text and Enter opens it', async () => {
    await go('/');
    await p.waitForTimeout(1500);
    await p.keyboard.press('/');
    await p.keyboard.type('vault');
    await p.waitForTimeout(200);
    expect(await p.getByRole('option', { name: /Connect credentials/ }).isVisible(), 'credentials page not offered');
    await shot('search');
    await p.keyboard.press('Enter');
    await p.waitForURL('**/tutorial/credentials');
  });

  await check('The navigation collapses to icons and comes back', async () => {
    await go('/tutorial');
    await p.getByRole('button', { name: 'Collapse navigation' }).click();
    await p.waitForTimeout(300);
    expect((await p.locator('nav#site-nav').boundingBox()).width < 80, 'navigation did not collapse');
    expect((await p.locator('.ls-nav-item').count()) === 0, 'sub pages still listed');
    await shot('nav-collapsed');
    await p.locator('nav#site-nav').getByRole('link', { name: 'API documentation' }).click();
    await p.waitForURL('**/api-docs');
    await p.getByRole('button', { name: 'Expand navigation' }).click();
    expect((await p.locator('.ls-nav-item').count()) > 5, 'navigation did not expand');
  });

  await check('Keyboard: the first Tab offers "Skip to main content", and it moves focus to the page', async () => {
    await go('/tutorial/credentials');
    await p.keyboard.press('Tab');
    expect((await p.evaluate(() => document.activeElement.textContent)) === 'Skip to main content', 'skip link is not first');
    await shot('skip-link');
    await p.keyboard.press('Enter');
    expect((await p.evaluate(() => document.activeElement.id)) === 'main', 'focus did not move to main');
  });

  await check('The API reference draws every operation of the OpenAPI file, each with an example to copy', async () => {
    await go('/api-docs/reference');
    const spec = await (await p.request.get(UI + '/lightspeed/openapi.json')).json();
    const n = Object.values(spec.paths).reduce((a, item) => a + Object.keys(item).length, 0);
    expect((await p.locator('.ls-op').count()) === n, `expected ${n} operations`);
    expect((await p.locator('.ls-op').first().getByRole('button', { name: 'Copy' }).count()) >= 1, 'no copy button');
    await p.locator('#readContainerImage').scrollIntoViewIfNeeded();
    await shot('api-operation');
  });

  await check('An address that does not exist says so and offers the way home', async () => {
    await go('/no-such-page');
    expect(await p.getByRole('heading', { name: "We can't find that page" }).isVisible(), 'no not-found page');
    await shot('not-found');
  });

  await check('On a phone the navigation is a drawer that opens, closes with Escape, and the page fits the screen', async () => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const m = await phone.newPage();
    for (const [url] of PAGES) {
      await m.goto(UI + url, { waitUntil: 'networkidle' });
      const wide = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(wide <= 1, `${url} scrolls sideways by ${wide}px`);
    }
    await m.goto(UI + '/', { waitUntil: 'networkidle' });
    await m.screenshot({ path: path.join(out, 'phone-home.jpg'), type: 'jpeg', quality: 82 });
    expect(!(await m.locator('nav#site-nav').isVisible()), 'drawer should start closed');
    await m.getByRole('button', { name: 'Expand navigation' }).click();
    expect(await m.locator('nav#site-nav').isVisible(), 'drawer did not open');
    await m.screenshot({ path: path.join(out, 'phone-nav.jpg'), type: 'jpeg', quality: 82 });
    await m.keyboard.press('Escape');
    expect(!(await m.locator('nav#site-nav').isVisible()), 'Escape did not close the drawer');
    await m.goto(UI + '/tutorial/resource-type', { waitUntil: 'networkidle' });
    await m.screenshot({ path: path.join(out, 'phone-step.jpg'), type: 'jpeg', quality: 82 });
    await phone.close();
  });

  await check('The site still reads at 200% zoom (a 720px wide window)', async () => {
    await p.setViewportSize({ width: 720, height: 900 });
    await go('/tutorial/resource-type');
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(wide <= 1, `scrolls sideways by ${wide}px`);
    await p.setViewportSize({ width: 1440, height: 900 });
  });

  await check('No page logged an error in the browser console', async () => {
    expect(errors.length === 0, errors.slice(0, 3).join(' | '));
  });

  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed} of ${results.length} passed`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
