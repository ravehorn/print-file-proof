// The same artwork is rendered at screen size and at 300 ppi for the proof.
// Coordinates are in PDF points measured from the top left of the trimmed page.
export const palette = {
  orange: ['#ff8733', '#ff512f'],
  blue: ['#3da4ff', '#2352e5'],
  purple: ['#a969ff', '#662ee5']
};
const navy = '#140e40';
const sky = '#ffef80';
const white = '#fffdf5';

function paint(c, shape, color = null, width = 5) {
  const d = typeof shape === 'string' ? new Path2D(shape) : shape;
  if (color) {
    c.fillStyle = color;
    c.fill(d);
  }
  if (width) {
    c.lineWidth = width;
    c.stroke(d);
  }
}
function oval(c, x, y, rx, ry = rx, color, width, angle = 0) {
  const d = new Path2D();
  d.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
  paint(c, d, color, width);
}
function round(c, x, y, w, h, r, color, width) {
  const d = new Path2D();
  d.roundRect(x, y, w, h, r);
  paint(c, d, color, width);
}
function at(c, x, y, zoom, degrees, draw) {
  c.save();
  c.translate(x, y);
  c.rotate((degrees * Math.PI) / 180);
  c.scale(zoom, zoom);
  draw();
  c.restore();
}
function text(c, value, x, y, width, size, color = '#111', family = 'Fredoka') {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.font = '700 ' + size + 'px "' + family + '"';
  const fit = Math.min(size, (size * width) / c.measureText(value).width);
  c.font = '700 ' + fit + 'px "' + family + '"';
  c.fillText(value, x, y - 0.34 * (size - fit));
}
function star(c, x, y, radius, rotation = 0) {
  at(c, x, y, radius / 25, rotation, () =>
    paint(
      c,
      'M-3 -22Q0 -29 3 -22L9 -10L22 -8Q29 -7 23 -1L14 8L16 21Q17 28 11 24L0 18L-12 24Q-19 27 -17 21L-15 8L-24 -2Q-29 -7 -22 -8L-9 -10Z',
      '#fff',
      Math.min(7, 105 / radius)
    )
  );
}
function stars(c, positions) {
  positions.forEach(([x, y, r], i) => star(c, x, y, r, i % 2 ? 14 : -14));
}
function moon(c, x, y, radius, color = false) {
  const crater = color ? '#b9ada1' : '#fff';
  const thickness = color ? 0 : 4;
  at(c, x, y, radius / 100, 0, () => {
    oval(c, 0, 0, 100, 100, color ? white : '#fff', Math.max(3, 530 / radius));
    for (const [cx, cy, angle] of [
      [-45, -58, -0.4],
      [47, -32, 0.8],
      [-62, 10, 1.3],
      [8, 60, 0.33],
      [63, 31, -1.1]
    ]) {
      oval(c, cx, cy, 21, 13, crater, thickness, angle);
    }
  });
}
function face(c, x, y, size) {
  at(c, x, y, size, 0, () => {
    paint(c, 'M-29 -5Q-21 -23 -13 -5M13 -5Q21 -23 29 -5', null, 5);
    paint(c, 'M-10 7Q0 21 10 7', null, 4);
  });
}
function fox(c) {
  // A line-art companion to the full-color illustration on the cover.
  paint(c, 'M-50 71Q-45 24 0 24Q45 24 50 71Q0 99 -50 71Z', '#fff', 4);
  paint(c, 'M-58 -7 Q-72 -32 -59 -61 Q-36 -60 -19 -38 M58 -7 Q72 -32 59 -61 Q36 -60 19 -38Z', '#fff', 5);
  paint(c, 'M-52 -16Q-57 -31 -52 -47Q-42 -46 -29 -34 M52 -16Q57 -31 52 -47Q42 -46 29 -34', null, 3);
  paint(
    c,
    'M-74 8C-54 4 -55 -42 0 -42C55 -42 54 4 74 8Q68 18 60 17L65 23Q44 43 0 43Q-44 43 -65 23L-60 17Q-68 18 -74 8Z',
    '#fff',
    5
  );
  paint(c, 'M-72 8Q-49 -1 -26 11Q-14 16 0 6Q14 16 26 11Q49 -1 72 8', null, 3.8);
  paint(c, 'M-37 -2Q-29 -18 -21 -2 M21 -2Q29 -18 37 -2', null, 5);
  oval(c, 0, 6, 6, 4, '#000', 2);
  paint(c, 'M-13 18 Q0 37 13 18Z', '#fff', 3.3);
  round(c, -18, 54, 36, 19, 5, '#fff', 3.5);
  oval(c, -8, 63, 2, 2, '#000', 1);
  paint(c, 'M1 63H10', null, 3);
}
function rocket(c, color, image) {
  const [body, fins] = color ? palette[color] : ['#fff', '#fff'];
  paint(
    c,
    'M-62 124Q-90 159 -79 202L-55 190Q-50 232 0 307Q50 232 55 190L79 202Q90 159 62 124Z',
    color ? '#ff8b38' : '#fff',
    7
  );
  paint(
    c,
    'M-38 139Q-69 190 -37 203L-31 185Q-29 218 0 250Q29 218 31 185L37 203Q69 190 38 139Z',
    color ? '#ffeb60' : '#fff',
    color ? 0 : 4
  );
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    paint(c, 'M92 0C178 14 195 102 167 215Q161 227 154 211Q137 141 56 135Z', fins, 6);
    c.restore();
  }
  paint(
    c,
    'M-13 -246Q0 -255 13 -246C128 -169 171 10 89 152Q0 127 -89 152C-171 10 -128 -169 -13 -246Z',
    body,
    7
  );
  paint(c, 'M-13 -246Q0 -255 13 -246Q58 -214 82 -163Q0 -145 -82 -163Q-58 -214 -13 -246Z', fins, 6);
  if (image) {
    c.save();
    c.strokeStyle = '#fffbda';
    paint(c, 'M-86 -137Q-108 -103 -111 -64', null, 9);
    c.restore();
    // Counter-rotate the visor so the pilot looks at the reader.
    at(c, 0, -18, 1, -17, () => c.drawImage(image, -117, -118, 238, 238));
  } else {
    oval(c, 0, -14, 103, 103, '#fff', 6);
    oval(c, 0, -14, 84, 84, '#fff', 5);
    for (let i = 0; i < 10; i++)
      oval(c, 94 * Math.sin((i * Math.PI) / 5), -14 + 94 * Math.cos((i * Math.PI) / 5), 3, 3, '#000', 1);
    at(c, 0, -14, 0.98, 0, () => fox(c));
  }
  paint(c, 'M-107 100Q0 76 107 100L89 152Q0 127 -89 152Z', color ? white : '#fff', 6);
  for (const x of [-70, -35, 0, 35, 70])
    oval(c, x, 113 + x * x * 0.002, 4.8, 4.8, color ? '#a7a5a9' : '#fff', 3);
}
function clouds(c, low, color) {
  at(c, 0, low, 1, 0, () => {
    paint(
      c,
      'M-20 0L0 0Q41 -3 61 24Q102 -31 157 45Q208 43 224 80Q269 65 298 110Q339 58 392 74Q410 8 472 31Q510 -25 553 13Q574 -20 612 0L633 0V174H-20Z',
      color ? white : '#fff',
      5
    );
    paint(c, 'M40 74Q66 36 94 58M502 73Q528 44 556 62', null, 4);
  });
}
export function cover(c, { name, color }, image, back = false) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = navy;
  c.fillStyle = sky;
  c.fillRect(-10, -10, 632, 812);
  if (back) {
    stars(c, [
      [114, 114, 22],
      [405, 131, 19],
      [510, 174, 25],
      [178, 249, 20],
      [116, 416, 16],
      [493, 385, 20],
      [484, 583, 13],
      [219, 634, 24]
    ]);
    moon(c, 306, 330, 99, true);
    text(c, 'The moon is waiting.', 306, 510, 480, 47, navy);
    text(c, 'Pack your colors!', 306, 556, 480, 34, navy);
    clouds(c, 690, true);
  } else {
    text(c, name + '’s', 306, 113, 480, 105, navy);
    text(c, 'Moon Trip', 306, 209, 489, 108, navy);
    text(c, 'A coloring book', 306, 256, 393, 40, navy);
    stars(c, [
      [119, 320, 22],
      [184, 380, 14],
      [69, 429, 17],
      [500, 461, 18],
      [555, 532, 18],
      [467, 601, 15]
    ]);
    moon(c, 522, 327, 62, true);
    clouds(c, 690, true);
    at(c, 288, 497, 0.96, 31, () => rocket(c, color, image));
  }
  c.restore();
}
function planet(c, x, y, zoom, tilt) {
  at(c, x, y, zoom, tilt, () => {
    oval(c, 0, 0, 120, 120, '#fff', 5);
    paint(
      c,
      'M-102 -62C-53 -88 18 -24 108 -54M-117 -25Q-54 -38 4 -19T120 -12M-95 73C-33 48 32 102 94 76',
      null,
      4
    );
    paint(
      c,
      'M-111 -44C-245 -32 -277 50 0 50C277 50 245 -32 111 -44L118 -20C236 7 125 23 0 23C-125 23 -236 7 -118 -20Z',
      '#fff',
      5
    );
  });
}
function hills(c) {
  paint(c, 'M58 590Q201 492 337 576Q478 520 554 579L554 658H58Z', '#fff', 4);
  oval(c, 139, 607, 39, 12, '#fff', 4, -0.14);
  oval(c, 398, 624, 60, 15, '#fff', 4, 0.13);
  oval(c, 490, 594, 23, 9, '#fff', 3);
}
function suit(c) {
  paint(
    c,
    'M-47 -5Q-104 15 -146 -63Q-142 -86 -117 -85L-31 -43 M41 -3Q99 3 97 82Q89 98 57 88L41 58Z',
    '#fff',
    6
  );
  paint(
    c,
    'M-117 -85Q-110 -114 -123 -117L-132 -108Q-146 -134 -158 -125Q-179 -107 -146 -63Z M63 83Q52 127 78 128Q99 126 95 84Z',
    '#fff',
    5
  );
  paint(c, 'M-65 41L-65 155H-10L0 87L10 155H65V41Z', '#fff', 6);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    round(c, 7, 130, 80, 40, 16, '#fff', 5);
    paint(c, 'M22 104H62 M20 88H61 M9 155H83', null, 4);
    c.restore();
  }
  round(c, -65, -91, 130, 161, 29, '#fff', 6);
  round(c, -39, 8, 78, 40, 8, '#fff', 4);
  oval(c, -24, 26, 6, 6, '#fff', 3);
  paint(c, 'M-6 21H22 M-6 33H22', null, 4);
  oval(c, 0, -97, 103, 96, '#fff', 6);
  oval(c, 0, -97, 89, 80, '#fff', 4);
  at(c, 0, -100, 1, 3, () => fox(c));
  for (const side of [-1, 1]) round(c, side * 103 - 10, -113, 20, 45, 9, '#fff', 5);
}
function rover(c, x, y, s = 1) {
  at(c, x, y, s, 0, () => {
    paint(c, 'M-72 -42V-127L-26 -182H94L139 -45Z', '#fff', 6);
    round(c, -25, -165, 105, 97, 14, '#fff', 4);
    at(c, 27, -112, 0.61, 0, () => fox(c));
    paint(c, 'M-112 -48V-177M-131 -108H-93M-129 -128H-95', null, 6);
    oval(c, -112, -181, 13, 13, '#fff', 5);
    round(c, -190, -60, 380, 86, 20, '#fff', 6);
    for (const i of [-1, 0, 1]) {
      oval(c, i * 123, 30, 51, 51, '#fff', 6);
      oval(c, i * 123, 30, 31, 31, '#fff', 5);
      oval(c, i * 123, 30, 12, 12, '#fff', 4);
    }
    paint(c, 'M-150 -30H-70M-35 -30H32M70 -30H150', null, 6);
  });
}
function satellite(c, x, y, s = 1) {
  at(c, x, y, s, -24, () => {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      round(c, 37, -12, 65, 24, 7, '#fff', 5);
      round(c, 84, -68, 136, 136, 5, '#fff', 6);
      paint(c, 'M129 -65V65M174 -65V65M87 -22H217M87 22H217', null, 4);
      c.restore();
    }
    paint(c, 'M0 -47V-112', null, 9);
    paint(c, 'M-72 -127Q0 -20 72 -127Z', '#fff', 6);
    paint(c, 'M0 -126V-169', null, 5);
    oval(c, 0, -173, 11, 11, '#fff', 4);
    round(c, -55, -64, 110, 147, 30, '#fff', 6);
    oval(c, 0, -14, 31, 31, '#fff', 5);
    face(c, 0, -10, 0.69);
    paint(c, 'M-28 44H27M-17 58H17', null, 4);
  });
}
function flower(c, x, y, s = 1) {
  at(c, x, y, s, 0, () => {
    paint(c, 'M0 40V242M-1 178Q-101 176 -90 106Q-22 98 -1 178M0 137Q21 59 81 65Q91 132 0 137', '#fff', 6);
    for (let i = 0; i < 8; i++) at(c, 0, 0, 1, i * 45, () => oval(c, 0, -51, 22, 44, '#fff', 5));
    oval(c, 0, 0, 46, 46, '#fff', 6);
    face(c, 0, 0, 1.06);
  });
}
function flag(c) {
  paint(c, 'M368 565V186', null, 7);
  oval(c, 368, 189, 9, 9, '#fff', 4);
  paint(c, 'M368 204C438 172 489 226 547 198V344C487 377 427 319 368 348Z', '#fff', 5);
  star(c, 456, 274, 45, 0);
}
function planetEarth(c, x, y, s) {
  at(c, x, y, s, 0, () => {
    oval(c, 0, 0, 140, 140, '#fff', 6);
    paint(
      c,
      'M-134 -32C-107 -18 -113 14 -75 20Q-48 54 -63 82Q-72 97 -34 135M-88 -109Q-36 -103 -45 -76Q-92 -55 -54 -29Q-33 -8 -57 7L-75 20M104 -92Q76 -74 90 -58Q100 -39 44 -39Q-9 -36 2 0Q-1 19 43 21Q48 99 84 78Q94 39 133 38M-3 -136Q29 -105 14 -78Q-21 -79 -20 -137',
      null,
      5
    );
  });
}
const scenes = [
  [
    'Ready for lift-off!',
    (n) => 'Count down with ' + n + ' from ten to one.',
    (c) => {
      stars(c, [
        [107, 235, 23],
        [203, 196, 16],
        [488, 249, 22],
        [524, 385, 15]
      ]);
      at(c, 300, 395, 0.88, 21, () => rocket(c));
    }
  ],
  [
    'A sky full of stars',
    (n) => n + ' spots five stars. Can you find them?',
    (c) => {
      stars(c, [
        [147, 261, 53],
        [441, 236, 36],
        [399, 428, 64],
        [143, 572, 44],
        [473, 591, 30]
      ]);
      at(c, 215, 390, 0.54, 39, () => rocket(c));
    }
  ],
  [
    'A tiny blue dot',
    (n) => n + ' waves to Earth from the window.',
    (c) => {
      stars(c, [
        [117, 280, 29],
        [264, 193, 15],
        [494, 464, 19],
        [425, 595, 26],
        [86, 388, 14]
      ]);
      planetEarth(c, 211, 509, 0.99);
      at(c, 389, 301, 0.96, 14, () => {
        oval(c, 0, 0, 130, 130, '#fff', 6);
        oval(c, 0, 0, 104, 104, '#fff', 5);
        fox(c);
      });
    }
  ],
  [
    'Hello, satellite!',
    (n) => n + ' sends a message back home.',
    (c) => {
      stars(c, [
        [144, 209, 18],
        [462, 169, 16],
        [449, 589, 31],
        [117, 598, 17]
      ]);
      satellite(c, 309, 401, 1.05);
      paint(c, 'M206 246Q220 225 249 228M187 235Q211 199 253 205M172 222Q200 179 255 185', null, 5);
    }
  ],
  [
    'The ring road',
    (n) => n + ' sees a planet wearing a giant ring.',
    (c) => {
      stars(c, [
        [161, 224, 26],
        [295, 190, 17],
        [107, 341, 16],
        [342, 627, 19],
        [509, 535, 28]
      ]);
      planet(c, 299, 465, 1.05, -16);
      at(c, 421, 233, 0.41, 41, () => rocket(c));
    }
  ],
  [
    'A walk in space',
    (n) => n + ' tries a space suit for the first time.',
    (c) => {
      stars(c, [
        [130, 177, 16],
        [461, 178, 20],
        [112, 550, 25],
        [529, 377, 14],
        [490, 528, 13]
      ]);
      paint(c, 'M265 421C132 80 46 237 112 407S397 690 520 579', null, 7);
      at(c, 314, 418, 1.18, 19, () => suit(c));
    }
  ],
  [
    'A wish for the moon',
    (n) => n + ' follows a comet to the moon.',
    (c) => {
      stars(c, [
        [93, 264, 16],
        [225, 195, 18],
        [443, 343, 17],
        [519, 261, 28],
        [291, 489, 22],
        [128, 580, 29]
      ]);
      moon(c, 442, 518, 110);
      paint(c, 'M154 350Q247 232 454 184Q284 286 218 397Z', '#fff', 5);
      paint(c, 'M213 348Q289 254 454 184M158 320Q251 226 345 206M258 371Q317 300 383 256', null, 4);
      oval(c, 177, 395, 80, 80, '#fff', 6);
      face(c, 177, 395, 1.7);
    }
  ],
  [
    'One little step',
    (n) => n + ' plants a flag on the moon.',
    (c) => {
      stars(c, [
        [99, 206, 17],
        [243, 188, 16],
        [469, 422, 21]
      ]);
      hills(c);
      flag(c);
      at(c, 229, 411, 1, 0, () => suit(c));
    }
  ],
  [
    'Across the craters',
    (n) => n + ' takes the rover for a spin.',
    (c) => {
      stars(c, [
        [210, 191, 21],
        [127, 355, 25],
        [314, 251, 12],
        [518, 371, 19]
      ]);
      planetEarth(c, 463, 213, 0.49);
      hills(c);
      rover(c, 310, 501, 1.12);
    }
  ],
  [
    'A moon garden',
    (n) => n + ' finds three flowers in the dust.',
    (c) => {
      stars(c, [
        [118, 197, 18],
        [493, 216, 17],
        [534, 329, 15]
      ]);
      moon(c, 208, 198, 45);
      hills(c);
      flower(c, 130, 401, 0.65);
      flower(c, 303, 322, 1.03);
      flower(c, 473, 414, 0.76);
    }
  ],
  [
    'Room for a friend',
    (n) => n + ' invites a flower to come along.',
    (c) => {
      stars(c, [
        [117, 201, 22],
        [514, 324, 20],
        [265, 163, 13]
      ]);
      planet(c, 418, 231, 0.58, -16);
      hills(c);
      at(c, 217, 423, 0.94, -5, () => suit(c));
      flower(c, 437, 415, 0.76);
    }
  ],
  [
    'Home again',
    (n) => 'Welcome home, ' + n + '! What a trip.',
    (c) => {
      stars(c, [
        [115, 378, 21],
        [257, 171, 18],
        [513, 202, 24],
        [512, 437, 17],
        [134, 600, 17]
      ]);
      moon(c, 156, 234, 64);
      planetEarth(c, 292, 524, 0.98);
      at(c, 376, 272, 0.47, 101, () => rocket(c));
    }
  ]
];

export const pageCount = scenes.length;

export function inside(c, name, page) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 612, 792);
  c.strokeStyle = '#000';
  const [title, caption, scene] = scenes[page - 1];
  text(c, title, 306, 106, 492, 49, '#000');
  scene(c);
  text(c, caption(name), 306, 707, 500, 24, '#000', 'DM Sans');
  text(c, String(page), 306, 747, 48, 16, '#000', 'DM Sans');
  c.restore();
}
