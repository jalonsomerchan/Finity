import type { Game, Tile } from "./engine";
export const sizes = [4, 5, 6, 7, 8];
export const modeRules = [
  { name: "Clásico", levels: true, bonus: 0, timed: false },
  { name: "Infinito", levels: false, bonus: 0, timed: false },
  { name: "Relajado", levels: false, bonus: 3, timed: false },
  { name: "Contrarreloj", levels: false, bonus: 0, timed: true },
  {
    name: "Última jugada",
    levels: false,
    bonus: 0,
    timed: false,
    requiresOption: true,
  },
];
export const modes = modeRules.map((m) => m.name);
export function restore(t: Tile, n = 1) {
  t.lock = 0;
  t.n += n;
}
type Power = {
  name: string;
  pair?: boolean;
  accepts: (t: Tile) => boolean;
  apply: (g: Game, i: number, j: number, remove: () => void) => void;
};
export const powerRules: Power[] = [
  {
    name: "Añadir dos movimientos",
    accepts: () => true,
    apply: (g, i) => restore(g.b[i], 2),
  },
  {
    name: "Desbloquear",
    accepts: (t) => !!t.lock,
    apply: (g, i) => restore(g.b[i]),
  },
  {
    name: "Cambiar color",
    accepts: (t) => t.c !== 5,
    apply: (g, i) => {
      const t = g.b[i];
      t.hidden = false;
      t.c = (t.c + 1) % 5;
      if (t.c === t.half) t.c = (t.c + 1) % 5;
    },
  },
  {
    name: "Intercambiar",
    pair: true,
    accepts: () => true,
    apply: (g, i, j) => {
      [g.b[i], g.b[j]] = [g.b[j], g.b[i]];
    },
  },
  {
    name: "Eliminar",
    accepts: () => true,
    apply: (_g, _i, _j, remove) => remove(),
  },
];
export const powers = powerRules.map((p) => p.name);
export const specials: {
  name: string;
  rank: number;
  spawn: (t: Tile, sample: number) => void;
}[] = [
  {
    name: "Bicolor",
    rank: 1,
    spawn: (t, r) => {
      t.half = (t.c + 1 + Math.floor(r * 4)) % 5;
    },
  },
  {
    name: "Resistente",
    rank: 1,
    spawn: (t) => {
      t.tough = true;
    },
  },
  {
    name: "Misteriosa",
    rank: 2,
    spawn: (t) => {
      t.hidden = true;
    },
  },
  {
    name: "Unida",
    rank: 3,
    spawn: (t) => {
      t.pair = t.id;
    },
  },
];
export const difficulties = ["Fácil", "Normal", "Difícil", "Experto"];

export const rules = {
  moves: [4, 3, 3, 2],
  special: [0, 0.045, 0.11, 0.18],
  goal: 10,
  seconds: 90,
  points: 10,
  capacity: 3,
};
export const themes = {
  Neon: ["#ff656d", "#29dfd4", "#ffcb44", "#ab82ff", "#7ade78"],
  Pastel: ["#ffabb5", "#87e6ef", "#ffdf90", "#ceb1fa", "#abebb4"],
  Cristal: ["#fb83cb", "#74f5ff", "#fff3b9", "#829cff", "#60faba"],
  Naturaleza: ["#ef8254", "#37bba1", "#e6bb58", "#b699cf", "#9acc58"],
  Oscuro: ["#ba435e", "#20999e", "#c38b35", "#7356bc", "#499354"],
};
