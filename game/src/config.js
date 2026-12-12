// Tidechart Labyrinth — a cartographer charts a flooded hedge maze,
// gathers brass keys, and opens the Moon Gate before the tide wisps catch her.
export const W = 1280, H = 800;
export const BOARD = { x: 28, y: 96, w: 908, h: 632 };
export const SIDE = { x: 956, y: 96, w: 296, h: 676 };
export const LEVELS = [
  { name: "Low Tide Hedge",   cols: 15, rows: 11, keys: 1, gems: 6,  wisps: 1, braid: 0.10 },
  { name: "Kelpwater Turns",  cols: 19, rows: 13, keys: 1, gems: 8,  wisps: 2, braid: 0.08 },
  { name: "The Brine Spiral", cols: 23, rows: 15, keys: 2, gems: 10, wisps: 2, braid: 0.07 },
  { name: "Drowned Orchard",  cols: 27, rows: 17, keys: 2, gems: 12, wisps: 3, braid: 0.06 },
  { name: "Moon Gate Deep",   cols: 31, rows: 19, keys: 3, gems: 14, wisps: 4, braid: 0.05 },
];
export const COLORS = {
  deep: "#0a1620", panel: "#10222f", panelEdge: "#1e3d4f",
  ink: "#eaf6f2", dim: "#9fc4bd", gold: "#f2c14e", coral: "#ff7a66",
  teal: "#2fd4b6", violet: "#b79cff", paper: "#f4e8c8",
};
export const DIRS = [
  { dx: 0, dy: -1, name: "up" }, { dx: 1, dy: 0, name: "right" },
  { dx: 0, dy: 1, name: "down" }, { dx: -1, dy: 0, name: "left" },
];
