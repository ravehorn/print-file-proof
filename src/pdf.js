import { PDFDocument, PDFName, drawObject, popGraphicsState, pushGraphicsState, scale } from 'pdf-lib';
import { cover, inside, pageCount } from './art.js';
import { assemble, sheet, wrap } from './assembly.js';

// Exactly one bit per pixel. Pack each horizontal row separately so the
// 2550 dots fit 319 bytes, with two padding bits at the end of each scanline.
export function monochrome(data, width, height) {
  const stride = Math.ceil(width / 8);
  const bytes = new Uint8Array(stride * height);
  let i = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      if (data[i] >= 128) bytes[y * stride + (x >> 3)] |= 128 >> (x & 7);
    }
  }
  return bytes;
}

async function makePage(ctx, draft, number, order) {
  const doc = await PDFDocument.create();
  doc.setSubject(order + '/' + number);
  const page = doc.addPage([sheet.width, sheet.height]);
  const { width, height } = ctx.canvas;
  ctx.setTransform(width / sheet.width, 0, 0, height / sheet.height, 0, 0);
  inside(ctx, draft.name, number);
  const pixels = ctx.getImageData(0, 0, width, height);
  const image = doc.context.flateStream(monochrome(pixels.data, width, height), {
    Type: 'XObject',
    Subtype: 'Image',
    ColorSpace: 'DeviceGray',
    Width: width,
    Height: height,
    BitsPerComponent: 1
  });
  page.node.setXObject(PDFName.of('Artwork'), doc.context.register(image));
  page.pushOperators(
    pushGraphicsState(),
    scale(sheet.width, sheet.height),
    drawObject(PDFName.of('Artwork')),
    popGraphicsState()
  );
  return { number, order, bytes: await doc.save() };
}

async function makeCover(draft, fox, order) {
  const doc = await PDFDocument.create();
  doc.setTitle('Moon Trip · Cover');
  doc.setSubject(order + '/cover');
  const page = doc.addPage([wrap.width, wrap.height]);
  page.setTrimBox(9, 9, 1224, 792);
  page.setBleedBox(0, 0, wrap.width, wrap.height);
  // Two panels keep individual canvases below mobile browsers' area limits.
  const panel = document.createElement('canvas');
  panel.width = 2588;
  panel.height = 3375;
  const c = panel.getContext('2d', { alpha: false });
  const w = wrap.width / 2;
  for (const back of [true, false]) {
    c.setTransform(panel.width / w, 0, 0, panel.height / wrap.height, 0, 0);
    c.translate(back ? 9 : 0, 9);
    cover(c, draft, fox, back);
    const blob = await new Promise((resolve) => panel.toBlob(resolve, 'image/jpeg', 0.96));
    if (!blob) throw new Error('Could not render the cover.');
    const jpg = await doc.embedJpg(await blob.arrayBuffer());
    page.drawImage(jpg, { x: back ? 0 : w, y: 0, width: w, height: wrap.height });
  }
  panel.width = panel.height = 1;
  return doc.save();
}

// Deliberately mimic multiple output files arriving in arbitrary order.
// Never concatenate by delivery time or by lexical filename order.
export async function renderInputs(draft, fox, order, progress) {
  const panel = document.createElement('canvas');
  panel.width = 2550;
  panel.height = 3300;
  const c = panel.getContext('2d', { willReadFrequently: true, alpha: false });
  const files = [];
  for (const number of [10, 4, 7, 11, 12, 1, 3, 5, 6, 8, 2, 9]) {
    progress(files.length + 1, pageCount);
    await new Promise((resolve) => setTimeout(resolve, 0));
    files.push(await makePage(c, draft, number, order));
  }
  panel.width = panel.height = 1;
  return { files, order, cover: await makeCover(draft, fox, order) };
}

export async function bind(inputs, missing) {
  const files = missing ? inputs.files.filter((file) => file.number !== 7) : inputs.files;
  return assemble(files, inputs.order, inputs.cover);
}
