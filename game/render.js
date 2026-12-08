// Monsoon Derby — all drawing: pitch, stands and crowd, goals with
// nets, players with shadows, the ball, the scoreboard bar, and the
// kickoff / goal / full-time overlays. Nothing here changes the game.

(function (global) {
  "use strict";

  var CFG = global.MD_CONFIG;

  // Deterministic crowd dots, generated once from a fixed seed so the
  // stands look the same on every load.
  var crowd = [];
  (function seedCrowd() {
    var seed = 1234567;
    var rnd = function () {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    var palette = ["#f4f1de", "#e07a5f", "#81b29a", "#f2cc8f", "#3d405b", "#e63946", "#2a6fdb", "#ffd60a"];
    for (var i = 0; i < 520; i++) {
      var side = i % 4;
      var x, y;
      if (side === 0) { // top stand
        x = 40 + rnd() * 1200;
        y = 18 + rnd() * 62;
      } else if (side === 1) { // bottom stand
        x = 40 + rnd() * 1200;
        y = 640 + rnd() * 62;
      } else if (side === 2) { // left stand
        x = 14 + rnd() * 52;
        y = 130 + rnd() * 460;
      } else { // right stand
        x = 1214 + rnd() * 52;
        y = 130 + rnd() * 460;
      }
      crowd.push({
        x: x,
        y: y,
        r: 2.6 + rnd() * 2.2,
        color: palette[Math.floor(rnd() * palette.length)],
        wave: rnd() * Math.PI * 2,
      });
    }
  })();

  function drawPitch(ctx, time) {
    var m = CFG.PITCH;
    var goal = CFG.GOAL;

    // Stands.
    ctx.fillStyle = "#0d2818";
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = "#123524";
    ctx.fillRect(8, 8, 1264, 88);
    ctx.fillRect(8, 624, 1264, 88);
    ctx.fillRect(8, 104, 66, 512);
    ctx.fillRect(1206, 104, 66, 512);

    // Crowd dots, gently bobbing; they jump when a goal just happened.
    var excitement = global.MD_RENDER && global.MD_RENDER.crowdExcitement > 0 ? global.MD_RENDER.crowdExcitement : 0;
    for (var i = 0; i < crowd.length; i++) {
      var c = crowd[i];
      var bob = Math.sin(time * 2.2 + c.wave) * 1.1 + excitement * Math.abs(Math.sin(time * 9 + c.wave)) * 5;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y + bob, c.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mowing stripes.
    var stripes = 11;
    for (var s = 0; s < stripes; s++) {
      ctx.fillStyle = s % 2 === 0 ? "#2a9d4a" : "#238a3f";
      ctx.fillRect(m.x + (s * m.w) / stripes, m.y, m.w / stripes + 1, m.h);
    }

    // Pitch border.
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 3;
    ctx.strokeRect(m.x, m.y, m.w, m.h);

    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(m.x + m.w / 2, m.y);
    ctx.lineTo(m.x + m.w / 2, m.y + m.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(m.x + m.w / 2, m.y + m.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.arc(m.x + m.w / 2, m.y + m.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes and six-yard boxes, both ends.
    drawBox(ctx, m.x, m.y, m.w, m.h, 1);
    drawBox(ctx, m.x, m.y, m.w, m.h, -1);

    // Penalty spots and arcs.
    ctx.beginPath();
    ctx.arc(m.x + 150, m.y + m.h / 2, 4, 0, Math.PI * 2);
    ctx.arc(m.x + m.w - 150, m.y + m.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(m.x + 150, m.y + m.h / 2, 62, -0.93, 0.93);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(m.x + m.w - 150, m.y + m.h / 2, 62, Math.PI - 0.93, Math.PI + 0.93);
    ctx.stroke();

    // Corner arcs.
    ctx.lineWidth = 2;
    var corners = [
      [m.x, m.y, 0],
      [m.x + m.w, m.y, Math.PI / 2],
      [m.x + m.w, m.y + m.h, Math.PI],
      [m.x, m.y + m.h, -Math.PI / 2],
    ];
    for (var k = 0; k < corners.length; k++) {
      ctx.beginPath();
      ctx.arc(corners[k][0], corners[k][1], 14, corners[k][2], corners[k][2] + Math.PI / 2);
      ctx.stroke();
    }

    drawGoal(ctx, m.x, m.y + m.h / 2, -1);
    drawGoal(ctx, m.x + m.w, m.y + m.h / 2, 1);
  }

  function drawBox(ctx, x, y, w, h, side) {
    var cy = y + h / 2;
    var bx = side === 1 ? x : x + w;
    var dir = side === 1 ? 1 : -1;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.strokeRect(Math.min(bx, bx + dir * 150), cy - 150, 150, 300);
    ctx.strokeRect(Math.min(bx, bx + dir * 62), cy - 92, 62, 184);
  }

  function drawGoal(ctx, gx, cy, side) {
    var goal = CFG.GOAL;
    var depth = goal.depth;
    var x0 = side === -1 ? gx - depth : gx;
    // Net: translucent white with a mesh.
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(x0, cy - goal.halfHeight, depth, goal.halfHeight * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1;
    for (var i = 0; i <= 4; i++) {
      var ny = cy - goal.halfHeight + (i * goal.halfHeight * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, ny);
      ctx.lineTo(x0 + depth, ny);
      ctx.stroke();
    }
    for (var j = 0; j <= 3; j++) {
      var nx = x0 + (j * depth) / 3;
      ctx.beginPath();
      ctx.moveTo(nx, cy - goal.halfHeight);
      ctx.lineTo(nx, cy + goal.halfHeight);
      ctx.stroke();
    }
    // Frame and posts.
    ctx.strokeStyle = "#f8f9fa";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - goal.halfHeight);
    ctx.lineTo(gx + side * depth, cy - goal.halfHeight);
    ctx.lineTo(gx + side * depth, cy + goal.halfHeight);
    ctx.lineTo(gx, cy + goal.halfHeight);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(gx, cy - goal.halfHeight, 6, 0, Math.PI * 2);
    ctx.arc(gx, cy + goal.halfHeight, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShadow(ctx, x, y, rx, ry, alpha) {
    ctx.fillStyle = "rgba(0,0,0," + alpha + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(ctx, p, isControlled, time) {
    var team = CFG.TEAMS[p.team];
    drawShadow(ctx, p.x + 3, p.y + 9, 13, 5, 0.28);

    // Body: shirt circle with a darker ring, shorts, head.
    ctx.fillStyle = team.shirtDark;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.PLAYER.radius + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    // Shirt stripe.
    ctx.strokeStyle = team.shorts;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 9, p.y - 3);
    ctx.lineTo(p.x + 9, p.y - 3);
    ctx.stroke();
    // Head.
    ctx.fillStyle = "#f2c89b";
    ctx.beginPath();
    ctx.arc(p.x + p.facing.x * 3, p.y - 4 + p.facing.y * 3, 6, 0, Math.PI * 2);
    ctx.fill();
    // Number.
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(p.number), p.x, p.y + 5);

    // Goalkeeper gloves.
    if (p.slot === 0) {
      ctx.fillStyle = "#ffd60a";
      ctx.beginPath();
      ctx.arc(p.x - 12, p.y + 6, 4, 0, Math.PI * 2);
      ctx.arc(p.x + 12, p.y + 6, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Controlled-player ring, pulsing gently.
    if (isControlled) {
      var pulse = 2 + Math.sin(time * 5) * 1.2;
      ctx.strokeStyle = "#ffd60a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, CFG.PLAYER.radius + 6 + pulse * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      // Direction tick.
      ctx.fillStyle = "#ffd60a";
      ctx.beginPath();
      ctx.moveTo(p.x + p.facing.x * 22, p.y + p.facing.y * 22);
      ctx.lineTo(p.x + p.facing.x * 14 - p.facing.y * 5, p.y + p.facing.y * 14 + p.facing.x * 5);
      ctx.lineTo(p.x + p.facing.x * 14 + p.facing.y * 5, p.y + p.facing.y * 14 - p.facing.x * 5);
      ctx.closePath();
      ctx.fill();
    }

    // Stamina bar under a sprinting player.
    if (p.stamina < 99) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(p.x - 14, p.y + 19, 28, 4);
      ctx.fillStyle = p.stamina > 30 ? "#80ed99" : "#ff6b6b";
      ctx.fillRect(p.x - 13, p.y + 20, 26 * (p.stamina / 100), 2.5);
    }
  }

  function drawBall(ctx, ball, time) {
    var lift = ball.lift || 0; // visual lift after a hard shot
    var shadowScale = 1 - lift * 0.35;
    drawShadow(ctx, ball.x + 4, ball.y + 10, 10 * shadowScale, 4.5 * shadowScale, 0.3);
    var bx = ball.x;
    var by = ball.y - lift * 14;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(bx, by, CFG.BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#212529";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Spinning patches so the ball reads at speed.
    var spin = time * 6 + ball.x * 0.05;
    ctx.fillStyle = "#212529";
    for (var i = 0; i < 3; i++) {
      var a = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * 4.5, by + Math.sin(a) * 4.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(bx, by, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function formatClock(seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function drawScoreboard(ctx, state) {
    var red = CFG.TEAMS.red;
    var blue = CFG.TEAMS.blue;
    var cx = 640;
    ctx.save();
    ctx.fillStyle = "rgba(8,20,12,0.88)";
    roundRect(ctx, cx - 330, 14, 660, 62, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, cx - 330, 14, 660, 62, 10);
    ctx.stroke();

    ctx.textBaseline = "middle";
    ctx.font = "bold 24px Verdana, sans-serif";
    ctx.textAlign = "right";
    ctx.fillStyle = red.shirt;
    ctx.fillText(red.name.toUpperCase(), cx - 96, 40);
    ctx.textAlign = "left";
    ctx.fillStyle = blue.shirt;
    ctx.fillText(blue.name.toUpperCase(), cx + 96, 40);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "bold 34px Verdana, sans-serif";
    ctx.fillText(state.score.red + "  –  " + state.score.blue, cx, 42);

    ctx.font = "bold 17px Verdana, sans-serif";
    ctx.fillStyle = "#ffd60a";
    ctx.fillText("⏱ " + formatClock(state.timeLeft), cx, 66 - 6);
    ctx.font = "13px Verdana, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.textAlign = "right";
    ctx.fillText("MONSOON DERBY", cx - 330 + 118, 66 - 6);
    ctx.textAlign = "left";
    ctx.fillText(state.phase === "play" && !state.humanPlaying ? "DEMO · AI vs AI" : state.phase === "play" ? "WASD move · SPACE / CLICK shoot · SHIFT sprint" : "", cx + 330 - 118, 66 - 6);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function banner(ctx, title, sub, color) {
    ctx.save();
    ctx.fillStyle = "rgba(8,20,12,0.72)";
    ctx.fillRect(0, 250, 1280, 150);
    ctx.fillStyle = color || "#ffd60a";
    ctx.font = "bold 64px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 640, 305);
    if (sub) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "26px Verdana, sans-serif";
      ctx.fillText(sub, 640, 362);
    }
    ctx.restore();
  }

  function drawOverlay(ctx, state) {
    if (state.phase === "kickoff") {
      banner(ctx, "MONSOON DERBY", "Garuda Merah  vs  Komodo Biru  —  press any key or click to play", "#ffd60a");
    } else if (state.phase === "goal") {
      var scorer = state.lastScorer === "red" ? CFG.TEAMS.red : CFG.TEAMS.blue;
      banner(ctx, "GOAL!", scorer.name + " score  —  " + state.score.red + " : " + state.score.blue, scorer.shirt);
    } else if (state.phase === "end") {
      var winner =
        state.score.red > state.score.blue
          ? CFG.TEAMS.red.name + " win the Derby!"
          : state.score.blue > state.score.red
            ? CFG.TEAMS.blue.name + " win the Derby!"
            : "A hard-fought draw!";
      banner(ctx, "FULL TIME", state.score.red + "  –  " + state.score.blue + "   ·   " + winner + "   ·   press R to play again", "#ffffff");
    }
  }

  function drawHint(ctx, state) {
    if (state.phase !== "play" || state.humanPlaying) return;
    ctx.save();
    ctx.fillStyle = "rgba(8,20,12,0.75)";
    roundRect(ctx, 640 - 210, 676, 420, 30, 8);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "15px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Demo mode — press any key or click to take control of Garuda Merah", 640, 692);
    ctx.restore();
  }

  global.MD_RENDER = {
    drawPitch: drawPitch,
    drawPlayer: drawPlayer,
    drawBall: drawBall,
    drawScoreboard: drawScoreboard,
    drawOverlay: drawOverlay,
    drawHint: drawHint,
    crowdExcitement: 0,
  };
})(typeof window !== "undefined" ? window : globalThis);
