// Monsoon Derby — keyboard and mouse input.
// Tracks held keys, the mouse position in canvas coordinates, and
// edge-triggered "just pressed" actions (shoot, restart, mute).

(function (global) {
  "use strict";

  var keys = {};
  var justPressed = {};
  var mouse = { x: 640, y: 360, down: false, clicked: false };
  var anyInputYet = false;
  var canvas = null;

  function keyName(e) {
    return (e.key || "").toLowerCase();
  }

  function onKeyDown(e) {
    var k = keyName(e);
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) !== -1) {
      e.preventDefault();
    }
    if (!keys[k]) justPressed[k] = true;
    keys[k] = true;
    anyInputYet = true;
    if (global.MD_AUDIO) global.MD_AUDIO.unlock();
  }

  function onKeyUp(e) {
    keys[e.key ? e.key.toLowerCase() : ""] = false;
  }

  function canvasPos(e) {
    if (!canvas) return { x: 640, y: 360 };
    var r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  }

  function onMouseMove(e) {
    var p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onMouseDown(e) {
    var p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    anyInputYet = true;
    if (global.MD_AUDIO) global.MD_AUDIO.unlock();
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function init(canvasEl) {
    canvas = canvasEl;
    global.addEventListener("keydown", onKeyDown);
    global.addEventListener("keyup", onKeyUp);
    canvasEl.addEventListener("mousemove", onMouseMove);
    canvasEl.addEventListener("mousedown", onMouseDown);
    global.addEventListener("mouseup", onMouseUp);
  }

  // Movement vector from WASD or arrow keys, normalised.
  function moveVector() {
    var x = 0;
    var y = 0;
    if (keys["a"] || keys["arrowleft"]) x -= 1;
    if (keys["d"] || keys["arrowright"]) x += 1;
    if (keys["w"] || keys["arrowup"]) y -= 1;
    if (keys["s"] || keys["arrowdown"]) y += 1;
    if (x !== 0 && y !== 0) {
      var inv = 1 / Math.sqrt(2);
      x *= inv;
      y *= inv;
    }
    return { x: x, y: y };
  }

  function isDown(k) {
    return !!keys[k];
  }

  function wasPressed(k) {
    return !!justPressed[k];
  }

  // Call once per frame, after the game has read the edge triggers.
  function endFrame() {
    justPressed = {};
    mouse.clicked = false;
  }

  global.MD_INPUT = {
    init: init,
    moveVector: moveVector,
    isDown: isDown,
    wasPressed: wasPressed,
    endFrame: endFrame,
    mouse: mouse,
    get anyInputYet() {
      return anyInputYet;
    },
    setAnyInputYet: function (v) {
      anyInputYet = !!v;
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
