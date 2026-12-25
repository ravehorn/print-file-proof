import { PDFDocument } from 'pdf-lib';
import { pageCount } from './art.js';

export const sheet = { width: 612, height: 792 };
export const wrap = { width: 1242, height: 810 };
export const namePattern = /^(?=.{1,18}$)[A-Za-zÀ-ÖØ-öø-ÿĀ-ž]+(?:[ '\u2019-][A-Za-zÀ-ÖØ-öø-ÿĀ-ž]+)*$/u;

export function orderedPages(files, order) {
  const slots = new Map();
  for (const file of files) {
    if (file.order !== order) throw new Error('A page belongs to another order.');
    if (!Number.isInteger(file.number) || file.number < 1 || file.number > pageCount) {
      throw new Error('Page number is outside this book.');
    }
    if (slots.has(file.number)) throw new Error('Duplicate page ' + file.number + '.');
    slots.set(file.number, file);
  }
  return Array.from({ length: pageCount }, (_, index) => {
    const file = slots.get(index + 1);
    if (!file) throw new Error('Page ' + (index + 1) + ' is missing.');
    return file;
  });
}

export async function inspect(bytes, count, { width, height }, identity) {
  const doc = await PDFDocument.load(bytes);
  if (doc.getPageCount() !== count) throw new Error('Unexpected PDF page count.');
  if (doc.getSubject() !== identity) throw new Error('The PDF belongs to another slot or order.');
  for (const page of doc.getPages()) {
    if (page.getRotation().angle !== 0) throw new Error('Unexpected page rotation.');
    for (const box of [page.getMediaBox(), page.getCropBox()]) {
      if (box.x !== 0 || box.y !== 0 || box.width !== width || box.height !== height) {
        throw new Error('Unexpected page dimensions.');
      }
    }
  }
  return doc;
}

export async function assemble(files, order, cover) {
  const rows = orderedPages(files, order);
  await inspect(cover, 1, wrap, order + '/cover');
  const book = await PDFDocument.create();
  book.setTitle('Moon Trip · Coloring book');
  book.setSubject(order + '/interior');
  for (const file of rows) {
    const source = await inspect(file.bytes, 1, sheet, order + '/' + file.number);
    const [page] = await book.copyPages(source, [0]);
    book.addPage(page);
  }
  const interior = await book.save();
  await inspect(interior, pageCount, sheet, order + '/interior');
  return { cover, interior };
}

// Preview only. A durable, server-side equivalent belongs between verified
// payments and the print provider. This map never leaves the current tab.
export function sampleQueue() {
  const jobs = new Map();
  return {
    deliver(order, draft) {
      if (!draft.paid) throw new Error('Order is not paid.');
      const fingerprint = JSON.stringify([draft.name, draft.color]);
      if (jobs.has(order)) {
        if (jobs.get(order) !== fingerprint) throw new Error('Order already exists with different artwork.');
        return false;
      }
      jobs.set(order, fingerprint);
      return true;
    }
  };
}
