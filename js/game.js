/*
 * In the Wild - game.js
 * The forest map, the cat, the bear, the den, and how they all behave.
 */
(function () {
  'use strict';

  var ITW = window.ITW = window.ITW || {};

  var T = 16;            // tile size in pixels
  var COLS = 20;
  var ROWS = 11;
  var MAP_Y = 2;         // the map is drawn 2px down so it is centered in 180px
  var W = 320;
  var H = 180;

  var NAMES = ['Meowskers', 'Whipskers', 'Cutie Pants'];
  var MAX_ITEMS = 3;
  var CAT_SPEED = 64;
  var BEAR_CHASE_SPEED = 30;
  var BEAR_ENTER_SPEED = 45;
  var BEAR_FLEE_SPEED = 110;
  var BEAR_HITS_TO_SCARE = 3;
  var FIRST_BEAR_DELAY = 15;

  var STAGES = [
    { name: 'BASE', need: { stick: 2, moss: 1 } },
    { name: 'WALLS', need: { stick: 3, moss: 0 } },
    { name: 'ROOF', need: { stick: 1, moss: 2 } },
    { name: 'ENTRANCE', need: { stick: 2, moss: 1 } }
  ];

  // Map key:
  //   T tree (blocks, gives sticks)    B bush (blocks, gives moss)
  //   . grass   , flowers   _ dirt path (where the bear comes in)
  //   P crashed plane (blocks)   D/d den site (blocks, build here)
  var MAP = [
    'TTTTTTTTTTTTTTTTTTTT',
    'TT..,....T....B...TT',
    'T.........,.......BT',
    'TPPPP.....B.....T..T',
    'TPPPP.......Dd....._',
    'TPPPP.......dd....__',
    'T.B.......,.......__',
    'T....T.........B...T',
    'TT......B.....,....T',
    'T..,.........T....TT',
    'TTTTTTTTT__TTTTTTTTT'
  ];

  var CAT_START = { x: 6 * T, y: 5 * T };
  var DEN = { tx: 12, ty: 4, x: 12 * T, y: 4 * T, w: 2 * T, h: 2 * T };
  var PLANE_POS = { x: 15, y: 50 };

  // Where the bear walks in, and where it heads once it is inside.
  var ENTRIES = [
    { name: 'right', spawn: { x: 340, y: 72 }, inside: { x: 267, y: 72 } },
    { name: 'bottom', spawn: { x: 147, y: 200 }, inside: { x: 147, y: 120 } }
  ];

  ITW.CONST = {
    T: T, COLS: COLS, ROWS: ROWS, MAP_Y: MAP_Y, W: W, H: H,
    NAMES: NAMES, STAGES: STAGES, MAP: MAP, MAX_ITEMS: MAX_ITEMS
  };

  // ---------------------------------------------------------------------------
  // Map helpers and collision
  // ---------------------------------------------------------------------------
  function tileAt(tx, ty) {
    if (ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS) return null;
    return MAP[ty].charAt(tx);
  }

  function isSolidTile(ch) {
    return ch === 'T' || ch === 'B' || ch === 'P' || ch === 'D' || ch === 'd';
  }

  function rectSolid(r) {
    var x0 = Math.floor(r.x / T), x1 = Math.floor((r.x + r.w - 0.01) / T);
    var y0 = Math.floor(r.y / T), y1 = Math.floor((r.y + r.h - 0.01) / T);
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        var ch = tileAt(tx, ty);
        if (ch === null || isSolidTile(ch)) return true;
      }
    }
    return false;
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // Move along one axis in small steps, stopping at walls.
  function moveAxis(ent, hitbox, axis, d) {
    if (!d) return false;
    if (rectSolid(hitbox(ent))) { ent[axis] += d; return false; } // already stuck: slide out
    var steps = Math.ceil(Math.abs(d) / 0.5);
    var st = d / steps;
    for (var i = 0; i < steps; i++) {
      ent[axis] += st;
      if (rectSolid(hitbox(ent))) { ent[axis] -= st; return true; }
    }
    return false;
  }

  function catFeet(c) { return { x: c.x + 3, y: c.y + 7, w: 10, h: 9 }; }
  function catBody(c) { return { x: c.x + 3, y: c.y + 3, w: 10, h: 12 }; }
  function bearFeet(b) { return { x: b.x + 4, y: b.y + 12, w: 18, h: 8 }; }
  function bearBody(b) { return { x: b.x + 3, y: b.y + 4, w: 20, h: 15 }; }

  var FACE_VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  // ---------------------------------------------------------------------------
  // Game state
  // ---------------------------------------------------------------------------
  function freshProgress(S) {
    S.cat = {
      x: CAT_START.x, y: CAT_START.y, face: 'down', moving: false, walkT: 0,
      attackT: 0, attackCd: 0, hitDone: false, invuln: 0, kbx: 0, kby: 0, hidden: false
    };
    S.items = [];
    S.stage = 0;
    S.prog = { stick: 0, moss: 0 };
    resetBear(S, FIRST_BEAR_DELAY);
    S.particles = [];
    S.floaters = [];
    S.toast = { text: '', t: 0 };
    S.gatherCd = 0;
    S.denEnter = null;
    S.winT = 0;
  }

  function resetBear(S, delay) {
    S.bear = {
      state: 'away', timer: delay, x: -100, y: -100, face: 'left', hits: 0,
      flash: 0, invuln: 0, pause: 0, kbx: 0, kby: 0, walkT: 0,
      stuckT: 0, lastX: 0, lastY: 0, wanderT: 0, wdx: 0, wdy: 0, entry: ENTRIES[0]
    };
  }

  ITW.newState = function () {
    var S = { mode: 'title', nameIdx: 0, time: 0, smoke: [], smokeT: 0, hasProgress: false, won: false };
    freshProgress(S);
    return S;
  };

  ITW.catName = function (S) { return NAMES[S.nameIdx]; };

  // ---------------------------------------------------------------------------
  // Saving: everything goes into localStorage under one key.
  // ---------------------------------------------------------------------------
  var SAVE_KEY = 'inthewild.save.v1';
  ITW.SAVE_KEY = SAVE_KEY;

  ITW.save = function (S) {
    var data = {
      version: 1,
      name: NAMES[S.nameIdx],
      started: S.hasProgress,
      won: S.won,
      stage: S.stage,
      prog: { stick: S.prog.stick, moss: S.prog.moss },
      items: S.items.slice(),
      cat: { x: Math.round(S.cat.x), y: Math.round(S.cat.y), face: S.cat.face }
    };
    try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* storage off */ }
  };

  ITW.load = function (S) {
    var raw = null;
    try { raw = window.localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
    if (!raw) return false;
    var d;
    try { d = JSON.parse(raw); } catch (e) { return false; }
    if (!d || typeof d !== 'object') return false;
    var idx = NAMES.indexOf(d.name);
    S.nameIdx = idx >= 0 ? idx : 0;
    S.won = !!d.won;
    S.hasProgress = !!d.started && !S.won;
    if (S.hasProgress) {
      S.stage = Math.max(0, Math.min(3, d.stage | 0));
      S.prog = {
        stick: Math.max(0, d.prog && d.prog.stick | 0),
        moss: Math.max(0, d.prog && d.prog.moss | 0)
      };
      S.items = (Array.isArray(d.items) ? d.items : []).filter(function (it) {
        return it === 'stick' || it === 'moss';
      }).slice(0, MAX_ITEMS);
      if (d.cat) {
        S.cat.x = +d.cat.x || CAT_START.x;
        S.cat.y = +d.cat.y || CAT_START.y;
        if (FACE_VEC[d.cat.face]) S.cat.face = d.cat.face;
        if (rectSolid(catFeet(S.cat))) { S.cat.x = CAT_START.x; S.cat.y = CAT_START.y; }
      }
    }
    return true;
  };

  ITW.clearSave = function () {
    try { window.localStorage.removeItem(SAVE_KEY); } catch (e) { /* storage off */ }
  };

  // ---------------------------------------------------------------------------
  // Little effects: toast messages, floating words, particles
  // ---------------------------------------------------------------------------
  function toast(S, text, secs) { S.toast = { text: text, t: secs || 2.2 }; }

  function floater(S, text, x, y, color) {
    S.floaters.push({ text: text, x: x, y: y, t: 0, life: 1.1, color: color });
  }

  function burst(S, x, y, colors, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var v = speed * (0.4 + Math.random() * 0.6);
      S.particles.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20,
        t: 0, life: 0.5 + Math.random() * 0.4, c: colors[i % colors.length], g: 120, size: 1 + (Math.random() < 0.4 ? 1 : 0)
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Starting and switching screens
  // ---------------------------------------------------------------------------
  ITW.changeName = function (S, dir) {
    S.nameIdx = (S.nameIdx + dir + NAMES.length) % NAMES.length;
    ITW.save(S);
  };

  ITW.startFromTitle = function (S) {
    if (S.hasProgress) {
      S.mode = 'play';
      resetBear(S, FIRST_BEAR_DELAY);
      toast(S, 'WELCOME BACK, ' + NAMES[S.nameIdx].toUpperCase() + '!');
    } else {
      freshProgress(S);
      S.hasProgress = true;
      S.won = false;
      S.mode = 'story';
    }
    ITW.save(S);
  };

  ITW.closeStory = function (S) {
    S.mode = 'play';
    toast(S, 'GATHER STICKS AND MOSS TO BUILD A DEN!', 3.5);
  };

  ITW.backToTitle = function (S) {
    S.mode = 'title';
  };

  // ---------------------------------------------------------------------------
  // Space: gather or build
  // ---------------------------------------------------------------------------
  function catCenter(c) { return { x: c.x + 8, y: c.y + 11 }; }

  function interactKind(ch) {
    if (ch === 'T') return 'stick';
    if (ch === 'B') return 'moss';
    if (ch === 'D' || ch === 'd') return 'den';
    return null;
  }

  // Which tile would Space use right now? Prefer the one the cat faces.
  ITW.findTarget = function (S) {
    var c = S.cat;
    var cc = catCenter(c);
    var v = FACE_VEC[c.face];
    var px = cc.x + v[0] * 12, py = cc.y + v[1] * 10;
    var ftx = Math.floor(px / T), fty = Math.floor(py / T);
    var kind = interactKind(tileAt(ftx, fty));
    if (kind) return { tx: ftx, ty: fty, kind: kind };

    var feet = catFeet(c);
    var reach = { x: feet.x - 4, y: feet.y - 6, w: feet.w + 8, h: feet.h + 10 };
    var best = null, bestD = 1e9;
    var ctx = Math.floor(cc.x / T), cty = Math.floor(cc.y / T);
    for (var ty = cty - 1; ty <= cty + 1; ty++) {
      for (var tx = ctx - 1; tx <= ctx + 1; tx++) {
        var k = interactKind(tileAt(tx, ty));
        if (!k) continue;
        if (!overlap(reach, { x: tx * T, y: ty * T, w: T, h: T })) continue;
        var dx = tx * T + 8 - cc.x, dy = ty * T + 8 - cc.y;
        var d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = { tx: tx, ty: ty, kind: k }; }
      }
    }
    return best;
  };

  function countItems(S, kind) {
    return S.items.filter(function (it) { return it === kind; }).length;
  }

  function removeItems(S, kind, n) {
    for (var i = S.items.length - 1; i >= 0 && n > 0; i--) {
      if (S.items[i] === kind) { S.items.splice(i, 1); n--; }
    }
  }

  function needText(stage, prog) {
    var need = STAGES[stage].need;
    var parts = [];
    var s = need.stick - prog.stick, m = need.moss - prog.moss;
    if (s > 0) parts.push(s + (s === 1 ? ' STICK' : ' STICKS'));
    if (m > 0) parts.push(m + ' MOSS');
    return parts.join(' + ');
  }

  function interact(S) {
    if (S.gatherCd > 0) return;
    var target = ITW.findTarget(S);
    if (!target) {
      toast(S, 'WALK UP TO A TREE, BUSH, OR THE DEN', 1.8);
      return;
    }
    S.gatherCd = 0.28;
    var fx = target.tx * T + 8, fy = target.ty * T + 4;
    if (target.kind === 'stick' || target.kind === 'moss') {
      if (S.items.length >= MAX_ITEMS) {
        toast(S, 'PAWS FULL! TAKE IT TO THE DEN.', 1.8);
        return;
      }
      S.items.push(target.kind);
      if (target.kind === 'stick') {
        floater(S, '+1 STICK', fx - 24, fy - 6, ITW.C.CREAM);
        burst(S, fx, fy + 6, [ITW.C.BROWN, ITW.C.TAN, ITW.C.GREEN], 6, 40);
      } else {
        floater(S, '+1 MOSS', fx - 21, fy - 6, ITW.C.LTGREEN);
        burst(S, fx, fy + 6, [ITW.C.LTGREEN, ITW.C.GREEN], 6, 40);
      }
      ITW.save(S);
      return;
    }
    // Building the den
    if (S.stage >= STAGES.length) return;
    var st = STAGES[S.stage];
    var wantS = st.need.stick - S.prog.stick;
    var wantM = st.need.moss - S.prog.moss;
    var giveS = Math.min(wantS, countItems(S, 'stick'));
    var giveM = Math.min(wantM, countItems(S, 'moss'));
    if (giveS + giveM === 0) {
      toast(S, 'THE ' + st.name + ' NEEDS ' + needText(S.stage, S.prog), 2.4);
      return;
    }
    removeItems(S, 'stick', giveS);
    removeItems(S, 'moss', giveM);
    S.prog.stick += giveS;
    S.prog.moss += giveM;
    var denCx = DEN.x + 16, denCy = DEN.y + 10;
    if (S.prog.stick >= st.need.stick && S.prog.moss >= st.need.moss) {
      S.stage++;
      S.prog = { stick: 0, moss: 0 };
      burst(S, denCx, denCy, [ITW.C.CREAM, ITW.C.WHITE, ITW.C.LTGREEN, ITW.C.TAN], 16, 70);
      if (S.stage >= STAGES.length) {
        toast(S, 'THE DEN IS FINISHED!', 3);
        startDenEnter(S);
      } else {
        toast(S, 'YOU BUILT THE ' + st.name + '! NEXT: ' + STAGES[S.stage].name, 2.6);
      }
    } else {
      floater(S, 'ADDED!', denCx - 18, DEN.y - 8, ITW.C.CREAM);
      burst(S, denCx, denCy, [ITW.C.TAN, ITW.C.BROWN], 6, 40);
      toast(S, 'THE ' + st.name + ' STILL NEEDS ' + needText(S.stage, S.prog), 2.4);
    }
    ITW.save(S);
  }

  function startDenEnter(S) {
    S.mode = 'denEnter';
    S.denEnter = { t: 0, fromX: S.cat.x, fromY: S.cat.y };
    S.cat.attackT = 0;
    S.cat.kbx = S.cat.kby = 0;
    if (S.bear.state === 'chase' || S.bear.state === 'enter') {
      S.bear.state = 'flee';
    }
  }

  // ---------------------------------------------------------------------------
  // J / Z: claw swipe
  // ---------------------------------------------------------------------------
  function attackBox(c) {
    switch (c.face) {
      case 'right': return { x: c.x + 11, y: c.y + 1, w: 16, h: 15 };
      case 'left': return { x: c.x - 11, y: c.y + 1, w: 16, h: 15 };
      case 'up': return { x: c.x, y: c.y - 10, w: 16, h: 15 };
      default: return { x: c.x, y: c.y + 10, w: 16, h: 15 };
    }
  }
  ITW.attackBox = attackBox;

  function startAttack(S) {
    var c = S.cat;
    if (c.attackCd > 0 || c.hidden) return;
    c.attackT = 0.22;
    c.attackCd = 0.34;
    c.hitDone = false;
  }

  function hitBear(S) {
    var b = S.bear, c = S.cat;
    var v = FACE_VEC[c.face];
    b.hits++;
    b.flash = 0.35;
    b.invuln = 0.3;
    b.pause = 0.45;
    b.kbx = v[0] * 170;
    b.kby = v[1] * 170;
    var bb = bearBody(b);
    burst(S, bb.x + bb.w / 2, bb.y + bb.h / 2, [ITW.C.WHITE, ITW.C.CREAM], 8, 60);
    if (b.hits >= BEAR_HITS_TO_SCARE) {
      b.state = 'flee';
      toast(S, 'THE BEAR RAN AWAY!', 2.4);
      floater(S, 'SHOO!', bb.x, bb.y - 8, ITW.C.WHITE);
    } else {
      floater(S, 'SWIPE! ' + b.hits + '/' + BEAR_HITS_TO_SCARE, bb.x - 6, bb.y - 8, ITW.C.WHITE);
    }
  }

  // ---------------------------------------------------------------------------
  // Bear bumps the cat: it drops its stuff and gets pushed back.
  // ---------------------------------------------------------------------------
  function bumpCat(S) {
    var c = S.cat, b = S.bear;
    var cc = catCenter(c);
    var bf = bearFeet(b);
    var dx = cc.x - (bf.x + bf.w / 2), dy = cc.y - (bf.y + bf.h / 2);
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    c.kbx = dx / len * 180;
    c.kby = dy / len * 180;
    c.invuln = 1.5;
    b.pause = 1.0;
    if (S.items.length) {
      S.items.forEach(function (it, i) {
        S.particles.push({
          x: cc.x, y: cc.y - 4, vx: (i - 1) * 30 + (Math.random() - 0.5) * 20, vy: -70,
          t: 0, life: 0.9, icon: it, g: 220
        });
      });
      S.items = [];
      toast(S, 'OOPS! YOU DROPPED YOUR STUFF.', 2.2);
    } else {
      toast(S, 'BUMP! WATCH OUT FOR THE BEAR.', 2.2);
    }
    ITW.save(S);
  }

  // ---------------------------------------------------------------------------
  // Update: one fixed step of the game
  // ---------------------------------------------------------------------------
  ITW.update = function (S, dt, input) {
    S.time += dt;
    updateSmoke(S, dt);

    if (S.mode === 'title') {
      if (input.pressed.left) ITW.changeName(S, -1);
      if (input.pressed.right) ITW.changeName(S, 1);
      if (input.pressed.space) ITW.startFromTitle(S);
      return;
    }
    if (S.mode === 'story') {
      if (input.pressed.space) ITW.closeStory(S);
      return;
    }
    if (S.mode === 'win') {
      S.winT += dt;
      updateEffects(S, dt);
      if (S.winT > 0.8 && input.pressed.space) ITW.backToTitle(S);
      return;
    }

    if (S.mode === 'play') updateCat(S, dt, input);
    if (S.mode === 'denEnter') updateDenEnter(S, dt);
    updateBear(S, dt);
    updateEffects(S, dt);
  };

  function updateCat(S, dt, input) {
    var c = S.cat;
    c.invuln = Math.max(0, c.invuln - dt);
    c.attackCd = Math.max(0, c.attackCd - dt);
    c.attackT = Math.max(0, c.attackT - dt);
    S.gatherCd = Math.max(0, S.gatherCd - dt);

    var kbSpeed = Math.sqrt(c.kbx * c.kbx + c.kby * c.kby);
    if (kbSpeed > 4) {
      moveAxis(c, catFeet, 'x', c.kbx * dt);
      moveAxis(c, catFeet, 'y', c.kby * dt);
      var decay = Math.max(0, 1 - 7 * dt);
      c.kbx *= decay;
      c.kby *= decay;
    } else {
      c.kbx = c.kby = 0;
    }

    var dx = 0, dy = 0;
    if (kbSpeed < 60) {
      if (input.left) dx -= 1;
      if (input.right) dx += 1;
      if (input.up) dy -= 1;
      if (input.down) dy += 1;
    }
    c.moving = dx !== 0 || dy !== 0;
    if (c.moving) {
      // Pick which way the cat faces (4 directions).
      if (dx !== 0 && dy === 0) c.face = dx < 0 ? 'left' : 'right';
      else if (dy !== 0 && dx === 0) c.face = dy < 0 ? 'up' : 'down';
      else {
        var keepH = (c.face === 'left' && dx < 0) || (c.face === 'right' && dx > 0);
        var keepV = (c.face === 'up' && dy < 0) || (c.face === 'down' && dy > 0);
        if (!keepH && !keepV) c.face = dx < 0 ? 'left' : 'right';
      }
      var len = Math.sqrt(dx * dx + dy * dy);
      var sp = CAT_SPEED * dt / len;
      moveAxis(c, catFeet, 'x', dx * sp);
      moveAxis(c, catFeet, 'y', dy * sp);
      c.walkT += dt;
    } else {
      c.walkT = 0;
    }

    if (input.pressed.attack) startAttack(S);
    if (input.pressed.space) interact(S);

    // Does the swipe connect?
    if (c.attackT > 0.07 && !c.hitDone) {
      var b = S.bear;
      if ((b.state === 'chase' || b.state === 'enter') && b.invuln <= 0 &&
          overlap(attackBox(c), bearBody(b))) {
        c.hitDone = true;
        hitBear(S);
      }
    }

    // Does the bear touch the cat?
    if (S.bear.state === 'chase' && S.bear.pause <= 0 && c.invuln <= 0 && !c.hidden &&
        overlap(catBody(c), bearBody(S.bear))) {
      bumpCat(S);
    }

    // Keep the save fresh while walking around.
    S.saveT = (S.saveT || 0) + dt;
    if (S.saveT > 2) { S.saveT = 0; ITW.save(S); }
  }

  function updateDenEnter(S, dt) {
    var d = S.denEnter, c = S.cat;
    d.t += dt;
    var doorX = DEN.x + 8, doorY = DEN.y + DEN.h;
    if (d.t < 0.7) {
      var k = d.t / 0.7;
      c.x = d.fromX + (doorX - d.fromX) * k;
      c.y = d.fromY + (doorY - d.fromY) * k;
      c.moving = true;
      c.walkT += dt;
      c.face = Math.abs(doorX - d.fromX) > Math.abs(doorY - d.fromY)
        ? (doorX < d.fromX ? 'left' : 'right')
        : (doorY < d.fromY ? 'up' : 'down');
    } else if (d.t < 1.1) {
      c.x = doorX;
      c.y = doorY - (d.t - 0.7) / 0.4 * 10;
      c.face = 'up';
      c.moving = true;
      c.walkT += dt;
    } else if (!c.hidden) {
      c.hidden = true;
      c.moving = false;
      floater(S, 'SAFE!', DEN.x + 2, DEN.y - 10, ITW.C.WHITE);
      burst(S, DEN.x + 16, DEN.y + 4, [ITW.C.CREAM, ITW.C.WHITE, ITW.C.LTGREEN], 14, 60);
    }
    if (d.t > 2.6) {
      S.mode = 'win';
      S.winT = 0;
      S.won = true;
      S.hasProgress = false;
      ITW.save(S);
    }
  }

  function updateBear(S, dt) {
    var b = S.bear, c = S.cat;
    b.flash = Math.max(0, b.flash - dt);
    b.invuln = Math.max(0, b.invuln - dt);
    b.pause = Math.max(0, b.pause - dt);

    if (b.state === 'away') {
      if (S.mode !== 'play') return;
      b.timer -= dt;
      if (b.timer <= 0) {
        b.entry = ENTRIES[Math.random() < 0.5 ? 0 : 1];
        b.x = b.entry.spawn.x;
        b.y = b.entry.spawn.y;
        b.state = 'enter';
        b.hits = 0;
        b.face = b.entry.name === 'right' ? 'left' : 'right';
        toast(S, 'A BEAR IS COMING! J OR Z TO SWIPE.', 2.6);
      }
      return;
    }

    if (b.state === 'enter') {
      if (stepToward(b, b.entry.inside, BEAR_ENTER_SPEED * dt)) {
        b.state = 'chase';
        b.lastX = b.x; b.lastY = b.y; b.stuckT = 0;
      }
      b.walkT += dt;
      // a swipe can push it back during the walk-in too
      applyBearKnockback(b, dt, false);
      return;
    }

    if (b.state === 'flee') {
      var exit = nearestExit(b);
      if (stepToward(b, exit, BEAR_FLEE_SPEED * dt)) {
        resetBear(S, 15 + Math.random() * 10);
      } else {
        b.walkT += dt * 2;
      }
      return;
    }

    // chase
    applyBearKnockback(b, dt, true);
    if (c.hidden) { b.state = 'flee'; return; }
    if (b.pause > 0) return;

    var bf = bearFeet(b);
    var cf = catFeet(c);
    var dx = (cf.x + cf.w / 2) - (bf.x + bf.w / 2);
    var dy = (cf.y + cf.h / 2) - (bf.y + bf.h / 2);
    if (b.wanderT > 0) {
      b.wanderT -= dt;
      dx = b.wdx; dy = b.wdy;
    }
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len > 1) {
      var sp = BEAR_CHASE_SPEED * dt / len;
      moveAxis(b, bearFeet, 'x', dx * sp);
      moveAxis(b, bearFeet, 'y', dy * sp);
      if (Math.abs(dx) > 0.5) b.face = dx < 0 ? 'left' : 'right';
      b.walkT += dt;
    }

    // If the bear is stuck behind something, it wanders sideways for a moment.
    b.stuckT += dt;
    if (b.stuckT > 0.7) {
      var moved = Math.abs(b.x - b.lastX) + Math.abs(b.y - b.lastY);
      if (moved < 3 && b.wanderT <= 0) {
        var horiz = Math.abs(dx) > Math.abs(dy);
        var sgn = Math.random() < 0.5 ? -1 : 1;
        b.wdx = horiz ? 0 : sgn * 10;
        b.wdy = horiz ? sgn * 10 : 0;
        b.wanderT = 0.9;
      }
      b.stuckT = 0;
      b.lastX = b.x; b.lastY = b.y;
    }
  }

  function applyBearKnockback(b, dt, collide) {
    if (Math.abs(b.kbx) + Math.abs(b.kby) < 4) { b.kbx = b.kby = 0; return; }
    if (collide) {
      moveAxis(b, bearFeet, 'x', b.kbx * dt);
      moveAxis(b, bearFeet, 'y', b.kby * dt);
    } else {
      b.x += b.kbx * dt;
      b.y += b.kby * dt;
    }
    var decay = Math.max(0, 1 - 8 * dt);
    b.kbx *= decay;
    b.kby *= decay;
  }

  function stepToward(ent, p, dist) {
    var dx = p.x - ent.x, dy = p.y - ent.y;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len <= dist) { ent.x = p.x; ent.y = p.y; return true; }
    ent.x += dx / len * dist;
    ent.y += dy / len * dist;
    if (Math.abs(dx) > 0.5) ent.face = dx < 0 ? 'left' : 'right';
    return false;
  }

  function nearestExit(b) {
    var best = ENTRIES[0].spawn, bestD = 1e9;
    ENTRIES.forEach(function (e) {
      var dx = e.spawn.x - b.x, dy = e.spawn.y - b.y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = e.spawn; }
    });
    return best;
  }

  function updateEffects(S, dt) {
    if (S.toast.t > 0) S.toast.t -= dt;
    S.floaters = S.floaters.filter(function (f) { f.t += dt; f.y -= 14 * dt; return f.t < f.life; });
    S.particles = S.particles.filter(function (p) {
      p.t += dt;
      p.vy += (p.g || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.t < p.life;
    });
  }

  // A friendly wisp of gray smoke from the plane's engine.
  function updateSmoke(S, dt) {
    S.smokeT -= dt;
    if (S.smokeT <= 0) {
      S.smokeT = 0.55;
      S.smoke.push({ x: PLANE_POS.x + 56 + Math.random() * 3, y: PLANE_POS.y + 16, t: 0, life: 2.4, r: 1.5 });
    }
    S.smoke = S.smoke.filter(function (p) {
      p.t += dt;
      p.y -= 9 * dt;
      p.x += Math.sin(p.t * 2.5) * 4 * dt + 2 * dt;
      p.r = 1.5 + p.t * 1.4;
      return p.t < p.life;
    });
  }

  // ---------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------
  var PAL = null;
  var mapCanvas = null;

  function col(i) { return PAL[i]; }

  ITW.textWidth = function (str, scale) {
    scale = scale || 1;
    return str.length ? (str.length * 6 - 1) * scale : 0;
  };

  // Draw pixel-font text. rowColors (optional) colors each of the 7 glyph rows.
  ITW.drawText = function (ctx, str, x, y, color, scale, opts) {
    scale = scale || 1;
    opts = opts || {};
    str = String(str).toUpperCase();
    x = Math.round(x); y = Math.round(y);
    function pass(ox, oy, colorFor) {
      for (var i = 0; i < str.length; i++) {
        var g = ITW.FONT[str.charAt(i)] || ITW.FONT['?'];
        for (var r = 0; r < 7; r++) {
          ctx.fillStyle = colorFor(r);
          var row = g[r];
          for (var k = 0; k < 5; k++) {
            if (row.charAt(k) === '#') {
              ctx.fillRect(x + ox + (i * 6 + k) * scale, y + oy + r * scale, scale, scale);
            }
          }
        }
      }
    }
    if (opts.outline !== undefined) {
      var oc = col(opts.outline);
      var o = opts.outlineSize || 1;
      for (var oy = -o; oy <= o; oy++) {
        for (var ox = -o; ox <= o; ox++) {
          if (ox || oy) pass(ox, oy, function () { return oc; });
        }
      }
    }
    if (opts.shadow !== undefined) {
      var sc = col(opts.shadow);
      pass(0, opts.shadowY || scale, function () { return sc; });
    }
    var main = col(color);
    pass(0, 0, opts.rowColors ? function (r) { return col(opts.rowColors[r]); } : function () { return main; });
  };

  function wrapText(str, maxChars) {
    var words = str.split(' ');
    var lines = [], line = '';
    words.forEach(function (w) {
      var tryLine = line ? line + ' ' + w : w;
      if (tryLine.length > maxChars && line) { lines.push(line); line = w; }
      else line = tryLine;
    });
    if (line) lines.push(line);
    return lines;
  }
  ITW.wrapText = wrapText;

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(11,13,20,0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col(ITW.C.IRON);
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h);
    ctx.fillRect(x + w - 1, y, 1, h);
  }

  function buildMapCanvas() {
    var art = ITW.art;
    var cv = document.createElement('canvas');
    cv.width = COLS * T;
    cv.height = ROWS * T;
    var cx = cv.getContext('2d');
    cx.imageSmoothingEnabled = false;
    for (var ty = 0; ty < ROWS; ty++) {
      for (var tx = 0; tx < COLS; tx++) {
        var ch = MAP[ty].charAt(tx);
        var x = tx * T, y = ty * T;
        if (ch === '_') {
          cx.drawImage(art.path[(tx + ty) % 2], x, y);
        } else if (ch === ',') {
          cx.drawImage(art.flowers, x, y);
        } else {
          cx.drawImage(art.grass[(tx * 7 + ty * 13) % art.grass.length], x, y);
        }
        if (ch === 'T') cx.drawImage(art.tree, x, y);
        if (ch === 'B') cx.drawImage(art.bush, x, y);
      }
    }
    return cv;
  }

  ITW.initDraw = function () {
    PAL = ITW.PALETTE;
    mapCanvas = buildMapCanvas();
  };

  function drawSprite(ctx, img, x, y, scale) {
    scale = scale || 1;
    ctx.drawImage(img, Math.round(x), Math.round(y), img.width * scale, img.height * scale);
  }

  function catFrame(c) {
    var art = ITW.art;
    var frames = art.cat[c.face];
    var f = c.moving ? Math.floor(c.walkT * 7) % 2 : 0;
    if (c.attackT > 0) f = 1;
    return frames[f];
  }

  function drawCat(ctx, c) {
    if (c.hidden) return;
    if (c.invuln > 0 && Math.floor(c.invuln * 12) % 2 === 0) return; // blink after a bump
    var oy = MAP_Y;
    // shadow
    ctx.fillStyle = 'rgba(11,13,20,0.35)';
    ctx.fillRect(Math.round(c.x + 3), Math.round(c.y + 15 + oy), 10, 2);
    if (c.attackT > 0) {
      // small lunge toward the swipe
      var v = FACE_VEC[c.face];
      drawSprite(ctx, catFrame(c), c.x + v[0], c.y + oy + v[1]);
    } else {
      drawSprite(ctx, catFrame(c), c.x, c.y + oy);
    }
  }

  function drawSlash(ctx, c) {
    if (c.attackT <= 0 || c.hidden) return;
    var box = attackBox(c);
    var img = ITW.art.slash[c.face];
    var k = c.attackT / 0.22;
    ctx.globalAlpha = Math.min(1, k * 1.6);
    var sx = box.x + (box.w - 16) / 2;
    var sy = box.y + (box.h - 16) / 2;
    drawSprite(ctx, img, sx, sy + MAP_Y);
    ctx.globalAlpha = 1;
  }

  function drawBear(ctx, b) {
    if (b.state === 'away') return;
    var art = ITW.art.bear;
    var f = Math.floor(b.walkT * 6) % 2;
    var flash = b.flash > 0 && Math.floor(b.flash * 20) % 2 === 0;
    var set = flash ? (b.face === 'left' ? art.leftFlash : art.rightFlash)
                    : (b.face === 'left' ? art.left : art.right);
    ctx.fillStyle = 'rgba(11,13,20,0.35)';
    ctx.fillRect(Math.round(b.x + 4), Math.round(b.y + 19 + MAP_Y), 18, 2);
    drawSprite(ctx, set[f], b.x, b.y + MAP_Y);
  }

  function drawDen(ctx, S) {
    var stage = Math.min(S.stage, 4);
    var img = ITW.art.den[stage];
    drawSprite(ctx, img, DEN.x - 1, DEN.y + DEN.h - 36 + MAP_Y);
  }

  function drawPlane(ctx) {
    drawSprite(ctx, ITW.art.plane, PLANE_POS.x, PLANE_POS.y + MAP_Y);
  }

  function drawSmoke(ctx, S, ox, oy, scale) {
    scale = scale || 1;
    S.smoke.forEach(function (p) {
      var a = 0.55 * (1 - p.t / p.life);
      ctx.fillStyle = 'rgba(167,173,184,' + a.toFixed(3) + ')';
      var r = Math.round(p.r * scale);
      ctx.fillRect(Math.round(ox + p.x * scale - r), Math.round(oy + p.y * scale - r), r * 2, r * 2);
    });
  }

  function drawTargetMarker(ctx, S) {
    var t = ITW.findTarget(S);
    if (!t) return;
    if (Math.floor(S.time * 3) % 2 === 0) return;
    var x = t.tx * T, y = t.ty * T + MAP_Y, w = T, h = T;
    if (t.kind === 'den') { x = DEN.x; y = DEN.y + MAP_Y; w = DEN.w; h = DEN.h; }
    ctx.fillStyle = col(ITW.C.WHITE);
    var L = 4;
    ctx.fillRect(x - 1, y - 1, L, 1); ctx.fillRect(x - 1, y - 1, 1, L);
    ctx.fillRect(x + w - L + 1, y - 1, L, 1); ctx.fillRect(x + w, y - 1, 1, L);
    ctx.fillRect(x - 1, y + h, L, 1); ctx.fillRect(x - 1, y + h - L + 1, 1, L);
    ctx.fillRect(x + w - L + 1, y + h, L, 1); ctx.fillRect(x + w, y + h - L + 1, 1, L);
  }

  function drawHUD(ctx, S) {
    var C = ITW.C;
    // Left: name and the three paw slots.
    panel(ctx, 2, 2, 112, 14);
    ITW.drawText(ctx, NAMES[S.nameIdx], 6, 5, C.CREAM);
    for (var i = 0; i < MAX_ITEMS; i++) {
      var sx = 78 + i * 12, sy = 4;
      ctx.fillStyle = col(C.NAVY);
      ctx.fillRect(sx, sy, 10, 10);
      ctx.fillStyle = col(C.IRON);
      ctx.fillRect(sx, sy, 10, 1); ctx.fillRect(sx, sy + 9, 10, 1);
      ctx.fillRect(sx, sy, 1, 10); ctx.fillRect(sx + 9, sy, 1, 10);
      var it = S.items[i];
      if (it) drawSprite(ctx, ITW.art[it], sx + 1, sy + 1);
    }
    // Right: what the den needs next.
    var w = 150, x = W - 2 - w;
    panel(ctx, x, 2, w, 14);
    if (S.stage >= STAGES.length) {
      ITW.drawText(ctx, 'DEN: DONE!', x + 4, 5, C.LTGREEN);
      return;
    }
    var st = STAGES[S.stage];
    ITW.drawText(ctx, 'DEN:' + st.name, x + 4, 5, C.CREAM);
    var cx = x + w - 4;
    if (st.need.moss > 0) {
      var mt = S.prog.moss + '/' + st.need.moss;
      cx -= ITW.textWidth(mt);
      ITW.drawText(ctx, mt, cx, 5, S.prog.moss >= st.need.moss ? C.LTGREEN : C.WHITE);
      cx -= 10;
      drawSprite(ctx, ITW.art.moss, cx, 4);
      cx -= 4;
    }
    var stx = S.prog.stick + '/' + st.need.stick;
    cx -= ITW.textWidth(stx);
    ITW.drawText(ctx, stx, cx, 5, S.prog.stick >= st.need.stick ? C.LTGREEN : C.WHITE);
    cx -= 10;
    drawSprite(ctx, ITW.art.stick, cx, 4);
  }

  function drawToast(ctx, S) {
    if (S.toast.t <= 0 || !S.toast.text) return;
    var lines = wrapText(S.toast.text, 48);
    var w = 0;
    lines.forEach(function (l) { w = Math.max(w, ITW.textWidth(l)); });
    w += 10;
    var h = lines.length * 9 + 6;
    var x = Math.round((W - w) / 2), y = H - 6 - h;
    panel(ctx, x, y, w, h);
    lines.forEach(function (l, i) {
      ITW.drawText(ctx, l, Math.round((W - ITW.textWidth(l)) / 2), y + 4 + i * 9, ITW.C.WHITE);
    });
  }

  function drawEffects(ctx, S) {
    S.particles.forEach(function (p) {
      if (p.icon) {
        ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
        drawSprite(ctx, ITW.art[p.icon], p.x - 4, p.y - 4 + MAP_Y);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = col(p.c);
        ctx.fillRect(Math.round(p.x), Math.round(p.y + MAP_Y), p.size || 1, p.size || 1);
      }
    });
    S.floaters.forEach(function (f) {
      var shown = f.t < f.life * 0.75 || Math.floor(f.t * 16) % 2 === 0;
      if (shown) ITW.drawText(ctx, f.text, f.x, f.y + MAP_Y, f.color, 1, { outline: ITW.C.OUTLINE });
    });
  }

  function drawWorld(ctx, S) {
    ctx.fillStyle = col(ITW.C.OUTLINE);
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(mapCanvas, 0, MAP_Y);
    drawPlane(ctx);
    drawSmoke(ctx, S, 0, MAP_Y, 1);
    drawDen(ctx, S);
    if (S.mode === 'play') drawTargetMarker(ctx, S);
    // draw the lower one last so it looks in front
    var things = [
      { y: S.cat.y + 16, draw: function () { drawCat(ctx, S.cat); } },
      { y: S.bear.y + 20, draw: function () { drawBear(ctx, S.bear); } }
    ];
    things.sort(function (a, b) { return a.y - b.y; });
    things.forEach(function (t) { t.draw(); });
    drawSlash(ctx, S.cat);
    drawEffects(ctx, S);
  }

  function drawTitle(ctx, S) {
    var C = ITW.C, art = ITW.art;
    // forest backdrop
    ctx.fillStyle = col(C.OUTLINE);
    ctx.fillRect(0, 0, W, H);
    for (var ty = 0; ty < 12; ty++) {
      for (var tx = 0; tx < COLS; tx++) {
        ctx.drawImage(art.grass[(tx * 7 + ty * 13) % art.grass.length], tx * T, ty * T - 4);
        if (ty === 0 || ty === 11 || tx === 0 || tx === COLS - 1) ctx.drawImage(art.tree, tx * T, ty * T - 4);
      }
    }
    ctx.fillStyle = 'rgba(11,13,20,0.45)';
    ctx.fillRect(0, 0, W, H);

    // Title in chunky letters (3x), with outline and a drop
    var title = 'IN THE WILD';
    var tw = ITW.textWidth(title, 3);
    var rowsC = [C.CREAM, C.CREAM, C.ORANGE, C.ORANGE, C.ORANGE, C.DKORANGE, C.DKORANGE];
    ITW.drawText(ctx, title, (W - tw) / 2, 16, C.ORANGE, 3,
      { outline: C.OUTLINE, outlineSize: 2, shadow: C.DKBROWN, shadowY: 3, rowColors: rowsC });

    // Plane (2x) and the armored cat (3x)
    var bob = Math.floor(S.time * 2) % 2;
    drawSprite(ctx, art.plane, 162, 40, 2);
    drawSmoke(ctx, S, 162 - PLANE_POS.x * 2, 40 - PLANE_POS.y * 2, 2);
    drawSprite(ctx, art.cat.down[0], 66, 62 + bob, 3);

    // Name picker
    var label = 'CHOOSE YOUR NAME';
    ITW.drawText(ctx, label, (W - ITW.textWidth(label)) / 2, 126, C.LTGRAY, 1, { outline: C.OUTLINE });
    var name = NAMES[S.nameIdx];
    var nw = ITW.textWidth(name, 2);
    var nx = Math.round((W - nw) / 2);
    ITW.drawText(ctx, name, nx, 137, C.CREAM, 2, { outline: C.OUTLINE });
    var arrowOn = Math.floor(S.time * 3) % 2 === 0;
    var arrowC = arrowOn ? C.WHITE : C.LTGRAY;
    ITW.drawText(ctx, '<', nx - 20, 137, arrowC, 2, { outline: C.OUTLINE });
    ITW.drawText(ctx, '>', nx + nw + 10, 137, arrowC, 2, { outline: C.OUTLINE });

    // Start prompt
    var prompt = S.hasProgress ? 'PRESS SPACE TO CONTINUE'
      : (S.won ? 'PRESS SPACE TO PLAY AGAIN' : 'PRESS SPACE TO START');
    if (Math.floor(S.time * 2) % 2 === 0) {
      ITW.drawText(ctx, prompt, (W - ITW.textWidth(prompt)) / 2, 157, C.WHITE, 1, { outline: C.OUTLINE });
    }
    var help = 'ARROWS/WASD MOVE  SPACE GATHER/BUILD  J/Z SWIPE';
    ITW.drawText(ctx, help, (W - ITW.textWidth(help)) / 2, 170, C.LTGRAY, 1, { outline: C.OUTLINE });
  }

  function drawStory(ctx, S) {
    var C = ITW.C;
    var text = NAMES[S.nameIdx] + ' survived a plane crash in the forest.';
    var lines = wrapText(text.toUpperCase(), 46);
    var h = lines.length * 10 + 22;
    var x = 12, y = H - 10 - h, w = W - 24;
    panel(ctx, x, y, w, h);
    lines.forEach(function (l, i) {
      ITW.drawText(ctx, l, x + 8, y + 8 + i * 10, C.WHITE);
    });
    if (Math.floor(S.time * 2) % 2 === 0) {
      ITW.drawText(ctx, 'SPACE >', x + w - 8 - ITW.textWidth('SPACE >'), y + h - 11, C.ORANGE);
    }
  }

  function drawWin(ctx, S) {
    var C = ITW.C;
    ctx.fillStyle = 'rgba(11,13,20,0.55)';
    ctx.fillRect(0, 0, W, H);
    // twinkling stars
    var r = ITW.seeded(4242);
    for (var i = 0; i < 28; i++) {
      var sx = Math.floor(r() * W), sy = Math.floor(r() * H);
      var tw = Math.floor(S.time * 3 + i) % 3;
      if (tw === 0) continue;
      ctx.fillStyle = col(tw === 1 ? C.CREAM : C.WHITE);
      ctx.fillRect(sx, sy, 1, 1);
      if (tw === 2) { ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3); }
    }
    // "[NAME] survived In the Wild!" split over two big lines
    var lines = [(NAMES[S.nameIdx] + ' survived').toUpperCase(), 'IN THE WILD!'];
    var boxH = lines.length * 18 + 54;
    var y0 = Math.round((H - boxH) / 2);
    panel(ctx, 20, y0, W - 40, boxH);
    drawSprite(ctx, ITW.art.den[4], W / 2 - 4, y0 + 4);
    var hop = Math.floor(S.time * 3) % 2;
    drawSprite(ctx, ITW.art.cat.down[0], W / 2 - 44, y0 + 8 - hop, 2);
    lines.forEach(function (l, j) {
      var lw = ITW.textWidth(l, 2);
      ITW.drawText(ctx, l, (W - lw) / 2, y0 + 46 + j * 18, j === lines.length - 1 ? C.ORANGE : C.CREAM, 2,
        { outline: C.OUTLINE });
    });
    if (S.winT > 0.8 && Math.floor(S.time * 2) % 2 === 0) {
      var p = 'PRESS SPACE';
      ITW.drawText(ctx, p, (W - ITW.textWidth(p)) / 2, y0 + boxH + 6, C.WHITE, 1, { outline: C.OUTLINE });
    }
  }

  ITW.draw = function (ctx, S) {
    if (S.mode === 'title') { drawTitle(ctx, S); return; }
    drawWorld(ctx, S);
    if (S.mode === 'story') { drawStory(ctx, S); return; }
    drawHUD(ctx, S);
    if (S.mode === 'win') { drawWin(ctx, S); return; }
    drawToast(ctx, S);
  };

  // exposed for the self-check below and for curious grown-ups in the console
  ITW._internal = {
    rectSolid: rectSolid, catFeet: catFeet, bearFeet: bearFeet, bearBody: bearBody,
    catBody: catBody, DEN: DEN, ENTRIES: ENTRIES, tileAt: tileAt
  };
})();
