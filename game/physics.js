// Monsoon Derby — ball and player physics.
// Ball friction, post bounces, goal detection, trapping and kicking.
// Pure functions over the game state; no drawing here.

(function (global) {
  "use strict";

  var CFG = global.MD_CONFIG;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function dist(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // Move a player by a velocity vector, keeping them inside the pitch
  // (goalkeepers may step a little into the goal mouth).
  function movePlayer(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    var m = CFG.PITCH;
    var pad = CFG.PLAYER.radius;
    p.x = clamp(p.x, m.x - CFG.GOAL.depth + pad, m.x + m.w + CFG.GOAL.depth - pad);
    p.y = clamp(p.y, m.y + pad, m.y + m.h - pad);
    // Outside the goal mouth, the touchlines are hard walls.
    var gy0 = m.y + m.h / 2 - CFG.GOAL.halfHeight;
    var gy1 = m.y + m.h / 2 + CFG.GOAL.halfHeight;
    if (p.y < gy0 || p.y > gy1) {
      p.x = clamp(p.x, m.x + pad, m.x + m.w - pad);
    }
  }

  // One step of ball motion: friction, pitch walls, goal posts, goals.
  // Returns "red" | "blue" | null when a goal is scored (the scoring team).
  function stepBall(state, dt) {
    var ball = state.ball;
    var m = CFG.PITCH;
    var goal = CFG.GOAL;
    var cy = m.y + m.h / 2;
    var gy0 = cy - goal.halfHeight;
    var gy1 = cy + goal.halfHeight;

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    var retention = Math.pow(CFG.BALL.friction, dt);
    ball.vx *= retention;
    ball.vy *= retention;
    if (Math.abs(ball.vx) < 4) ball.vx = 0;
    if (Math.abs(ball.vy) < 4) ball.vy = 0;
    var speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed > CFG.BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * CFG.BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * CFG.BALL.maxSpeed;
    }

    var r = CFG.BALL.radius;

    // Top / bottom touchlines always bounce.
    if (ball.y < m.y + r) {
      ball.y = m.y + r;
      ball.vy = Math.abs(ball.vy) * CFG.BALL.bounce;
    } else if (ball.y > m.y + m.h - r) {
      ball.y = m.y + m.h - r;
      ball.vy = -Math.abs(ball.vy) * CFG.BALL.bounce;
    }

    // Goal posts: two small circles at each mouth corner.
    var posts = [
      { x: m.x, y: gy0 },
      { x: m.x, y: gy1 },
      { x: m.x + m.w, y: gy0 },
      { x: m.x + m.w, y: gy1 },
    ];
    for (var i = 0; i < posts.length; i++) {
      var post = posts[i];
      var d = dist(ball.x, ball.y, post.x, post.y);
      var minD = r + goal.postRadius;
      if (d > 0.001 && d < minD) {
        var nx = (ball.x - post.x) / d;
        var ny = (ball.y - post.y) / d;
        ball.x = post.x + nx * minD;
        ball.y = post.y + ny * minD;
        var dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= (1 + CFG.BALL.bounce) * dot * nx;
          ball.vy -= (1 + CFG.BALL.bounce) * dot * ny;
        }
        if (global.MD_AUDIO) global.MD_AUDIO.kick(0.25);
      }
    }

    // Goal lines: inside the mouth the ball may cross into the net.
    if (ball.y > gy0 + 2 && ball.y < gy1 - 2) {
      if (ball.x + r < m.x) {
        return "blue"; // ball crossed the left line: blue attacked it
      }
      if (ball.x - r > m.x + m.w) {
        return "red"; // ball crossed the right line: red attacked it
      }
    } else {
      // Outside the mouth, the goal lines are walls (behind the net
      // the ball is caught by the net back).
      if (ball.x < m.x + r) {
        ball.x = m.x + r;
        ball.vx = Math.abs(ball.vx) * CFG.BALL.bounce;
      } else if (ball.x > m.x + m.w - r) {
        ball.x = m.x + m.w - r;
        ball.vx = -Math.abs(ball.vx) * CFG.BALL.bounce;
      }
    }
    // Net back: the ball never leaves the goal area.
    if (ball.x < m.x - goal.depth + r) {
      ball.x = m.x - goal.depth + r;
      ball.vx = Math.abs(ball.vx) * 0.3;
    }
    if (ball.x > m.x + m.w + goal.depth - r) {
      ball.x = m.x + m.w + goal.depth - r;
      ball.vx = -Math.abs(ball.vx) * 0.3;
    }
    return null;
  }

  // The player nearest the ball on a team "owns" it when close enough.
  // While owned, the ball is glued just ahead of the player.
  function trapBall(state) {
    var ball = state.ball;
    var best = null;
    var bestD = Infinity;
    var all = state.players;
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      var d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && bestD < CFG.PLAYER.controlRadius + CFG.BALL.radius) {
      ball.owner = best;
      ball.vx = 0;
      ball.vy = 0;
      return best;
    }
    ball.owner = null;
    return null;
  }

  function dribbleBall(state, dt) {
    var ball = state.ball;
    if (!ball.owner) return;
    var p = ball.owner;
    var fx = p.facing.x;
    var fy = p.facing.y;
    ball.x = p.x + fx * (CFG.PLAYER.radius + CFG.BALL.radius - 2);
    ball.y = p.y + fy * (CFG.PLAYER.radius + CFG.BALL.radius - 2);
    ball.vx = p.vx;
    ball.vy = p.vy;
  }

  // Kick the ball in a direction (unit vector) with a given power.
  function kickBall(state, dirX, dirY, power) {
    var ball = state.ball;
    var len = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
    ball.vx = (dirX / len) * power;
    ball.vy = (dirY / len) * power;
    ball.owner = null;
    ball.lastKicker = state.controlled || null;
    if (global.MD_AUDIO) global.MD_AUDIO.kick(power / CFG.PLAYER.kickPower);
  }

  // Soft player-vs-player separation so bodies never overlap.
  function separatePlayers(players) {
    for (var i = 0; i < players.length; i++) {
      for (var j = i + 1; j < players.length; j++) {
        var a = players[i];
        var b = players[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        var min = CFG.PLAYER.radius * 2;
        if (d > 0.001 && d < min) {
          var push = (min - d) / 2;
          var nx = dx / d;
          var ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  global.MD_PHYSICS = {
    clamp: clamp,
    dist: dist,
    movePlayer: movePlayer,
    stepBall: stepBall,
    trapBall: trapBall,
    dribbleBall: dribbleBall,
    kickBall: kickBall,
    separatePlayers: separatePlayers,
  };
})(typeof window !== "undefined" ? window : globalThis);
