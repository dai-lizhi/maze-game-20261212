// All drawing: hedge maze with fog, the atlas map that fills as you explore,
// HUD (timer / steps / score / keys / map %), screens and buttons.
import { W, H, BOARD, SIDE, COLORS, LEVELS } from "./config.js";
import { idx } from "./maze.js";
import { exploredPct, fmtTime, objective, startRun, nextLevel, useHint, loadLevel } from "./world.js";

export function cellGeom(g) {
  const cw = BOARD.w / g.maze.cols, ch = BOARD.h / g.maze.rows;
  const s = Math.min(cw, ch);
  return { s, ox: BOARD.x + (BOARD.w - s * g.maze.cols) / 2, oy: BOARD.y + (BOARD.h - s * g.maze.rows) / 2 };
}
export function cellAtPoint(g, x, y) {
  const { s, ox, oy } = cellGeom(g);
  const cx = Math.floor((x - ox) / s), cy = Math.floor((y - oy) / s);
  return cx >= 0 && cy >= 0 && cx < g.maze.cols && cy < g.maze.rows ? { x: cx, y: cy } : null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = "left", weight = 700) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(str, x, y);
}
function button(g, ctx, x, y, w, h, label, action, fill = "#17455c") {
  rr(ctx, x, y, w, h, 10); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = COLORS.teal; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, 17, COLORS.ink, "center");
  g.buttons.push({ x, y, w, h, action });
}

function drawMaze(g, ctx, now) {
  const { s, ox, oy } = cellGeom(g);
  const p = g.player;
  const px = p.px + (p.tx - p.px) * p.t, py = p.py + (p.ty - p.py) * p.t;
  // Board backdrop: deep water around a sandy chart.
  rr(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16);
  ctx.fillStyle = "#0d2b3a"; ctx.fill(); ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.stroke();

  for (let y = 0; y < g.maze.rows; y++) for (let x = 0; x < g.maze.cols; x++) {
    const cx = ox + x * s, cy = oy + y * s;
    const seen = g.explored[idx(g.maze, x, y)];
    const near = Math.abs(x - px) + Math.abs(y - py) <= 4;
    if (!seen) {
      ctx.fillStyle = (x + y) % 2 ? "#0a1f2c" : "#0c2434";
      ctx.fillRect(cx, cy, s + 0.5, s + 0.5);
      continue;
    }
    // Explored path: pale sand, brighter near the player.
    ctx.fillStyle = near ? "#e8d9ae" : "#c9b98d";
    ctx.fillRect(cx, cy, s + 0.5, s + 0.5);
    ctx.fillStyle = "rgba(47,212,182,0.10)";
    if ((x * 7 + y * 13) % 5 === 0) ctx.fillRect(cx + s * 0.15, cy + s * 0.6, s * 0.7, s * 0.14);
  }
  // Trail of ink where you have walked.
  ctx.fillStyle = "rgba(23,90,110,0.55)";
  for (const [tx, ty] of g.trail) {
    ctx.beginPath(); ctx.arc(ox + (tx + 0.5) * s, oy + (ty + 0.5) * s, Math.max(2, s * 0.09), 0, 7); ctx.fill();
  }
  // Hedge walls: thick green strokes with a lighter crest.
  const wall = (x1, y1, x2, y2) => {
    ctx.strokeStyle = "#14532d"; ctx.lineWidth = Math.max(5, s * 0.30); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = "#22c55e"; ctx.lineWidth = Math.max(2, s * 0.13);
    ctx.beginPath(); ctx.moveTo(x1, y1 - s * 0.05); ctx.lineTo(x2, y2 - s * 0.05); ctx.stroke();
  };
  for (let y = 0; y < g.maze.rows; y++) for (let x = 0; x < g.maze.cols; x++) {
    if (!g.explored[idx(g.maze, x, y)]) continue;
    const cx = ox + x * s, cy = oy + y * s, wmask = g.maze.walls[idx(g.maze, x, y)];
    if (wmask & 1) wall(cx, cy, cx + s, cy);
    if (wmask & 8) wall(cx, cy, cx, cy + s);
    if (y === g.maze.rows - 1 && (wmask & 4)) wall(cx, cy + s, cx + s, cy + s);
    if (x === g.maze.cols - 1 && (wmask & 2)) wall(cx + s, cy, cx + s, cy + s);
  }
  // Start marker.
  text(ctx, "START", ox + (g.start.x + 0.5) * s, oy + (g.start.y + 0.82) * s, Math.max(9, s * 0.26), "#175a6e", "center", 800);

  // Hint route dots.
  if (g.hintPath) {
    ctx.fillStyle = COLORS.coral;
    for (const [hx, hy] of g.hintPath.slice(1, 22)) {
      ctx.beginPath(); ctx.arc(ox + (hx + 0.5) * s, oy + (hy + 0.5) * s, Math.max(3, s * 0.13), 0, 7); ctx.fill();
    }
  }
  // Gems.
  const gemColors = ["#2fd4b6", "#ff7a66", "#b79cff"];
  for (const gem of g.gems) {
    if (gem.got || !g.explored[idx(g.maze, gem.x, gem.y)]) continue;
    const cx = ox + (gem.x + 0.5) * s, cy = oy + (gem.y + 0.5) * s + Math.sin(now * 3 + gem.x) * 2, r = s * 0.24;
    ctx.fillStyle = gemColors[gem.hue];
    ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.75, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.75, cy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // Brass keys (always beaconed on the map; drawn here once explored).
  for (const key of g.keys) {
    if (key.got || !g.explored[idx(g.maze, key.x, key.y)]) continue;
    drawKey(ctx, ox + (key.x + 0.5) * s, oy + (key.y + 0.5) * s, s * 0.34);
  }
  // Moon Gate exit: gold arch, EXIT label, pulsing glow — the way out.
  {
    const cx = ox + (g.exit.x + 0.5) * s, cy = oy + (g.exit.y + 0.5) * s;
    const open = g.keysGot >= g.keys.length;
    const pulse = 0.6 + 0.4 * Math.sin(now * 4);
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 1.15);
    grad.addColorStop(0, open ? `rgba(242,193,78,${0.75 * pulse})` : "rgba(183,156,255,0.45)");
    grad.addColorStop(1, "rgba(242,193,78,0)");
    ctx.fillStyle = grad; ctx.fillRect(cx - s * 1.2, cy - s * 1.2, s * 2.4, s * 2.4);
    ctx.strokeStyle = open ? COLORS.gold : COLORS.violet; ctx.lineWidth = Math.max(3, s * 0.12);
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.28, s * 0.36, Math.PI, 0); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.36, cy + s * 0.28); ctx.lineTo(cx - s * 0.36, cy + s * 0.44);
    ctx.moveTo(cx + s * 0.36, cy + s * 0.28); ctx.lineTo(cx + s * 0.36, cy + s * 0.44); ctx.stroke();
    if (!open) drawKey(ctx, cx, cy + s * 0.05, s * 0.2, COLORS.violet);
    text(ctx, "EXIT", cx, cy - s * 0.52, Math.max(11, s * 0.34), open ? COLORS.gold : COLORS.violet, "center", 900);
  }
  // Tide wisps.
  for (const w of g.wisps) {
    const wx = ox + (w.px + (w.tx - w.px) * w.t + 0.5) * s;
    const wy = oy + (w.py + (w.ty - w.py) * w.t + 0.5) * s + Math.sin(now * 5 + w.x * 2) * 2;
    if (!g.explored[idx(g.maze, Math.round(wx / s - ox / s - 0.5), Math.round(wy / s - oy / s - 0.5))] && g.screen === "play") {
      // still show a faint glow through fog so danger is readable
    }
    const grad = ctx.createRadialGradient(wx, wy, 1, wx, wy, s * 0.55);
    grad.addColorStop(0, "rgba(140,230,255,0.95)"); grad.addColorStop(1, "rgba(80,160,255,0)");
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(wx, wy, s * 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = "#eafcff"; ctx.beginPath(); ctx.arc(wx, wy, s * 0.17, 0, 7); ctx.fill();
    ctx.fillStyle = "#0a2a3a";
    ctx.beginPath(); ctx.arc(wx - s * 0.06, wy - s * 0.03, s * 0.035, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(wx + s * 0.06, wy - s * 0.03, s * 0.035, 0, 7); ctx.fill();
  }
  drawPlayer(g, ctx, ox + (px + 0.5) * s, oy + (py + 0.5) * s, s, now);
}

function drawKey(ctx, cx, cy, r, color = COLORS.gold) {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(2.5, r * 0.32); ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(cx - r * 0.45, cy - r * 0.35, r * 0.5, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - r * 0.1, cy); ctx.lineTo(cx + r * 0.85, cy + r * 0.75); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + r * 0.5, cy + r * 0.42); ctx.lineTo(cx + r * 0.85, cy + r * 0.18); ctx.stroke();
}

function drawPlayer(g, ctx, cx, cy, s, now) {
  const bob = g.player.moving ? Math.abs(Math.sin(now * 14)) * s * 0.06 : 0;
  cy -= bob;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.42, s * 0.3, s * 0.1, 0, 0, 7); ctx.fill();
  // Coat
  ctx.fillStyle = "#ff7a66";
  ctx.beginPath(); ctx.moveTo(cx - s * 0.26, cy + s * 0.42); ctx.lineTo(cx, cy - s * 0.05);
  ctx.lineTo(cx + s * 0.26, cy + s * 0.42); ctx.closePath(); ctx.fill();
  // Scarf + head + cartographer's hat
  ctx.fillStyle = "#2fd4b6"; ctx.fillRect(cx - s * 0.2, cy - s * 0.1, s * 0.4, s * 0.12);
  ctx.fillStyle = "#ffd9b3"; ctx.beginPath(); ctx.arc(cx, cy - s * 0.26, s * 0.21, 0, 7); ctx.fill();
  ctx.fillStyle = "#175a6e";
  ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.4, s * 0.34, s * 0.1, 0, 0, 7); ctx.fill();
  ctx.fillRect(cx - s * 0.18, cy - s * 0.62, s * 0.36, s * 0.24);
  ctx.fillStyle = COLORS.gold; ctx.fillRect(cx - s * 0.18, cy - s * 0.44, s * 0.36, s * 0.07);
  // Compass in hand
  ctx.fillStyle = "#fff7dd"; ctx.beginPath(); ctx.arc(cx + s * 0.3, cy + s * 0.16, s * 0.13, 0, 7); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2; ctx.stroke();
}

function drawSide(g, ctx, now) {
  rr(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h, 16);
  ctx.fillStyle = COLORS.panel; ctx.fill(); ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, "ATLAS MAP", SIDE.x + 20, SIDE.y + 30, 20, COLORS.gold, "left", 900);
  text(ctx, `fills as you explore · ${exploredPct(g)}%`, SIDE.x + 20, SIDE.y + 56, 14, COLORS.dim);
  // Minimap: explored cells ink in; keys/exit/player always beaconed.
  const mw = SIDE.w - 40, mh = 168;
  const mx = SIDE.x + 20, my = SIDE.y + 74;
  const cs = Math.min(mw / g.maze.cols, mh / g.maze.rows);
  const ox = mx + (mw - cs * g.maze.cols) / 2, oy = my + (mh - cs * g.maze.rows) / 2;
  rr(ctx, mx - 6, my - 6, mw + 12, mh + 12, 10); ctx.fillStyle = "#f4e8c8"; ctx.fill();
  for (let y = 0; y < g.maze.rows; y++) for (let x = 0; x < g.maze.cols; x++) {
    if (!g.explored[idx(g.maze, x, y)]) continue;
    ctx.fillStyle = "#d9c48f"; ctx.fillRect(ox + x * cs, oy + y * cs, cs + 0.5, cs + 0.5);
    const wmask = g.maze.walls[idx(g.maze, x, y)];
    ctx.strokeStyle = "#14532d"; ctx.lineWidth = Math.max(1.4, cs * 0.3); ctx.lineCap = "round";
    const cx = ox + x * cs, cy = oy + y * cs;
    ctx.beginPath();
    if (wmask & 1) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cs, cy); }
    if (wmask & 8) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cs); }
    if (y === g.maze.rows - 1 && (wmask & 4)) { ctx.moveTo(cx, cy + cs); ctx.lineTo(cx + cs, cy + cs); }
    if (x === g.maze.cols - 1 && (wmask & 2)) { ctx.moveTo(cx + cs, cy); ctx.lineTo(cx + cs, cy + cs); }
    ctx.stroke();
  }
  const dot = (x, y, color, r = 5) => {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cs, oy + (y + 0.5) * cs, r, 0, 7); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
  };
  for (const gem of g.gems) if (!gem.got && g.explored[idx(g.maze, gem.x, gem.y)]) dot(gem.x, gem.y, "#2fd4b6", 3);
  for (const key of g.keys) if (!key.got) dot(key.x, key.y, COLORS.gold, 6);
  dot(g.exit.x, g.exit.y, g.keysGot >= g.keys.length ? COLORS.gold : COLORS.violet, 7);
  text(ctx, "EXIT", ox + (g.exit.x + 0.5) * cs, oy + g.exit.y * cs - 9, 11, "#7a4d00", "center", 900);
  dot(g.player.x, g.player.y, COLORS.coral, 6);

  const obj = objective(g);
  let y = my + mh + 34;
  text(ctx, `Objective: reach the ${obj.label}`, SIDE.x + 20, y, 16, COLORS.ink); y += 30;
  const rows = [
    ["Time", fmtTime(g.time)], ["Steps", String(g.steps)],
    ["Keys", `${g.keysGot} / ${g.keys.length}`], ["Gems", `${g.gemsGot} / ${g.gems.length}`],
    ["Map charted", `${exploredPct(g)}%`], ["Wisp catches", String(g.caught)],
    ["Score", String(g.score)],
  ];
  for (let i = 0; i < rows.length; i += 2) {
    for (let col = 0; col < 2 && i + col < rows.length; col++) {
      const [label, value] = rows[i + col];
      const x = SIDE.x + 20 + col * 140;
      text(ctx, label, x, y, 13, COLORS.dim);
      text(ctx, value, x + 128, y, 16, COLORS.ink, "right", 800);
    }
    y += 25;
  }
  y += 2;
  button(g, ctx, SIDE.x + 20, y, 122, 42, "Hint (H) −25", () => useHint(g));
  button(g, ctx, SIDE.x + 154, y, 122, 42, g.paused ? "Resume (P)" : "Pause (P)", () => { g.paused = !g.paused; });
  y += 54;
  button(g, ctx, SIDE.x + 20, y, 122, 42, "Restart (R)", () => loadLevel(g, g.level));
  button(g, ctx, SIDE.x + 154, y, 122, 42, g.muted ? "Sound: off" : "Sound: on", () => { g.muted = !g.muted; });
  // Touch / mouse D-pad
  const cx = SIDE.x + SIDE.w / 2, cy = SIDE.y + SIDE.h - 84;
  const cross = [[0, -52, "▲", 0], [52, 0, "▶", 1], [0, 52, "▼", 2], [-52, 0, "◀", 3]];
  for (const [dx, dy, label, di] of cross)
    button(g, ctx, cx + dx - 24, cy + dy - 24, 48, 48, label, () => g.onPad && g.onPad(di), "#12394d");
  void now;
}

function drawHud(g, ctx) {
  rr(ctx, 22, 16, W - 44, 64, 14);
  ctx.fillStyle = COLORS.panel; ctx.fill(); ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, "TIDECHART LABYRINTH", 44, 48, 26, COLORS.gold, "left", 900);
  text(ctx, `Level ${g.level + 1}/${LEVELS.length} · ${g.spec.name}`, 470, 48, 18, COLORS.ink);
  text(ctx, `⏱ ${fmtTime(g.time)}`, 900, 48, 22, COLORS.teal, "center", 900);
  text(ctx, `Steps ${g.steps}`, 1015, 48, 18, COLORS.ink, "center");
  text(ctx, `Score ${g.score}`, 1160, 48, 20, COLORS.gold, "center", 900);
}

function overlay(ctx, title, lines, titleColor = COLORS.gold) {
  ctx.fillStyle = "rgba(6,18,26,0.55)"; ctx.fillRect(0, 0, W, H);
  rr(ctx, W / 2 - 430, 150, 860, 470, 22);
  ctx.fillStyle = "rgba(13,34,47,0.97)"; ctx.fill();
  ctx.strokeStyle = COLORS.teal; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, title, W / 2, 225, title.length > 24 ? 42 : 52, titleColor, "center", 900);
  let y = 290;
  for (const line of lines) { text(ctx, line, W / 2, y, 20, COLORS.ink, "center", 600); y += 34; }
}

export function render(g, ctx, now) {
  g.buttons = [];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0d2436"); grad.addColorStop(1, "#081521");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // decorative tide sparkles
  ctx.fillStyle = "rgba(47,212,182,0.35)";
  for (let i = 0; i < 40; i++) {
    const x = (i * 173) % W, y = (i * 97) % H;
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake * 18, (Math.random() - 0.5) * g.shake * 18);
  drawMaze(g, ctx, now);
  ctx.restore();
  drawSide(g, ctx, now);
  drawHud(g, ctx);
  if (g.flash > 0) { ctx.fillStyle = `rgba(242,193,78,${g.flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
  if (g.messageT > 0 && g.screen === "play") {
    rr(ctx, 60, H - 58, 850, 40, 10); ctx.fillStyle = "rgba(10,28,40,0.92)"; ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge; ctx.stroke();
    text(ctx, g.message, 485, H - 37, 16, COLORS.paper, "center", 600);
  }
  text(ctx, "Arrows / WASD move · click or swipe · H hint · P pause · R restart · M mute",
    485, 788, 13, "rgba(159,196,189,0.0)", "center"); // kept off-canvas; help lives on title

  if (g.screen === "title") {
    overlay(ctx, "TIDECHART LABYRINTH", [
      "Chart the flooded hedge maze. The atlas map fills in as you explore.",
      "Find every brass key, gather tide gems, dodge the tide wisps,",
      "then escape through the gold Moon Gate marked EXIT.",
      "",
      "5 levels · timed & counted runs · Arrows / WASD, mouse click, swipe or D-pad",
      "H = compass hint (−25) · P = pause · R = restart · M = mute",
    ]);
    button(g, ctx, W / 2 - 150, 520, 300, 62, "▶  Start charting", () => startRun(g), "#14532d");
  } else if (g.screen === "leveldone") {
    const r = g.levelResult;
    overlay(ctx, "LEVEL CHARTED!", [
      `${g.spec.name} complete in ${fmtTime(r.time)} · ${r.steps} steps · map ${r.pct}%`,
      `Clear bonus 400 + time ${r.timeBonus} + map ${r.mapBonus} + route ${r.stepBonus}`,
      `Level score +${r.gained}   ·   Total score ${g.score}`,
      "",
      `Next: ${LEVELS[g.level + 1].name} — bigger maze, more keys, more wisps.`,
    ], COLORS.teal);
    button(g, ctx, W / 2 - 150, 520, 300, 62, "Next level ▶", () => nextLevel(g), "#14532d");
  } else if (g.screen === "win") {
    overlay(ctx, "MOON GATE OPEN — YOU WIN!", [
      `All ${LEVELS.length} mazes charted in ${fmtTime(g.finished.time)} · ${g.finished.steps} steps`,
      `Final score ${g.finished.score}`,
      "",
      "The tide chart is complete. Sail home, cartographer.",
    ]);
    button(g, ctx, W / 2 - 150, 520, 300, 62, "Play again ▶", () => startRun(g), "#14532d");
  } else if (g.paused) {
    overlay(ctx, "PAUSED", ["Press P or the Resume button to keep charting."]);
  }
}
