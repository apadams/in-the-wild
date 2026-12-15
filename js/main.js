/*
 * In the Wild - main.js
 * Starts the game: canvas size, keyboard, the game loop, and the Reset button.
 */
(function () {
  'use strict';

  var ITW = window.ITW;
  var W = ITW.CONST.W, H = ITW.CONST.H;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var scale = 1;

  // Largest whole-number scale that fits the window: 3x at 1366x768, 6x at 1920x1080 full screen.
  function fit() {
    var s = Math.floor(Math.min(window.innerWidth / W, window.innerHeight / H));
    scale = Math.max(1, s);
    canvas.width = W * scale;
    canvas.height = H * scale;
    canvas.style.width = (W * scale) + 'px';
    canvas.style.height = (H * scale) + 'px';
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }

  // ---------------------------------------------------------------------------
  // Keyboard
  // ---------------------------------------------------------------------------
  var KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'space',
    KeyJ: 'attack', KeyZ: 'attack',
    KeyE: 'eat',
    KeyG: 'gore'
  };
  // Fallback for browsers that only report e.key
  var KEYMAP_BY_KEY = {
    ArrowLeft: 'left', a: 'left', A: 'left',
    ArrowRight: 'right', d: 'right', D: 'right',
    ArrowUp: 'up', w: 'up', W: 'up',
    ArrowDown: 'down', s: 'down', S: 'down',
    ' ': 'space', Spacebar: 'space',
    j: 'attack', J: 'attack', z: 'attack', Z: 'attack',
    e: 'eat', E: 'eat',
    g: 'gore', G: 'gore'
  };

  var held = {};
  var pressed = {};

  function actionFor(e) {
    return KEYMAP[e.code] || KEYMAP_BY_KEY[e.key] || null;
  }

  window.addEventListener('keydown', function (e) {
    var a = actionFor(e);
    if (!a) return;
    e.preventDefault();
    if (!held[a]) pressed[a] = true;
    held[a] = true;
  });
  window.addEventListener('keyup', function (e) {
    var a = actionFor(e);
    if (!a) return;
    e.preventDefault();
    held[a] = false;
  });
  window.addEventListener('blur', function () { held = {}; });

  // ---------------------------------------------------------------------------
  // Start up
  // ---------------------------------------------------------------------------
  ITW.buildArt();
  ITW.initDraw();
  var S = ITW.newState();
  ITW.load(S);
  ITW.state = S;

  var resetBtn = document.getElementById('reset');
  resetBtn.addEventListener('click', function () {
    resetBtn.blur();
    if (!window.confirm('Start over? This erases the saved game.')) return;
    ITW.clearSave();
    S = ITW.newState();
    ITW.state = S;
  });
  // Keep Space for the game, not for pressing the button again.
  resetBtn.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.key === ' ') e.preventDefault();
  });

  window.addEventListener('resize', fit);
  fit();

  // ---------------------------------------------------------------------------
  // Game loop: fixed 60 steps per second, draw once per frame
  // ---------------------------------------------------------------------------
  var STEP = 1 / 60;
  var acc = 0;
  var last = null;

  function frame(now) {
    if (last === null) last = now;
    var dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += dt;
    var first = true;
    while (acc >= STEP) {
      var input = {
        left: !!held.left, right: !!held.right, up: !!held.up, down: !!held.down,
        pressed: first ? pressed : {}
      };
      ITW.update(S, STEP, input);
      if (first) { pressed = {}; first = false; }
      acc -= STEP;
    }
    ITW.draw(ctx, S);
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
})();
