import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright-core';
import { PDFDocument, PDFName } from 'pdf-lib';

function artwork(page) {
  const resources = page.node.Resources().lookup(PDFName.of('XObject'));
  const key = resources.keys().at(-1);
  return resources.lookup(key).getContents();
}

const types = {
  '.png': 'image/png',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain'
};

test('local proof, missing page, replay, two downloads and mobile', { timeout: 180000 }, async () => {
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
  );
  try {
    await mkdir('.qa', { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(45000);
    const errors = [];
    const site = 'https://local.test/print-file-proof/';
    page.on('pageerror', (err) => {
      errors.push(err.message);
      console.error(err.message);
    });
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (!url.startsWith(site)) {
        errors.push(url);
        return route.abort();
      }
      const file = resolve('dist', url.slice(site.length) || 'index.html');
      if (!file.startsWith(resolve('dist') + sep)) return route.abort();
      await route.fulfill({ contentType: types[extname(file)], body: await readFile(file) });
    });
    await page.goto(site);
    await page.locator('#interior[href]').waitFor();
    await page.screenshot({ path: '.qa/screen.png', fullPage: true });
    assert.equal(await page.locator('#number').innerText(), '#1042');
    const originals = {};
    for (const [name, count, width, height] of [
      ['cover', 1, 1242, 810],
      ['interior', 12, 612, 792]
    ]) {
      const download = page.waitForEvent('download');
      await page.click('#' + name);
      const file = '.qa/' + name + '.pdf';
      await (await download).saveAs(file);
      const doc = await PDFDocument.load(await readFile(file));
      originals[name] = doc.getPages().map(artwork);
      if (name === 'cover') {
        assert.deepEqual(doc.getPage(0).getTrimBox(), { x: 9, y: 9, width: 1224, height: 792 });
        assert.deepEqual(doc.getPage(0).getBleedBox(), { x: 0, y: 0, width: 1242, height: 810 });
      }
      assert.equal(doc.getPageCount(), count);
      for (const p of doc.getPages()) assert.deepEqual(p.getSize(), { width, height });
    }
    await page.click('#replay');
    assert.match(await page.innerText('#status'), /Duplicate ignored/);
    await page.click('#remove');
    assert.match(await page.innerText('#status'), /Page 7 is missing/);
    assert.equal(await page.locator('.files a[href]').count(), 0);
    assert(await page.isDisabled('#replay'));
    await page.click('#remove');
    await page.locator('#interior[href]').waitFor();
    await page.click('#inside');
    await page.click('#previous');
    assert.equal(await page.innerText('#page'), '12 / 12');
    await page.click('#next');
    assert.equal(await page.innerText('#page'), '1 / 12');
    await page.screenshot({ path: '.qa/inside.png', fullPage: true });
    await page.click('#front');
    await page.fill('#name', '');
    assert(await page.isDisabled('#build'));
    await page.fill('#name', 'Zoë');
    await page.click('[value="purple"]');
    assert.equal(await page.locator('.files a[href]').count(), 0);
    await page.click('#build');
    await page.locator('#interior[href]').waitFor();
    assert.equal(await page.locator('#number').innerText(), '#1043');
    for (const name of ['cover', 'interior']) {
      const download = page.waitForEvent('download');
      await page.click('#' + name);
      const file = '.qa/changed-' + name + '.pdf';
      await (await download).saveAs(file);
      const changed = await PDFDocument.load(await readFile(file));
      changed.getPages().forEach((p, i) => {
        assert.notDeepEqual(artwork(p), originals[name][i], name + ' artwork changed on page ' + (i + 1));
      });
    }
    await page.click('#replay');
    assert.match(await page.innerText('#status'), /Duplicate ignored/);
    await page.click('#about');
    assert(await page.locator('dialog').isVisible());
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'hidden' });
    await page.click('#about');
    await page.mouse.click(10, 10);
    await page.locator('dialog').waitFor({ state: 'hidden' });
    for (const width of [930, 768, 740, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow at ' + width
      );
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height });
      await page.screenshot({ path: '.qa/mobile-' + width + '.png' });
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
