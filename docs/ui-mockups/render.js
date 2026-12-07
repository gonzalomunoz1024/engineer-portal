// Renders docs/ui-mockups/html/*.html to frontend/public/docs/ui/*.png
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const dir = path.join(__dirname, 'html'), out = path.join(__dirname, '../../frontend/public/docs/ui');
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 2 });
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
    await p.goto('file://' + path.join(dir, f));
    await p.locator('#shot').screenshot({ path: path.join(out, f.replace('.html', '.png')) });
  }
  await b.close();
})();
