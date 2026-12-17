/*
 * In the Wild - art.js
 * Every picture in the game is made here, in code, from pixel arrays.
 * There are no image files. All colors come from one 16-color palette.
 */
(function () {
  'use strict';

  var ITW = window.ITW = window.ITW || {};

  // ---------------------------------------------------------------------------
  // Palette: 16 colors. In pixel strings, '0'-'9' and 'a'-'f' pick a color
  // and '.' means see-through.
  // ---------------------------------------------------------------------------
  var PALETTE = [
    '#0b0d14', // 0 outline / near black
    '#1e2a3a', // 1 night blue
    '#2f5233', // 2 dark green
    '#4f8a3b', // 3 green
    '#8cc152', // 4 light green
    '#5a3a22', // 5 dark brown
    '#8b5a2b', // 6 brown
    '#c48a4a', // 7 tan
    '#e07b1f', // 8 orange (cat fur)
    '#a84d12', // 9 dark orange (tabby stripes)
    '#f5d08a', // a cream
    '#6b7280', // b iron gray (armor)
    '#a7adb8', // c light gray (armor shine)
    '#f2f2f2', // d white
    '#c94040', // e red (plane paint)
    '#3b6fb6'  // f blue (plane windows)
  ];
  ITW.PALETTE = PALETTE;

  var C = {
    OUTLINE: 0, NAVY: 1, DKGREEN: 2, GREEN: 3, LTGREEN: 4, DKBROWN: 5,
    BROWN: 6, TAN: 7, ORANGE: 8, DKORANGE: 9, CREAM: 10, IRON: 11,
    LTGRAY: 12, WHITE: 13, RED: 14, BLUE: 15
  };
  ITW.C = C;

  var RGB = PALETTE.map(function (hex) {
    return [
      parseInt(hex.substr(1, 2), 16),
      parseInt(hex.substr(3, 2), 16),
      parseInt(hex.substr(5, 2), 16)
    ];
  });

  // Small seeded random so the forest looks the same every time.
  function seeded(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  ITW.seeded = seeded;

  // ---------------------------------------------------------------------------
  // Grid: a pixel array we can paint into, then turn into a canvas.
  // ---------------------------------------------------------------------------
  function Grid(w, h) {
    this.w = w;
    this.h = h;
    this.px = [];
    for (var i = 0; i < w * h; i++) this.px.push(-1);
  }

  Grid.fromRows = function (rows) {
    var g = new Grid(rows[0].length, rows.length);
    for (var y = 0; y < rows.length; y++) {
      if (rows[y].length !== g.w) {
        throw new Error('Sprite row ' + y + ' has length ' + rows[y].length + ', expected ' + g.w);
      }
      for (var x = 0; x < g.w; x++) {
        var ch = rows[y].charAt(x);
        g.px[y * g.w + x] = ch === '.' ? -1 : parseInt(ch, 16);
      }
    }
    return g;
  };

  Grid.prototype.get = function (x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return this.px[y * this.w + x];
  };

  Grid.prototype.set = function (x, y, c) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
  };

  Grid.prototype.rect = function (x, y, w, h, c) {
    for (var j = 0; j < h; j++) {
      for (var i = 0; i < w; i++) this.set(x + i, y + j, c);
    }
    return this;
  };

  Grid.prototype.ellipse = function (cx, cy, rx, ry, c, onlyIf) {
    for (var y = 0; y < this.h; y++) {
      for (var x = 0; x < this.w; x++) {
        var dx = (x - cx) / rx;
        var dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          if (!onlyIf || onlyIf(x, y, this.get(x, y))) this.set(x, y, c);
        }
      }
    }
    return this;
  };

  Grid.prototype.line = function (x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0);
    x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    var dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    var err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  };

  // Paint every empty pixel that touches a filled one: the classic 8-bit outline.
  Grid.prototype.outline = function (c) {
    var copy = this.px.slice();
    var w = this.w;
    for (var y = 0; y < this.h; y++) {
      for (var x = 0; x < w; x++) {
        if (copy[y * w + x] !== -1) continue;
        var near =
          (x > 0 && copy[y * w + x - 1] !== -1) ||
          (x < w - 1 && copy[y * w + x + 1] !== -1) ||
          (y > 0 && copy[(y - 1) * w + x] !== -1) ||
          (y < this.h - 1 && copy[(y + 1) * w + x] !== -1);
        if (near) this.px[y * w + x] = c;
      }
    }
    return this;
  };

  Grid.prototype.copy = function () {
    var g = new Grid(this.w, this.h);
    g.px = this.px.slice();
    return g;
  };

  Grid.prototype.mirrorX = function () {
    var g = new Grid(this.w, this.h);
    for (var y = 0; y < this.h; y++) {
      for (var x = 0; x < this.w; x++) g.px[y * g.w + x] = this.get(this.w - 1 - x, y);
    }
    return g;
  };

  Grid.prototype.mirrorY = function () {
    var g = new Grid(this.w, this.h);
    for (var y = 0; y < this.h; y++) {
      for (var x = 0; x < this.w; x++) g.px[y * g.w + x] = this.get(x, this.h - 1 - y);
    }
    return g;
  };

  // Rotate a square grid 90 degrees clockwise.
  Grid.prototype.rotateCW = function () {
    var n = this.w;
    var g = new Grid(n, n);
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) g.px[x * n + (n - 1 - y)] = this.get(x, y);
    }
    return g;
  };

  // Turn the pixel array into an offscreen canvas. recolor(c) may swap colors.
  Grid.prototype.toCanvas = function (recolor) {
    var cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    var cx = cv.getContext('2d');
    var img = cx.createImageData(this.w, this.h);
    for (var i = 0; i < this.px.length; i++) {
      var c = this.px[i];
      if (c === -1) continue;
      if (recolor) c = recolor(c);
      var rgb = RGB[c];
      img.data[i * 4] = rgb[0];
      img.data[i * 4 + 1] = rgb[1];
      img.data[i * 4 + 2] = rgb[2];
      img.data[i * 4 + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    return cv;
  };

  ITW.Grid = Grid;

  // ---------------------------------------------------------------------------
  // The hero: an original orange tabby warrior cat in iron-gray armor.
  // 16x16, hand-drawn pixel rows. Legs are swapped for the two walk frames.
  // ---------------------------------------------------------------------------
  var CAT_DOWN = [
    '...00......00...',
    '..088000000880..',
    '..080bccbbb080..',
    '..0bbccbbbbbb0..',
    '.0bbbbbbbbbbbb0.',
    '.00000000000000.',
    '..089888889880..',
    '..084088880480..',
    '..088887788880..',
    '...09a8888a90...',
    '..0cbbbbbbbbc0..',
    '.08bbccbbbbbb80.',
    '.09bbbbbbbbbb90.',
    '..008888888800..'
  ];
  var CAT_UP = [
    '...00......00...',
    '..088000000880..',
    '..080bbbbbb080..',
    '..0bbbbbbbbbb0..',
    '.0bbbbbbbbbbbb0.',
    '.00000000000000.',
    '..089898898980..',
    '..088888888880..',
    '..098888888890..',
    '...0888888880...',
    '..0cbbbbbbbbc0..',
    '.08bbbbccbbbb80.',
    '.09bbbbbbbbbb90.',
    '..008889988800..'
  ];
  var FRONT_LEGS = [
    ['...0880..0000...',
     '...0000.........'],
    ['...0000..0880...',
     '.........0000...']
  ];
  var CAT_LEFT = [
    '....00..........',
    '...0880.........',
    '..0bbbb0........',
    '.0bccbbb0.......',
    '0bbbbbbbb0......',
    '0000000000....0.',
    '0888980......080',
    '0408880......090',
    '7888880.....0980',
    '.0a80cbbbbbc0890',
    '..00bbccbbbb880.',
    '..08bbbbbbbb980.',
    '..09bbbbbbbb880.',
    '...0888888880...'
  ];
  var SIDE_LEGS = [
    ['...0880...0880..',
     '...0000...0000..'],
    ['..0880.....0880.',
     '..0000.....0000.']
  ];

  // Cracked armor (Phase 2): the iron goes darker, loses its shine, and gets a crack line.
  // Crack pixels are [x, y] on the 16x16 cat before mirroring.
  var CRACK_FRONT = [[10, 2], [9, 3], [10, 4], [9, 10], [8, 11], [9, 12], [10, 12]];
  var CRACK_SIDE = [[5, 2], [4, 3], [5, 4], [8, 9], [7, 10], [8, 11], [9, 12]];

  function crackArmor(g, cracks) {
    var out = g.copy();
    for (var i = 0; i < out.px.length; i++) {
      if (out.px[i] === C.IRON) out.px[i] = C.NAVY;
      else if (out.px[i] === C.LTGRAY) out.px[i] = C.IRON;
    }
    cracks.forEach(function (p) { out.set(p[0], p[1], C.LTGRAY); });
    return out;
  }

  // Closed eye for the fainted cat: the side view with its eye shut.
  function sideGrid(f, closedEye) {
    var rows = CAT_LEFT.slice();
    if (closedEye) rows[7] = '0998880......090';
    return Grid.fromRows(rows.concat(SIDE_LEGS[f]));
  }

  function catFrames() {
    var out = { down: [], up: [], left: [], right: [] };
    var cracked = { down: [], up: [], left: [], right: [] };
    for (var f = 0; f < 2; f++) {
      var down = Grid.fromRows(CAT_DOWN.concat(FRONT_LEGS[f]));
      var up = Grid.fromRows(CAT_UP.concat(FRONT_LEGS[f]));
      var left = sideGrid(f, false);
      out.down.push(down.toCanvas());
      out.up.push(up.toCanvas());
      out.left.push(left.toCanvas());
      out.right.push(left.mirrorX().toCanvas());
      cracked.down.push(crackArmor(down, CRACK_FRONT).toCanvas());
      cracked.up.push(crackArmor(up, CRACK_FRONT).toCanvas());
      var cl = crackArmor(left, CRACK_SIDE);
      cracked.left.push(cl.toCanvas());
      cracked.right.push(cl.mirrorX().toCanvas());
    }
    out.cracked = cracked;
    // Fainted: lying on its side (the side view turned a quarter), eyes shut.
    var lying = sideGrid(0, true);
    out.lying = lying.rotateCW().toCanvas();
    out.lyingCracked = crackArmor(lying, CRACK_SIDE).rotateCW().toCanvas();
    return out;
  }

  // Claw-swipe effect: three white slash marks, made for "right" then turned.
  function slashFrames() {
    var g = new Grid(16, 16);
    for (var k = 0; k < 3; k++) {
      var x0 = 2 + k * 4, x1 = 7 + k * 4;
      g.line(x0 - 1, 14, x1 - 1, 1, C.LTGRAY);
      g.line(x0, 14, x1, 1, C.WHITE);
      g.line(x0 + 1, 13, x1 + 1, 2, C.WHITE);
    }
    var right = g;
    var down = right.rotateCW();
    return {
      right: right.toCanvas(),
      left: right.mirrorX().toCanvas(),
      down: down.toCanvas(),
      up: down.mirrorY().toCanvas()
    };
  }

  // ---------------------------------------------------------------------------
  // The bear: side view, painted from shapes into a pixel array.
  // ---------------------------------------------------------------------------
  function bearGrid(frame) {
    var g = new Grid(26, 22);
    var step = frame === 0 ? 1 : -1;
    // legs (behind the body)
    g.rect(6 + step, 14, 3, 6, C.DKBROWN);
    g.rect(10 - step, 14, 3, 5, C.DKBROWN);
    g.rect(16 + step, 14, 3, 6, C.DKBROWN);
    g.rect(20 - step, 14, 3, 5, C.DKBROWN);
    // body
    g.ellipse(14.5, 10.5, 10, 6.5, C.BROWN);
    g.ellipse(15, 6.5, 8, 2.5, C.DKBROWN, function (x, y, cur) { return cur === C.BROWN && y <= 6; });
    g.ellipse(14, 14, 7, 2.2, C.TAN, function (x, y, cur) { return cur === C.BROWN; });
    // tail
    g.ellipse(24, 8, 1.4, 1.4, C.BROWN);
    // head
    g.ellipse(6.5, 7.5, 5.2, 5, C.BROWN);
    g.ellipse(7.5, 2.5, 2, 2, C.BROWN);
    g.set(7, 2, C.DKBROWN);
    g.set(8, 3, C.DKBROWN);
    // snout and nose
    g.ellipse(2.5, 9.5, 2.6, 2, C.TAN);
    g.set(1, 8, C.OUTLINE);
    g.set(1, 9, C.OUTLINE);
    // eye with a little shine
    g.set(5, 6, C.OUTLINE);
    g.set(5, 5, C.WHITE);
    // feet pads
    g.rect(6 + step, 19, 3, 1, C.TAN);
    g.rect(16 + step, 19, 3, 1, C.TAN);
    g.outline(C.OUTLINE);
    return g;
  }

  function bearFrames() {
    var white = function (c) { return c === C.OUTLINE ? C.OUTLINE : C.WHITE; };
    var out = { left: [], right: [], leftFlash: [], rightFlash: [] };
    for (var f = 0; f < 2; f++) {
      var g = bearGrid(f);
      var m = g.mirrorX();
      out.left.push(g.toCanvas());
      out.right.push(m.toCanvas());
      out.leftFlash.push(g.toCanvas(white));
      out.rightFlash.push(m.toCanvas(white));
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Crashed plane, seen from above: one wing snapped, propeller bent.
  // ---------------------------------------------------------------------------
  function planeGrid() {
    var g = new Grid(66, 42);
    // dirt skid where it landed
    g.ellipse(34, 30, 30, 8, C.BROWN);
    g.ellipse(36, 30, 26, 5.5, C.TAN);
    g.ellipse(20, 31, 5, 1.5, C.BROWN);
    g.ellipse(46, 33, 6, 1.5, C.BROWN);
    // tail wings
    g.rect(6, 10, 6, 22, C.LTGRAY);
    g.rect(6, 10, 6, 3, C.RED);
    g.rect(6, 29, 6, 3, C.RED);
    // fuselage
    g.ellipse(31, 21, 26, 5.6, C.WHITE);
    g.ellipse(31, 23.5, 25, 3, C.LTGRAY, function (x, y, cur) { return cur === C.WHITE && y >= 23; });
    g.ellipse(31, 21, 26, 5.6, C.RED, function (x, y, cur) { return y === 20 && cur === C.WHITE; });
    // top wing (still attached)
    g.rect(30, 3, 11, 15, C.WHITE);
    g.rect(30, 3, 11, 3, C.RED);
    g.rect(30, 14, 11, 2, C.LTGRAY);
    // bottom wing (snapped short, jagged end)
    g.rect(30, 26, 11, 4, C.WHITE);
    g.set(31, 30, C.WHITE); g.set(32, 31, C.WHITE); g.set(35, 30, C.WHITE);
    g.set(37, 31, C.WHITE); g.set(38, 30, C.WHITE); g.set(40, 31, C.WHITE);
    // broken wing piece lying on the ground
    g.rect(14, 34, 9, 4, C.WHITE);
    g.rect(14, 37, 9, 1, C.LTGRAY);
    g.rect(14, 34, 3, 4, C.RED);
    // cockpit window
    g.ellipse(48, 21, 3.5, 2.5, C.BLUE);
    g.set(47, 20, C.WHITE);
    // nose cone
    g.ellipse(57, 21, 2.5, 3, C.IRON);
    // bent propeller
    g.line(60, 15, 59, 20, C.IRON);
    g.line(59, 22, 62, 27, C.IRON);
    g.set(60, 21, C.OUTLINE);
    g.outline(C.OUTLINE);
    return g;
  }

  // ---------------------------------------------------------------------------
  // The wolf (Phase 2): smaller than the bear, gray fur, pointy ears, bushy tail.
  // Side view facing left. howl = head tipped up with its mouth open.
  // ---------------------------------------------------------------------------
  function wolfGrid(frame, howl) {
    var g = new Grid(22, 16);
    var step = frame === 0 ? 1 : -1;
    // legs
    g.rect(6 + step, 10, 2, 5, C.IRON);
    g.rect(9 - step, 10, 2, 4, C.IRON);
    g.rect(14 + step, 10, 2, 5, C.IRON);
    g.rect(17 - step, 10, 2, 4, C.IRON);
    // body: light gray with a darker back and a white belly
    g.ellipse(12, 8, 7, 3.4, C.LTGRAY);
    g.ellipse(12.5, 5.6, 6, 1.6, C.IRON, function (x, y, cur) { return cur === C.LTGRAY && y <= 6; });
    g.ellipse(11.5, 10.5, 5, 1.4, C.WHITE, function (x, y, cur) { return cur === C.LTGRAY; });
    // bushy tail, held up, with a white tip
    g.ellipse(19.5, 5, 2.2, 3.2, C.LTGRAY);
    g.ellipse(19.8, 3.4, 1.4, 1.6, C.IRON, function (x, y, cur) { return cur === C.LTGRAY && y >= 3; });
    g.set(20, 1, C.WHITE); g.set(19, 2, C.WHITE); g.set(20, 2, C.WHITE);
    var hy = howl ? -2 : 0;
    // head
    g.ellipse(5, 6 + hy, 3.4, 3, C.LTGRAY);
    // pointy ears
    g.set(4, 2 + hy, C.IRON); g.set(4, 1 + hy, C.IRON); g.set(5, 2 + hy, C.IRON);
    g.set(7, 2 + hy, C.IRON); g.set(7, 1 + hy, C.IRON); g.set(6, 2 + hy, C.IRON);
    if (howl) {
      // snout pointing up at the sky, mouth open
      g.rect(1, 1, 2, 3, C.LTGRAY);
      g.set(1, 0, C.OUTLINE);
      g.set(1, 4, C.OUTLINE);
      g.set(3, 3, C.OUTLINE);
    } else {
      g.rect(0, 7, 3, 2, C.LTGRAY);
      g.set(0, 7, C.OUTLINE);
      g.set(2, 9, C.WHITE);
      g.set(4, 5, C.OUTLINE);
    }
    g.outline(C.OUTLINE);
    return g;
  }

  function wolfFrames() {
    var white = function (c) { return c === C.OUTLINE ? C.OUTLINE : C.WHITE; };
    var out = { left: [], right: [], leftFlash: [], rightFlash: [], howlLeft: null, howlRight: null };
    for (var f = 0; f < 2; f++) {
      var g = wolfGrid(f, false);
      var m = g.mirrorX();
      out.left.push(g.toCanvas());
      out.right.push(m.toCanvas());
      out.leftFlash.push(g.toCanvas(white));
      out.rightFlash.push(m.toCanvas(white));
    }
    var h = wolfGrid(0, true);
    out.howlLeft = h.toCanvas();
    out.howlRight = h.mirrorX().toCanvas();
    return out;
  }

  // ---------------------------------------------------------------------------
  // The rabid rabbit (Phase 4, the son's idea): small, white with gray shading, long
  // ears, a red eye and a little white foam at its mouth. Side view facing left.
  // frame 0 = crouched between dashes, frame 1 = stretched out mid-dash.
  // gore = a little red around the mouth (only drawn when gore is on).
  // ---------------------------------------------------------------------------
  function rabbitGrid(frame, gore) {
    var g = new Grid(16, 15);
    if (frame === 0) {
      g.ellipse(9, 10, 4.6, 3.4, C.WHITE);
      g.ellipse(9.5, 12, 3.5, 1.2, C.LTGRAY, function (x, y, cur) { return cur === C.WHITE; });
      g.ellipse(13.6, 9.2, 1.5, 1.5, C.WHITE);           // fluffy tail
      g.rect(5, 13, 3, 1, C.LTGRAY);                       // front paws
      g.rect(10, 13, 4, 1, C.LTGRAY);                      // big back feet
    } else {
      g.ellipse(8.5, 9, 5.5, 2.6, C.WHITE);
      g.ellipse(8.5, 10.6, 4.5, 1, C.LTGRAY, function (x, y, cur) { return cur === C.WHITE; });
      g.ellipse(14, 7.6, 1.4, 1.4, C.WHITE);
      g.rect(1, 11, 3, 1, C.LTGRAY);                       // front paws reaching
      g.rect(12, 11, 4, 1, C.LTGRAY);                      // back feet kicking
    }
    var hy = frame === 0 ? 0 : -1;
    // head
    g.ellipse(4.2, 7 + hy, 2.8, 2.5, C.WHITE);
    // long ears, cream inside
    g.rect(4, 0 + hy + 1, 1, 4, C.WHITE);
    g.rect(6, 1 + hy + 1, 1, 4, C.WHITE);
    g.set(4, 2 + hy, C.CREAM);
    g.set(6, 3 + hy, C.CREAM);
    // red eye and gray nose
    g.set(3, 6 + hy, C.RED);
    g.set(1, 7 + hy, C.LTGRAY);
    // a little foam at the mouth
    g.set(1, 9 + hy, C.WHITE); g.set(2, 10 + hy, C.WHITE); g.set(0, 10 + hy, C.WHITE);
    if (gore) { g.set(2, 8 + hy, C.RED); g.set(1, 8 + hy, C.RED); g.set(1, 10 + hy, C.RED); }
    g.outline(C.OUTLINE);
    return g;
  }

  function rabbitFrames() {
    var white = function (c) { return c === C.OUTLINE ? C.OUTLINE : C.WHITE; };
    var out = { left: [], right: [], leftFlash: [], rightFlash: [], goreLeft: [], goreRight: [] };
    for (var f = 0; f < 2; f++) {
      var g = rabbitGrid(f, false), m = g.mirrorX();
      out.left.push(g.toCanvas());
      out.right.push(m.toCanvas());
      out.leftFlash.push(g.toCanvas(white));
      out.rightFlash.push(m.toCanvas(white));
      var r = rabbitGrid(f, true);
      out.goreLeft.push(r.toCanvas());
      out.goreRight.push(r.mirrorX().toCanvas());
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Phase 5: zombie bosses. The same animals, but green and undead: sickly green fur,
  // a glowing red eye, and a row of black stitches across the body. The game draws them 2x.
  // ---------------------------------------------------------------------------
  var ZOMBIE = {
    bear:   { map: { 6: C.GREEN, 5: C.DKGREEN, 7: C.LTGRAY }, eyes: [[5, 6], [5, 5]],
              stitch: function () { return { y: 10, x0: 13, x1: 19, ticks: [14, 17] }; } },
    wolf:   { map: { 12: C.GREEN, 11: C.DKGREEN, 13: C.LTGRAY }, eyes: [[4, 5]],
              stitch: function () { return { y: 8, x0: 9, x1: 15, ticks: [10, 13] }; } },
    rabbit: { map: { 13: C.LTGREEN, 12: C.GREEN, 10: C.DKGREEN }, eyes: [],
              stitch: function (f) { return { y: f === 0 ? 10 : 9, x0: 7, x1: 11, ticks: [8, 10] }; } }
  };

  function zombify(g, kind, frame) {
    var Z = ZOMBIE[kind], out = g.copy();
    for (var i = 0; i < out.px.length; i++) {
      var c = out.px[i];
      if (c !== -1 && Z.map[c] !== undefined) out.px[i] = Z.map[c];
    }
    Z.eyes.forEach(function (p) { out.set(p[0], p[1], C.RED); });
    var st = Z.stitch(frame);
    var body = function (x, y) { var c = out.get(x, y); return c !== -1 && c !== undefined && c !== C.OUTLINE; };
    for (var x = st.x0; x <= st.x1; x++) if (body(x, st.y)) out.set(x, st.y, C.OUTLINE);
    st.ticks.forEach(function (x) {
      if (body(x, st.y - 1)) out.set(x, st.y - 1, C.OUTLINE);
      if (body(x, st.y + 1)) out.set(x, st.y + 1, C.OUTLINE);
    });
    return out;
  }

  function zombieFrames(kind) {
    var white = function (c) { return c === C.OUTLINE ? C.OUTLINE : C.WHITE; };
    var make = kind === 'bear' ? bearGrid : kind === 'wolf' ? function (f) { return wolfGrid(f, false); }
                                                           : function (f) { return rabbitGrid(f, false); };
    var out = { left: [], right: [], leftFlash: [], rightFlash: [], goreLeft: [], goreRight: [] };
    for (var f = 0; f < 2; f++) {
      var g = zombify(make(f), kind, f), m = g.mirrorX();
      out.left.push(g.toCanvas());
      out.right.push(m.toCanvas());
      out.leftFlash.push(g.toCanvas(white));
      out.rightFlash.push(m.toCanvas(white));
      if (kind === 'rabbit') {
        var r = zombify(rabbitGrid(f, true), kind, f);
        out.goreLeft.push(r.toCanvas());
        out.goreRight.push(r.mirrorX().toCanvas());
      }
    }
    if (kind === 'wolf') {
      var h = zombify(wolfGrid(0, true), kind, 0);
      out.howlLeft = h.toCanvas();
      out.howlRight = h.mirrorX().toCanvas();
    } else {
      // the "about to lunge" look: frame 1 (mid-step), reared back a little
      out.howlLeft = out.left[1];
      out.howlRight = out.right[1];
    }
    return out;
  }

  // The faint counter's icon: a little dizzy star, like the ones that spin when the cat faints.
  var DIZZY_ICON = [
    '...0...',
    '..0a0..',
    '00aaa00',
    '0aadaa0',
    '.0aaa0.',
    '0a0.0a0',
    '00...00'
  ];

  // ---------------------------------------------------------------------------
  // The plane in one piece, flying (Phase 2 intro). Same top-down look as the
  // crashed plane, nose to the left. prop: 0/1 spinning, 2 stopped.
  // ---------------------------------------------------------------------------
  function flyingPlaneGrid(prop) {
    var g = new Grid(66, 42);
    g.rect(6, 10, 6, 22, C.LTGRAY);
    g.rect(6, 10, 6, 3, C.RED);
    g.rect(6, 29, 6, 3, C.RED);
    g.ellipse(31, 21, 26, 5.6, C.WHITE);
    g.ellipse(31, 23.5, 25, 3, C.LTGRAY, function (x, y, cur) { return cur === C.WHITE && y >= 23; });
    g.ellipse(31, 21, 26, 5.6, C.RED, function (x, y, cur) { return y === 20 && cur === C.WHITE; });
    g.rect(30, 3, 11, 15, C.WHITE);
    g.rect(30, 3, 11, 3, C.RED);
    g.rect(30, 14, 11, 2, C.LTGRAY);
    g.rect(30, 25, 11, 15, C.WHITE);
    g.rect(30, 37, 11, 3, C.RED);
    g.rect(30, 26, 11, 1, C.LTGRAY);
    g.ellipse(48, 21, 3.5, 2.5, C.BLUE);
    g.set(47, 20, C.WHITE);
    g.ellipse(57, 21, 2.5, 3, C.IRON);
    if (prop === 0) {
      g.line(61, 12, 61, 30, C.LTGRAY);
    } else if (prop === 1) {
      g.line(61, 14, 61, 16, C.LTGRAY); g.line(61, 26, 61, 28, C.LTGRAY);
      g.line(62, 18, 62, 24, C.IRON);
    } else {
      g.line(60, 15, 62, 27, C.IRON);
    }
    g.outline(C.OUTLINE);
    return g.mirrorX();
  }

  // ---------------------------------------------------------------------------
  // Forest tiles.
  // ---------------------------------------------------------------------------
  function grassGrid(seed, flowers) {
    var r = seeded(seed);
    var g = new Grid(16, 16).rect(0, 0, 16, 16, C.GREEN);
    var i;
    for (i = 0; i < 10; i++) g.set(r() * 16, r() * 16, C.DKGREEN);
    for (i = 0; i < 5; i++) {
      var x = Math.floor(r() * 15), y = Math.floor(r() * 14) + 1;
      g.set(x, y, C.LTGREEN);
      g.set(x, y - 1, C.LTGREEN);
      g.set(x + 1, y, C.DKGREEN);
    }
    if (flowers) {
      for (i = 0; i < 3; i++) {
        var fx = 2 + Math.floor(r() * 12), fy = 2 + Math.floor(r() * 12);
        g.set(fx - 1, fy, C.WHITE); g.set(fx + 1, fy, C.WHITE);
        g.set(fx, fy - 1, C.WHITE); g.set(fx, fy + 1, C.WHITE);
        g.set(fx, fy, C.CREAM);
      }
    }
    return g;
  }

  function pathGrid(seed) {
    var r = seeded(seed);
    var g = new Grid(16, 16).rect(0, 0, 16, 16, C.TAN);
    for (var i = 0; i < 12; i++) g.set(r() * 16, r() * 16, C.BROWN);
    for (var j = 0; j < 4; j++) g.set(r() * 16, r() * 16, C.CREAM);
    return g;
  }

  function treeGrid() {
    var g = new Grid(16, 16);
    g.rect(6, 11, 4, 5, C.BROWN);
    g.rect(6, 11, 1, 5, C.DKBROWN);
    g.ellipse(7.5, 6.5, 6.5, 5.8, C.DKGREEN);
    g.ellipse(7, 5.5, 5, 4.3, C.GREEN);
    g.ellipse(5.5, 4, 2.2, 1.6, C.LTGREEN);
    g.set(9, 7, C.DKGREEN); g.set(4, 8, C.DKGREEN); g.set(10, 4, C.DKGREEN);
    g.set(11, 9, C.GREEN); g.set(3, 9, C.GREEN);
    g.outline(C.OUTLINE);
    return g;
  }

  function bushGrid() {
    var g = new Grid(16, 16);
    g.ellipse(8, 10.5, 7, 4.6, C.DKGREEN);
    g.ellipse(5, 9, 3.3, 3.2, C.GREEN);
    g.ellipse(10.5, 8.5, 3.6, 3.4, C.GREEN);
    g.ellipse(8, 7, 3, 2.8, C.GREEN);
    // soft moss tufts
    g.set(4, 8, C.LTGREEN); g.set(5, 8, C.LTGREEN); g.set(5, 7, C.LTGREEN);
    g.set(10, 7, C.LTGREEN); g.set(11, 7, C.LTGREEN); g.set(10, 6, C.LTGREEN);
    g.set(7, 6, C.LTGREEN); g.set(8, 6, C.LTGREEN);
    g.set(8, 12, C.LTGREEN); g.set(12, 11, C.LTGREEN);
    // Phase 3: red berries to pick and eat
    BUSH_BERRIES.forEach(function (p) {
      g.rect(p[0], p[1], 2, 2, C.RED);
      g.set(p[0], p[1], C.WHITE); // a little shine on each berry
    });
    g.outline(C.OUTLINE);
    return g;
  }
  var BUSH_BERRIES = [[4, 10], [10, 8], [8, 11], [12, 11]];

  // ---------------------------------------------------------------------------
  // Phase 3: trees and bushes that have been picked. "Thin" after some pickings,
  // "bare" when there is nothing left (they grow back later).
  // ---------------------------------------------------------------------------
  function treeThinGrid() {
    var g = new Grid(16, 16);
    g.rect(6, 10, 4, 6, C.BROWN);
    g.rect(6, 10, 1, 6, C.DKBROWN);
    g.line(8, 10, 3, 6, C.BROWN);
    g.line(8, 10, 12, 5, C.BROWN);
    g.ellipse(7.5, 6.5, 5.2, 4.2, C.DKGREEN);
    g.ellipse(7, 5.8, 3.6, 2.8, C.GREEN);
    g.set(5, 5, C.LTGREEN); g.set(6, 4, C.LTGREEN);
    // gaps where sticks were snapped off
    g.set(3, 7, -1); g.set(11, 8, -1); g.set(10, 3, -1); g.set(4, 4, -1);
    g.set(3, 6, C.BROWN); g.set(12, 5, C.BROWN);
    g.outline(C.OUTLINE);
    return g;
  }

  function treeBareGrid() {
    var g = new Grid(16, 16);
    g.rect(6, 9, 4, 7, C.BROWN);
    g.rect(6, 9, 1, 7, C.DKBROWN);
    g.line(7, 9, 3, 4, C.BROWN);
    g.line(8, 9, 12, 3, C.BROWN);
    g.line(7, 8, 7, 2, C.BROWN);
    g.line(4, 5, 2, 5, C.DKBROWN);
    g.line(11, 4, 13, 5, C.DKBROWN);
    g.line(7, 4, 9, 2, C.DKBROWN);
    g.outline(C.OUTLINE);
    return g;
  }

  function bushThinGrid() {
    var g = new Grid(16, 16);
    g.line(8, 15, 5, 9, C.BROWN);
    g.line(8, 15, 11, 9, C.BROWN);
    g.ellipse(8, 11.5, 5.4, 3.4, C.DKGREEN);
    g.ellipse(8.5, 10.5, 3.2, 2.2, C.GREEN);
    g.set(7, 10, C.LTGREEN); g.set(10, 10, C.LTGREEN);
    g.set(4, 11, -1); g.set(12, 12, -1);
    g.rect(9, 11, 2, 2, C.RED);
    g.set(9, 11, C.WHITE);
    g.outline(C.OUTLINE);
    return g;
  }

  function bushBareGrid() {
    var g = new Grid(16, 16);
    g.line(8, 15, 4, 9, C.BROWN);
    g.line(8, 15, 12, 9, C.BROWN);
    g.line(8, 15, 8, 8, C.BROWN);
    g.line(5, 11, 3, 10, C.DKBROWN);
    g.line(11, 11, 13, 10, C.DKBROWN);
    g.rect(6, 14, 5, 2, C.DKBROWN);
    g.outline(C.OUTLINE);
    return g;
  }

  // ---------------------------------------------------------------------------
  // The den, in five looks: empty site, base, walls, roof, entrance.
  // 34x38, drawn so its bottom sits on the 2x2 den tiles.
  // ---------------------------------------------------------------------------
  function denGrid(stage) {
    var g = new Grid(34, 38);
    var cx = 17;
    // dirt patch
    g.ellipse(cx, 27, 15, 9, C.BROWN);
    g.ellipse(cx, 27, 13, 7.5, C.TAN);
    if (stage === 0) {
      // marker stones and a crossed-stick sign
      var stones = [[4, 26], [9, 20], [17, 18], [25, 20], [30, 26], [24, 33], [10, 33]];
      stones.forEach(function (s) {
        g.rect(s[0], s[1], 2, 2, C.LTGRAY);
        g.set(s[0] + 1, s[1] + 1, C.IRON);
      });
      g.line(13, 23, 21, 31, C.BROWN);
      g.line(21, 23, 13, 31, C.BROWN);
    }
    if (stage >= 1) {
      // base: a floor of laid sticks
      for (var y = 21; y <= 33; y += 3) {
        var half = Math.floor(12 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 27) / 8, 2))));
        g.rect(cx - half, y, half * 2, 1, C.BROWN);
        g.rect(cx - half, y + 1, half * 2, 1, C.DKBROWN);
      }
    }
    if (stage >= 2) {
      // walls: upright sticks along the back and sides
      for (var x = 5; x <= 29; x += 2) {
        var top = (x < 9 || x > 25) ? 14 : 10;
        var bottom = (x < 9 || x > 25) ? 31 : 22;
        g.rect(x, top, 1, bottom - top, x % 4 === 1 ? C.TAN : C.BROWN);
        g.set(x, top - 1, C.DKBROWN);
      }
    }
    if (stage >= 3) {
      // roof: a mossy dome with stick ends poking out the top
      g.line(10, 2, 14, 8, C.TAN);
      g.line(24, 2, 20, 8, C.TAN);
      g.line(17, 0, 17, 6, C.BROWN);
      g.ellipse(cx, 19, 15.5, 13, C.GREEN);
      g.ellipse(cx, 25, 14.5, 7, C.DKGREEN, function (x, y, cur) { return cur === C.GREEN && y >= 24; });
      var tufts = [[9, 13], [14, 10], [20, 12], [25, 15], [12, 18], [22, 19], [17, 15], [7, 20], [27, 21]];
      tufts.forEach(function (t) {
        g.set(t[0], t[1], C.LTGREEN);
        g.set(t[0] + 1, t[1], C.LTGREEN);
        g.set(t[0], t[1] - 1, C.LTGREEN);
      });
    }
    if (stage >= 4) {
      // entrance: a dark doorway framed with sticks
      g.ellipse(cx, 31, 5.5, 7.5, C.TAN, function (x, y) { return y >= 23 && y <= 33; });
      g.ellipse(cx, 31, 4, 6, C.NAVY, function (x, y) { return y >= 25 && y <= 33; });
      g.ellipse(cx, 32, 3, 4, C.OUTLINE, function (x, y) { return y >= 29 && y <= 33; });
    }
    g.outline(C.OUTLINE);
    return g;
  }

  // ---------------------------------------------------------------------------
  // Item icons (8x8) for the HUD.
  // ---------------------------------------------------------------------------
  var STICK_ICON = [
    '......00',
    '.....070',
    '....0760',
    '...0760.',
    '..0760..',
    '.0760...',
    '0760....',
    '060.....'
  ];
  var MOSS_ICON = [
    '..0000..',
    '.043340.',
    '04344430',
    '03443340',
    '03334430',
    '.033330.',
    '..0000..',
    '........'
  ];

  // Phase 2 HUD icons: hearts and the armor plate.
  var HEART_ICON = [
    '.00.00.',
    '0de0ee0',
    '0eeeee0',
    '0eeeee0',
    '.0eee0.',
    '..0e0..',
    '...0...'
  ];
  var ARMOR_ICON = [
    '.00..00.',
    '0bb00bb0',
    '0bcbbbb0',
    '0bcbbbb0',
    '0bbbbbb0',
    '.0bbbb0.',
    '..0000..'
  ];
  var ARMOR_CRACK = [[5, 1], [4, 2], [5, 3], [4, 4], [3, 5]];

  // Phase 3 inventory icon: a red berry with a leaf.
  var BERRY_ICON = [
    '.....00.',
    '....0340',
    '..00000.',
    '.0edee0.',
    '0edeeee0',
    '0eeeeee0',
    '.0eeee0.',
    '..0000..'
  ];

  // ---------------------------------------------------------------------------
  // 5x7 pixel font.
  // ---------------------------------------------------------------------------
  var FONT = {
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
    'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    'N': ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
    'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
    'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
    ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
    '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
    '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
    ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
    '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
    '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
    '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
    ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....']
  };
  ITW.FONT = FONT;

  // ---------------------------------------------------------------------------
  // Build everything once at startup.
  // ---------------------------------------------------------------------------
  ITW.buildArt = function () {
    var art = {};
    art.cat = catFrames();
    art.slash = slashFrames();
    art.bear = bearFrames();
    art.plane = planeGrid().toCanvas();
    art.tree = treeGrid().toCanvas();
    art.bush = bushGrid().toCanvas();
    art.grass = [];
    for (var i = 0; i < 4; i++) art.grass.push(grassGrid(101 + i * 17, false).toCanvas());
    art.flowers = grassGrid(977, true).toCanvas();
    art.path = [pathGrid(311).toCanvas(), pathGrid(422).toCanvas()];
    art.den = [];
    for (var s = 0; s <= 4; s++) art.den.push(denGrid(s).toCanvas());
    art.stick = Grid.fromRows(STICK_ICON).toCanvas();
    art.moss = Grid.fromRows(MOSS_ICON).toCanvas();
    // Phase 2
    art.wolf = wolfFrames();
    var shadow = function () { return C.OUTLINE; };
    art.flyingPlane = [];
    art.flyingPlaneShadow = [];
    for (var p = 0; p < 3; p++) {
      var fp = flyingPlaneGrid(p);
      art.flyingPlane.push(fp.toCanvas());
      art.flyingPlaneShadow.push(fp.toCanvas(shadow));
    }
    var heart = Grid.fromRows(HEART_ICON);
    art.heart = heart.toCanvas();
    art.heartEmpty = heart.toCanvas(function (c) { return c === C.OUTLINE ? C.OUTLINE : C.NAVY; });
    var armor = Grid.fromRows(ARMOR_ICON);
    art.armorIcon = armor.toCanvas();
    art.armorIconCracked = crackArmor(armor, ARMOR_CRACK).toCanvas();
    // Phase 3
    art.berry = Grid.fromRows(BERRY_ICON).toCanvas();
    art.treeThin = treeThinGrid().toCanvas();
    art.treeBare = treeBareGrid().toCanvas();
    art.bushThin = bushThinGrid().toCanvas();
    art.bushBare = bushBareGrid().toCanvas();
    // Phase 4
    art.rabbit = rabbitFrames();
    art.dizzy = Grid.fromRows(DIZZY_ICON).toCanvas();
    // Phase 5
    art.zbear = zombieFrames('bear');
    art.zwolf = zombieFrames('wolf');
    art.zrabbit = zombieFrames('rabbit');
    ITW.art = art;
    return art;
  };
})();
