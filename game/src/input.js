// Keyboard (arrows / WASD), mouse clicks on buttons and adjacent cells,
// and touch swipes. All coordinates are in the game's 1280x800 space.
import { tryMove, startRun, nextLevel, useHint, loadLevel } from "./world.js";

const KEYMAP = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};

export function attachInput(canvas, g, toGame, cellAt) {
  window.addEventListener("keydown", (e) => {
    if (e.code in KEYMAP) { e.preventDefault(); tryMove(g, KEYMAP[e.code]); return; }
    if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      if (g.screen === "title" || g.screen === "win") startRun(g);
      else if (g.screen === "leveldone") nextLevel(g);
    }
    else if (e.code === "KeyH") useHint(g);
    else if (e.code === "KeyP" || e.code === "Escape") { if (g.screen === "play") g.paused = !g.paused; }
    else if (e.code === "KeyR") { if (g.screen === "play") { loadLevel(g, g.level); } }
    else if (e.code === "KeyM") g.muted = !g.muted;
  });

  let downAt = null;
  canvas.addEventListener("pointerdown", (e) => { downAt = toGame(e); });
  canvas.addEventListener("pointerup", (e) => {
    const p = toGame(e);
    if (!downAt) return;
    const dx = p.x - downAt.x, dy = p.y - downAt.y;
    downAt = null;
    if (Math.hypot(dx, dy) > 28) { // swipe
      tryMove(g, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
      return;
    }
    for (const b of g.buttons) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; }
    }
    if (g.screen === "play" && !g.paused) {
      const cell = cellAt(p.x, p.y);
      if (cell) {
        const ddx = cell.x - g.player.x, ddy = cell.y - g.player.y;
        if (Math.abs(ddx) + Math.abs(ddy) === 1)
          tryMove(g, ddx === 1 ? 1 : ddx === -1 ? 3 : ddy === 1 ? 2 : 0);
        else if (Math.abs(ddx) + Math.abs(ddy) > 1) { // click toward a direction
          tryMove(g, Math.abs(ddx) > Math.abs(ddy) ? (ddx > 0 ? 1 : 3) : (ddy > 0 ? 2 : 0));
        }
      }
    }
  });
}
