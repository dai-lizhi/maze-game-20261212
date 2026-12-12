// Game state and rules: movement, exploration (the map fills as you go),
// keys, gems, tide wisps, timer / steps / score, and level flow.
import { LEVELS, DIRS } from "./config.js";
import { makeRng } from "./rng.js";
import { buildLevel, canGo, bfs, pathTo, idx, openDirs } from "./maze.js";

export function newGame(seed = 1) {
  const g = {
    seed, screen: "title", level: 0, score: 0, totalTime: 0, totalSteps: 0,
    message: "", messageT: 0, hintPath: null, hintT: 0, shake: 0, flash: 0,
    paused: false, muted: false, events: [], buttons: [],
    best: null, finished: null, levelResult: null,
  };
  loadLevel(g, 0);
  return g;
}

export function loadLevel(g, level) {
  const spec = LEVELS[level];
  g.level = level; g.spec = spec;
  const built = buildLevel(makeRng(g.seed * 1000 + level * 77 + 13), spec);
  Object.assign(g, built);
  g.player = { x: g.start.x, y: g.start.y, px: g.start.x, py: g.start.y, tx: g.start.x, ty: g.start.y, t: 1, dir: 1, moving: false };
  g.queue = [];
  g.explored = new Uint8Array(g.maze.cols * g.maze.rows);
  g.trail = [[g.start.x, g.start.y]];
  g.time = 0; g.steps = 0; g.keysGot = 0; g.gemsGot = 0; g.caught = 0;
  g.hintPath = null; g.hintT = 0;
  reveal(g, g.start.x, g.start.y, 3);
  g.message = `Chart ${spec.name} — find ${spec.keys} brass key${spec.keys > 1 ? "s" : ""}, then the Moon Gate.`;
  g.messageT = 4;
}

export function reveal(g, cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++)
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= g.maze.cols || y >= g.maze.rows) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1) g.explored[idx(g.maze, x, y)] = 1;
    }
}
export function exploredPct(g) {
  let n = 0;
  for (const v of g.explored) n += v;
  return Math.round((100 * n) / g.explored.length);
}
export function objective(g) {
  const key = g.keys.find((k) => !k.got);
  return key ? { ...key, label: "KEY" } : { ...g.exit, label: "EXIT" };
}

export function startRun(g) {
  g.score = 0; g.totalTime = 0; g.totalSteps = 0; g.finished = null;
  loadLevel(g, 0);
  g.screen = "play";
  g.events.push("start");
}

function say(g, text, secs = 3) { g.message = text; g.messageT = secs; }

export function tryMove(g, di) {
  if (g.screen !== "play" || g.paused) return;
  const p = g.player;
  if (p.moving) { if (g.queue.length < 3) g.queue.push(di); return; }
  step(g, di);
}

function step(g, di) {
  const p = g.player, d = DIRS[di];
  p.dir = di;
  if (!canGo(g.maze, p.x, p.y, di)) { g.events.push("bump"); g.shake = Math.max(g.shake, 0.12); return; }
  p.px = p.x; p.py = p.y; p.tx = p.x + d.dx; p.ty = p.y + d.dy; p.t = 0; p.moving = true;
}

function arrive(g) {
  const p = g.player;
  p.x = p.tx; p.y = p.ty; p.moving = false;
  g.steps++; g.totalSteps++;
  g.trail.push([p.x, p.y]);
  if (g.trail.length > 400) g.trail.shift();
  reveal(g, p.x, p.y, 3);
  g.events.push("step");
  for (const gem of g.gems) if (!gem.got && gem.x === p.x && gem.y === p.y) {
    gem.got = true; g.gemsGot++; g.score += 50; g.events.push("gem");
    say(g, `Tide gem charted! +50  (${g.gemsGot}/${g.gems.length})`, 2);
  }
  for (const key of g.keys) if (!key.got && key.x === p.x && key.y === p.y) {
    key.got = true; g.keysGot++; g.score += 150; g.events.push("key"); g.flash = 0.35;
    say(g, g.keysGot >= g.keys.length
      ? "All brass keys found — the Moon Gate is open! Follow the gold EXIT beacon."
      : `Brass key ${g.keysGot}/${g.keys.length} found! +150`, 3.5);
  }
  if (p.x === g.exit.x && p.y === g.exit.y) {
    if (g.keysGot >= g.keys.length) return completeLevel(g);
    say(g, `The Moon Gate is locked — ${g.keys.length - g.keysGot} brass key(s) still hidden.`, 3);
    g.events.push("locked");
  }
  if (g.queue.length) step(g, g.queue.shift());
}

function completeLevel(g) {
  const timeBonus = Math.max(0, 600 - Math.floor(g.time) * 2);
  const mapBonus = exploredPct(g) * 2;
  const stepBonus = Math.max(0, (g.exitDist * 2 - g.steps)) * 5;
  const gained = 400 + timeBonus + mapBonus + stepBonus;
  g.score += gained;
  g.levelResult = { gained, timeBonus, mapBonus, stepBonus, time: g.time, steps: g.steps, pct: exploredPct(g) };
  g.events.push("win");
  if (g.level + 1 >= LEVELS.length) {
    g.finished = { score: g.score, time: g.totalTime, steps: g.totalSteps };
    g.screen = "win";
  } else g.screen = "leveldone";
}

export function nextLevel(g) {
  if (g.screen === "leveldone") { loadLevel(g, g.level + 1); g.screen = "play"; }
}

export function useHint(g) {
  if (g.screen !== "play") return;
  const target = objective(g);
  const { parent } = bfs(g.maze, g.player.x, g.player.y);
  g.hintPath = pathTo(g.maze, parent, target.x, target.y);
  for (const [hx, hy] of g.hintPath) reveal(g, hx, hy, 1); // compass charts the route
  g.hintT = 3.5;
  g.score = Math.max(0, g.score - 25);
  say(g, `Compass hint: dotted route to the ${target.label} (−25).`, 2.5);
  g.events.push("hint");
}

function moveWisps(g, dt) {
  if (g.frozenWisps) return;
  const rngStep = 0.55; // seconds per cell, slower than the player
  for (const w of g.wisps) {
    if (w.t < 1) {
      w.t = Math.min(1, w.t + dt / rngStep);
      if (w.t >= 1) { w.x = w.tx; w.y = w.ty; w.wait = 0.25; }
      continue;
    }
    w.wait -= dt;
    if (w.wait > 0) continue;
    const options = openDirs(g.maze, w.x, w.y);
    if (!options.length) continue;
    // Drift toward the player when close, wander otherwise: fair but tense.
    const near = Math.abs(w.x - g.player.x) + Math.abs(w.y - g.player.y) <= 5;
    let pick = options[Math.floor(Math.random() * options.length)];
    if (near) for (const o of options) {
      const dNew = Math.abs(o.nx - g.player.x) + Math.abs(o.ny - g.player.y);
      const dPick = Math.abs(pick.nx - g.player.x) + Math.abs(pick.ny - g.player.y);
      if (dNew < dPick && Math.random() < 0.75) pick = o;
    }
    w.px = w.x; w.py = w.y; w.tx = pick.nx; w.ty = pick.ny; w.t = 0;
  }
  // Caught: back to the start of the level, +10s on the clock.
  const p = g.player;
  for (const w of g.wisps) {
    const wx = w.px + (w.tx - w.px) * w.t, wy = w.py + (w.ty - w.py) * w.t;
    const px = p.px + (p.tx - p.px) * p.t, py = p.py + (p.ty - p.py) * p.t;
    if (Math.abs(wx - px) < 0.45 && Math.abs(wy - py) < 0.45 && g.screen === "play") {
      g.caught++; g.time += 10; g.totalTime += 10; g.shake = 0.4; g.flash = 0.3;
      p.x = p.tx = p.px = g.start.x; p.y = p.ty = p.py = g.start.y; p.t = 1; p.moving = false;
      g.queue = []; g.trail.push([p.x, p.y]); reveal(g, p.x, p.y, 3);
      say(g, "A tide wisp caught you! Back to the start, +10s.", 3);
      g.events.push("caught");
      break;
    }
  }
}

export function update(g, dt) {
  if (g.messageT > 0) g.messageT -= dt;
  if (g.hintT > 0) { g.hintT -= dt; if (g.hintT <= 0) g.hintPath = null; }
  g.shake = Math.max(0, g.shake - dt);
  g.flash = Math.max(0, g.flash - dt);
  if (g.screen !== "play" || g.paused) return;
  g.time += dt; g.totalTime += dt;
  const p = g.player;
  if (p.moving) {
    p.t = Math.min(1, p.t + dt / 0.13);
    if (p.t >= 1) arrive(g);
  }
  moveWisps(g, dt);
}

export function fmtTime(sec) {
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
