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
  var FIRST_BEAR_DELAY = 15;

  // Phase 2: hearts, armor, more enemies
  var MAX_HEARTS = 3;
  var HIT_INVULN = 1.5;       // seconds the cat flashes and can't be hurt after a hit
  var MAX_ENEMIES = 4;        // bears and wolves together, never more on screen
  var SPAWN_GAP = 8;          // at least this many seconds between two arrivals
  var BEAR_RETURN = [18, 26]; // a scared bear comes back after this many seconds
  var SLOT_UNLOCK_DELAY = 8;  // a new bear (or the first wolves) arrive this long after unlocking
  var WOLF_RETURN = [24, 32]; // next wolf pair, after the last pair has gone
  var WOLF_HOWL_SECS = 1.0;   // wolves howl this long before they chase
  var BEAR_SLOT_STAGE = [0, 2, 3]; // bear 1 from the start, bear 2 after the walls, bear 3 after the roof
  var WOLF_STAGE = 1;              // wolves after the base
  var REST_HEART_SECS = 3;    // resting in the den: +1 heart this often
  var REST_ARMOR_SECS = 3;    // resting in the den this long fixes the armor
  var FAINT_LIE_SECS = 2.6;   // lying down with stars
  var FAINT_FADE_SECS = 0.6;  // fade out, wake by the plane, fade in
  var WAKE_POS = { x: 84, y: 64 };   // next to the plane's nose

  // Phase 3: berries, the inventory, and trees/bushes that run out and grow back
  var BERRY_HEAL = 1;          // hearts you get back from eating one berry (E)
  var MAX_BERRIES = 3;         // the berry pouch holds this many (separate from the 3 paw slots)
  var PICKINGS = 3;            // each tree and bush can be picked this many times...
  var REGROW_SECS = 60;        // ...and grows back to full this long after its last picking

  // Enemy kinds. The wolf is the bear's opposite: 1.5x as fast, scared off by 1 swipe,
  // and it doesn't make the cat drop its stuff.
  var KINDS = {
    bear: { chase: 30, enter: 45, flee: 110, hits: 3, kb: 170, drops: true,
            feet: function (b) { return { x: b.x + 4, y: b.y + 12, w: 18, h: 8 }; },
            body: function (b) { return { x: b.x + 3, y: b.y + 4, w: 20, h: 15 }; } },
    wolf: { chase: 45, enter: 75, flee: 140, hits: 1, kb: 200, drops: false,
            feet: function (b) { return { x: b.x + 3, y: b.y + 10, w: 16, h: 6 }; },
            body: function (b) { return { x: b.x + 2, y: b.y + 2, w: 18, h: 13 }; } }
  };

  // Intro timeline (seconds)
  var INTRO = { sputter: 2.6, propStop: 4.0, crash: 5.0, climb: 6.2, done: 7.4 };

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

  // Where enemies walk in, and where they head once inside. Wolves come as a pair,
  // so each entry has two wolf spots.
  var ENTRIES = [
    { name: 'right', spawn: { x: 340, y: 72 }, inside: { x: 267, y: 72 },
      wolves: [{ spawn: { x: 330, y: 66 }, inside: { x: 268, y: 66 } },
               { spawn: { x: 352, y: 84 }, inside: { x: 282, y: 84 } }] },
    { name: 'bottom', spawn: { x: 147, y: 200 }, inside: { x: 147, y: 120 },
      wolves: [{ spawn: { x: 150, y: 196 }, inside: { x: 150, y: 112 } },
               { spawn: { x: 150, y: 216 }, inside: { x: 150, y: 130 } }] }
  ];

  ITW.CONST = {
    T: T, COLS: COLS, ROWS: ROWS, MAP_Y: MAP_Y, W: W, H: H,
    NAMES: NAMES, STAGES: STAGES, MAP: MAP, MAX_ITEMS: MAX_ITEMS,
    BERRY_HEAL: BERRY_HEAL, MAX_BERRIES: MAX_BERRIES, PICKINGS: PICKINGS, REGROW_SECS: REGROW_SECS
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
  var bearFeet = KINDS.bear.feet;
  var bearBody = KINDS.bear.body;
  function enemyFeet(e) { return KINDS[e.kind].feet(e); }
  function enemyBody(e) { return KINDS[e.kind].body(e); }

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
    S.berries = 0;
    S.res = {};      // picked trees/bushes: "tx,ty" -> { left: pickings left, regrow: seconds }
    S.stage = 0;
    S.prog = { stick: 0, moss: 0 };
    S.hearts = MAX_HEARTS;
    S.armorCracked = false;
    S.heartFlash = 0;
    S.faint = null;
    S.inDen = null;
    S.intro = null;
    S.shake = 0;
    initEnemies(S, FIRST_BEAR_DELAY);
    S.stats = {
      touches: { bear: 0, wolf: 0 }, armorBlocks: 0, faints: 0, maxEnemies: 0, blockedSpawns: 0,
      spawns: { bear: 0, wolfPairs: 0 }, berriesEaten: 0, regrown: 0
    };
    S.particles = [];
    S.floaters = [];
    S.toast = { text: '', t: 0 };
    S.gatherCd = 0;
    S.denEnter = null;
    S.winT = 0;
  }

  // Enemies on screen, and the timers that decide when the next ones arrive.
  // bearT[i] is null while bear slot i is still locked.
  function initEnemies(S, firstDelay) {
    S.enemies = [];
    S.spawn = {
      gap: 0, bearT: [firstDelay, null, null], wolfT: null,
      blocked: 0, seenBear: !!(S.spawn && S.spawn.seenBear), seenWolf: !!(S.spawn && S.spawn.seenWolf)
    };
    unlockSlots(S, firstDelay);
  }

  // Open up more bears and the wolves as the den grows.
  function unlockSlots(S, delay) {
    var sp = S.spawn;
    for (var i = 0; i < BEAR_SLOT_STAGE.length; i++) {
      if (sp.bearT[i] === null && S.stage >= BEAR_SLOT_STAGE[i]) sp.bearT[i] = delay + i * 4;
    }
    if (sp.wolfT === null && S.stage >= WOLF_STAGE) sp.wolfT = delay;
  }

  ITW.newState = function () {
    var S = { mode: 'title', nameIdx: 0, time: 0, smoke: [], smokeT: 0, hasProgress: false, won: false };
    freshProgress(S);
    return S;
  };

  ITW.catName = function (S) { return NAMES[S.nameIdx]; };

  // ---------------------------------------------------------------------------
  // Saving: everything goes into localStorage under one key.
  // Phase 3 uses "inthewild.save.v3" (adds berries and the picked trees and bushes).
  // An older save ("inthewild.save.v2" from Phase 2, or "inthewild.save.v1" from
  // Phase 1) is moved over the first time the game loads.
  // ---------------------------------------------------------------------------
  var SAVE_KEY = 'inthewild.save.v3';
  var V2_SAVE_KEY = 'inthewild.save.v2';
  var OLD_SAVE_KEY = 'inthewild.save.v1';
  ITW.SAVE_KEY = SAVE_KEY;
  ITW.V2_SAVE_KEY = V2_SAVE_KEY;
  ITW.OLD_SAVE_KEY = OLD_SAVE_KEY;

  function saveRes(S) {
    var out = {};
    Object.keys(S.res).forEach(function (k) {
      var r = S.res[k];
      out[k] = [r.left, Math.round(r.regrow * 10) / 10];
    });
    return out;
  }

  ITW.save = function (S) {
    var c = S.cat, fainted = !!S.faint;
    var data = {
      version: 3,
      name: NAMES[S.nameIdx],
      started: S.hasProgress,
      won: S.won,
      stage: S.stage,
      prog: { stick: S.prog.stick, moss: S.prog.moss },
      // a cat that is fainting is saved the way it will wake up: by the plane, full hearts, empty paws
      items: fainted ? [] : S.items.slice(),
      cat: fainted ? { x: WAKE_POS.x, y: WAKE_POS.y, face: 'right' }
                   : { x: Math.round(c.x), y: Math.round(c.y), face: c.face },
      hearts: fainted ? MAX_HEARTS : S.hearts,
      armor: S.armorCracked ? 'cracked' : 'ok',
      berries: S.berries,     // fainting keeps the berries
      res: saveRes(S)
    };
    try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* storage off */ }
  };

  function readKey(key) {
    var raw = null;
    try { raw = window.localStorage.getItem(key); } catch (e) { return null; }
    if (!raw) return null;
    var d;
    try { d = JSON.parse(raw); } catch (e) { return null; }
    return d && typeof d === 'object' ? d : null;
  }

  // from: 1, 2 or 3 (which version of save this is)
  function applySave(S, d, from) {
    var fromV1 = from === 1;
    var idx = NAMES.indexOf(d.name);
    S.nameIdx = idx >= 0 ? idx : 0;
    S.won = !!d.won;
    // Phase 1 ended the game at the win screen. Phase 2 lets you keep playing after it.
    S.hasProgress = fromV1 ? (!!d.started && !S.won) : !!d.started;
    if (!S.hasProgress) return;
    S.stage = Math.max(0, Math.min(STAGES.length, d.stage | 0));
    if (fromV1) S.stage = Math.min(STAGES.length - 1, S.stage);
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
    if (fromV1) {
      S.hearts = MAX_HEARTS;
      S.armorCracked = false;
    } else {
      var h = d.hearts | 0;
      S.hearts = h >= 1 && h <= MAX_HEARTS ? h : MAX_HEARTS;
      S.armorCracked = d.armor === 'cracked';
    }
    // Phase 3: berries and picked trees/bushes. Older saves start with an empty pouch
    // and every tree and bush full.
    S.berries = 0;
    S.res = {};
    if (from >= 3) {
      S.berries = Math.max(0, Math.min(MAX_BERRIES, d.berries | 0));
      var res = d.res && typeof d.res === 'object' ? d.res : {};
      Object.keys(res).forEach(function (k) {
        var m = /^(\d+),(\d+)$/.exec(k), v = res[k];
        if (!m || !Array.isArray(v) || !sourceKind(tileAt(+m[1], +m[2]))) return;
        var left = Math.max(0, Math.min(PICKINGS, v[0] | 0));
        var regrow = Math.max(0, Math.min(REGROW_SECS, +v[1] || 0));
        if (left < PICKINGS) S.res[k] = { left: left, regrow: regrow };
      });
    }
  }

  ITW.load = function (S) {
    var d = readKey(SAVE_KEY);
    if (d) { applySave(S, d, 3); return true; }
    // Move an older save over. Phase 2: same progress, empty berry pouch, every tree and
    // bush full. Phase 1: the same, plus full hearts and armor in one piece.
    var from = 2;
    var old = readKey(V2_SAVE_KEY);
    if (!old) { from = 1; old = readKey(OLD_SAVE_KEY); }
    if (!old) return false;
    applySave(S, old, from);
    ITW.save(S);
    S.migratedFrom = from;
    if (from === 1) S.migratedFromV1 = true;
    try {
      if (window.localStorage.getItem(SAVE_KEY)) {
        window.localStorage.removeItem(V2_SAVE_KEY);
        window.localStorage.removeItem(OLD_SAVE_KEY);
      }
    } catch (e) { /* storage off */ }
    return true;
  };

  ITW.clearSave = function () {
    try {
      window.localStorage.removeItem(SAVE_KEY);
      window.localStorage.removeItem(V2_SAVE_KEY);
      window.localStorage.removeItem(OLD_SAVE_KEY);
    } catch (e) { /* storage off */ }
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
      // Continuing a saved game: no intro, straight into the forest.
      S.mode = 'play';
      initEnemies(S, FIRST_BEAR_DELAY);
      toast(S, 'WELCOME BACK, ' + NAMES[S.nameIdx].toUpperCase() + '!');
    } else {
      freshProgress(S);
      S.hasProgress = true;
      S.won = false;
      startIntro(S);
    }
    ITW.save(S);
  };

  ITW.closeStory = function (S) {
    S.mode = 'play';
    toast(S, 'GATHER STICKS AND MOSS TO BUILD A DEN!', 3.5);
  };

  // ---------------------------------------------------------------------------
  // Crash intro: the plane flies over, sputters, and lands in the clearing with a
  // big puff of smoke. Then the cat climbs out. Space skips it.
  // ---------------------------------------------------------------------------
  var COCKPIT = { x: PLANE_POS.x + 40, y: PLANE_POS.y + 10 };

  function startIntro(S) {
    S.mode = 'intro';
    S.intro = { t: 0, puffT: 0, crashed: false, saidPutt: 0 };
    S.smoke = [];
    S.cat.hidden = true;
    S.cat.face = 'down';
  }

  function lerp(a, b, k) { return a + (b - a) * k; }
  function ease(k) { return k * k * (3 - 2 * k); }

  // Where the flying plane is at time t: top-left corner, height above the ground,
  // and a little wobble once the engine sputters.
  ITW.introPlane = function (t) {
    var x, y, alt;
    if (t < INTRO.sputter + 0.4) {
      var k = t / (INTRO.sputter + 0.4);
      x = lerp(330, 150, k); y = lerp(6, 12, k); alt = lerp(60, 56, k);
    } else if (t < 4.3) {
      var k2 = ease((t - (INTRO.sputter + 0.4)) / (4.3 - INTRO.sputter - 0.4));
      x = lerp(150, 72, k2); y = lerp(12, 30, k2); alt = lerp(56, 26, k2);
    } else {
      var k3 = Math.min(1, (t - 4.3) / (INTRO.crash - 4.3));
      x = lerp(72, PLANE_POS.x, k3); y = lerp(30, PLANE_POS.y, k3); alt = lerp(26, 0, k3);
    }
    var wob = 0;
    if (t > INTRO.sputter && t < INTRO.crash) wob = Math.round(Math.sin(t * 22) * 1.5);
    return { x: x, y: y + wob, alt: alt };
  };

  function updateIntro(S, dt, input) {
    var I = S.intro;
    if (input.pressed.space) { finishIntro(S); return; }
    I.t += dt;
    var p = ITW.introPlane(I.t);
    // sputtering engine: little dark puffs from the nose, and a "PUTT PUTT"
    if (I.t > INTRO.sputter && I.t < INTRO.crash) {
      I.puffT -= dt;
      if (I.puffT <= 0) {
        I.puffT = 0.11;
        S.particles.push({
          x: p.x + 6, y: p.y + 20, vx: 30 + Math.random() * 20, vy: -6 + Math.random() * 12,
          t: 0, life: 0.7, c: Math.random() < 0.5 ? ITW.C.IRON : ITW.C.LTGRAY, g: 0, size: 2 + (Math.random() < 0.5 ? 1 : 0)
        });
      }
      if (I.saidPutt === 0 && I.t > INTRO.sputter + 0.1) { I.saidPutt = 1; floater(S, 'PUTT...', p.x + 10, Math.max(p.y - 8, 22), ITW.C.WHITE); }
      if (I.saidPutt === 1 && I.t > INTRO.sputter + 0.9) { I.saidPutt = 2; floater(S, 'PUTT... PUTT!', p.x + 4, Math.max(p.y - 8, 22), ITW.C.WHITE); }
    }
    // touchdown: a big friendly puff of smoke hides the bump
    if (!I.crashed && I.t >= INTRO.crash) {
      I.crashed = true;
      S.shake = 0.4;
      var cx = PLANE_POS.x + 33, cy = PLANE_POS.y + 22;
      for (var i = 0; i < 26; i++) {
        var a = Math.random() * Math.PI * 2, v = 15 + Math.random() * 35;
        S.particles.push({
          x: cx + Math.cos(a) * 10, y: cy + Math.sin(a) * 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 6,
          t: 0, life: 1.0 + Math.random() * 0.5, c: i % 3 ? ITW.C.LTGRAY : ITW.C.WHITE, g: 0, size: 3 + Math.floor(Math.random() * 3), puff: true
        });
      }
      floater(S, 'POOF!', cx - 14, cy - 26, ITW.C.CREAM);
    }
    // the cat climbs out of the cockpit and hops down
    var c = S.cat;
    if (I.t >= INTRO.climb) {
      c.hidden = false;
      var k = Math.min(1, (I.t - INTRO.climb) / (INTRO.done - INTRO.climb - 0.2));
      c.x = lerp(COCKPIT.x, CAT_START.x, k);
      c.y = lerp(COCKPIT.y, CAT_START.y, k) - Math.sin(k * Math.PI) * 14;
      c.face = k < 1 ? 'right' : 'down';
      c.moving = k < 1;
      c.walkT += dt;
    }
    if (I.t >= INTRO.done) finishIntro(S);
  }

  function finishIntro(S) {
    var c = S.cat;
    c.hidden = false;
    c.x = CAT_START.x; c.y = CAT_START.y; c.face = 'down'; c.moving = false;
    S.particles = [];
    S.floaters = [];
    S.shake = 0;
    S.intro = null;
    S.mode = 'story';
  }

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

  // ---------------------------------------------------------------------------
  // Phase 3: trees and bushes run out. Each one can be picked PICKINGS times, then it
  // is bare. REGROW_SECS after its last picking it is full again, so the den can
  // always be finished. Only picked ones are kept in S.res; the rest are full.
  // ---------------------------------------------------------------------------
  function sourceKind(ch) { return ch === 'T' ? 'tree' : ch === 'B' ? 'bush' : null; }
  function resKey(tx, ty) { return tx + ',' + ty; }

  function pickingsLeft(S, tx, ty) {
    var r = S.res[resKey(tx, ty)];
    return r ? r.left : PICKINGS;
  }
  ITW.pickingsLeft = pickingsLeft;

  function takePicking(S, tx, ty) {
    var k = resKey(tx, ty);
    var r = S.res[k] || (S.res[k] = { left: PICKINGS, regrow: REGROW_SECS });
    r.left = Math.max(0, r.left - 1);
    r.regrow = REGROW_SECS;
    return r.left;
  }

  function updateResources(S, dt) {
    var keys = Object.keys(S.res);
    for (var i = 0; i < keys.length; i++) {
      var r = S.res[keys[i]];
      r.regrow -= dt;
      if (r.regrow > 0) continue;
      delete S.res[keys[i]];
      S.stats.regrown++;
      var p = keys[i].split(',');
      var x = +p[0] * T + 8, y = +p[1] * T + 6;
      burst(S, x, y, [ITW.C.LTGREEN, ITW.C.GREEN, ITW.C.WHITE], 8, 35);
    }
  }

  function isBare(S, tx, ty) {
    return interactKind(tileAt(tx, ty)) !== 'den' && pickingsLeft(S, tx, ty) <= 0;
  }

  // Which tile would Space use right now? Prefer the one the cat faces, but skip a
  // bare tree or bush if a full one is also in reach.
  ITW.findTarget = function (S) {
    var c = S.cat;
    var cc = catCenter(c);
    var v = FACE_VEC[c.face];
    var px = cc.x + v[0] * 12, py = cc.y + v[1] * 10;
    var ftx = Math.floor(px / T), fty = Math.floor(py / T);
    var kind = interactKind(tileAt(ftx, fty));
    var faced = kind ? { tx: ftx, ty: fty, kind: kind } : null;
    if (faced && !isBare(S, ftx, fty)) return faced;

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
        if (isBare(S, tx, ty)) d += 1e6; // a bare one only if nothing else is in reach
        if (d < bestD) { bestD = d; best = { tx: tx, ty: ty, kind: k }; }
      }
    }
    if (faced && (!best || isBare(S, best.tx, best.ty))) return faced;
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
      var isBush = target.kind === 'moss';
      var what = isBush ? 'BUSH' : 'TREE';
      if (pickingsLeft(S, target.tx, target.ty) <= 0) {
        toast(S, 'THIS ' + what + ' IS BARE. IT WILL GROW BACK SOON!', 2.2);
        return;
      }
      var pawRoom = S.items.length < MAX_ITEMS;
      var berryRoom = isBush && S.berries < MAX_BERRIES;
      if (!pawRoom && !berryRoom) {
        toast(S, isBush ? 'PAWS AND BERRY POUCH FULL!' : 'PAWS FULL! TAKE IT TO THE DEN.', 1.8);
        return;
      }
      var left = takePicking(S, target.tx, target.ty);
      if (!isBush) {
        S.items.push('stick');
        floater(S, '+1 STICK', fx - 24, fy - 6, ITW.C.CREAM);
        burst(S, fx, fy + 6, [ITW.C.BROWN, ITW.C.TAN, ITW.C.GREEN], 6, 40);
      } else {
        // A bush gives moss and a berry, if there is room for them.
        if (pawRoom) {
          S.items.push('moss');
          floater(S, '+1 MOSS', fx - 21, fy - 6, ITW.C.LTGREEN);
        }
        if (berryRoom) {
          S.berries++;
          floater(S, '+1 BERRY', fx - 24, fy - (pawRoom ? 14 : 6), ITW.C.RED);
        }
        burst(S, fx, fy + 6, berryRoom ? [ITW.C.LTGREEN, ITW.C.RED, ITW.C.GREEN] : [ITW.C.LTGREEN, ITW.C.GREEN], 6, 40);
      }
      if (left <= 0) toast(S, 'THAT ' + what + ' IS BARE NOW. TRY ANOTHER ONE!', 2.2);
      ITW.save(S);
      return;
    }
    // The finished den: walk in and rest
    if (S.stage >= STAGES.length) { startDenEnter(S, false); return; }
    // Building the den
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
        S.armorCracked = false; // finishing the den fixes the armor
        startDenEnter(S, true);
      } else {
        toast(S, 'YOU BUILT THE ' + st.name + '! NEXT: ' + STAGES[S.stage].name, 2.6);
        unlockSlots(S, SLOT_UNLOCK_DELAY);
      }
    } else {
      floater(S, 'ADDED!', denCx - 18, DEN.y - 8, ITW.C.CREAM);
      burst(S, denCx, denCy, [ITW.C.TAN, ITW.C.BROWN], 6, 40);
      toast(S, 'THE ' + st.name + ' STILL NEEDS ' + needText(S.stage, S.prog), 2.4);
    }
    ITW.save(S);
  }

  // ---------------------------------------------------------------------------
  // E: eat a berry to get a heart back
  // ---------------------------------------------------------------------------
  function eatBerry(S) {
    var c = S.cat;
    if (S.berries <= 0) {
      toast(S, 'NO BERRIES. PICK SOME FROM A BUSH!', 2);
      return false;
    }
    if (S.hearts >= MAX_HEARTS) {
      toast(S, 'YOUR HEARTS ARE FULL. SAVE THE BERRY FOR LATER!', 2);
      return false;
    }
    S.berries--;
    S.hearts = Math.min(MAX_HEARTS, S.hearts + BERRY_HEAL);
    S.stats.berriesEaten++;
    var x = S.inDen ? DEN.x + 16 : c.x + 8, y = S.inDen ? DEN.y : c.y;
    floater(S, 'YUM! +' + BERRY_HEAL + ' HEART', x - 36, y - 10, ITW.C.RED);
    if (!S.inDen) burst(S, x, y + 6, [ITW.C.RED, ITW.C.CREAM], 6, 30);
    ITW.save(S);
    return true;
  }
  ITW.eatBerry = eatBerry;

  function startDenEnter(S, win) {
    S.mode = 'denEnter';
    S.denEnter = { t: 0, fromX: S.cat.x, fromY: S.cat.y, win: !!win };
    S.cat.attackT = 0;
    S.cat.kbx = S.cat.kby = 0;
    scareAll(S);
  }

  // Everyone on screen runs off (the cat went into the den, or fainted).
  function scareAll(S) {
    S.enemies.forEach(function (e) { if (e.state !== 'flee') e.state = 'flee'; });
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

  function canBeHit(e) {
    return (e.state === 'chase' || e.state === 'enter' || e.state === 'howl') && e.invuln <= 0;
  }

  function hitEnemy(S, e) {
    var c = S.cat, K = KINDS[e.kind];
    var v = FACE_VEC[c.face];
    e.hits++;
    e.flash = 0.35;
    e.invuln = 0.3;
    e.pause = 0.45;
    e.kbx = v[0] * K.kb;
    e.kby = v[1] * K.kb;
    var bb = enemyBody(e);
    burst(S, bb.x + bb.w / 2, bb.y + bb.h / 2, [ITW.C.WHITE, ITW.C.CREAM], 8, 60);
    var name = e.kind === 'bear' ? 'BEAR' : 'WOLF';
    if (e.hits >= K.hits) {
      e.state = 'flee';
      toast(S, 'THE ' + name + ' RAN AWAY!', 2.4);
      floater(S, 'SHOO!', bb.x, bb.y - 8, ITW.C.WHITE);
    } else {
      floater(S, 'SWIPE! ' + e.hits + '/' + K.hits, bb.x - 6, bb.y - 8, ITW.C.WHITE);
    }
  }

  // ---------------------------------------------------------------------------
  // An enemy touches the cat. The armor takes the first hit; after that it costs a
  // heart. Bears also make the cat drop its stuff; wolves don't.
  // ---------------------------------------------------------------------------
  function dropItems(S) {
    var cc = catCenter(S.cat);
    S.items.forEach(function (it, i) {
      S.particles.push({
        x: cc.x, y: cc.y - 4, vx: (i - 1) * 30 + (Math.random() - 0.5) * 20, vy: -70,
        t: 0, life: 0.9, icon: it, g: 220
      });
    });
    S.items = [];
  }

  function touchCat(S, e) {
    var c = S.cat, K = KINDS[e.kind];
    var cc = catCenter(c);
    var ef = enemyFeet(e);
    var dx = cc.x - (ef.x + ef.w / 2), dy = cc.y - (ef.y + ef.h / 2);
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    c.kbx = dx / len * 180;
    c.kby = dy / len * 180;
    c.invuln = HIT_INVULN;
    e.pause = 1.0;
    var name = e.kind === 'bear' ? 'BEAR' : 'WOLF';
    S.stats.touches[e.kind]++;

    if (!S.armorCracked) {
      // The iron armor takes the whole hit: no heart lost, nothing dropped.
      S.armorCracked = true;
      S.stats.armorBlocks++;
      floater(S, 'CLANK!', cc.x - 14, c.y - 10, ITW.C.LTGRAY);
      burst(S, cc.x, cc.y - 2, [ITW.C.LTGRAY, ITW.C.WHITE, ITW.C.IRON], 10, 60);
      toast(S, 'YOUR ARMOR BLOCKED THE ' + name + '! NOW IT IS CRACKED.', 2.6);
      ITW.save(S);
      return;
    }

    S.hearts = Math.max(0, S.hearts - 1);
    S.heartFlash = 1.0;
    var dropped = K.drops && S.items.length > 0;
    if (K.drops) dropItems(S);
    if (S.hearts <= 0) { startFaint(S); return; }
    if (dropped) toast(S, 'OOF! -1 HEART. THE BEAR MADE YOU DROP YOUR STUFF.', 2.4);
    else toast(S, 'OOF! -1 HEART. WATCH OUT FOR THE ' + name + '!', 2.2);
    ITW.save(S);
  }

  // ---------------------------------------------------------------------------
  // Fainting: at 0 hearts the cat lies down with stars spinning, then wakes up by
  // the plane with full hearts. The den stays built; carried stuff is lost.
  // ---------------------------------------------------------------------------
  function startFaint(S) {
    var c = S.cat;
    dropItems(S);
    S.faint = { t: 0, woke: false };
    c.attackT = 0;
    c.kbx *= 0.5; c.kby *= 0.5;
    c.invuln = 0;
    c.moving = false;
    S.stats.faints++;
    scareAll(S);
    toast(S, NAMES[S.nameIdx].toUpperCase() + ' FAINTED!', 2.4);
    ITW.save(S); // saved as it will wake up
  }

  function updateFaint(S, dt) {
    var F = S.faint, c = S.cat;
    F.t += dt;
    // slide to a stop from the last bump
    var kbSpeed = Math.sqrt(c.kbx * c.kbx + c.kby * c.kby);
    if (kbSpeed > 4) {
      moveAxis(c, catFeet, 'x', c.kbx * dt);
      moveAxis(c, catFeet, 'y', c.kby * dt);
      var decay = Math.max(0, 1 - 7 * dt);
      c.kbx *= decay; c.kby *= decay;
    } else { c.kbx = c.kby = 0; }
    if (!F.woke && F.t >= FAINT_LIE_SECS + FAINT_FADE_SECS / 2) {
      F.woke = true;
      c.x = WAKE_POS.x; c.y = WAKE_POS.y; c.face = 'right';
      c.kbx = c.kby = 0;
      S.hearts = MAX_HEARTS;
      S.items = [];
    }
    if (F.t >= FAINT_LIE_SECS + FAINT_FADE_SECS) {
      S.faint = null;
      c.invuln = HIT_INVULN;
      S.spawn.gap = Math.max(S.spawn.gap, 6);
      toast(S, NAMES[S.nameIdx].toUpperCase() + ' WOKE UP BY THE PLANE. ALL HEARTS BACK!', 3);
      ITW.save(S);
    }
  }

  // ---------------------------------------------------------------------------
  // Resting in the finished den: +1 heart every few seconds, and the armor gets
  // fixed after a short rest. Any direction key (or Space) walks back out.
  // ---------------------------------------------------------------------------
  function enterDenRest(S) {
    S.mode = 'play';
    S.inDen = { t: 0, heartT: 0, zzzT: 0 };
    S.cat.hidden = true;
    S.cat.moving = false;
    S.denEnter = null;
  }

  function updateDenRest(S, dt, input) {
    var R = S.inDen, c = S.cat;
    R.t += dt;
    if (input.pressed.eat) eatBerry(S);
    var denCx = DEN.x + 16;
    if (S.hearts < MAX_HEARTS) {
      R.heartT += dt;
      if (R.heartT >= REST_HEART_SECS) {
        R.heartT = 0;
        S.hearts++;
        floater(S, '+1 HEART', denCx - 24, DEN.y - 10, ITW.C.RED);
        ITW.save(S);
      }
    } else {
      R.heartT = 0;
    }
    if (S.armorCracked && R.t >= REST_ARMOR_SECS) {
      S.armorCracked = false;
      floater(S, 'ARMOR FIXED!', denCx - 36, DEN.y - 24, ITW.C.LTGRAY);
      ITW.save(S);
    }
    R.zzzT -= dt;
    if (R.zzzT <= 0) {
      R.zzzT = 1.2;
      S.floaters.push({ text: 'Z', x: denCx + 6, y: DEN.y - 4, t: 0, life: 1.1, color: ITW.C.WHITE });
    }
    var p = input.pressed;
    if (p.left || p.right || p.up || p.down || p.space) {
      S.inDen = null;
      c.hidden = false;
      c.x = DEN.x + 8; c.y = DEN.y + DEN.h - 4; c.face = 'down';
      c.invuln = 0.8;
      S.gatherCd = 0.3;
      S.spawn.gap = Math.max(S.spawn.gap, 3);
    }
  }

  // ---------------------------------------------------------------------------
  // Update: one fixed step of the game
  // ---------------------------------------------------------------------------
  ITW.update = function (S, dt, input) {
    S.time += dt;
    S.shake = Math.max(0, (S.shake || 0) - dt);
    updateSmoke(S, dt);

    if (S.mode === 'title') {
      if (input.pressed.left) ITW.changeName(S, -1);
      if (input.pressed.right) ITW.changeName(S, 1);
      if (input.pressed.space) ITW.startFromTitle(S);
      return;
    }
    if (S.mode === 'intro') {
      updateIntro(S, dt, input);
      updateEffects(S, dt);
      return;
    }
    if (S.mode === 'story') {
      if (input.pressed.space) ITW.closeStory(S);
      return;
    }
    if (S.mode === 'win') {
      S.winT += dt;
      updateEffects(S, dt);
      if (S.winT > 0.8 && input.pressed.space) keepPlaying(S);
      else if (S.winT > 0.8 && input.pressed.attack) {
        // J / Z on the win screen: start over from the title
        S.hasProgress = false;
        ITW.save(S);
        ITW.backToTitle(S);
      }
      return;
    }

    if (S.mode === 'play') {
      if (S.faint) updateFaint(S, dt);
      else if (S.inDen) updateDenRest(S, dt, input);
      else updateCat(S, dt, input);
      updateSpawner(S, dt);
    }
    if (S.mode === 'denEnter') updateDenEnter(S, dt);
    if (S.mode === 'play' || S.mode === 'denEnter') {
      updateResources(S, dt);
      // Keep the save fresh (where the cat is, regrow timers).
      S.saveT = (S.saveT || 0) + dt;
      if (S.saveT > 2) { S.saveT = 0; ITW.save(S); }
    }
    updateEnemies(S, dt);
    S.heartFlash = Math.max(0, S.heartFlash - dt);
    updateEffects(S, dt);
    S.stats.maxEnemies = Math.max(S.stats.maxEnemies, S.enemies.length);
  };

  // After the win screen the forest keeps going: the cat starts out resting in the den.
  function keepPlaying(S) {
    S.hasProgress = true;
    enterDenRest(S);
    initEnemies(S, 10);
    toast(S, 'KEEP EXPLORING! ARROW KEYS WALK OUT. REST IN THE DEN TO HEAL.', 4);
    ITW.save(S);
  }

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
    if (input.pressed.eat) eatBerry(S);
    if (input.pressed.space) interact(S);
    if (S.mode !== 'play' || S.inDen) return; // just walked into the den

    // Does the swipe connect? One swipe can hit everyone in front of the cat.
    if (c.attackT > 0.07 && !c.hitDone) {
      var box = attackBox(c);
      S.enemies.forEach(function (e) {
        if (canBeHit(e) && overlap(box, enemyBody(e))) {
          c.hitDone = true;
          hitEnemy(S, e);
        }
      });
    }

    // Does an enemy touch the cat?
    if (c.invuln <= 0 && !c.hidden) {
      for (var i = 0; i < S.enemies.length; i++) {
        var e = S.enemies[i];
        if (e.state === 'chase' && e.pause <= 0 && overlap(catBody(c), enemyBody(e))) {
          touchCat(S, e);
          break;
        }
      }
    }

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
      if (!d.win) { enterDenRest(S); return; }
    }
    if (d.win && d.t > 2.6) {
      S.mode = 'win';
      S.winT = 0;
      S.won = true;
      // Saved as "keep playing": a reload continues in the forest with the den done.
      S.hasProgress = true;
      ITW.save(S);
    }
  }

  // ---------------------------------------------------------------------------
  // Spawning: bears and wolves arrive one group at a time, at least SPAWN_GAP
  // seconds apart, and never more than MAX_ENEMIES on screen. A spawn that
  // would go over the limit waits.
  // ---------------------------------------------------------------------------
  function rand(range) { return range[0] + Math.random() * (range[1] - range[0]); }

  function slotActive(S, slot) {
    return S.enemies.some(function (e) { return e.kind === 'bear' && e.slot === slot; });
  }
  function wolvesActive(S) {
    return S.enemies.some(function (e) { return e.kind === 'wolf'; });
  }

  // Pick an entry, usually the one farther from the cat so there is time to react.
  function pickEntry(S) {
    var cc = catCenter(S.cat);
    var d = ENTRIES.map(function (en) {
      var dx = en.inside.x - cc.x, dy = en.inside.y - cc.y;
      return dx * dx + dy * dy;
    });
    var far = d[0] >= d[1] ? 0 : 1;
    return ENTRIES[Math.random() < 0.75 ? far : 1 - far];
  }

  function makeEnemy(kind, spot, entry) {
    var e = {
      kind: kind, state: 'enter', x: spot.spawn.x, y: spot.spawn.y, inside: spot.inside,
      face: 'left', hits: 0, flash: 0, invuln: 0, pause: 0, kbx: 0, kby: 0,
      walkT: Math.random(), howlT: 0, stuckT: 0, lastX: 0, lastY: 0, wanderT: 0, wdx: 0, wdy: 0,
      entry: entry, slot: -1
    };
    e.face = spot.inside.x < spot.spawn.x ? 'left' : 'right';
    return e;
  }

  function spawnBear(S, slot) {
    var entry = pickEntry(S);
    var e = makeEnemy('bear', entry, entry);
    e.slot = slot;
    S.enemies.push(e);
    S.spawn.bearT[slot] = 0;
    S.stats.spawns.bear++;
    if (!S.spawn.seenBear) { S.spawn.seenBear = true; toast(S, 'A BEAR IS COMING! J OR Z TO SWIPE.', 2.6); }
    else toast(S, 'ANOTHER BEAR! 3 SWIPES SCARE IT AWAY.', 2.4);
  }

  function spawnWolves(S) {
    var entry = pickEntry(S);
    entry.wolves.forEach(function (spot) { S.enemies.push(makeEnemy('wolf', spot, entry)); });
    S.spawn.wolfT = 0;
    S.stats.spawns.wolfPairs++;
    if (!S.spawn.seenWolf) { S.spawn.seenWolf = true; toast(S, 'WOLVES! THEY ARE FAST. 1 SWIPE SCARES A WOLF.', 3); }
    else toast(S, 'WOLVES ARE HOWLING!', 2.2);
  }

  function updateSpawner(S, dt) {
    var sp = S.spawn;
    if (S.faint || S.inDen || S.cat.hidden) return; // nobody comes while the cat is safe
    sp.gap = Math.max(0, sp.gap - dt);
    var i;
    for (i = 0; i < sp.bearT.length; i++) {
      if (sp.bearT[i] !== null && !slotActive(S, i)) sp.bearT[i] -= dt;
    }
    if (sp.wolfT !== null && !wolvesActive(S)) sp.wolfT -= dt;
    if (sp.gap > 0) return;

    // Who is ready to come in? Whoever has waited longest goes first.
    var ready = [];
    for (i = 0; i < sp.bearT.length; i++) {
      if (sp.bearT[i] !== null && !slotActive(S, i) && sp.bearT[i] <= 0) ready.push({ kind: 'bear', slot: i, t: sp.bearT[i], n: 1 });
    }
    if (sp.wolfT !== null && !wolvesActive(S) && sp.wolfT <= 0) ready.push({ kind: 'wolf', t: sp.wolfT, n: 2 });
    if (!ready.length) return;
    ready.sort(function (a, b) { return a.t - b.t; });
    var room = MAX_ENEMIES - S.enemies.length;
    for (i = 0; i < ready.length; i++) {
      var r = ready[i];
      if (r.n > room) { sp.blocked++; S.stats.blockedSpawns++; continue; } // would go over 4: wait
      if (r.kind === 'bear') spawnBear(S, r.slot); else spawnWolves(S);
      sp.gap = SPAWN_GAP;
      return;
    }
  }

  // ---------------------------------------------------------------------------
  // Enemies: walk in (wolves howl first), chase, get swiped, run off.
  // ---------------------------------------------------------------------------
  function updateEnemies(S, dt) {
    var c = S.cat;
    var safe = c.hidden || !!S.faint;
    S.enemies.forEach(function (e) { updateEnemy(S, e, dt, safe); });
    // Gone off screen: remove, and start the timer for the next visit.
    S.enemies = S.enemies.filter(function (e) {
      if (!e.gone) return true;
      if (e.kind === 'bear') S.spawn.bearT[e.slot] = rand(BEAR_RETURN);
      return false;
    });
    if (!wolvesActive(S) && S.spawn.wolfT !== null && S.spawn.wolfT <= 0 && S.spawn.wolvesWereOut) {
      S.spawn.wolfT = rand(WOLF_RETURN);
    }
    S.spawn.wolvesWereOut = wolvesActive(S);
    separateEnemies(S);
  }

  function updateEnemy(S, e, dt, safe) {
    var c = S.cat, K = KINDS[e.kind];
    e.flash = Math.max(0, e.flash - dt);
    e.invuln = Math.max(0, e.invuln - dt);
    e.pause = Math.max(0, e.pause - dt);
    if (safe && e.state !== 'flee') e.state = 'flee';

    if (e.state === 'enter') {
      applyKnockback(e, dt, false);
      if (stepToward(e, e.inside, K.enter * dt)) {
        if (e.kind === 'wolf') {
          e.state = 'howl';
          e.howlT = WOLF_HOWL_SECS;
          e.face = c.x < e.x ? 'left' : 'right';
        } else {
          e.state = 'chase';
        }
        e.lastX = e.x; e.lastY = e.y; e.stuckT = 0;
      }
      e.walkT += dt;
      return;
    }

    if (e.state === 'howl') {
      // The "!" warning: stand still for a moment, then chase.
      applyKnockback(e, dt, true);
      e.howlT -= dt;
      if (e.howlT <= 0) e.state = 'chase';
      return;
    }

    if (e.state === 'flee') {
      var exit = nearestExit(e);
      if (stepToward(e, exit, K.flee * dt)) e.gone = true;
      else e.walkT += dt * 2;
      return;
    }

    // chase
    applyKnockback(e, dt, true);
    if (e.pause > 0) return;
    var ef = enemyFeet(e);
    var cf = catFeet(c);
    var dx = (cf.x + cf.w / 2) - (ef.x + ef.w / 2);
    var dy = (cf.y + cf.h / 2) - (ef.y + ef.h / 2);
    if (e.wanderT > 0) {
      e.wanderT -= dt;
      dx = e.wdx; dy = e.wdy;
    }
    var len = Math.sqrt(dx * dx + dy * dy);
    var feet = KINDS[e.kind].feet;
    if (len > 1) {
      var sp = K.chase * dt / len;
      moveAxis(e, feet, 'x', dx * sp);
      moveAxis(e, feet, 'y', dy * sp);
      if (Math.abs(dx) > 0.5) e.face = dx < 0 ? 'left' : 'right';
      e.walkT += dt;
    }

    // If it is stuck behind something, it wanders sideways for a moment.
    e.stuckT += dt;
    if (e.stuckT > 0.7) {
      var moved = Math.abs(e.x - e.lastX) + Math.abs(e.y - e.lastY);
      if (moved < 3 && e.wanderT <= 0) {
        var horiz = Math.abs(dx) > Math.abs(dy);
        var sgn = Math.random() < 0.5 ? -1 : 1;
        e.wdx = horiz ? 0 : sgn * 10;
        e.wdy = horiz ? sgn * 10 : 0;
        e.wanderT = 0.9;
      }
      e.stuckT = 0;
      e.lastX = e.x; e.lastY = e.y;
    }
  }

  // Enemies push each other apart a little so two never stack into one.
  function separateEnemies(S) {
    var list = S.enemies.filter(function (e) { return e.state === 'chase' || e.state === 'howl'; });
    for (var i = 0; i < list.length; i++) {
      for (var j = i + 1; j < list.length; j++) {
        var a = list[i], b = list[j];
        var fa = enemyFeet(a), fb = enemyFeet(b);
        if (!overlap(fa, fb)) continue;
        var dx = (fa.x + fa.w / 2) - (fb.x + fb.w / 2);
        var dy = (fa.y + fa.h / 2) - (fb.y + fb.h / 2);
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var push = 0.6;
        moveAxis(a, KINDS[a.kind].feet, 'x', dx / len * push);
        moveAxis(a, KINDS[a.kind].feet, 'y', dy / len * push);
        moveAxis(b, KINDS[b.kind].feet, 'x', -dx / len * push);
        moveAxis(b, KINDS[b.kind].feet, 'y', -dy / len * push);
      }
    }
  }

  function applyKnockback(e, dt, collide) {
    if (Math.abs(e.kbx) + Math.abs(e.kby) < 4) { e.kbx = e.kby = 0; return; }
    if (collide) {
      var feet = KINDS[e.kind].feet;
      moveAxis(e, feet, 'x', e.kbx * dt);
      moveAxis(e, feet, 'y', e.kby * dt);
    } else {
      e.x += e.kbx * dt;
      e.y += e.kby * dt;
    }
    var decay = Math.max(0, 1 - 8 * dt);
    e.kbx *= decay;
    e.kby *= decay;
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
    var noPlaneYet = S.mode === 'intro' && S.intro && S.intro.t < INTRO.crash + 0.8;
    if (S.smokeT <= 0 && !noPlaneYet) {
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

  function catFrame(c, S) {
    var art = ITW.art;
    var frames = (S && S.armorCracked ? art.cat.cracked : art.cat)[c.face];
    var f = c.moving ? Math.floor(c.walkT * 7) % 2 : 0;
    if (c.attackT > 0) f = 1;
    return frames[f];
  }

  function drawCat(ctx, c, S) {
    if (c.hidden) return;
    var oy = MAP_Y;
    if (S.faint && !S.faint.woke) { drawFaintedCat(ctx, c, S); return; }
    if (c.invuln > 0 && Math.floor(c.invuln * 12) % 2 === 0) return; // blink after a bump
    // shadow
    ctx.fillStyle = 'rgba(11,13,20,0.35)';
    ctx.fillRect(Math.round(c.x + 3), Math.round(c.y + 15 + oy), 10, 2);
    if (c.attackT > 0) {
      // small lunge toward the swipe
      var v = FACE_VEC[c.face];
      drawSprite(ctx, catFrame(c, S), c.x + v[0], c.y + oy + v[1]);
    } else {
      drawSprite(ctx, catFrame(c, S), c.x, c.y + oy);
    }
  }

  // Lying on its side with little stars going round. No hurt, just dizzy.
  function drawFaintedCat(ctx, c, S) {
    var oy = MAP_Y;
    var img = S.armorCracked ? ITW.art.cat.lyingCracked : ITW.art.cat.lying;
    ctx.fillStyle = 'rgba(11,13,20,0.35)';
    ctx.fillRect(Math.round(c.x + 1), Math.round(c.y + 15 + oy), 14, 2);
    drawSprite(ctx, img, c.x, c.y + 2 + oy);
    var cx = c.x + 11, cy = c.y + 1 + oy;
    for (var i = 0; i < 3; i++) {
      var a = S.time * 4 + i * Math.PI * 2 / 3;
      var sx = Math.round(cx + Math.cos(a) * 7), sy = Math.round(cy + Math.sin(a) * 2.5);
      ctx.fillStyle = col(i === 1 ? ITW.C.WHITE : ITW.C.CREAM);
      ctx.fillRect(sx, sy - 1, 1, 3);
      ctx.fillRect(sx - 1, sy, 3, 1);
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

  function drawEnemy(ctx, e, S) {
    var art = ITW.art[e.kind];
    var f = Math.floor(e.walkT * (e.kind === 'wolf' ? 9 : 6)) % 2;
    var flash = e.flash > 0 && Math.floor(e.flash * 20) % 2 === 0;
    var set = flash ? (e.face === 'left' ? art.leftFlash : art.rightFlash)
                    : (e.face === 'left' ? art.left : art.right);
    var img = set[f];
    if (e.state === 'howl' && !flash) img = e.face === 'left' ? art.howlLeft : art.howlRight;
    var feet = enemyFeet(e);
    ctx.fillStyle = 'rgba(11,13,20,0.35)';
    ctx.fillRect(Math.round(feet.x), Math.round(feet.y + feet.h - 1 + MAP_Y), feet.w, 2);
    drawSprite(ctx, img, e.x, e.y + MAP_Y);
    if (e.state === 'howl') {
      // the warning: a bouncing "!" over each wolf
      var bounce = Math.floor(S.time * 8) % 2;
      ITW.drawText(ctx, '!', e.x + 8, e.y - 9 - bounce + MAP_Y, ITW.C.CREAM, 1, { outline: ITW.C.OUTLINE });
    }
  }

  // Picked trees and bushes: draw the thin or bare look over the full one baked into the map.
  function drawPickedSources(ctx, S, shake) {
    var art = ITW.art;
    Object.keys(S.res).forEach(function (k) {
      var p = k.split(','), tx = +p[0], ty = +p[1];
      var kind = sourceKind(tileAt(tx, ty));
      if (!kind) return;
      var left = S.res[k].left;
      var x = tx * T + shake, y = ty * T + MAP_Y;
      ctx.drawImage(art.grass[(tx * 7 + ty * 13) % art.grass.length], x, y);
      var img = kind === 'tree' ? (left > 0 ? art.treeThin : art.treeBare)
                                : (left > 0 ? art.bushThin : art.bushBare);
      ctx.drawImage(img, x, y);
    });
  }

  function drawDen(ctx, S) {
    var stage = Math.min(S.stage, 4);
    var img = ITW.art.den[stage];
    drawSprite(ctx, img, DEN.x - 1, DEN.y + DEN.h - 36 + MAP_Y);
  }

  function drawPlane(ctx, S) {
    if (S.mode === 'intro' && !S.intro.crashed) return;
    drawSprite(ctx, ITW.art.plane, PLANE_POS.x, PLANE_POS.y + MAP_Y);
  }

  // The plane in the air during the intro: its shadow on the ground, the plane above it.
  function drawFlyingPlane(ctx, S) {
    var I = S.intro;
    if (!I || I.crashed) return;
    var p = ITW.introPlane(I.t);
    var art = ITW.art;
    var prop = I.t < 3.2 ? Math.floor(I.t * 20) % 2
      : (I.t < INTRO.propStop ? (Math.floor(I.t * 7) % 3 === 0 ? 2 : Math.floor(I.t * 20) % 2) : 2);
    ctx.globalAlpha = 0.3;
    drawSprite(ctx, art.flyingPlaneShadow[prop], p.x + p.alt * 0.35, p.y + p.alt * 0.9 + MAP_Y);
    ctx.globalAlpha = 1;
    drawSprite(ctx, art.flyingPlane[prop], p.x, p.y + MAP_Y);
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
    // Left: the cat's name, and under it the hearts and the armor.
    panel(ctx, 2, 2, ITW.textWidth(NAMES[S.nameIdx]) + 8, 14);
    ITW.drawText(ctx, NAMES[S.nameIdx], 6, 5, C.CREAM);
    drawHearts(ctx, S);
    // Bottom: the inventory bar.
    drawInventory(ctx, S);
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

  // Phase 3 inventory bar (bottom left): sticks and moss with counts, three dots for
  // how full the paws are, and the berry pouch. It fades when the cat walks behind it.
  var INV = { x: 2, y: H - 15, w: 124, h: 13 };
  ITW.INV_RECT = INV;

  function drawInventory(ctx, S) {
    var C = ITW.C, art = ITW.art;
    var feet = catFeet(S.cat);
    var behind = !S.cat.hidden && overlap({ x: feet.x, y: feet.y + MAP_Y - 8, w: feet.w, h: feet.h + 8 }, INV);
    if (behind) ctx.globalAlpha = 0.35;
    panel(ctx, INV.x, INV.y, INV.w, INV.h);
    var x = INV.x + 3, ty = INV.y + 3;
    var nStick = countItems(S, 'stick'), nMoss = countItems(S, 'moss');
    var pawsFull = S.items.length >= MAX_ITEMS;
    var countC = pawsFull ? C.ORANGE : C.WHITE;
    drawSprite(ctx, art.stick, x, INV.y + 2); x += 9;
    ITW.drawText(ctx, String(nStick), x, ty, countC); x += 9;
    drawSprite(ctx, art.moss, x, INV.y + 2); x += 9;
    ITW.drawText(ctx, String(nMoss), x, ty, countC); x += 8;
    // paw dots: one per thing carried
    for (var i = 0; i < MAX_ITEMS; i++) {
      var dx = x + i * 5, dy = INV.y + 5;
      if (i < S.items.length) {
        ctx.fillStyle = col(pawsFull ? C.ORANGE : C.CREAM);
        ctx.fillRect(dx, dy, 4, 4);
      } else {
        ctx.fillStyle = col(C.IRON);
        ctx.fillRect(dx, dy, 4, 4);
        ctx.fillStyle = col(C.NAVY);
        ctx.fillRect(dx + 1, dy + 1, 2, 2);
      }
    }
    x += MAX_ITEMS * 5 + 2;
    ctx.fillStyle = col(C.IRON);
    ctx.fillRect(x, INV.y + 2, 1, INV.h - 4);
    x += 4;
    drawSprite(ctx, art.berry, x, INV.y + 2); x += 9;
    var bt = S.berries + '/' + MAX_BERRIES;
    ITW.drawText(ctx, bt, x, ty, S.berries > 0 ? C.WHITE : C.LTGRAY); x += ITW.textWidth(bt) + 6;
    var canEat = S.berries > 0 && S.hearts < MAX_HEARTS;
    var blink = canEat && Math.floor(S.time * 2) % 2 === 0;
    ITW.drawText(ctx, 'E:EAT', x, ty, canEat ? (blink ? C.CREAM : C.ORANGE) : C.IRON);
    ctx.globalAlpha = 1;
  }

  function drawHearts(ctx, S) {
    var art = ITW.art;
    panel(ctx, 2, 17, 44, 12);
    for (var i = 0; i < MAX_HEARTS; i++) {
      var full = i < S.hearts;
      // the heart that was just lost blinks for a moment
      if (!full && i === S.hearts && S.heartFlash > 0 && Math.floor(S.heartFlash * 10) % 2 === 0) full = true;
      drawSprite(ctx, full ? art.heart : art.heartEmpty, 5 + i * 9, 19);
    }
    drawSprite(ctx, S.armorCracked ? art.armorIconCracked : art.armorIcon, 34, 19);
  }

  function drawToast(ctx, S) {
    if (S.toast.t <= 0 || !S.toast.text) return;
    var lines = wrapText(S.toast.text, 48);
    var w = 0;
    lines.forEach(function (l) { w = Math.max(w, ITW.textWidth(l)); });
    w += 10;
    var h = lines.length * 9 + 6;
    var x = Math.round((W - w) / 2), y = H - 18 - h; // above the inventory bar
    panel(ctx, x, y, w, h);
    lines.forEach(function (l, i) {
      ITW.drawText(ctx, l, Math.round((W - ITW.textWidth(l)) / 2), y + 4 + i * 9, ITW.C.WHITE);
    });
  }

  function drawEffects(ctx, S) {
    S.particles.forEach(function (p) {
      if (p.puff) {
        ctx.globalAlpha = Math.max(0, 0.9 * (1 - p.t / p.life));
        var r = Math.round(p.size + p.t * 6);
        ctx.fillStyle = col(p.c);
        ctx.fillRect(Math.round(p.x - r), Math.round(p.y - r + MAP_Y), r * 2, r * 2);
        ctx.globalAlpha = 1;
      } else if (p.icon) {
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
    var shake = S.shake > 0 ? (Math.floor(S.time * 30) % 2 ? 1 : -1) : 0;
    ctx.drawImage(mapCanvas, shake, MAP_Y);
    drawPickedSources(ctx, S, shake);
    drawPlane(ctx, S);
    drawSmoke(ctx, S, 0, MAP_Y, 1);
    drawDen(ctx, S);
    if (S.mode === 'play' && !S.faint && !S.inDen) drawTargetMarker(ctx, S);
    // draw the lower one last so it looks in front
    var things = [
      { y: S.cat.y + 16, draw: function () { drawCat(ctx, S.cat, S); } }
    ];
    S.enemies.forEach(function (e) {
      things.push({ y: enemyFeet(e).y + enemyFeet(e).h, draw: function () { drawEnemy(ctx, e, S); } });
    });
    things.sort(function (a, b) { return a.y - b.y; });
    things.forEach(function (t) { t.draw(); });
    drawSlash(ctx, S.cat);
    drawEffects(ctx, S);
    if (S.mode === 'intro') drawFlyingPlane(ctx, S);
    // fainting: fade to dark, then back in by the plane
    if (S.faint && S.faint.t > FAINT_LIE_SECS) {
      var k = (S.faint.t - FAINT_LIE_SECS) / FAINT_FADE_SECS;
      var a = k < 0.5 ? k * 2 : (1 - k) * 2;
      ctx.fillStyle = 'rgba(11,13,20,' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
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
    var help = 'ARROWS/WASD MOVE  SPACE USE  J/Z SWIPE  E EAT';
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

  function drawIntroHint(ctx, S) {
    if (Math.floor(S.time * 2) % 2 !== 0) return;
    var t = 'SPACE: SKIP';
    ITW.drawText(ctx, t, W - 6 - ITW.textWidth(t), H - 12, ITW.C.LTGRAY, 1, { outline: ITW.C.OUTLINE });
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
      var p = 'SPACE: KEEP PLAYING   J: NEW GAME';
      ITW.drawText(ctx, p, (W - ITW.textWidth(p)) / 2, y0 + boxH + 6, C.WHITE, 1, { outline: C.OUTLINE });
    }
  }

  ITW.draw = function (ctx, S) {
    if (S.mode === 'title') { drawTitle(ctx, S); return; }
    drawWorld(ctx, S);
    if (S.mode === 'intro') { drawIntroHint(ctx, S); return; }
    if (S.mode === 'story') { drawStory(ctx, S); return; }
    drawHUD(ctx, S);
    if (S.mode === 'win') { drawWin(ctx, S); return; }
    drawToast(ctx, S);
  };

  // exposed for the self-check below and for curious grown-ups in the console
  ITW._internal = {
    rectSolid: rectSolid, catFeet: catFeet, bearFeet: bearFeet, bearBody: bearBody,
    catBody: catBody, enemyFeet: enemyFeet, enemyBody: enemyBody, DEN: DEN, ENTRIES: ENTRIES,
    tileAt: tileAt, KINDS: KINDS, WAKE_POS: WAKE_POS, CAT_START: CAT_START, MAX_ENEMIES: MAX_ENEMIES,
    INTRO: INTRO, attackBox: attackBox, INV: INV, resKey: resKey, sourceKind: sourceKind
  };
})();
