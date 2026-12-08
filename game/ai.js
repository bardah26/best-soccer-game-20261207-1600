// Monsoon Derby — player AI.
// Teammates hold shape, chase loose balls, press the carrier; the
// goalkeeper guards the line and rushes out on close shots. The same
// brain drives the red team in attract mode (before the human's first
// input) and always drives the blue team.

(function (global) {
  "use strict";

  var CFG = global.MD_CONFIG;
  var PHYS = global.MD_PHYSICS;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Desired home spot for a player from the formation, mirrored for
  // the team that attacks left. A player drifts back toward home when
  // their team does not have the ball.
  function homeSpot(p, state) {
    var m = CFG.PITCH;
    var f = CFG.FORMATION[p.slot];
    var team = CFG.TEAMS[p.team];
    var u = team.attacks === 1 ? f.u : 1 - f.u;
    // Push the whole shape toward the ball a little when defending.
    var ballBias = 0;
    if (state.ball.owner && state.ball.owner.team !== p.team) {
      ballBias = (state.ball.x - (m.x + m.w / 2)) / m.w * 0.22;
    }
    return {
      x: m.x + (u + ballBias) * m.w,
      y: m.y + f.v * m.h,
    };
  }

  // Steer a player toward a target point at a given speed.
  function steer(p, tx, ty, speed, dt) {
    var dx = tx - p.x;
    var dy = ty - p.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 4) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    var wantX = (dx / d) * speed;
    var wantY = (dy / d) * speed;
    p.vx += (wantX - p.vx) * Math.min(1, 10 * dt);
    p.vy += (wantY - p.vy) * Math.min(1, 10 * dt);
    p.facing.x = dx / d;
    p.facing.y = dy / d;
  }

  function aimAtGoal(p) {
    var m = CFG.PITCH;
    var gx = CFG.TEAMS[p.team].attacks === 1 ? m.x + m.w : m.x;
    var gy = m.y + m.h / 2 + (p.slot % 2 === 0 ? -18 : 18);
    return { x: gx, y: gy };
  }

  // Find a teammate ahead of the carrier to pass to.
  function bestPassTarget(carrier, players) {
    var best = null;
    var bestScore = -Infinity;
    for (var i = 0; i < players.length; i++) {
      var mate = players[i];
      if (mate.team !== carrier.team || mate === carrier || mate.slot === 0) continue;
      var forward = CFG.TEAMS[carrier.team].attacks === 1 ? mate.x - carrier.x : carrier.x - mate.x;
      var d = PHYS.dist(carrier.x, carrier.y, mate.x, mate.y);
      var score = forward * 1.4 - Math.abs(d - 260) * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  // Decide what an AI-controlled carrier does with the ball.
  function carrierBrain(p, state, dt) {
    var m = CFG.PITCH;
    var goal = aimAtGoal(p);
    var goalDist = PHYS.dist(p.x, p.y, goal.x, goal.y);
    var team = CFG.TEAMS[p.team];
    var progress = team.attacks === 1 ? (p.x - m.x) / m.w : (m.x + m.w - p.x) / m.w;

    // Shoot when close to goal and roughly in front of it.
    if (goalDist < 260 && Math.random() < dt * 2.2) {
      PHYS.kickBall(state, goal.x - p.x, goal.y - p.y, CFG.PLAYER.kickPower);
      return;
    }
    // Pass if a teammate is well ahead, or if pressed hard.
    var nearestFoe = nearestOpponent(p, state);
    if ((progress > 0.45 && Math.random() < dt * 0.5) || (nearestFoe < 46 && Math.random() < dt * 1.6)) {
      var target = bestPassTarget(p, state.players);
      if (target) {
        PHYS.kickBall(state, target.x - p.x, target.y - p.y, CFG.PLAYER.passPower);
        return;
      }
    }
    // Otherwise dribble toward goal, veering away from the nearest foe.
    var tx = goal.x;
    var ty = goal.y;
    if (nearestFoe < 70) {
      ty = p.y + (p.y < m.y + m.h / 2 ? -60 : 60);
    }
    steer(p, tx, ty, CFG.PLAYER.walkSpeed * 0.92, dt);
  }

  function nearestOpponent(p, state) {
    var best = Infinity;
    for (var i = 0; i < state.players.length; i++) {
      var o = state.players[i];
      if (o.team === p.team) continue;
      var d = PHYS.dist(p.x, p.y, o.x, o.y);
      if (d < best) best = d;
    }
    return best;
  }

  function nearestTeammateToBall(team, state) {
    var best = null;
    var bestD = Infinity;
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      if (p.team !== team || p.slot === 0) continue;
      var d = PHYS.dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  // Goalkeeper: shuffle along the line tracking the ball, rush out when
  // the ball is close and loose, and clear it upfield when it arrives.
  function keeperBrain(p, state, dt) {
    var m = CFG.PITCH;
    var team = CFG.TEAMS[p.team];
    var lineX = team.attacks === 1 ? m.x + 26 : m.x + m.w - 26;
    var ball = state.ball;
    var ballDist = PHYS.dist(p.x, p.y, ball.x, ball.y);
    var danger = team.attacks === 1 ? ball.x < m.x + 260 : ball.x > m.x + m.w - 260;

    if (ball.owner === p) {
      // Caught it: punt upfield after a beat.
      p.clearTimer = (p.clearTimer || 0) + dt;
      if (p.clearTimer > 0.7) {
        p.clearTimer = 0;
        PHYS.kickBall(state, team.attacks * 1, (Math.random() - 0.5) * 0.8, CFG.PLAYER.passPower * 1.1);
      }
      return;
    }
    p.clearTimer = 0;

    if (!ball.owner && danger && ballDist < 170) {
      steer(p, ball.x, ball.y, CFG.PLAYER.walkSpeed * 1.05, dt);
      return;
    }
    var trackY = m.y + m.h / 2 + (ball.y - (m.y + m.h / 2)) * 0.35;
    trackY = clamp(trackY, m.y + m.h / 2 - 78, m.y + m.h / 2 + 78);
    steer(p, lineX, trackY, CFG.PLAYER.walkSpeed, dt);
  }

  // One AI step for a single player.
  function stepPlayer(p, state, dt, isControlled) {
    if (isControlled) return; // the human (or nobody) drives this one
    var ball = state.ball;
    if (p.slot === 0) {
      keeperBrain(p, state, dt);
      return;
    }
    if (ball.owner === p) {
      carrierBrain(p, state, dt);
      return;
    }
    if (!ball.owner) {
      // Loose ball: the nearest outfield player on each team chases it,
      // everyone else falls back to shape.
      var chaser = nearestTeammateToBall(p.team, state);
      if (chaser === p) {
        steer(p, ball.x, ball.y, CFG.PLAYER.walkSpeed * 1.08, dt);
      } else {
        var home = homeSpot(p, state);
        steer(p, home.x, home.y, CFG.PLAYER.walkSpeed * 0.7, dt);
      }
      return;
    }
    if (ball.owner.team === p.team) {
      // Our team has it: spread out to offer a pass.
      var spot = homeSpot(p, state);
      var ahead = CFG.TEAMS[p.team].attacks === 1 ? 90 : -90;
      steer(p, spot.x + ahead * 0.4, spot.y, CFG.PLAYER.walkSpeed * 0.75, dt);
    } else {
      // Defending: the nearest player presses the carrier, the rest
      // drop back toward their own goal.
      var presser = nearestTeammateToBall(p.team, state);
      if (presser === p) {
        steer(p, ball.owner.x, ball.owner.y, CFG.PLAYER.walkSpeed * 1.06, dt);
      } else {
        var back = homeSpot(p, state);
        steer(p, back.x, back.y, CFG.PLAYER.walkSpeed * 0.7, dt);
      }
    }
  }

  // Pick the red outfield player nearest the ball for the human to drive.
  // Switches only when another player is clearly closer, so control does
  // not flicker between two players mid-chase.
  function pickControlled(state) {
    var best = null;
    var bestD = Infinity;
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      if (p.team !== "red" || p.slot === 0) continue;
      var d = PHYS.dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (!state.controlled) return best;
    var curD = PHYS.dist(state.controlled.x, state.controlled.y, state.ball.x, state.ball.y);
    if (best !== state.controlled && bestD < curD - 60) return best;
    return state.controlled;
  }

  global.MD_AI = {
    stepPlayer: stepPlayer,
    pickControlled: pickControlled,
    homeSpot: homeSpot,
    steer: steer,
    aimAtGoal: aimAtGoal,
  };
})(typeof window !== "undefined" ? window : globalThis);
