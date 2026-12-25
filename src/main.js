import './styles.css';
import { cover, inside, pageCount } from './art.js';
import { namePattern, sampleQueue } from './assembly.js';
import { bind, renderInputs } from './pdf.js';

const byId = (id) => document.getElementById(id);
const canvas = byId('preview');
const ctx = canvas.getContext('2d');
const fox = new Image();
const queue = sampleQueue();
const colorButtons = [...document.querySelectorAll('input[name=color]')];
const links = ['cover', 'interior'].map(byId);
const status = byId('status');
const nameInput = byId('name');
const build = byId('build');
const remove = byId('remove');
const replay = byId('replay');
const about = document.querySelector('dialog');

let page = 0;
let ready = false;
let busy = false;
let missing = false;
let sequence = 1042;
let current;

function selection() {
  return {
    name: nameInput.value.trim().normalize('NFC'),
    color: colorButtons.find((input) => input.checked).value,
    paid: true
  };
}

function matches() {
  const draft = selection();
  return current && current.draft.name === draft.name && current.draft.color === draft.color;
}

function announce(message = '', kind = 'notice') {
  status.dataset.kind = kind;
  status.textContent = message;
}

function draw() {
  if (!ready) return;
  const draft = selection();
  if (!namePattern.test(draft.name)) draft.name = 'Milo';
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  if (page) inside(ctx, draft.name, page);
  else cover(ctx, draft, fox);
  canvas.parentElement.classList.toggle('inside', Boolean(page));
  byId('front').setAttribute('aria-pressed', String(page === 0));
  byId('inside').setAttribute('aria-pressed', String(page !== 0));
  byId('pager').hidden = !page;
  byId('page').textContent = page ? page + ' / ' + pageCount : '';
  canvas.setAttribute(
    'aria-label',
    page
      ? 'Coloring sheet ' + page + ' of ' + pageCount
      : draft.name + '’s Moon Trip with a ' + draft.color + ' rocket'
  );
}

function toggleControls() {
  const valid = namePattern.test(selection().name);
  nameInput.setAttribute('aria-invalid', String(!valid));
  byId('hint').hidden = valid;
  build.disabled = !ready || !valid || busy;
  remove.disabled = !ready || busy || !valid;
  replay.disabled = !matches() || busy || missing || !current?.result;
  remove.textContent = missing ? 'Restore page 7' : 'Remove page 7';
  byId('number').textContent = '#' + (matches() ? current.id : sequence);
  if (!busy) build.textContent = 'Build print files';
  for (const link of links) {
    if (link.href) URL.revokeObjectURL(link.href);
    const file = matches() && !busy && !missing && current.result?.[link.id];
    if (file) {
      link.href = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
      link.download = 'Moon-Trip-' + current.id + '-' + link.id + '.pdf';
    } else link.removeAttribute('href');
    link.setAttribute('aria-disabled', String(!file));
  }
}

async function run(initial = false) {
  if (busy || !ready || !namePattern.test(selection().name)) return;
  busy = true;
  announce();
  toggleControls();
  try {
    const draft = selection();
    if (!matches()) {
      const id = sequence;
      const inputs = await renderInputs(draft, fox, String(id), (number, count) => {
        build.textContent = 'Building ' + number + ' of ' + count + '…';
      });
      current = { id, draft, inputs };
      sequence++;
    }
    build.textContent = 'Checking files…';
    current.result = null;
    const result = await bind(current.inputs, missing);
    const created = queue.deliver(current.id, current.draft);
    current.result = result;
    if (!initial)
      announce(
        created
          ? 'Ready. 12 pages assembled in order, one simulated print job. Download both files above.'
          : 'Files checked. Order #' +
              current.id +
              ' already has one simulated print job. No second job was created.'
      );
  } catch (error) {
    announce(
      error.message +
        (missing
          ? ' Both files are held. Restore page 7 to run the check again.'
          : ' Files held. Try rebuilding the sample.'),
      'error'
    );
  } finally {
    busy = false;
    toggleControls();
    if (!matches() && status.dataset.kind !== 'error') announce('Build print files to apply your changes.');
  }
}

function edit() {
  draw();
  toggleControls();
  announce(
    matches() && !missing
      ? ''
      : missing
        ? 'Page 7 is missing. Restore it to release this proof.'
        : 'Build print files to apply your changes.'
  );
}

nameInput.addEventListener('input', edit);
colorButtons.forEach((input) => input.addEventListener('change', edit));
byId('front').onclick = () => {
  page = 0;
  draw();
};
byId('inside').onclick = () => {
  page = page || 1;
  draw();
};
byId('previous').onclick = () => {
  page = page === 1 ? pageCount : page - 1;
  draw();
};
byId('next').onclick = () => {
  page = page === pageCount ? 1 : page + 1;
  draw();
};
byId('about').onclick = () => about.showModal();
about.onclick = (e) => {
  if (e.target !== about) return;
  const { left, right, top, bottom } = about.getBoundingClientRect();
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) about.close();
};
build.onclick = () => run();
remove.onclick = () => {
  missing = !missing;
  run();
};
replay.onclick = () => {
  const created = queue.deliver(current.id, current.draft);
  announce(
    created
      ? 'One simulated job created.'
      : 'Duplicate ignored. Replaying order #' + current.id + ' left exactly one simulated print job.'
  );
};
fox.src = import.meta.env.BASE_URL + 'fox.png';
Promise.all([
  fox.decode(),
  document.fonts.load('700 64px "Fredoka"', 'Milo’s Moon Trip'),
  document.fonts.load('700 64px "Fredoka"', 'Ž'),
  document.fonts.load('700 24px "DM Sans"')
])
  .then(() => {
    ready = true;
    draw();
    toggleControls();
    run(true);
  })
  .catch(() => announce('The book artwork could not load. Refresh the page to try again.', 'error'));
