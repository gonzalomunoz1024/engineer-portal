// Checks every claim the README makes against the running portal, in a real browser.
// Usage: node e2e/claims.js [outdir]   (backend on 8080, frontend on 3000, fresh demo data)
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2] || 'e2e/out';
fs.mkdirSync(out, { recursive: true });
const UI = 'http://localhost:3000', API = 'http://localhost:8080';

const results = [];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  let p = await ctx.newPage();
  const errors = [];
  // one step asks for something the portal must refuse; the browser logs every refused request, so that one line is expected
  let refusalExpected = false;
  const watch = (pg) => {
    pg.on('pageerror', e => errors.push('pageerror ' + pg.url() + ' ' + String(e)));
    pg.on('console', m => m.type() === 'error' && !(refusalExpected && /status of 40[04]/.test(m.text())) && errors.push('console ' + pg.url() + ' ' + m.text()));
    // switches file-chooser interception on from the start; without it the first chooser is missed
    pg.on('filechooser', () => {});
  };
  watch(p);
  let n = 0;
  const shot = async (name, opts = {}) => {
    await p.waitForTimeout(opts.wait ?? 700);
    n++;
    const file = `${String(n).padStart(2, '0')}-${name}.png`;
    await p.screenshot({ path: `${out}/${file}`, fullPage: !!opts.full });
    return file;
  };
  const go = async (u, wait = 900) => { await p.goto(UI + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(wait); };
  const api = async (path, method = 'GET', body) => {
    const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text();
    let j; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
    return { status: r.status, body: j };
  };
  const need = (cond, msg) => { if (!cond) throw new Error(msg); };
  const claim = async (area, text, fn) => {
    const entry = { area, text, ok: false, note: '' };
    try {
      entry.note = (await fn()) || '';
      entry.ok = true;
    } catch (e) {
      entry.note = String(e.message || e).split('\n')[0].slice(0, 300);
      try { entry.shot = await shot('FAILED-' + results.length, { wait: 100 }); } catch { /* page gone */ }
      await p.keyboard.press('Escape').catch(() => {});
    }
    results.push(entry);
    console.log((entry.ok ? 'PASS ' : 'FAIL ') + area + ' | ' + text + (entry.note ? ' | ' + entry.note : ''));
  };
  const publish = async () => {
    await p.getByRole('button', { name: /^Publish/ }).first().click();
    await p.waitForTimeout(400);
    await p.getByRole('button', { name: /^Publish/ }).last().click();
    await p.waitForTimeout(1500);
  };
  const pageByTitle = async (title) => (await api('/v1/pages')).body.find(x => x.title === title);

  // the demo seeds its content on start; wait until all of it is there before judging anything
  for (let i = 0, last = -1, same = 0; i < 60 && same < 2; i++) {
    const pages = await api('/v1/pages').then(r => (Array.isArray(r.body) ? r.body.length : 0), () => 0);
    same = pages > 0 && pages === last ? same + 1 : 0;
    last = pages;
    await new Promise(r => setTimeout(r, 1000));
  }

  // ---------------------------------------------------------------- home and search
  await claim('Home', 'The home is Engineering Portal, organized by product, each with its owning team', async () => {
    await go('/workspace');
    need(await p.getByRole('heading', { name: 'Engineering Portal' }).isVisible(), 'no title');
    await p.locator('main a[href^="/s/"]').nth(8).waitFor();
    await p.waitForTimeout(900);
    const cards = await p.locator('main a[href^="/s/"]').filter({ hasText: /team|SRE|experience|office|pages|page/ }).count();
    need(cards >= 9, 'expected 9 product cards, saw ' + cards);
    const text = await p.locator('main').innerText();
    need(/Platform team/.test(text) && /Guardrails team/.test(text), 'owning teams missing');
    need(!/What do you do\?/i.test(text), 'role-based home is back');
    await shot('home');
    need(/Recently updated/.test(text), 'no recently updated');
    return cards + ' product cards, each with its team';
  });

  await claim('Search', 'Search finds pages by words in any order, forgives a typo, and shows the words around a match', async () => {
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(300);
    const box = p.getByPlaceholder('Search pages, products, words and actions');
    await box.fill('service deploy');
    await p.waitForTimeout(600);
    need(await p.getByRole('dialog').getByText('Deploy your first service with kubectl').isVisible(), 'words in any order not found');
    await box.fill('kubernets');
    await p.waitForTimeout(600);
    need(await p.getByRole('dialog').getByText('Kubernetes').first().isVisible(), 'typo not forgiven');
    await box.fill('thresholds');
    await p.waitForTimeout(600);
    need(await p.getByRole('dialog').getByText(/Thresholds can then change/).isVisible(), 'no snippet for a match in the text');
    await shot('search-snippet');
    await p.keyboard.press('Enter');
    await p.waitForURL(/\/s\/guardrails\//);
    return 'opened ' + new URL(p.url()).pathname;
  });

  // ---------------------------------------------------------------- reader
  await claim('Reader', 'Live views load, and reader inputs live in the URL', async () => {
    await go('/s/infrastructure-requests/track-your-requests');
    need(await p.getByText('payments-database-1').first().isVisible(), 'live data missing');
    const team = p.locator('input').filter({ hasNot: p.locator('[type=checkbox]') }).first();
    await team.fill('search');
    await team.press('Enter');
    await p.waitForTimeout(1200);
    need(/team=search/.test(p.url()), 'input not in the URL: ' + p.url());
    need(await p.getByText(/search-/).first().isVisible(), 'views did not follow the input');
    await shot('reader-inputs-in-url');
    return p.url().replace(UI, '');
  });

  await claim('Reader', 'Readers run a published block by its id; the open request endpoint is not used', async () => {
    const calls = [];
    p.on('request', r => { if (r.method() === 'POST' && /\/v1\/(invoke|pages\/.+\/run)/.test(r.url())) calls.push(new URL(r.url()).pathname); });
    await go('/s/platform-operations', 1500);
    p.removeAllListeners('request');
    need(calls.length > 0, 'no live calls seen');
    need(calls.every(c => /\/blocks\/.+\/run$/.test(c)), 'reader used ' + calls.find(c => !/run$/.test(c)));
    const fake = await api('/v1/pages/nope/blocks/nope/run', 'POST', {});
    need(fake.status === 404, 'unknown block returned ' + fake.status);
    return calls.length + ' calls, all by block id';
  });

  await claim('Reader', 'Live views refresh on their own while the page is open', async () => {
    await p.clock.install();
    await go('/s/platform-operations', 1200);
    let again = 0;
    p.on('request', r => { if (/\/blocks\/.+\/run$/.test(r.url())) again++; });
    await p.clock.fastForward(76_000);
    await p.waitForTimeout(1200);
    p.removeAllListeners('request');
    need(again > 0, 'no refresh after 76 seconds');
    return again + ' refresh calls after a minute';
  });
  // a clean page for the rest (the clock above is installed per page)
  await p.close(); p = await ctx.newPage(); watch(p);

  await claim('Reader', 'Text can carry live values ({{data.path}} tokens)', async () => {
    const pages = (await api('/v1/pages')).body;
    let found;
    for (const pg of pages) {
      const full = (await api('/v1/pages/' + pg.id)).body;
      const blk = (full.published?.blocks || []).find(x => /\{\{data\./.test(x.markdown || ''));
      if (blk) { found = { pg, blk, space: full.spaceId }; break; }
    }
    need(found, 'no seeded page uses a data token');
    const spaces = (await api('/v1/spaces')).body;
    const sp = spaces.find(s => s.id === found.space);
    await go(`/s/${sp.slug}/${found.pg.slug}`, 1500);
    const text = await p.locator('article').innerText();
    need(!/\{\{data\./.test(text), 'raw token on the page');
    return found.pg.title;
  });

  await claim('Reader', '"Was this helpful?" records a vote', async () => {
    await go('/s/guardrails/build-suites', 1000);
    const before = (await api('/v1/freshness')).body.find(x => x.pageSlug === 'build-suites');
    await p.getByRole('button', { name: 'Helpful', exact: true }).click();
    await p.waitForTimeout(800);
    need(await p.getByText('Thanks. The owner sees this.').isVisible(), 'no thanks');
    const after = (await api('/v1/freshness')).body.find(x => x.pageSlug === 'build-suites');
    need(after.feedbackTotal === before.feedbackTotal + 1, `votes ${before.feedbackTotal} -> ${after.feedbackTotal}`);
    return `votes ${before.feedbackTotal} -> ${after.feedbackTotal}`;
  });

  await claim('Reader', 'Download HTML gives one self-contained file with the live data in it', async () => {
    await go('/s/infrastructure-requests/track-your-requests', 1200);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Download HTML/ }).click()]);
    const file = `${out}/track-your-requests.html`;
    await dl.saveAs(file);
    const html = fs.readFileSync(file, 'utf8');
    need(/payments-database-1/.test(html), 'data not in the file');
    need(!/<script[^>]+src=/.test(html) && !/<link[^>]+stylesheet/.test(html), 'file depends on outside files');
    return Math.round(html.length / 1024) + ' KB, no outside files';
  });

  await claim('Primers', 'CLI primer: commands for your system, copy, mark done, progress kept', async () => {
    await go('/s/kubernetes/deploy-your-first-service-with-kubectl', 1200);
    await p.evaluate(() => localStorage.clear());
    await p.reload({ waitUntil: 'networkidle' });
    const term = p.locator('div.rounded-xl.shadow-card:has([aria-label="Copy command"])').first();
    await term.getByRole('tab', { name: 'Linux' }).click();
    need(/apt|curl|linux/i.test(await term.innerText()), 'Linux commands not shown');
    await term.locator('[aria-label="Copy command"]').first().click();
    const copied = await p.evaluate(() => navigator.clipboard.readText());
    need(copied.length > 3, 'nothing copied');
    await term.getByRole('checkbox').check();
    await p.waitForTimeout(400);
    need(await p.getByText(/1 of \d+ steps done/).first().isVisible(), 'progress not shown');
    await p.reload({ waitUntil: 'networkidle' });
    need(await p.getByText(/1 of \d+ steps done/).first().isVisible(), 'progress lost on reload');
    await shot('cli-primer');
    return 'copied "' + copied.slice(0, 40) + '"';
  });

  await claim('Primers', 'API primer: Send runs the real call, and the response feeds the next step', async () => {
    await go('/s/developer-apis/automate-infrastructure-requests-with-the-api', 1200);
    const paths = [];
    p.on('request', r => { if (r.method() === 'POST' && /\/v1\//.test(r.url())) paths.push(new URL(r.url()).pathname); });
    const post = p.locator('div.rounded-xl.shadow-card').filter({ hasText: /^POST/ }).first();
    await post.scrollIntoViewIfNeeded();
    await post.getByRole('button', { name: /^Send/ }).click();
    await p.waitForTimeout(1500);
    p.removeAllListeners('request');
    need(/20[01] OK/.test(await post.innerText()), 'no OK response');
    const id = new URL(p.url()).searchParams.get('requestId');
    need(id && id !== 'REQ-2402', 'request id not carried into the page inputs: ' + id);
    need(paths.some(x => /\/blocks\/.+\/run$/.test(x)) && !paths.includes('/v1/invoke'), 'Send did not go by block id: ' + paths.join(','));
    await shot('api-primer-send');
    return 'new request ' + id + ' now drives the next steps';
  });

  await claim('Reader', 'A custom HTML page runs in a sandboxed frame and reads live data', async () => {
    const pages = (await api('/v1/pages')).body;
    let hit;
    for (const pg of pages) {
      const full = (await api('/v1/pages/' + pg.id)).body;
      if ((full.published?.blocks || []).some(x => x.type === 'html')) { hit = { pg, full }; break; }
    }
    if (!hit) return 'no seeded HTML page; covered by the AI agent checks below';
    const sp = (await api('/v1/spaces')).body.find(s => s.id === hit.full.spaceId);
    await go(`/s/${sp.slug}/${hit.pg.slug}`, 2000);
    const sandbox = await p.locator('iframe').first().getAttribute('sandbox');
    need(sandbox !== null && !/allow-same-origin/.test(sandbox), 'frame is not sandboxed: ' + sandbox);
    return hit.pg.title + ' (sandbox="' + sandbox + '")';
  });

  // ---------------------------------------------------------------- add a product
  await claim('Products', 'A team adds its product in one step', async () => {
    await go('/workspace');
    await p.getByRole('button', { name: /Add (a|your) product/ }).first().click();
    await p.getByPlaceholder('Payments', { exact: true }).fill('Payments');
    await p.getByPlaceholder('Payments platform team').fill('Payments platform team');
    await p.getByPlaceholder('Checkout, refunds and payouts').fill('Checkout, refunds and payouts');
    await p.getByRole('radio', { name: '💳' }).click();
    await shot('add-product');
    await p.getByRole('button', { name: 'Add product' }).click();
    await p.waitForURL(/\/s\/payments/);
    await p.waitForTimeout(800);
    const text = await p.locator('main').innerText();
    for (const way of ['Blank or copied', 'Describe it', 'Use your own AI agent', 'Bring a document'])
      need(text.includes(way), 'the empty product does not offer: ' + way);
    await shot('new-product');
    return 'lands on /s/payments with four ways to start';
  });

  // ---------------------------------------------------------------- new page: template
  await claim('Templates', 'Every published page is a template, filtered by what it shows; picking one copies it into a draft', async () => {
    await p.getByRole('button', { name: /New page|Blank or copied/ }).first().click();
    await p.waitForTimeout(900);
    const sheet = p.getByRole('dialog');
    const all = await sheet.locator('button:has(h4), button:has(.font-semibold)').count();
    await sheet.getByRole('tab', { name: 'Status grid' }).click();
    await p.waitForTimeout(400);
    await shot('new-page-sheet');
    const filtered = await sheet.getByText('Status grid').count();
    need(filtered > 1, 'capability filter shows nothing');
    await sheet.getByRole('tab', { name: 'All', exact: true }).click();
    await sheet.getByPlaceholder('Search pages').fill('on-call');
    await p.waitForTimeout(400);
    await sheet.locator('button').filter({ hasText: 'Support model and on-call' }).first().click();
    await p.waitForURL(/\/edit\//);
    await p.waitForTimeout(1800);
    await p.getByPlaceholder('Page title').fill('Payments support and on-call');
    await p.waitForTimeout(1500);
    const id = p.url().split('/edit/')[1].split('?')[0];
    const pg = (await api('/v1/pages/' + id)).body;
    need(pg.draft.blocks.length > 2, 'template blocks not copied');
    need(!pg.publishedAt && !pg.published, 'a new page must start unpublished');
    await shot('template-copy-in-editor');
    await publish();
    return pg.draft.blocks.length + ' blocks copied into a draft, then published';
  });

  // ---------------------------------------------------------------- editor
  let editedId;
  await claim('Editor', 'Type like a document; select text for the format bar', async () => {
    await go('/s/payments');
    await p.getByRole('button', { name: 'New page' }).first().click();
    await p.waitForTimeout(800);
    await p.getByRole('button', { name: /Blank page/ }).click();
    await p.waitForURL(/\/edit\//);
    await p.waitForTimeout(1200);
    editedId = p.url().split('/edit/')[1].split('?')[0];
    await p.getByPlaceholder('Page title').fill('Refund a payment');
    await p.getByPlaceholder('One sentence on what this page is for').fill('Three steps, from the order to the confirmation.');
    await p.locator('.tiptap').first().click();
    await p.keyboard.type('Refunds go back to the original card. Most arrive within five days.');
    for (let i = 0; i < 10; i++) await p.keyboard.press('Shift+ArrowLeft');
    await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Bold' }).click();
    await p.waitForTimeout(300);
    need(await p.locator('.tiptap strong').count() > 0, 'bold not applied');
    // the link field is part of the bar, not a browser dialog
    await p.getByRole('button', { name: 'Link', exact: true }).click();
    await p.getByLabel('Link address').fill('pay.example.com/refunds');
    await shot('editor-format-bar-link');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(300);
    need((await p.locator('.tiptap a').first().getAttribute('href')) === 'https://pay.example.com/refunds', 'link not applied');
    need((await p.locator('.tiptap a').first().innerText()) === 'five days.', 'link is on the wrong words: ' + await p.locator('.tiptap a').first().innerText());
    await p.keyboard.press('ArrowRight');
    return 'bold and a link applied to the selected words, from the format bar';
  });

  await claim('Editor', 'Press + to add a block: steps, a callout, a live view set up from plain choices', async () => {
    const add = async (what) => {
      await p.getByRole('button', { name: /^Add a block/ }).last().click();
      await p.getByPlaceholder('What do you want to add?').fill(what);
      await p.keyboard.press('Enter');
      await p.waitForTimeout(600);
    };
    await add('numbered');
    await p.keyboard.type('Open the order');
    await p.keyboard.press('Enter');
    await p.keyboard.type('Press Refund');
    await p.waitForTimeout(300);
    need(await p.locator('.tiptap ol li').count() === 2, 'numbered steps did not make a list');
    await add('callout');
    await p.keyboard.type('A refund cannot be cancelled once it is sent.');
    await add('status grid');
    const panel = p.locator('aside');
    await panel.locator('select').first().selectOption({ label: 'Platform API' }).catch(async () => {
      const opts = await panel.locator('select').first().locator('option').allInnerTexts();
      await panel.locator('select').first().selectOption({ label: opts.find(o => /platform/i.test(o)) });
    });
    await p.waitForTimeout(600);
    const what = panel.locator('select').nth(1);
    const ops = await what.locator('option').allInnerTexts();
    await what.selectOption({ label: ops.find(o => /health/i.test(o)) });
    await p.waitForTimeout(2200);
    await shot('editor-live-block-panel');
    const text = await p.locator('.editor-block').last().innerText();
    need(/Orchestrator/.test(text) && /healthy/.test(text), 'live view did not render in the editor: ' + text.slice(0, 80));
    need(!/\{"/.test(text), 'fields were not chosen for the author; the view shows raw data');
    return 'picked "' + ops.find(o => /health/i.test(o)) + '", and the name and status fields were chosen for me';
  });

  await claim('Editor', 'Drag a block by its grip to reorder', async () => {
    const before = await p.locator('.editor-block').evaluateAll(es => es.map(e => e.innerText.trim().slice(0, 24)));
    const blocks = p.locator('.editor-block');
    const count = await blocks.count();
    await blocks.nth(count - 1).scrollIntoViewIfNeeded();
    await blocks.nth(count - 1).hover();
    const grips = p.getByRole('button', { name: 'Drag to move, click for options' });
    const from = await grips.nth((await grips.count()) - 1).boundingBox();
    await blocks.first().scrollIntoViewIfNeeded();
    const from2 = await grips.nth((await grips.count()) - 1).boundingBox();
    const src = from2 || from;
    const to = await blocks.first().boundingBox();
    await p.mouse.move(src.x + 8, src.y + 8);
    await p.mouse.down();
    await p.mouse.move(src.x + 8, src.y - 30, { steps: 5 });
    await p.mouse.move(to.x + 40, Math.max(96, to.y - 60), { steps: 20 });
    await p.waitForTimeout(250);
    await p.mouse.up();
    await p.waitForTimeout(800);
    const after = await p.locator('.editor-block').evaluateAll(es => es.map(e => e.innerText.trim().slice(0, 24)));
    const moved = before[before.length - 1];
    need(JSON.stringify(before) !== JSON.stringify(after), 'order did not change');
    need(after.indexOf(moved) < before.length - 1, 'the dragged block did not move up');
    need([...after].sort().join() === [...before].sort().join(), 'a block was lost in the move');
    await shot('editor-dragged');
    return `the last block is now number ${after.indexOf(moved) + 1} of ${after.length}`;
  });

  await claim('Editor', 'Add an image: it is stored by the portal and shown on the page', async () => {
    const picture = `${out}/upload.png`;
    await p.screenshot({ path: picture, clip: { x: 0, y: 0, width: 960, height: 540 } });
    await p.getByRole('button', { name: /^Add a block/ }).last().click();
    await p.getByPlaceholder('What do you want to add?').fill('image');
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.keyboard.press('Enter')]);
    await chooser.setFiles(picture);
    await p.waitForTimeout(2500);
    const src = await p.locator('.tiptap img').last().getAttribute('src');
    need(src && /\/v1\/assets\//.test(src), 'image not stored: ' + src);
    const r = await fetch(UI + src);
    need(r.status === 200 && /image/.test(r.headers.get('content-type')), 'stored image does not load');
    return src;
  });

  await claim('Editor', 'Autosaves, and nothing reaches readers until Publish', async () => {
    await p.waitForTimeout(1800);
    const head = await p.locator('header').first().innerText();
    need(/Draft saved/.test(head), 'no "Draft saved": ' + head.replace(/\n/g, ' ').slice(0, 80));
    let pg = (await api('/v1/pages/' + editedId)).body;
    need(pg.draft.title === 'Refund a payment' && pg.draft.blocks.length >= 4, 'draft not saved');
    need(pg.slug === 'refund-a-payment', 'the address did not follow the title: ' + pg.slug);
    need(pg.owner === 'Payments platform team', 'the page is not owned by the product team: ' + pg.owner);
    const before = await api('/v1/spaces/payments/pages/refund-a-payment');
    need(before.status === 404, 'readers could see the draft: ' + before.status);
    await publish();
    pg = (await api('/v1/pages/' + editedId)).body;
    need(pg.published && pg.published.blocks.length === pg.draft.blocks.length, 'not published');
    need(!!pg.reviewBy, 'no review date after publishing');
    await go('/s/payments/' + pg.slug, 1800);
    need(await p.getByRole('heading', { name: 'Refund a payment' }).isVisible(), 'reader does not show it');
    await shot('published-page', { full: true });
    return `before publish readers got ${before.status}; after, /s/payments/${pg.slug} is live with ${pg.published.blocks.length} blocks, review by ${pg.reviewBy}`;
  });

  // ---------------------------------------------------------------- AI: Devin / own agent
  await claim('AI', 'Describe a page and the portal builds it from your APIs; you check it before it is created', async () => {
    await go('/s/payments');
    await p.getByRole('button', { name: 'New page' }).first().click();
    await p.waitForTimeout(800);
    await p.getByRole('button', { name: /Describe it/ }).click();
    await p.getByPlaceholder(/For example: the health/).fill('Show which platform components are healthy right now so on-call can see problems at a glance');
    await shot('describe-it');
    await p.getByRole('button', { name: 'Build it' }).click();
    await p.waitForTimeout(3000);
    const sheet = p.getByRole('dialog');
    need(await sheet.getByText('Which platform components are healthy right now').first().isVisible(), 'no draft title');
    need(await sheet.getByText(/Orchestrator/).first().isVisible(), 'draft does not show live data');
    await sheet.getByRole('button', { name: 'Create page' }).scrollIntoViewIfNeeded();
    await shot('describe-it-draft');
    await sheet.getByRole('button', { name: 'Create page' }).click();
    await p.waitForURL(/\/edit\//);
    await p.waitForTimeout(1800);
    const id = p.url().split('/edit/')[1].split('?')[0];
    const pg = (await api('/v1/pages/' + id)).body;
    need(pg.draft.blocks.some(x => x.type === 'status'), 'no status view in the draft');
    await publish();
    return 'draft: ' + pg.draft.blocks.map(x => x.type).join(', ') + ' (local drafter, no Devin key in the demo)';
  });

  await claim('AI', 'Devin can also build one custom HTML page', async () => {
    await go('/s/payments');
    await p.getByRole('button', { name: 'New page' }).first().click();
    await p.waitForTimeout(800);
    await p.getByRole('button', { name: /Describe it/ }).click();
    await p.getByPlaceholder(/For example: the health/).fill('the guardrail suites and how many guardrails each one has');
    await p.getByRole('radio', { name: 'Custom HTML' }).or(p.getByRole('button', { name: 'Custom HTML' })).first().click();
    await p.getByRole('button', { name: 'Build it' }).click();
    await p.waitForTimeout(3500);
    const sheet = p.getByRole('dialog');
    need(await sheet.locator('iframe').count() > 0, 'no HTML preview');
    const inFrame = await sheet.frameLocator('iframe').first().locator('body').innerText();
    need(inFrame.trim().length > 40, 'HTML preview is empty');
    await sheet.getByPlaceholder('Name this page').fill('Guardrail suites at a glance');
    await sheet.getByRole('button', { name: 'Create page' }).click();
    await p.waitForURL(/\/edit\//);
    await p.waitForTimeout(1500);
    await publish();
    return 'preview shows: ' + inFrame.trim().replace(/\s+/g, ' ').slice(0, 70);
  });

  await claim('AI', 'Your own AI agent: the skill lists the look and the live APIs; drop its HTML back', async () => {
    const skill = await fetch(API + '/v1/agent/skill').then(r => r.text());
    need(/portal\.get\(/.test(skill), 'skill does not explain portal.get');
    const apis = (skill.match(/^\s*[-|].*GET\s+\/|`GET \//gm) || []).length;
    need(/\/platform\/health/.test(skill), 'skill does not list the live APIs');
    await go('/s/payments');
    await p.getByRole('button', { name: 'New page' }).first().click();
    await p.waitForTimeout(800);
    await p.getByRole('button', { name: /Use your own AI agent/ }).click();
    await p.getByPlaceholder(/What should the page show/).fill('the payment workflows we own and how many teams use them');
    await p.getByRole('button', { name: 'Copy prompt' }).click();
    const prompt = await p.evaluate(() => navigator.clipboard.readText());
    need(/agent\/skill/.test(prompt) && /payment workflows/.test(prompt), 'prompt not copied: ' + prompt.slice(0, 80));
    await shot('own-agent');
    const html = `<!doctype html><html><head><title>Payment workflows we own</title></head><body>
<h2>Workflows</h2><div id="list" class="muted">Loading…</div>
<script>portal.get('demo-platform', '/platform/health').then(function (d) {
  document.getElementById('list').innerHTML = d.components.map(function (c) { return '<div class="card">' + c.name + ' <span class="pill">' + c.status + '</span></div>'; }).join('');
});</script></body></html>`;
    fs.writeFileSync(`${out}/own-agent.html`, html);
    await p.locator('input[type=file]').setInputFiles(`${out}/own-agent.html`);
    await p.waitForTimeout(2200);
    const sheet = p.getByRole('dialog');
    const inFrame = await sheet.frameLocator('iframe').first().locator('body').innerText();
    need(/Orchestrator|Studio/.test(inFrame), 'the agent page did not read live data: ' + inFrame.slice(0, 80));
    await sheet.getByRole('button', { name: 'Create page' }).scrollIntoViewIfNeeded();
    await shot('own-agent-preview');
    await sheet.getByRole('button', { name: 'Create page' }).click();
    await p.waitForURL(/\/edit\//);
    await p.waitForTimeout(1500);
    await publish();
    await go('/s/payments/payment-workflows-we-own', 2200);
    const sandbox = await p.locator('iframe').first().getAttribute('sandbox');
    need(sandbox !== null && !/allow-same-origin/.test(sandbox), 'frame not sandboxed: ' + sandbox);
    const live = await p.frameLocator('iframe').first().locator('body').innerText();
    need(/Orchestrator|Studio/.test(live), 'published agent page has no live data');
    await shot('own-agent-page');
    return 'skill is ' + Math.round(skill.length / 1024) + ' KB; the page reads live data inside sandbox="' + sandbox + '"';
  });

  await claim('AI', 'A published agent page can only read: its calls are GETs through its own read-only endpoint', async () => {
    const calls = [];
    p.on('request', r => { if (r.method() === 'POST' && /\/v1\//.test(r.url())) calls.push(new URL(r.url()).pathname); });
    await go('/s/payments/payment-workflows-we-own', 2000);
    p.removeAllListeners('request');
    need(calls.some(c => /\/v1\/pages\/.+\/data$/.test(c)), 'agent page did not use the read-only endpoint: ' + calls.join(','));
    need(!calls.includes('/v1/invoke'), 'agent page used the open request endpoint');
    const plain = await pageByTitle('Refund a payment');
    const conns = (await api('/v1/connections')).body;
    const refused = await api(`/v1/pages/${plain.id}/data`, 'POST', { connection: conns[0].id, path: '/platform/health' });
    need(refused.status === 404, 'a page without custom HTML could read through the endpoint: ' + refused.status);
    return 'reads go to /v1/pages/{id}/data; pages without custom HTML are refused (404)';
  });

  // ---------------------------------------------------------------- studio
  await claim('API tools', 'Studio: pick an operation from the OpenAPI document, see the data, click fields to bind, preview', async () => {
    const pg = await pageByTitle('Refund a payment');
    await go('/studio/' + pg.id, 1500);
    await p.locator('nav, aside').getByText('Component health').first().click();
    await p.waitForTimeout(1800);
    const text = await p.locator('body').innerText();
    for (const pane of ['Request', 'Data', 'View']) need(new RegExp('\\b' + pane + '\\b').test(text), 'pane missing: ' + pane);
    need(/latencyMs/.test(text), 'response tree not shown');
    need(/Orchestrator/.test(text), 'no preview');
    let runs = 0;
    p.on('request', r => { if (r.method() === 'POST' && /\/v1\/invoke$/.test(r.url())) runs++; });
    await p.keyboard.press('Control+Enter');
    await p.waitForTimeout(900);
    p.removeAllListeners('request');
    need(runs > 0, 'Ctrl+Enter did not run the request');
    await shot('studio', { wait: 600 });
    return 'three panes, the response as a tree, a live preview, and Ctrl+Enter runs it';
  });

  // ---------------------------------------------------------------- freshness
  await claim('Freshness', 'When an API changes shape, the guardian flags the views that broke; Check now shows them in the Hub', async () => {
    await api('/mock/_drift', 'POST', { enabled: true });
    await go('/hub', 800);
    await p.getByRole('button', { name: 'Check now' }).click();
    await p.waitForTimeout(2500);
    const text = await p.locator('main').innerText();
    need(/Track your requests/.test(text) && /no longer|dropped/i.test(text), 'drift not shown in the Hub');
    await shot('hub-drift');
    const fr = (await api('/v1/freshness')).body.filter(x => x.issues.length);
    need(fr.every(x => !/\{\{/.test(x.issues.join(' '))), 'raw {{ }} in an issue');
    await go('/s/infrastructure-requests/change-delete-or-retry-a-resource', 1500);
    need(await p.getByText(/may be out of date/).first().isVisible(), 'reader not warned on the broken view');
    await shot('reader-broken-view');
    return fr.length + ' pages flagged, scores ' + fr.map(x => x.score).join(', ');
  });

  await claim('Freshness', 'When the API is right again, everything returns to fresh', async () => {
    await api('/mock/_drift', 'POST', { enabled: false });
    await go('/hub', 800);
    await p.getByRole('button', { name: 'Check now' }).click();
    await p.waitForTimeout(2500);
    need(await p.getByText(/Nothing needs you/).isVisible(), 'not calm after reset');
    const fr = (await api('/v1/freshness')).body;
    need(fr.every(x => x.score >= 0 && x.score <= 100), 'score out of range');
    await shot('hub-calm');
    return fr.length + ' pages checked again, and none needs attention';
  });

  // ---------------------------------------------------------------- hub
  await claim('Hub', 'Products and pages: rename and remove, asking first in the portal\'s own look', async () => {
    const made = await api('/v1/spaces', 'POST', { name: 'Scratch product', owner: 'Nobody', accent: 'blue', order: 99 });
    need(made.status < 300, 'could not make a product to remove');
    await api('/v1/pages', 'POST', { spaceId: made.body.id, title: 'Scratch page' });
    let nativeDialogs = 0;
    p.on('dialog', d => { nativeDialogs++; d.dismiss(); });
    await go('/hub?tab=spaces', 900);
    const row = p.locator('section').filter({ hasText: 'Scratch product' });
    // rename
    await row.getByRole('button', { name: 'Edit', exact: true }).click();
    await p.getByPlaceholder('Guardrails', { exact: true }).fill('Scratch product renamed');
    await p.getByRole('button', { name: 'Save', exact: true }).click();
    await p.waitForTimeout(700);
    need(await p.getByText('Scratch product renamed').first().isVisible(), 'rename did not show');
    // remove a page: asks first, and Cancel keeps it
    const row2 = p.locator('section').filter({ hasText: 'Scratch product renamed' });
    await row2.getByText('Scratch page').hover();
    await row2.getByRole('button', { name: 'Delete page' }).click();
    await p.waitForTimeout(400);
    need(await p.getByRole('dialog').getByText(/Delete “Scratch page”\?/).isVisible(), 'no confirmation in the portal');
    await shot('hub-confirm-delete');
    await p.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await p.waitForTimeout(400);
    need(await row2.getByText('Scratch page').isVisible(), 'Cancel deleted the page');
    // remove the product
    await row2.getByRole('button', { name: 'Edit', exact: true }).click();
    await p.getByRole('button', { name: 'Delete', exact: true }).click();
    await p.waitForTimeout(300);
    await p.getByRole('button', { name: 'Delete product' }).click();
    await p.waitForTimeout(900);
    const left = (await api('/v1/spaces')).body.find(x => x.id === made.body.id);
    const orphans = (await api('/v1/pages')).body.filter(x => x.spaceId === made.body.id);
    p.removeAllListeners('dialog');
    need(!left, 'product not removed');
    need(orphans.length === 0, 'its pages were left behind');
    need(nativeDialogs === 0, 'a browser dialog appeared');
    await go('/hub?tab=spaces', 700);
    await shot('hub-products');
    return 'renamed, cancelled a delete, then removed the product and its page; no browser dialogs';
  });

  await claim('Hub', 'Connections never store a secret, and the portal\'s own keys cannot be borrowed', async () => {
    const conns = (await api('/v1/connections')).body;
    need(conns.every(c => !('secret' in c) && !('token' in c)), 'a connection carries a secret');
    const bad = await api('/v1/connections/' + conns[0].id, 'PUT', { ...conns[0], secretEnv: 'DEVIN_API_KEY' });
    need(bad.status === 400, 'DEVIN_API_KEY accepted as a secret name');
    await go('/hub?tab=connections', 900);
    await shot('hub-connections');
    return 'refused: ' + bad.body.error;
  });

  // ---------------------------------------------------------------- developer API
  await claim('API', 'Developers can do all of it by API: create, write, publish, read', async () => {
    const sp = (await api('/v1/spaces')).body.find(s => s.slug === 'payments');
    const created = await api('/v1/pages', 'POST', { spaceId: sp.id, title: 'Payout schedule' });
    need(created.status < 300, 'create failed ' + created.status);
    const id = created.body.id;
    const conns = (await api('/v1/connections')).body;
    const content = { ...created.body.draft, title: 'Payout schedule', summary: 'Written entirely through the API.',
      blocks: [{ id: 'intro', type: 'prose', markdown: 'Payouts leave every weekday at 09:00.' },
        { id: 'rel', type: 'table', title: 'Latest releases', query: { connectionId: conns[0].id, method: 'GET', path: '/releases', params: {} }, options: {} }] };
    const saved = await api('/v1/pages/' + id + '/draft', 'PUT', { content });
    need(saved.status < 300, 'save draft failed ' + saved.status + ' ' + JSON.stringify(saved.body).slice(0, 100));
    const pub = await api('/v1/pages/' + id + '/publish', 'POST', { note: 'First version' });
    need(pub.status < 300, 'publish failed ' + pub.status);
    const read = await api('/v1/spaces/payments/pages/' + pub.body.slug);
    need(read.status === 200 && read.body.content.blocks.length === 2, 'read failed');
    const run = await api(`/v1/pages/${id}/blocks/rel/run`, 'POST', {});
    need(run.body.ok, 'live block did not run');
    await go('/s/payments/' + pub.body.slug, 1500);
    await shot('api-made-page');
    return 'page made with four calls, live table returns ' + (Array.isArray(run.body.body) ? run.body.body.length : Object.keys(run.body.body).length) + ' items';
  });

  // ---------------------------------------------------------------- bring documents in
  const FX = require('path').join(__dirname, 'fixtures', 'import');
  const openImport = async () => {
    await go('/s/payments');
    await p.getByRole('button', { name: 'New page' }).first().click();
    await p.getByRole('button', { name: /Bring a document/ }).click();
    await p.getByText('Drop Markdown or HTML files here').waitFor();
  };
  const draft = async (title) => (await api('/v1/pages/' + (await pageByTitle(title)).id)).body.draft;

  await claim('Import', 'Drop Markdown or HTML files and each becomes a draft page: text, tables, callouts, code, the pictures dropped with them, and the links between them', async () => {
    await openImport();
    await shot('import-empty');
    const files = p.locator('input[data-import-files]');
    await files.setInputFiles([FX + '/workflow-registry.md', FX + '/sandbox.md', FX + '/payments-runbook.html']);
    await p.locator('[data-import-doc]').nth(2).waitFor();
    await p.getByText('One picture is missing: flow.png').waitFor();
    await files.setInputFiles([FX + '/img/flow.png']);
    await p.getByText('One picture is missing').waitFor({ state: 'detached' });
    await p.getByText('One table is already in a connected API').waitFor();
    const titles = await p.locator('[data-import-doc] input').evaluateAll(es => es.map(e => e.value));
    need(titles.join('|') === 'Workflow registry|Sandbox guide|Payments runbook', 'titles read as ' + titles.join('|'));
    await shot('import-ready');
    await p.getByRole('button', { name: 'Create 3 draft pages' }).click();
    await p.getByText('3 draft pages are in Payments').waitFor();
    await shot('import-done');

    const reg = await draft('Workflow registry');
    const table = reg.blocks.find(x => x.type === 'table');
    need(table && !table.query && table.title === 'Workflows we run' && table.options.rows.length === 3 && table.options.columns.length === 5, 'the table did not come in as a typed table');
    need(reg.blocks.some(x => x.type === 'callout' && x.options.tone === 'warning' && /90 days/.test(x.markdown)), 'the warning did not become a callout');
    const text = reg.blocks.filter(x => x.type === 'prose').map(x => x.markdown).join('\n');
    need(/!\[How a request becomes a resource]\(\/v1\/assets\/[a-f0-9]+\)/.test(text), 'the picture was not moved into the portal');
    need(text.includes('](/s/payments/sandbox-guide#before-you-publish)'), 'the link to the other document does not point at its new page');
    need(text.includes('```yaml') && text.includes('1. Bump the version'), 'code or steps were lost');
    need(reg.summary === 'Which workflows exist, who owns them, and how they are versioned.', 'summary not taken from the front matter');
    const run = await draft('Payments runbook');
    need(run.summary === 'What to do when payouts are late.' && run.blocks.some(x => x.type === 'callout' && x.options.tone === 'success')
      && run.blocks.some(x => x.type === 'table' && x.title === 'Symptoms' && x.options.rows.length === 2), 'the HTML file was not read as a document');
    need(!JSON.stringify(run).includes('Exported from the old wiki'), 'page furniture came along');
    const summaries = (await api('/v1/pages')).body.filter(x => ['Workflow registry', 'Sandbox guide', 'Payments runbook'].includes(x.title));
    need(summaries.length === 3 && summaries.every(x => !x.published), 'imported pages must start as drafts');
    return '3 drafts: a 3-row table, a warning, a picture stored in the portal, a link to the sandbox page; nothing published';
  });

  await claim('Import', 'A typed table that a connected API already holds offers to become live; one click, and it shows what the API says (with Undo)', async () => {
    await p.getByRole('button', { name: /Workflow registry/ }).click();
    await p.waitForURL(/\/edit\//);
    const typed = p.locator('[data-typed-table]');
    await typed.waitFor();
    const offer = p.locator('[data-live-suggestion]');
    await offer.waitFor();
    const said = (await offer.innerText()).replace(/\s+/g, ' ');
    need(/Platform API/.test(said) && said.includes('“Notes” is not in the API and would be left out'), 'the offer reads: ' + said);
    await typed.scrollIntoViewIfNeeded();
    await shot('import-table-typed');
    await p.getByRole('button', { name: 'Make it live' }).click();
    await p.getByText('provision-namespace').waitFor();
    const live = (await p.locator('.editor-block table').innerText()).replace(/\s+/g, ' ');
    need(/provision-database platform-data 3\.2\.0 active/.test(live) && /provision-vm platform-compute 1\.12\.0 deprecated/.test(live), 'live rows read: ' + live.slice(0, 200));
    need(!/Notes/i.test(live), 'the column with no match should be gone');
    await shot('import-table-live', { wait: 300 });
    await p.getByRole('button', { name: 'Undo' }).click();
    await typed.waitFor();
    need((await p.locator('[data-cell="0:2"]').inputValue()) === '3.1.0', 'Undo did not bring the typed rows back');
    await p.getByRole('button', { name: 'Make it live' }).click();
    await p.getByText('provision-namespace').waitFor();
    await p.waitForTimeout(1200);
    await publish();
    await go('/s/payments/workflow-registry', 1800);
    const read = (await p.locator('main table').innerText()).replace(/\s+/g, ' ');
    need(/provision-topic/.test(read) && /3\.2\.0/.test(read), 'readers do not see the live rows: ' + read.slice(0, 120));
    need(await p.locator('main img[src^="/v1/assets/"]').evaluate(e => e.naturalWidth > 0), 'the picture does not load for readers');
    await shot('import-published', { full: true });
    return 'typed 3 rows (database 3.1.0, vm active); live 6 rows (database 3.2.0, vm deprecated)';
  });

  await claim('Import', 'Paste a Confluence link: the page is read through the connection for that site, and its pictures are copied into the portal', async () => {
    // a site the portal has no connection to is refused with the next step spelled out
    await openImport();
    refusalExpected = true;
    await p.getByLabel('Or paste a Confluence link').fill('https://acme.atlassian.net/wiki/spaces/ENG/pages/123456/Runbook');
    await p.getByRole('button', { name: 'Bring it in' }).click();
    const refused = (await p.getByRole('alert').innerText()).replace(/\s+/g, ' ');
    await p.waitForTimeout(300);
    refusalExpected = false;
    need(refused.includes('no connection to acme.atlassian.net') && refused.includes('https://acme.atlassian.net/wiki') && refused.includes('Open Connections'), 'the refusal reads: ' + refused);
    await shot('import-no-connection');

    const sample = (await api('/v1/import')).body.sampleLink;
    await p.getByLabel('Or paste a Confluence link').fill(sample);
    await p.getByRole('button', { name: 'Bring it in' }).click();
    await p.locator('[data-import-doc]').waitFor();
    need((await p.locator('[data-import-doc] input').inputValue()) === 'Guardrail suites and who owns them', 'title not read from the wiki');
    need(/1 table · 1 picture · 2 callouts/.test(await p.locator('[data-import-doc]').innerText()), 'the page was summed up as: ' + await p.locator('[data-import-doc]').innerText());
    await shot('import-wiki-ready');
    await p.getByRole('button', { name: 'Create draft page' }).click();
    await p.waitForURL(/\/edit\//);
    await p.locator('[data-live-suggestion]').waitFor();
    const d = await draft('Guardrail suites and who owns them');
    const text = d.blocks.filter(x => x.type === 'prose').map(x => x.markdown).join('\n');
    need(/!\[[^\]]*]\(\/v1\/assets\/[a-f0-9]+\)/.test(text) && !text.includes('/download/attachments/'), 'the picture still points at the wiki');
    need(await p.locator('article img[src^="/v1/assets/"]').evaluate(e => e.naturalWidth > 0), 'the copied picture does not load');
    need(d.blocks.filter(x => x.type === 'callout').map(x => x.options.tone).join() === 'info,critical', 'wiki panels did not become callouts');
    need(text.includes('```yaml') && /\*\*CURRENT\*\*/.test(text), 'the code macro or the status label was lost');
    const t = d.blocks.find(x => x.type === 'table');
    need(t.title === 'Suites we run' && t.options.rows.length === 3 && t.options.rows[1].c3 === '4', 'the wiki table did not come in as typed rows');
    await shot('import-wiki-editor');
    // this author keeps the table as typed: the offer goes away, and can be asked for again from the block's menu
    await p.getByRole('button', { name: 'Keep as typed' }).click();
    await p.locator('[data-live-suggestion]').waitFor({ state: 'detached' });
    await p.waitForTimeout(1200);
    await publish();
    await go('/s/payments/guardrail-suites-and-who-owns-them', 1500);
    const read = (await p.locator('main table').innerText()).replace(/\s+/g, ' ');
    need(/PCI Card data environments 4/.test(read) && !/Network edge/.test(read), 'the typed table changed: ' + read);
    await shot('import-wiki-published', { full: true });
    return 'title, 4 sections, 2 callouts, code, and 1 picture now served by the portal; the table was kept as typed';
  });

  await claim('Editor', 'A table you type: Tab goes across, Enter goes down, spreadsheet cells paste as cells; readers see links and status pills, and search finds its words', async () => {
    await go('/s/payments');
    await p.getByRole('button', { name: 'New page' }).first().click();
    await p.getByRole('button', { name: /Blank page/ }).click();
    await p.waitForURL(/\/edit\//);
    await p.getByPlaceholder('Page title').fill('Payments on-call contacts');
    await p.getByRole('button', { name: /^Add a block/ }).first().click();
    await p.getByPlaceholder('What do you want to add?').fill('table');
    await p.waitForTimeout(300);
    const offered = await p.getByRole('button', { name: /table/i }).allInnerTexts();
    need(offered.some(o => /^Table\b/.test(o) && /you type/.test(o)) && offered.some(o => /^Live table/.test(o)), 'the + menu offers: ' + offered.join(' / '));
    await p.keyboard.press('Enter');
    await p.locator('[data-typed-table]').waitFor();
    for (const word of ['Team', 'Contact', 'Status']) { await p.keyboard.type(word); await p.keyboard.press('Tab'); }
    await p.keyboard.type('Payouts'); await p.keyboard.press('Tab');
    await p.keyboard.type('[#payouts-oncall](https://pay.example.com/oncall)'); await p.keyboard.press('Tab');
    await p.keyboard.type('healthy'); await p.keyboard.press('Tab');
    await p.keyboard.type('Refunds'); await p.keyboard.press('Enter');
    need(await p.locator('[data-typed-table] tbody tr').count() === 3, 'Enter on the last row did not add a row');
    await p.evaluate(() => navigator.clipboard.writeText('Chargebacks\tpager 4411\tdegraded\nCards\tcards@pay.example.com\tdown'));
    await p.keyboard.press('Control+V');
    await p.waitForTimeout(300);
    need(await p.locator('[data-typed-table] tbody tr').count() === 4, 'pasted cells did not become rows');
    // the half-typed Refunds row: empty it, and Backspace takes the row away
    await p.locator('[data-cell="1:0"]').click();
    await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace');
    need(await p.locator('[data-typed-table] tbody tr').count() === 3, 'Backspace in an empty row did not remove it');
    await p.getByLabel('Table title').fill('Who to call');
    await shot('typed-table');
    need(await p.locator('[data-live-suggestion]').count() === 0, 'a table no API holds was offered to go live');
    await p.waitForTimeout(1000);
    await publish();
    await go('/s/payments/payments-on-call-contacts', 1500);
    const rows = await p.locator('main table tbody tr').count();
    const link = await p.locator('main table a').getAttribute('href');
    const pills = await p.locator('main table td > span.rounded-full').allInnerTexts();
    need(rows === 3 && link === 'https://pay.example.com/oncall' && pills.join() === 'healthy,degraded,down', `readers see ${rows} rows, link ${link}, pills ${pills.join()}`);
    await shot('typed-table-published');
    const hits = (await api('/v1/search?q=' + encodeURIComponent('pager 4411'))).body;
    need(hits.some(h => h.title === 'Payments on-call contacts'), 'search does not find words typed into a table');
    return '3 rows typed and pasted; a link, three status pills, and search finds "pager 4411"';
  });

  await claim('Products', 'The product page lists everything the team made', async () => {
    await go('/s/payments', 1200);
    const nav = await p.locator('nav, aside').first().innerText();
    for (const t of ['Payments support and on-call', 'Refund a payment', 'Which platform components are healthy right now', 'Guardrail suites at a glance', 'Payment workflows we own', 'Payout schedule',
      'Workflow registry', 'Guardrail suites and who owns them', 'Payments on-call contacts'])
      need(nav.includes(t.slice(0, 22)), 'missing in the product: ' + t);
    for (const t of ['Sandbox guide', 'Payments runbook']) need(!nav.includes(t), 'a draft is shown to readers: ' + t);
    await shot('product-with-pages');
    return '9 pages, made eight different ways; the two imported drafts stay out of sight';
  });

  // ---------------------------------------------------------------- history, links, diagrams, paths, glossary, tags, shared blocks
  const spacesNow = (await api('/v1/spaces')).body;
  const payments = spacesNow.find(s => s.slug === 'payments') || spacesNow[0];
  const pageNow = async (id) => (await api(`/v1/pages/${id}`)).body;
  const addBlock = async (what) => {
    await p.getByRole('button', { name: /^Add a block/ }).last().click();
    await p.getByPlaceholder('What do you want to add?').fill(what);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
  };
  const openSettings = async () => { await p.getByRole('button', { name: 'Settings', exact: true }).click(); await p.waitForTimeout(700); };
  const text = (id, markdown) => ({ id, type: 'prose', markdown });
  let chargeback;

  await claim('History', 'Open any version to see what it changed, word by word; bring it back into the draft with one press (and Undo); readers see nothing until Publish', async () => {
    const made = (await api('/v1/pages', 'POST', { spaceId: payments.id, title: 'Chargeback rules', summary: 'When a chargeback is ours to fight.' })).body;
    const first = { ...made.draft, blocks: [text('rules', 'Fight a chargeback within **7 days**. After that the bank decides.'), { id: 'who', type: 'callout', markdown: 'Ask the payments on-call first.', options: { tone: 'info' } }] };
    await api(`/v1/pages/${made.id}/draft`, 'PUT', { content: first, tags: ['payments', 'how-to'] });
    await api(`/v1/pages/${made.id}/publish`, 'POST', { note: 'First version' });
    const second = { ...first, blocks: [text('rules', 'Fight a chargeback within **10 days**. After that the bank decides.'), first.blocks[1], text('why', 'Card schemes changed the window in March.')] };
    await api(`/v1/pages/${made.id}/draft`, 'PUT', { content: second });
    chargeback = (await api(`/v1/pages/${made.id}/publish`, 'POST', { note: 'The window is ten days now' })).body;
    await go(`/edit/${made.id}`);
    await openSettings();
    await p.locator('[data-version="2"]').click();
    await p.locator('[data-diff]').waitFor();
    const summary = await p.locator('[data-diff-summary]').innerText();
    need(/1 block changed, 1 added/.test(summary), 'wrong summary of version 2: ' + summary);
    const gone = (await p.locator('.diff-removed').first().innerText()).trim(), came = (await p.locator('.diff-added').first().innerText()).trim();
    need(gone === '7' && came === '10', `the changed word is not marked: -${gone} +${came}`);
    need(!/\*\*/.test(await p.locator('[data-diff]').innerText()), 'the comparison shows Markdown marks');
    await shot('history-what-changed');
    await p.getByRole('tab', { name: 'The page then' }).click();
    await p.waitForTimeout(500);
    need(/within 10 days/.test(await p.locator('[data-version-sheet]').innerText()), 'the page as it was is not shown');
    // Escape closes the sheet and leaves the settings open underneath
    await p.keyboard.press('Escape');
    await p.waitForTimeout(600);
    need(await p.locator('[data-version-sheet]').count() === 0 && await p.locator('[data-version="1"]').isVisible(), 'Escape did not close just the version');
    await p.locator('[data-version="1"]').click();
    await p.locator('[data-diff]').waitFor();
    await p.getByRole('tab', { name: 'Compared with your draft' }).click();
    await shot('history-compare-with-draft');
    await p.locator('[data-restore]').click();
    await p.waitForTimeout(700);
    need(await p.getByText('Version 1 is back in your draft').isVisible(), 'no word that the version is back');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(600);
    need(/within 7 days/.test(await p.locator('main').innerText()), 'the editor does not show the restored words');
    await shot('history-restored', { wait: 200 });
    await p.waitForTimeout(1800);
    let now = await pageNow(made.id);
    need(/7 days/.test(now.draft.blocks[0].markdown) && now.draft.blocks.length === 2, 'the draft was not restored');
    need(/10 days/.test(now.published.blocks[0].markdown) && now.version === 2, 'restoring changed what readers see');
    await p.getByRole('button', { name: 'Undo' }).click();
    await p.waitForTimeout(2000);
    now = await pageNow(made.id);
    need(/10 days/.test(now.draft.blocks[0].markdown) && now.draft.blocks.length === 3, 'Undo did not bring the draft back');
    const missing = await api(`/v1/pages/${made.id}/versions/9`);
    need(missing.status === 404, 'a version that does not exist answered ' + missing.status);
    return 'version 2: "' + summary + '"; restore changed the draft only, and Undo took it back';
  });

  await claim('Links', 'Rename a page and its old address still opens it; so does the old address of a renamed product', async () => {
    await go(`/edit/${chargeback.id}`);
    await openSettings();
    const address = p.locator('input.field-mono').first();
    await address.fill('fight-a-chargeback');
    await p.waitForTimeout(2200);
    need((await pageNow(chargeback.id)).slug === 'fight-a-chargeback', 'the new address was not saved');
    await p.locator('[data-old-addresses]').waitFor();
    need(/\/s\/payments\/chargeback-rules/.test(await p.locator('[data-old-addresses]').innerText()), 'the old address is not listed');
    await shot('links-old-address-listed');
    await go('/s/payments/chargeback-rules', 1200);
    need(new URL(p.url()).pathname === '/s/payments/fight-a-chargeback', 'the old address landed on ' + p.url());
    need(await p.getByRole('heading', { name: 'Chargeback rules' }).isVisible(), 'the page did not open from its old address');
    // a product, renamed by API, keeps answering at its old address too
    const before = (await api('/v1/spaces')).body.find(s => s.id === payments.id);
    const renamed = await api(`/v1/spaces/${payments.id}`, 'PUT', { ...before, slug: 'payments-platform' });
    need(renamed.status === 200 && renamed.body.slug === 'payments-platform', 'the product could not be renamed: ' + renamed.status);
    await go('/s/payments/chargeback-rules', 1200);
    need(new URL(p.url()).pathname === '/s/payments-platform/fight-a-chargeback', 'after the product was renamed the old address landed on ' + p.url());
    await go('/s/payments', 1200);
    need(new URL(p.url()).pathname.startsWith('/s/payments-platform'), 'the product\'s old address landed on ' + p.url());
    await api(`/v1/spaces/${payments.id}`, 'PUT', { ...before, slug: 'payments' });
    await go('/s/payments-platform/fight-a-chargeback', 1200);
    need(new URL(p.url()).pathname === '/s/payments/fight-a-chargeback', 'after renaming back, the address landed on ' + p.url());
    return 'old page address and old product address both land on the page';
  });

  await claim('Diagrams', 'A diagram is drawn from a few lines of text, in the editor and for readers; code is coloured by its language', async () => {
    await go('/s/infrastructure-requests/request-your-first-resource', 1500);
    await p.locator('[data-diagram] svg').waitFor({ timeout: 20000 });
    need(/Guardrails check it/.test(await p.locator('[data-diagram]').innerText()), 'the diagram has no labels');
    await p.locator('[data-diagram]').scrollIntoViewIfNeeded();
    await shot('diagram-on-a-page');
    await go('/s/guardrails/write-rego-and-build-opa-bundles', 1200);
    const coloured = await p.locator('pre .hljs-keyword').count();
    need(coloured > 0, 'code is not coloured');
    await p.locator('pre .hljs-keyword').first().scrollIntoViewIfNeeded();
    await shot('coloured-code');
    await go(`/edit/${chargeback.id}`);
    await addBlock('diagram');
    await p.locator('[data-diagram-editor]').waitFor();
    await p.locator('[data-diagram-start="Flow"]').click();
    await p.locator('[data-diagram-editor] svg').waitFor({ timeout: 20000 });
    const source = p.locator('[data-diagram-editor] textarea');
    await source.fill('flowchart LR\n  A[Chargeback arrives] --> B{Within 10 days?}\n  B -- yes --> C[Fight it]\n  B -- no --> D[The bank decides]');
    await p.waitForTimeout(1500);
    need(/Chargeback arrives/.test(await p.locator('[data-diagram-editor] [data-diagram]').innerText()), 'the drawing did not follow the text');
    await p.locator('[data-diagram-editor]').scrollIntoViewIfNeeded();
    await shot('diagram-editor');
    await source.fill('flowchart LR\n  A[Chargeback arrives] --> ');
    await p.waitForTimeout(1200);
    need(await p.locator('[data-diagram-editor] [role="status"]').count() > 0, 'a diagram that cannot be read says nothing');
    await source.fill('flowchart LR\n  A[Chargeback arrives] --> B{Within 10 days?}\n  B -- yes --> C[Fight it]\n  B -- no --> D[The bank decides]');
    await p.waitForTimeout(1800);
    await publish();
    await go('/s/payments/fight-a-chargeback', 1500);
    await p.locator('[data-diagram] svg').waitFor({ timeout: 20000 });
    need(/The bank decides/.test(await p.locator('[data-diagram]').innerText()), 'readers do not see the diagram');
    return coloured + ' coloured keywords on the Rego page; a diagram written in the editor is drawn for readers';
  });

  await claim('Glossary', 'A page underlines each glossary word the first time it uses it and shows the meaning on hover; anyone can add a word', async () => {
    await go('/s/infrastructure-requests/request-your-first-resource', 1500);
    const marked = await p.locator('.term').allInnerTexts();
    need(marked.length >= 3 && new Set(marked.map(m => m.toLowerCase())).size === marked.length, 'words are not underlined once each: ' + marked.join(','));
    const word = p.locator('.term').first();
    await word.hover();
    await p.locator('[data-term-card]').waitFor();
    await p.waitForTimeout(300);
    const card = await p.locator('[data-term-card]').boundingBox(), at = await word.boundingBox();
    need(Math.abs(card.x - at.x) < 4 && card.y > at.y && card.y - (at.y + at.height) < 16, `the meaning is not next to the word: card ${Math.round(card.x)},${Math.round(card.y)} word ${Math.round(at.x)},${Math.round(at.y)}`);
    need((await p.locator('[data-term-card]').innerText()).length > 40, 'the card has no meaning in it');
    await shot('glossary-hover', { wait: 200 });
    await go('/glossary');
    await p.locator('[data-new-term]').click();
    const form = p.locator('[data-term-form]');
    await form.locator('input').first().fill('Chargeback');
    await form.locator('textarea').first().fill('A payment the card holder disputed with their bank. We have ten days to answer.');
    await form.locator('button[type=submit]').click();
    await p.waitForTimeout(900);
    need(await p.getByText('A payment the card holder disputed').isVisible(), 'the new word is not in the glossary');
    await shot('glossary');
    const twice = await api('/v1/glossary', 'POST', { term: 'chargeback', meaning: 'Again.' });
    need(twice.status === 400 && /already in the glossary/.test(JSON.stringify(twice.body)), 'the same word was accepted twice: ' + twice.status);
    await go('/s/payments/fight-a-chargeback', 1500);
    need((await p.locator('.term').allInnerTexts()).some(t => /chargeback/i.test(t)), 'the new word is not underlined on a page that uses it');
    return marked.length + ' words underlined on the sample page (' + marked.join(', ') + '); a new word works at once';
  });

  await claim('Tags', 'Tags gather pages from every product; an author adds them in the page settings', async () => {
    await go('/tags/how-to', 1200);
    const groups = await p.locator('[data-tag-group]').count();
    need(groups >= 2, 'the tag shows pages from ' + groups + ' product(s)');
    await shot('tag-page', { full: true });
    await go(`/edit/${chargeback.id}`);
    await openSettings();
    const field = p.locator('[data-tags-field]');
    await field.locator('input').fill('Disputes');
    await field.locator('input').press('Enter');
    await field.locator('[data-suggest-tag]').first().click();
    await p.waitForTimeout(400);
    await field.scrollIntoViewIfNeeded();
    await shot('tags-in-settings');
    await p.waitForTimeout(1800);
    const saved = (await pageNow(chargeback.id)).tags;
    need(saved.includes('disputes') && saved.length === 4, 'tags were not saved: ' + saved.join(','));
    await go('/tags/disputes', 1200);
    need(await p.getByRole('link', { name: /Chargeback rules/ }).first().isVisible(), 'the page is not on its new tag');
    await go('/s/payments/fight-a-chargeback', 1200);
    await p.locator('[data-page-tags] a', { hasText: 'disputes' }).click();
    await p.waitForURL(/\/tags\/disputes/);
    await go('/workspace');
    need(await p.locator('[data-home-tags] [data-tag]').count() >= 5, 'the home page does not offer the tags');
    return 'how-to gathers pages from ' + groups + ' products; a tag typed in settings is live at once';
  });

  await claim('Move', 'Move a page to another product from its settings; its old address still opens it', async () => {
    const guardrails = spacesNow.find(s => s.slug === 'guardrails');
    await go(`/edit/${chargeback.id}`);
    await openSettings();
    await p.locator('[data-move-page]').selectOption(guardrails.id);
    await p.waitForTimeout(500);
    await shot('move-ask');
    await p.getByRole('button', { name: 'Move', exact: true }).click();
    await p.waitForTimeout(1200);
    need(await p.getByText(/Moved to Guardrails\. Its old address still opens it/).isVisible(), 'no word that the page moved');
    need((await pageNow(chargeback.id)).spaceId === guardrails.id, 'the page did not move');
    await go('/s/payments/fight-a-chargeback', 1200);
    need(new URL(p.url()).pathname === '/s/guardrails/fight-a-chargeback', 'the old address landed on ' + p.url());
    await go('/s/payments/chargeback-rules', 1200);
    need(new URL(p.url()).pathname === '/s/guardrails/fight-a-chargeback', 'the first address landed on ' + p.url());
    await shot('move-landed');
    // and back, so the products are as they were for the rest of the run
    const back = await api(`/v1/pages/${chargeback.id}/move`, 'POST', { spaceId: payments.id });
    need(back.status === 200 && back.body.slug === 'fight-a-chargeback', 'moving back failed: ' + back.status);
    return 'both earlier addresses land on the page in its new product';
  });

  await claim('Preview', 'A preview link shows a draft to a reviewer before it is published, and stops working when it is turned off', async () => {
    const made = (await api('/v1/pages', 'POST', { spaceId: payments.id, title: 'Refund limits for 2027' })).body;
    await api(`/v1/pages/${made.id}/draft`, 'PUT', { content: { ...made.draft, blocks: [text('a', 'From January a refund over 500 needs a second person.')] } });
    await go(`/edit/${made.id}`);
    await p.getByRole('button', { name: 'More' }).click();
    await p.getByText('Copy a preview link').click();
    await p.waitForTimeout(900);
    const url = await p.evaluate(() => navigator.clipboard.readText());
    need(/\/preview\/[\w-]{20,}$/.test(url), 'no preview link on the clipboard: ' + url);
    need((await api(`/v1/pages/${made.id}`)).body.published == null, 'the page was published by sharing a preview');
    const reviewer = await ctx.newPage(); watch(reviewer);
    await reviewer.goto(url, { waitUntil: 'networkidle' });
    await reviewer.waitForTimeout(900);
    const seen = await reviewer.locator('main').innerText();
    need(/Draft preview/.test(seen) && /a second person/.test(seen), 'the reviewer does not see the draft: ' + seen.slice(0, 80));
    need(!/Was this helpful/.test(seen), 'a preview asks for a vote');
    await reviewer.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-preview-for-a-reviewer.png` });
    const direct = await api('/v1/spaces/payments/pages/refund-limits-for-2027');
    need(direct.status === 404, 'the unpublished page can be read without the link: ' + direct.status);
    await openSettings();
    await p.locator('[data-preview-link]').scrollIntoViewIfNeeded();
    await shot('preview-link-in-settings');
    await p.locator('[data-stop-preview]').click();
    await p.waitForTimeout(700);
    refusalExpected = true;
    await reviewer.reload({ waitUntil: 'networkidle' });
    await reviewer.waitForTimeout(700);
    refusalExpected = false;
    need(!/a second person/.test(await reviewer.locator('body').innerText()), 'the link still opens the draft after it was turned off');
    await reviewer.close();
    await api(`/v1/pages/${made.id}`, 'DELETE');
    return 'the reviewer read the draft; the link died when it was turned off';
  });

  await claim('Shared blocks', 'Write a block once and show it on many pages; change it in one place and every page follows, without publishing them again', async () => {
    const used = (await api('/v1/shared')).body.find(s => s.id === 'still-stuck');
    need(used && used.usedOn.length >= 2, 'the sample shared block is not on two pages');
    await go(`/edit/${chargeback.id}`);
    await addBlock('shared');
    await p.locator('[data-shared-picker]').waitFor();
    await shot('shared-picker');
    await p.locator('[data-pick-shared="still-stuck"]').click();
    await p.locator('[data-shared-block]').waitFor();
    await p.locator('[data-shared-block]').scrollIntoViewIfNeeded();
    await shot('shared-on-the-page');
    await p.locator('[data-edit-shared]').click();
    const sheet = p.locator('[data-shared-editor]');
    await sheet.waitFor();
    await sheet.locator('.tiptap').click();
    await p.keyboard.press('Control+End');
    await p.keyboard.type(' They answer within 15 minutes.');
    await shot('shared-edit-once');
    await sheet.locator('[data-save-shared]').click();
    await p.waitForTimeout(1200);
    // a page that was published long ago, and is not published again, already shows the new words
    await go('/s/infrastructure-requests/troubleshoot-a-failed-request', 1500);
    need(/They answer within 15 minutes/.test(await p.locator('main').innerText()), 'a page that shows the block did not follow the change');
    await p.getByText('They answer within 15 minutes').scrollIntoViewIfNeeded();
    await shot('shared-everywhere');
    const refused = await api('/v1/shared/still-stuck', 'DELETE');
    need(refused.status === 400 && /Take it off or detach it/.test(JSON.stringify(refused.body)), 'a block still in use could be deleted: ' + refused.status);
    // any block of words can become one
    await go(`/edit/${chargeback.id}`);
    const handle = p.locator('button[aria-label="Drag to move, click for options"]').nth(1);
    await handle.click({ force: true });
    await p.getByText('Share across pages').click();
    await p.waitForTimeout(1200);
    const all = (await api('/v1/shared')).body;
    need(all.some(s => /payments on-call/.test(s.name)), 'the callout did not become a shared block: ' + all.map(s => s.name).join(' ; '));
    const found = (await api('/v1/search?q=' + encodeURIComponent('within 15 minutes'))).body;
    need(found.some(h => h.title === 'Troubleshoot a failed request'), 'search does not find the words of a shared block');
    return 'changed once, seen on ' + used.usedOn.length + ' published pages at once; deleting it while in use is refused';
  });

  await claim('API reference', 'One press makes a reference page from an API\'s OpenAPI document: every operation, its fields, an example, and Try it', async () => {
    await go('/hub?tab=connections');
    await p.locator('[data-reference-page]').first().click();
    await p.locator('[data-reference-form]').waitFor();
    await shot('reference-which-product');
    await p.locator('[data-reference-in="payments"]').click();
    await p.waitForURL(/\/edit\//);
    await p.locator('[data-api-reference]').waitFor({ timeout: 10000 });
    await p.waitForTimeout(1800);
    await publish();
    const made = (await api('/v1/pages')).body.find(x => x.spaceId === payments.id && / reference$/.test(x.title));
    need(made && made.published && made.tags.includes('reference'), 'the reference page was not created');
    await go('/s/payments/' + made.slug, 1500);
    const ops = await p.locator('[data-operation]').count();
    need(ops >= 25, 'only ' + ops + ' operations listed');
    await p.locator('[data-operation="POST /requests"] button').first().click();
    await p.waitForTimeout(500);
    const post = await p.locator('[data-operation="POST /requests"]').innerText();
    need(/required/.test(post) && /resourceType|type/.test(post), 'the fields of the body are not shown');
    await p.locator('[data-operation="POST /requests"]').scrollIntoViewIfNeeded();
    await shot('reference-operation');
    await p.locator('[data-operation="GET /suites"] button').first().click();
    await p.waitForTimeout(400);
    await p.locator('[data-operation="GET /suites"] [data-try-it] button', { hasText: 'Try it' }).click();
    await p.waitForTimeout(1500);
    need(/200/.test(await p.locator('[data-operation="GET /suites"] [data-try-it]').innerText()), 'Try it did not answer');
    await shot('reference-try-it');
    await p.getByPlaceholder(/^Find one of \d+ operations/).fill('exemption');
    await p.waitForTimeout(400);
    const few = await p.locator('[data-operation]').count();
    need(few > 0 && few < ops, 'the filter did not narrow the list: ' + few);
    return ops + ' operations from the document; Try it answered 200; "exemption" narrows to ' + few;
  });

  await claim('Paths', 'An onboarding path walks a new joiner through pages in order and remembers how far they got', async () => {
    await go('/paths');
    need(await p.locator('[data-path-card]').count() >= 2, 'the sample paths are missing');
    await shot('paths');
    await go('/paths/new-to-the-platform');
    const steps = await p.locator('[data-path-step]').count();
    need(steps === 6, 'expected 6 steps, saw ' + steps);
    await shot('path', { full: true });
    await p.locator('[data-path-start]').click();
    await p.waitForURL(/on-path=new-to-the-platform/);
    await p.locator('[data-path-bar]').waitFor();
    need(/Step 1 of 6/.test(await p.locator('[data-path-bar]').innerText()), 'the step does not say where you are');
    await p.locator('[data-path-next]').scrollIntoViewIfNeeded();
    await shot('path-step');
    await p.locator('[data-path-next] button').first().click();
    await p.waitForTimeout(1200);
    need(/Step 2 of 6/.test(await p.locator('[data-path-bar]').innerText()), 'Done did not lead to step 2');
    await go('/paths/new-to-the-platform');
    need(/1 of 6/.test(await p.locator('[data-path-progress]').innerText()), 'progress was not kept: ' + await p.locator('[data-path-progress]').innerText());
    await go('/workspace');
    need(/1 of 6/.test(await p.locator('[data-home-paths]').innerText()), 'the home page does not show the progress');
    // anyone can make one
    await go('/paths');
    await p.locator('[data-new-path]').click();
    await p.getByPlaceholder('Your first week').fill('Payments in a week');
    await p.getByRole('button', { name: 'Create and add pages' }).click();
    await p.locator('[data-path-editor]').waitFor();
    await p.locator('[data-path-editor]').getByPlaceholder(/Find a page/).fill('refund');
    await p.locator('[data-add-step]').first().click();
    await p.locator('[data-path-editor]').getByPlaceholder(/Find a page/).fill('chargeback');
    await p.locator('[data-add-step]').first().click();
    await p.waitForTimeout(300);
    await shot('path-editor');
    await p.locator('[data-path-editor]').getByRole('button', { name: 'Save path' }).click();
    await p.waitForTimeout(900);
    const mine = (await api('/v1/paths')).body.find(x => x.title === 'Payments in a week');
    need(mine && mine.steps.length === 2, 'the new path was not saved with its two steps');
    return '6 steps, progress kept in this browser; a new path with 2 steps made in the portal';
  });

  await claim('Your pages', 'Star a page and it waits on your home page; the pages you opened last are there too', async () => {
    await go('/s/payments/fight-a-chargeback', 1200);
    await p.locator('[data-favourite]').click();
    await p.waitForTimeout(300);
    need(/In favourites/.test(await p.locator('[data-favourite]').innerText()), 'the star did not take');
    await go('/workspace');
    const mine = p.locator('[data-your-pages]');
    await mine.waitFor();
    const shelves = await mine.locator('[data-shelf]').count();
    const all = await mine.innerText();
    need(shelves === 2 && /Your favourites/.test(all) && /Recently viewed/.test(all), 'the two lists are not on the home page');
    need(/Chargeback rules/.test(await mine.locator('[data-shelf]').first().innerText()), 'the starred page is not in favourites');
    await shot('home-your-pages');
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(400);
    need(/Favourites/i.test(await p.getByRole('dialog').innerText()), 'search does not start with your own pages');
    await shot('search-your-pages');
    await p.keyboard.type('OPA');
    await p.waitForTimeout(800);
    const first = await p.getByRole('dialog').locator('[data-idx="0"]').innerText();
    need(/Open Policy Agent, the engine that runs guardrails/.test(first), 'search does not answer with the meaning of a word: ' + first.slice(0, 60));
    await shot('search-a-word');
    await p.keyboard.press('Control+a');
    await p.keyboard.type('disputes');
    await p.waitForTimeout(800);
    need(/Tags/i.test(await p.getByRole('dialog').innerText()), 'search does not find a tag');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(400);
    await go('/s/payments/fight-a-chargeback', 1000);
    await p.locator('[data-favourite]').click();
    await go('/workspace');
    need(!/Your favourites/.test(await p.locator('main').innerText()), 'the page is still in favourites after the star was taken off');
    return 'favourites and recently viewed on the home page and at the top of search; search answers "OPA" with its meaning';
  });

  await claim('AI', 'An AI-built HTML page gets the portal\'s features from plain HTML: coloured code, diagrams, glossary words, shared blocks, tags, and links that open in the portal', async () => {
    const skill = await fetch(API + '/v1/agent/skill').then(r => r.text());
    for (const part of ['class="language-', '<pre class="mermaid">', 'data-portal-shared="still-stuck"', '<meta name="keywords"', 'portal.reference(', '**Guardrail**', '/s/guardrails/build-suites', 'In use now:'])
      need(skill.includes(part), 'the skill does not mention ' + part);
    need(!/\{\{(apis|shared|glossary|tags|pages)\}\}/.test(skill), 'a list in the skill was not filled in');
    const html = `<!doctype html><html><head><title>Guardrail cheat sheet</title>
<meta name="description" content="What a guardrail checks, on one screen.">
<meta name="keywords" content="Guardrails, cheat sheet">
</head><body>
<h2>How a request is checked</h2>
<p>Every request passes each guardrail in its suite before a workflow runs. OPA decides, and Rego says how.</p>
<pre class="mermaid">
flowchart LR
  A[You ask for a resource] --> B{Guardrails pass?}
  B -- yes --> C[The workflow builds it]
  B -- no --> D[You see what to fix]
</pre>
<h2>A policy, in Rego</h2>
<pre><code class="language-rego">package guardrails.s3

# Buckets must be encrypted
deny contains msg if {
  not input.encrypted
  msg := "Turn on encryption"
}</code></pre>
<h2>The API behind it</h2>
<p class="muted" id="ref">Loading…</p>
<div data-portal-shared="still-stuck"></div>
<p>Next: <a id="next" href="/s/guardrails/build-suites">Build a suite</a></p>
<script>
portal.reference('demo-platform').then(function (r) {
  var n = r.groups.reduce(function (a, g) { return a + g.operations.length }, 0)
  document.getElementById('ref').textContent = r.title + ' has ' + n + ' operations.'
})
</script></body></html>`;
    fs.writeFileSync(`${out}/cheat-sheet.html`, html);
    await go('/s/payments');
    await p.getByRole('button', { name: 'New page' }).first().click();
    await p.waitForTimeout(800);
    await p.getByRole('button', { name: /Use your own AI agent/ }).click();
    await p.locator('input[type=file]').setInputFiles(`${out}/cheat-sheet.html`);
    await p.waitForTimeout(2200);
    await p.getByRole('dialog').getByRole('button', { name: 'Create page' }).click();
    await p.waitForURL(/\/edit\//);
    await p.waitForTimeout(1500);
    await publish();
    const made = await pageByTitle('Guardrail cheat sheet');
    need(made && made.tags.join(',') === 'guardrails,cheat sheet', 'the tags in the page\'s head were not taken: ' + (made && made.tags));
    need(made.summary === 'What a guardrail checks, on one screen.', 'the summary in the page\'s head was not taken');
    await go('/s/payments/guardrail-cheat-sheet', 1500);
    const f = p.frameLocator('iframe').first();
    await f.locator('.diagram svg').waitFor({ timeout: 20000 });
    await f.locator('code.hljs .hljs-keyword').first().waitFor();
    await f.locator('[data-portal-shared] .callout').waitFor();
    await p.waitForTimeout(800);
    const words = await f.locator('.term').allInnerTexts();
    need(words.length >= 4, 'glossary words are not underlined in the page: ' + words.join(','));
    need(/You see what to fix/.test(await f.locator('.diagram').innerText()), 'the diagram is not drawn');
    const box = await f.locator('.diagram svg').evaluate((svg) => {
      // every label fits its shape: nothing is cut off
      return [...svg.querySelectorAll('foreignObject')].every((o) => { const d = o.firstElementChild; return !d || d.scrollWidth <= o.getBoundingClientRect().width + 1; });
    });
    need(box, 'a label in the diagram is cut off');
    need(/has 30 operations/.test(await f.locator('#ref').innerText()), 'portal.reference gave nothing');
    need(/They answer within 15 minutes/.test(await f.locator('[data-portal-shared]').innerText()), 'the shared block is not the one every page shows');
    await shot('ai-html-page', { full: true });
    await f.locator('.term').first().hover();
    await f.locator('.term-card').waitFor();
    await shot('ai-html-word', { wait: 300 });
    need((await api('/v1/shared')).body.find(s => s.id === 'still-stuck').usedOn.some(u => u.title === 'Guardrail cheat sheet'), 'the shared block does not know this page shows it');
    await f.locator('#next').click();
    await p.waitForURL(/\/s\/guardrails\/build-suites/);
    return 'tags and summary came from the page\'s head; ' + words.length + ' words explained; the link opened ' + new URL(p.url()).pathname;
  });

  // ---------------------------------------------------------------- phone and dark
  await claim('Phone', 'On a phone: search in one tap, and every page of a product within reach', async () => {
    const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const mp = await m.newPage(); watch(mp);
    await mp.goto(UI + '/s/guardrails', { waitUntil: 'networkidle' });
    await mp.waitForTimeout(900);
    const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    need(overflow <= 1, 'page scrolls sideways by ' + overflow + 'px');
    await mp.getByRole('button', { name: /6 pages/ }).click();
    await mp.waitForTimeout(400);
    await mp.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-phone-pages.png` });
    await mp.getByRole('link', { name: 'Build suites' }).click();
    await mp.waitForURL(/build-suites/);
    await mp.getByRole('button', { name: 'Search' }).click();
    await mp.keyboard.type('rego');
    await mp.waitForTimeout(700);
    need(await mp.getByRole('dialog').getByText('Write Rego and build OPA bundles').isVisible(), 'search on phone failed');
    await mp.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-phone-search.png` });
    for (const u of ['/workspace', '/s/kubernetes/deploy-your-first-service-with-kubectl', '/s/developer-apis/automate-infrastructure-requests-with-the-api', '/hub']) {
      await mp.goto(UI + u, { waitUntil: 'networkidle' });
      await mp.waitForTimeout(600);
      const o = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      need(o <= 1, u + ' scrolls sideways by ' + o + 'px');
    }
    await m.close();
    return 'no sideways scrolling on 5 screens';
  });

  await claim('Look', 'Light and dark, following the system or your choice', async () => {
    const d = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' });
    const dp = await d.newPage(); watch(dp);
    await dp.goto(UI + '/workspace', { waitUntil: 'networkidle' });
    await dp.waitForTimeout(900);
    const bg = await dp.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await dp.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-dark-home.png` });
    await dp.goto(UI + '/s/developer-apis/automate-infrastructure-requests-with-the-api', { waitUntil: 'networkidle' });
    await dp.waitForTimeout(900);
    await dp.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-dark-primer.png` });
    await d.close();
    const [r, g, bl] = bg.match(/\d+/g).map(Number);
    need(r + g + bl < 120, 'dark background is ' + bg);
    return 'dark background ' + bg;
  });

  results.push({ area: 'Console', text: 'No errors in the browser console across the whole run', ok: errors.length === 0, note: errors.slice(0, 5).join(' ; ') });
  console.log((errors.length === 0 ? 'PASS ' : 'FAIL ') + 'Console | ' + errors.length + ' errors ' + errors.slice(0, 5).join(' ; '));
  fs.writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2));
  console.log(`\n${results.filter(r => r.ok).length} of ${results.length} passed`);
  await b.close();
})();
