// Boot, fixed-step loop, canvas scaling, sound dispatch, ?shot= staging.
import { W, H } from "./config.js";
import { newGame, update, tryMove, fmtTime } from "./world.js";
import { render, cellAtPoint } from "./render.js";
import { attachInput } from "./input.js";
import { playSound } from "./sounds.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7) || 7;
const g = newGame(seed);
g.onPad = (di) => tryMove(g, di);
window.__game = g;

function resize() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = Math.round(W * scale * devicePixelRatio);
  canvas.height = Math.round(H * scale * devicePixelRatio);
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
  canvas.style.left = `${Math.round((innerWidth - W * scale) / 2)}px`;
  canvas.style.top = `${Math.round((innerHeight - H * scale) / 2)}px`;
  canvas.style.position = "fixed";
}
addEventListener("resize", resize);
resize();

function toGame(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * H };
}
attachInput(canvas, g, toGame, (x, y) => cellAtPoint(g, x, y));

const shot = params.get("shot");
if (shot) stageShot(g, shot);

let last = performance.now(), acc = 0, statusT = 0;
function frame(nowMs) {
  const dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  acc += dt;
  while (acc >= 1 / 60) { update(g, 1 / 60); acc -= 1 / 60; }
  for (const ev of g.events.splice(0)) playSound(ev, g.muted || !!shot);
  const sx = canvas.width / W, sy = canvas.height / H;
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  render(g, ctx, nowMs / 1000);
  statusT -= dt;
  if (statusT <= 0) {
    statusT = 1;
    status.textContent = g.screen === "play"
      ? `Level ${g.level + 1}, time ${fmtTime(g.time)}, steps ${g.steps}, keys ${g.keysGot} of ${g.keys.length}, score ${g.score}`
      : `Tidechart Labyrinth, ${g.screen} screen`;
  }
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
