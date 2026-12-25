import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { PDFDocument, PDFName, PDFNumber, degrees } from 'pdf-lib';
import { assemble, inspect, orderedPages, sampleQueue, namePattern, sheet, wrap } from '../src/assembly.js';
import { monochrome } from '../src/pdf.js';

const order = 'demo';
const fixtureSlot = PDFName.of('FixtureSlot');
const pages = [7, 5, 10, 4, 6, 12, 8, 11, 1, 2, 9, 3].map((number) => ({ order, number }));

async function fixture(number, mutate) {
  const size = number === 'cover' ? wrap : sheet;
  const doc = await PDFDocument.create();
  doc.setSubject(order + '/' + number);
  const page = doc.addPage([size.width, size.height]);
  if (typeof number === 'number') page.node.set(fixtureSlot, PDFNumber.of(number));
  mutate?.(page, doc);
  return doc.save();
}

test('copy source pages in numeric order and preserve the separate wrap PDF', async () => {
  const files = await Promise.all(pages.map(async (row) => ({ ...row, bytes: await fixture(row.number) })));
  const cover = await fixture('cover');
  const bound = await assemble(files, order, cover);
  assert.deepEqual(bound.cover, cover);
  const doc = await PDFDocument.load(bound.interior);
  const slots = doc.getPages().map((page) => page.node.get(fixtureSlot).asNumber());
  assert.deepEqual(slots, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  files[0].bytes = await fixture(1);
  await assert.rejects(assemble(files, order, cover), /another slot/);
});

test('reject a bad source manifest before assembly', () => {
  assert.throws(() => orderedPages(pages.slice(1), order), /Page 7 is missing/);
  assert.throws(() => orderedPages([...pages, pages[0]], order), /Duplicate page 7/);
  assert.throws(() => orderedPages(pages, 'wrong order'), /another order/);
  for (const number of [0, 13, 1.3, '07']) {
    assert.throws(() => orderedPages([{ order, number }], order), /outside this book/);
  }
});

test('detect rotated, cropped, resized, extra or mislabeled PDFs', async () => {
  for (const [change, message] of [
    [(page) => page.setRotation(degrees(90)), /rotation/],
    [(page) => page.setCropBox(1, 0, 611, 792), /dimensions/],
    [(page) => page.setSize(610, 792), /dimensions/],
    [(_, doc) => doc.addPage(), /page count/],
    [(_, doc) => doc.setSubject('other/2'), /another slot/]
  ]) {
    const bytes = await fixture(2, change);
    await assert.rejects(inspect(bytes, 1, sheet, order + '/2'), message);
  }
});

test('reject unpaid or conflicting data and suppress duplicate dispatch', () => {
  const queue = sampleQueue();
  const draft = { name: 'Milo', color: 'blue', paid: true };
  assert.throws(() => queue.deliver(order, { ...draft, paid: false }), /not paid/);
  assert.equal(queue.deliver(order, draft), true);
  assert.equal(queue.deliver(order, { ...draft }), false);
  assert.throws(() => queue.deliver(order, { ...draft, color: 'purple' }), /different artwork/);
  assert.equal(queue.deliver('another order', draft), true);
});

test('preserve high-bit-first monochrome rows without spilling their padding', () => {
  const data = [255, 0, 128, 127, 255, 255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 0].flatMap((value) => [
    value,
    value,
    value,
    255
  ]);
  assert.deepEqual([...monochrome(data, 9, 2)], [0xac, 0x80, 0x53, 0]);
});

test('allow commonly accented names and reject markup, line breaks and overlong input', () => {
  for (const name of ['Zoë', 'Renée', 'Ana-Lúcia', 'Jo Lee', 'O’Neil']) assert(namePattern.test(name));
  for (const name of ['', '-', '  ', '<img>', 'demo\nname', 'a'.repeat(19)]) assert(!namePattern.test(name));
});
