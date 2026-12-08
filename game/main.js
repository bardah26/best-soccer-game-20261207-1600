// Monsoon Derby — game loop and state machine.
// Phases: kickoff -> play -> goal -> play ... -> end.
// Attract mode: the AI drives both teams until the human's first
// input. ?scene=kickoff|play|goal|end forces a state for screenshots.

(function (global) {
  "use strict";

  var CFG = global.MD_CONFIG;
  var PHYS = global.MD_PHYSICS;
  var AI = global.MD_AI;
  var RENDER = global.MD_RENDER;
  var INPUT = global.MD_INPUT;
  var AUDIO = global.MD_AUDIO;

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");

  var state = null;
  var time = 0; // seconds since load, for animation only
  var lastTs = 0;
  var forcedScene = null;

  function makePlayer(team, slot, index) {
    return {
      team: team,
      slot: slot,
      number: team === "red" ? [1, 4, 5, 8, 9][slot] : [1, 2, 3, 7, 10][slot],
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: { x: CFG.TEAMS[team].attacks, y: 0 },
      stamina: CFG.PLAYER.staminaMax,
      clearTimer: 0,
      index: index,
    };
  }

  function placeFormation(players) {
    var m = CFG.PITCH;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      var f = CFG.FORMATION[p.slot];
      var team = CFG.TEAMS[p.team];
      var u = team.attacks === 1 ? f.u : 1 - f.u;
      p.x = m.x + u * m.w;
      p.y = m.y + f.v * m.h;
      p.vx = 0;
      p.vy = 0;
      p.facing.x = team.attacks;
      p.facing.y = 0;
      p.stamina = CFG.PLAYER.staminaMax;
    }
  }

  function freshState() {
    var players = [];
    for (var t = 0; t < 2; t++) {
      var team = t === 0 ? "red" : "blue";
      for (var s = 0; s < 5; s++) {
        players.push(makePlayer(team, s, players.length));
      }
    }
    var st = {
      players: players,
      ball: { x: 640, y: 360, vx: 0, vy: 0, owner: null, lift: 0, lastKicker: null },
      score: { red: 0, blue: 0 },
      timeLeft: CFG.MATCH_SECONDS,
      phase: "kickoff",
      phaseTimer: 0,
      lastScorer: null,
      controlled: null,
      humanPlaying: false,
      kickoffCount: 0,
    };
    placeFormation(st.players);
    return st;
  }

  function resetKickoff(scorer) {
    placeFormation(state.players);
    state.ball.x = 640;
    state.ball.y = 360;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = null;
    state.ball.lift = 0;
    state.phase = "kickoff";
    state.phaseTimer = 0;
    state.kickoffCount += 1;
    state.controlled = null;
  }

  // Forced states for screenshots (?scene=...). Deterministic: the same
  // URL always opens the same picture.
  function applyScene(scene) {
    if (scene === "kickoff") {
      state.phase = "kickoff";
      state.phaseTimer = 0;
      state.score.red = 0;
      state.score.blue = 0;
      state.timeLeft = CFG.MATCH_SECONDS;
    } else if (scene === "play") {
      // Mid-match action: Garuda lead 1-0, their striker is through on
      // goal with the ball at his feet, a defender closing in.
      state.phase = "play";
      state.score.red = 1;
      state.score.blue = 0;
      state.timeLeft = 83; // 1:23 on the clock
      // Attract mode drives the striker: he dribbles at goal and shoots,
      // so the frame is alive even before any human input.
      placeFormation(state.players);
      var striker = state.players[4]; // red FW
      striker.x = 940;
      striker.y = 330;
      striker.facing.x = 1;
      striker.facing.y = 0.1;
      state.ball.owner = striker;
      state.ball.x = striker.x + 20;
      state.ball.y = striker.y + 2;
      var defender = state.players[6]; // blue DF
      defender.x = 1000;
      defender.y = 400;
      var keeper = state.players[5]; // blue GK
      keeper.x = 1140;
      keeper.y = 350;
      var mid = state.players[3]; // red MF
      mid.x = 820;
      mid.y = 430;
      state.controlled = striker;
    } else if (scene === "goal") {
      state.phase = "goal";
      state.phaseTimer = 1.4; // banner mid-celebration, crowd jumping
      state.score.red = 2;
      state.score.blue = 1;
      state.lastScorer = "red";
      state.timeLeft = 41;
      state.ball.x = 1180;
      state.ball.y = 360;
      state.ball.vx = 0;
      state.ball.vy = 0;
      RENDER.crowdExcitement = 1;
    } else if (scene === "end") {
      state.phase = "end";
      state.score.red = 2;
      state.score.blue = 1;
      state.timeLeft = 0;
      state.humanPlaying = true;
    }
  }

  // Human control: drive the nearest red outfield player.
  function stepHuman(dt) {
    var p = state.controlled;
    if (!p) return;
    var mv = INPUT.moveVector();
    var sprinting = INPUT.isDown("shift") && p.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
    var speed = sprinting ? CFG.PLAYER.sprintSpeed : CFG.PLAYER.walkSpeed;
    if (sprinting) {
      p.stamina = Math.max(0, p.stamina - CFG.PLAYER.sprintDrain * dt);
    } else {
      p.stamina = Math.min(CFG.PLAYER.staminaMax, p.stamina + CFG.PLAYER.staminaRegen * dt);
    }
    var wantX = mv.x * speed;
    var wantY = mv.y * speed;
    p.vx += (wantX - p.vx) * Math.min(1, 12 * dt);
    p.vy += (wantY - p.vy) * Math.min(1, 12 * dt);
    if (mv.x !== 0 || mv.y !== 0) {
      p.facing.x = mv.x;
      p.facing.y = mv.y;
    }
    // Face the mouse when aiming a shot with the pointer.
    if (state.ball.owner === p) {
      var mx = INPUT.mouse.x - p.x;
      var my = INPUT.mouse.y - p.y;
      var md = Math.sqrt(mx * mx + my * my);
      if (md > 30) {
        p.facing.x = mx / md;
        p.facing.y = my / md;
      }
    }
    // Shoot / pass: Space kicks toward the facing direction (mouse aim),
    // mouse click passes to the best placed teammate.
    if (state.ball.owner === p && (INPUT.wasPressed(" ") || INPUT.mouse.clicked)) {
      var goal = AI.aimAtGoal(p);
      var goalDist = PHYS.dist(p.x, p.y, goal.x, goal.y);
      if (INPUT.mouse.clicked && goalDist > 300) {
        // Pass: pick the teammate furthest upfield.
        var best = null;
        var bestScore = -Infinity;
        for (var i = 0; i < state.players.length; i++) {
          var mate = state.players[i];
          if (mate.team !== "red" || mate === p || mate.slot === 0) continue;
          var fwd = mate.x - p.x;
          if (fwd > bestScore) {
            bestScore = fwd;
            best = mate;
          }
        }
        if (best) {
          PHYS.kickBall(state, best.x - p.x, best.y - p.y, CFG.PLAYER.passPower);
        } else {
          PHYS.kickBall(state, goal.x - p.x, goal.y - p.y, CFG.PLAYER.kickPower);
        }
      } else {
        PHYS.kickBall(state, goal.x - p.x, goal.y - p.y, CFG.PLAYER.kickPower);
        state.ball.lift = 1;
      }
    }
  }

  function step(dt) {
    // First input anywhere ends attract mode and starts the match.
    if (!state.humanPlaying && INPUT.anyInputYet) {
      state.humanPlaying = true;
      if (state.phase === "kickoff") {
        state.phase = "play";
        AUDIO.whistle(false);
      }
    }
    if (INPUT.wasPressed("r") && state.phase === "end") {
      state = freshState();
      state.phase = "kickoff";
      state.humanPlaying = true;
      AUDIO.click();
    }
    if (INPUT.wasPressed("m")) {
      AUDIO.setEnabled(false);
    }

    if (state.phase === "kickoff") {
      state.phaseTimer += dt;
      // In attract mode the kickoff banner holds briefly, then the AI
      // kicks off by itself so the game is alive on load; after a human
      // starts, a short whistle pause leads into play.
      if (state.humanPlaying ? state.phaseTimer > 0.9 : state.phaseTimer > 2.5) {
        state.phase = "play";
        if (state.humanPlaying) AUDIO.whistle(false);
      }
      return;
    }

    if (state.phase === "goal") {
      state.phaseTimer += dt;
      RENDER.crowdExcitement = Math.max(0, 1 - state.phaseTimer / 2.5);
      if (state.phaseTimer > 2.6 && !forcedScene) {
        resetKickoff(state.lastScorer);
        state.phase = "play";
      }
      return;
    }

    if (state.phase === "end") return;

    // --- play ---
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = "end";
      AUDIO.whistle(true);
      return;
    }

    // Who does the human drive? Only once they have taken control.
    if (state.humanPlaying) {
      state.controlled = AI.pickControlled(state);
    } else {
      state.controlled = null;
    }

    // Step every player: human, then AI.
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      var isControlled = state.humanPlaying && p === state.controlled;
      if (isControlled) {
        stepHuman(dt);
      } else {
        AI.stepPlayer(p, state, dt, false);
      }
      PHYS.movePlayer(p, dt);
    }
    PHYS.separatePlayers(state.players);

    // Ball: owned (dribble) or free (physics + trap).
    if (state.ball.owner) {
      PHYS.dribbleBall(state, dt);
      // A defender can steal it by getting very close.
      for (var j = 0; j < state.players.length; j++) {
        var foe = state.players[j];
        if (foe.team === state.ball.owner.team || foe === state.ball.owner) continue;
        if (PHYS.dist(foe.x, foe.y, state.ball.x, state.ball.y) < 15) {
          state.ball.owner = foe;
          break;
        }
      }
    } else {
      var scorer = PHYS.stepBall(state, dt);
      if (scorer) {
        onGoal(scorer);
        return;
      }
      PHYS.trapBall(state);
    }
    // Shot lift decays.
    if (state.ball.lift > 0) state.ball.lift = Math.max(0, state.ball.lift - dt * 1.4);
  }

  function onGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.lastScorer = scoringTeam;
    state.phase = "goal";
    state.phaseTimer = 0;
    state.ball.owner = null;
    RENDER.crowdExcitement = 1;
    AUDIO.goalCheer();
    AUDIO.whistle(false);
  }

  function draw() {
    RENDER.drawPitch(ctx, time);
    // Draw order: players sorted by y so nearer ones overlap correctly.
    var sorted = state.players.slice().sort(function (a, b) {
      return a.y - b.y;
    });
    for (var i = 0; i < sorted.length; i++) {
      var p = sorted[i];
      RENDER.drawPlayer(ctx, p, state.humanPlaying && p === state.controlled, time);
    }
    RENDER.drawBall(ctx, state.ball, time);
    RENDER.drawScoreboard(ctx, state);
    RENDER.drawOverlay(ctx, state);
    RENDER.drawHint(ctx, state);
  }

  // The loop runs on a timer, not requestAnimationFrame: the timer also
  // fires in headless Chrome under --virtual-time-budget, where rAF
  // does not run, so screenshots still capture a live game.
  function frame() {
    var now = performance.now();
    var dt = Math.min(0.05, (now - lastTs) / 1000 || 0.016);
    lastTs = now;
    time += dt;
    step(dt);
    draw();
    INPUT.endFrame();
    setTimeout(frame, 16);
  }

  function boot() {
    INPUT.init(canvas);
    var params = new URLSearchParams(global.location.search);
    forcedScene = params.get("scene");
    state = freshState();
    if (forcedScene) applyScene(forcedScene);
    lastTs = performance.now();
    // One frame right away, so the game is visible even on the very
    // first paint, then the timer keeps it moving.
    step(0.016);
    time += 0.016;
    draw();
    INPUT.endFrame();
    setTimeout(frame, 16);
  }

  boot();
})(typeof window !== "undefined" ? window : globalThis);
