// Monsoon Derby — configuration: pitch geometry, teams, formations.
// Everything the other modules need to agree on lives here.

(function (global) {
  "use strict";

  var W = 1280;
  var H = 720;

  // Playable pitch rectangle (inside the stands).
  var PITCH = { x: 90, y: 110, w: 1100, h: 500 };

  // Goal mouth: centred on each short side of the pitch.
  var GOAL = { halfHeight: 62, depth: 26, postRadius: 5 };

  var MATCH_SECONDS = 120; // 2:00 on the clock

  var TEAMS = {
    red: {
      name: "Garuda Merah",
      short: "GAR",
      shirt: "#e63946",
      shirtDark: "#a4161a",
      shorts: "#ffffff",
      sock: "#e63946",
      attacks: 1, // attacks the right-hand goal
    },
    blue: {
      name: "Komodo Biru",
      short: "KOM",
      shirt: "#2a6fdb",
      shirtDark: "#184a9e",
      shorts: "#0b1e3a",
      sock: "#2a6fdb",
      attacks: -1, // attacks the left-hand goal
    },
  };

  // Formation spots, given as fractions of the pitch from the team's own
  // goal line (u) and across the pitch (v). Index 0 is the goalkeeper.
  // Each team has 5 players: 1 GK + 4 outfield.
  var FORMATION = [
    { u: 0.04, v: 0.50, role: "GK" },
    { u: 0.26, v: 0.20, role: "DF" },
    { u: 0.26, v: 0.80, role: "DF" },
    { u: 0.52, v: 0.35, role: "MF" },
    { u: 0.52, v: 0.65, role: "FW" },
  ];

  var PLAYER = {
    radius: 13,
    walkSpeed: 205,
    sprintSpeed: 305,
    accel: 1500,
    staminaMax: 100,
    sprintDrain: 34,
    staminaRegen: 16,
    kickPower: 640,
    passPower: 420,
    controlRadius: 26, // how close the ball must be to trap it
  };

  var BALL = {
    radius: 9,
    friction: 0.62, // per-second velocity retention factor (exponential)
    bounce: 0.62, // post / wall bounce retention
    maxSpeed: 900,
  };

  global.MD_CONFIG = {
    W: W,
    H: H,
    PITCH: PITCH,
    GOAL: GOAL,
    MATCH_SECONDS: MATCH_SECONDS,
    TEAMS: TEAMS,
    FORMATION: FORMATION,
    PLAYER: PLAYER,
    BALL: BALL,
  };
})(typeof window !== "undefined" ? window : globalThis);
