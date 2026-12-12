// Maze generation (recursive backtracker + braiding), BFS pathfinding,
// and placement of keys / gems / wisps at honest distances from the start.
import { DIRS } from "./config.js";
import { shuffle } from "./rng.js";

export const idx = (m, x, y) => y * m.cols + x;
export const inBounds = (m, x, y) => x >= 0 && y >= 0 && x < m.cols && y < m.rows;

// walls[i] is a 4-bit mask in DIRS order (up, right, down, left).
export function generateMaze(rng, cols, rows, braid) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = [];
    DIRS.forEach((d, di) => {
      const nx = x + d.dx, ny = y + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx])
        options.push([nx, ny, di]);
    });
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, di] = options[Math.floor(rng() * options.length)];
    walls[y * cols + x] &= ~(1 << di);
    walls[ny * cols + nx] &= ~(1 << ((di + 2) % 4));
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: knock out a few extra walls so loops reward route choice.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (rng() > braid) continue;
    const di = Math.floor(rng() * 4), d = DIRS[di];
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    walls[y * cols + x] &= ~(1 << di);
    walls[ny * cols + nx] &= ~(1 << ((di + 2) % 4));
  }
  return { cols, rows, walls };
}

export function openDirs(m, x, y) {
  const out = [];
  DIRS.forEach((d, di) => {
    if (!(m.walls[idx(m, x, y)] & (1 << di)) && inBounds(m, x + d.dx, y + d.dy))
      out.push({ ...d, di, nx: x + d.dx, ny: y + d.dy });
  });
  return out;
}
export function canGo(m, x, y, di) {
  const d = DIRS[di];
  return inBounds(m, x + d.dx, y + d.dy) && !(m.walls[idx(m, x, y)] & (1 << di));
}

// BFS distances + parent links from (sx, sy); -1 means unreachable.
export function bfs(m, sx, sy) {
  const dist = new Int32Array(m.cols * m.rows).fill(-1);
  const parent = new Int32Array(m.cols * m.rows).fill(-1);
  const queue = [idx(m, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head], cx = cur % m.cols, cy = (cur / m.cols) | 0;
    for (const step of openDirs(m, cx, cy)) {
      const ni = idx(m, step.nx, step.ny);
      if (dist[ni] < 0) { dist[ni] = dist[cur] + 1; parent[ni] = cur; queue.push(ni); }
    }
  }
  return { dist, parent };
}
export function pathTo(m, parent, tx, ty) {
  const path = [];
  let cur = idx(m, tx, ty);
  while (cur >= 0) { path.push([cur % m.cols, (cur / m.cols) | 0]); cur = parent[cur]; }
  return path.reverse();
}

// Pick spread-out cells whose BFS distance sits in [minD, maxD].
function pickCells(rng, m, dist, count, minD, maxD, taken) {
  const pool = [];
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const d = dist[idx(m, x, y)];
    if (d >= minD && d <= maxD && !taken.has(idx(m, x, y))) pool.push([x, y, d]);
  }
  shuffle(rng, pool);
  pool.sort((a, b) => b[2] - a[2]);
  const picked = [];
  for (const cell of pool) {
    if (picked.length >= count) break;
    if (picked.some(([px, py]) => Math.abs(px - cell[0]) + Math.abs(py - cell[1]) < 4)) continue;
    picked.push(cell); taken.add(idx(m, cell[0], cell[1]));
  }
  for (const cell of pool) { // top up if spacing was too strict
    if (picked.length >= count) break;
    if (!taken.has(idx(m, cell[0], cell[1]))) { picked.push(cell); taken.add(idx(m, cell[0], cell[1])); }
  }
  return picked.map(([x, y]) => ({ x, y }));
}

export function buildLevel(rng, spec) {
  const m = generateMaze(rng, spec.cols, spec.rows, spec.braid);
  const start = { x: 0, y: spec.rows - 1 };
  const { dist } = bfs(m, start.x, start.y);
  // Exit: the farthest reachable cell, so the run is worth timing.
  let exit = { x: spec.cols - 1, y: 0 }, best = -1;
  for (let y = 0; y < spec.rows; y++) for (let x = 0; x < spec.cols; x++) {
    const d = dist[idx(m, x, y)];
    if (d > best) { best = d; exit = { x, y }; }
  }
  const taken = new Set([idx(m, start.x, start.y), idx(m, exit.x, exit.y)]);
  const keys = pickCells(rng, m, dist, spec.keys, Math.floor(best * 0.35), best, taken)
    .map((c) => ({ ...c, got: false }));
  const gems = pickCells(rng, m, dist, spec.gems, 4, best, taken)
    .map((c, i) => ({ ...c, got: false, hue: i % 3 }));
  const wisps = pickCells(rng, m, dist, spec.wisps, Math.floor(best * 0.4), best, taken)
    .map((c) => ({ x: c.x, y: c.y, px: c.x, py: c.y, tx: c.x, ty: c.y, t: 1, wait: rng() * 0.6 }));
  return { maze: m, start, exit, exitDist: best, keys, gems, wisps };
}
