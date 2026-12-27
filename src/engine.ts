import {
  rules,
  sizes,
  restore,
  modeRules,
  powerRules,
  specials,
  powers,
} from "./config";
export * from "./config";
export type Tile = {
  id: number;
  c: number;
  n: number;
  lock: number;
  half?: number;
  pair?: number;
  hidden?: boolean;
  tough?: boolean;
};
export type Game = {
  unlimited?: boolean;
  b: Tile[];
  seed: number;
  id: number;
  mode: number;
  d: number;
  level: number;
  score: number;
  lines: number;
  progress: number;
  bag: number[];
  streak: number;
  time: number;
  turn: number;
};
export type Frame = { g: Game; hit: number[]; chain: number };
export const side = (b: Tile[]) => Math.sqrt(b.length);
export const line = (i: number, a: number, n = 4) =>
  a === 1 ? Math.floor(i / n) : i % n;
const at = (r: number, k: number, a: number, n: number) =>
  a === 1 ? r * n + k : k * n + r;
export const destination = (i: number, a: number, dir: number, n: number) =>
  at(line(i, a, n), (line(i, 3 - a, n) + dir + n) % n, a, n);
function random(g: Game) {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
const rank = (g: Game) => Math.min(3, g.d + Math.floor((g.level - 1) / 2));
function tile(g: Game, special = true): Tile {
  const d = rank(g),
    c = Math.floor(random(g) * 5);
  const t: Tile = {
    id: ++g.id,
    c,
    n: rules.moves[d] + modeRules[g.mode].bonus - (random(g) < 0.33 ? 1 : 0),
    lock: 0,
  };
  if (special && random(g) < rules.special[d]) {
    const options = specials.filter((kind) => kind.rank <= d);
    options[Math.floor(random(g) * options.length)].spawn(t, random(g));
  }
  return t;
}
export function linked(b: Tile[], i: number, a: number) {
  const n = side(b);
  const rows = new Set([line(i, a, n)]);
  for (const r of rows)
    for (const t of b.filter((t, j) => t.pair && line(j, a, n) === r))
      b.forEach((u, j) => {
        if (t.pair === u.pair) rows.add(line(j, a, n));
      });
  return b.flatMap((_, j) => (rows.has(line(j, a, n)) ? [j] : []));
}
export function legal(b: Tile[], i: number, a: number) {
  return linked(b, i, a).every((j) => !(b[j].lock & a));
}
export function shift(
  b: Tile[],
  i: number,
  a: number,
  dir: number,
  unlimited = false,
) {
  const out = b.slice();
  for (const j of linked(b, i, a)) {
    const t = { ...b[j] };
    if (!unlimited) {
      if (t.lock) t.lock = 3;
      else if (--t.n === 0) t.lock = a;
    }
    out[destination(j, a, dir, side(b))] = t;
  }
  return out;
}
export function matches(b: Tile[]) {
  const n = side(b);
  const runs: { c: number; ids: number[] }[] = [];
  for (const a of [1, 2])
    for (let r = 0; r < n; r++)
      for (let c = 0; c <= 5; c++) {
        let ids: number[] = [];
        for (let k = 0; k <= n; k++) {
          const j = at(r, k, a, n),
            t = b[j];
          if (k < n && !t.hidden && (t.c === c || t.half === c)) ids.push(j);
          else {
            if (ids.length >= 3) runs.push({ c, ids });
            ids = [];
          }
        }
      }
  return runs;
}
export function setUnlimited(game: Game, unlimited: boolean): Game {
  unlimited ||= !!modeRules[game.mode].requiresOption;
  const b = game.b.map((t) =>
    unlimited && t.lock ? { ...t, lock: 0, n: 1 } : t,
  );
  return { ...game, unlimited, b };
}

export function start(mode = 0, d = 1, seed = Date.now() >>> 0, n = 4) {
  if (!sizes.includes(n)) throw new RangeError("Tamaño no admitido");
  const last = !!modeRules[mode].requiresOption;
  const g: Game = {
    mode,
    d,
    seed,
    b: [],
    id: 0,
    level: 1,
    score: 0,
    progress: 0,
    lines: 0,
    unlimited: last,
    bag: last ? [2, 3, 4] : [0, 3, 4],
    streak: 0,
    time: rules.seconds,
    turn: 0,
  };
  deal(g, n);
  return g;
}
// Solo cuentan desplazamientos de una casilla, incluidos los de líneas unidas.
export function hasOption(b: Tile[]) {
  const n = side(b);
  for (const a of [1, 2])
    for (let r = 0; r < n; r++) {
      const i = at(r, 0, a, n);
      if (!legal(b, i, a)) continue;
      for (const dir of [-1, 1]) {
        const moved = shift(b, i, a, dir, true);
        if (matches(moved).some((run) => run.ids.some((j) => !moved[j].tough)))
          return true;
      }
    }
  return false;
}
function deal(g: Game, n = side(g.b)) {
  do {
    g.b = Array.from({ length: n * n }, () => tile(g, false));
    // Evita regenerar tableros grandes enteros por cada trío accidental.
    if (n > 4)
      g.b.forEach((t, i) => {
        const triple = (step: number) =>
          g.b[i - step].c === t.c && g.b[i - 2 * step].c === t.c;
        while ((i % n >= 2 && triple(1)) || (i >= 2 * n && triple(n)))
          t.c = (t.c + 1) % 5;
      });
  } while (matches(g.b).length || !hasOption(g.b));
}

function fall(g: Game, dead: Set<number>) {
  const n = side(g.b);
  const before = g.b.slice();
  for (let x = 0; x < n; x++) {
    let y = x + n * (n - 1);
    for (let j = y; j >= 0; j -= n)
      if (!dead.has(j)) {
        g.b[y] = before[j];
        y -= n;
      }
    for (; y >= 0; y -= n) g.b[y] = tile(g);
  }
  g.b.forEach((t, i) => {
    if (
      t.hidden &&
      i >= n &&
      before[before.indexOf(t) - n]?.id !== g.b[i - n].id
    )
      t.hidden = false;
    if (t.pair === t.id && !before.includes(t)) {
      const u = g.b[i % n === n - 1 ? i - 1 : i + 1];
      if (!u.pair && u.c !== 5) u.pair = t.id;
      else delete t.pair;
    }
  });
  for (const t of g.b)
    if (t.pair && !g.b.some((u) => u !== t && u.pair === t.pair)) delete t.pair;
}
export const adjacent = (i: number, j: number, n = 4) =>
  Math.abs((i % n) - (j % n)) +
    Math.abs(Math.floor(i / n) - Math.floor(j / n)) ===
  1;
export function usable(t: Tile, p: number) {
  return powerRules[p]?.accepts(t) ?? false;
}
export function over(g: Game) {
  if (modeRules[g.mode].requiresOption) return !hasOption(g.b);
  return (
    (modeRules[g.mode].timed && g.time <= 0) ||
    (!g.b.some((_, i) => legal(g.b, i, 1) || legal(g.b, i, 2)) &&
      !g.bag.some((p) => g.b.some((t) => usable(t, p))))
  );
}
export type Action =
  { i: number; a: number; s: number } | { i: number; slot: number; j?: number };
export function play(old: Game, m: Action) {
  const g = structuredClone(old),
    frames: Frame[] = [],
    { i } = m;
  let chain = 0;
  const snap = (hit: number[] = []) =>
    frames.push({ g: structuredClone(g), hit, chain });
  if (!g.b[i] || over(g)) return frames;
  if ("a" in m) {
    if (![1, 2].includes(m.a) || Math.abs(m.s) !== 1 || !legal(g.b, i, m.a))
      return frames;
    g.b = shift(g.b, i, m.a, m.s, g.unlimited);
  } else {
    const p = g.bag[m.slot],
      t = g.b[i],
      j = m.j ?? -1;
    const power = powerRules[p];
    if (
      !power ||
      !usable(t, p) ||
      (power.pair && (!g.b[j] || !adjacent(i, j, side(g.b))))
    )
      return frames;
    g.bag.splice(m.slot, 1);
    power.apply(g, i, j, () => {
      snap([i]);
      fall(g, new Set([i]));
    });
  }
  g.turn++;
  // Una línea de resistentes solo recibe un impacto por cascada si conserva sus integrantes.
  const prior = new Set<string>();
  while (true) {
    const runs = matches(g.b).filter(({ ids, c }) => {
      const key =
        c +
        "-" +
        ids
          .map((j) => g.b[j].id)
          .sort()
          .join();
      if (prior.has(key)) return false;
      prior.add(key);
      return true;
    });
    if (!runs.length) break;
    chain++;
    if (chain === 1) g.streak++;
    const hit = new Set(runs.flatMap((r) => r.ids));
    g.lines += runs.length;
    g.score += hit.size * rules.points * chain;
    if (modeRules[g.mode].levels)
      g.progress = Math.min(rules.goal, g.progress + runs.length);
    if (
      g.bag.length < rules.capacity &&
      (chain > 1 ||
        g.streak % 2 === 0 ||
        runs.some((r) => r.ids.length >= 4) ||
        g.lines % 3 === 0)
    ) {
      const min = modeRules[g.mode].requiresOption ? 2 : 0;
      g.bag.push(min + Math.floor(random(g) * (powers.length - min)));
    }
    snap([...hit]);
    if (modeRules[g.mode].levels && runs.some((r) => r.c === 5)) {
      g.level++;
      g.progress = 0;
      deal(g);
      break;
    }
    const dead = new Set<number>();
    g.b.forEach((t, j) => {
      if (!hit.has(j)) {
        if (
          runs.some((r) => r.ids.length >= 4 && (r.c === t.c || r.c === t.half))
        )
          restore(t);
        return;
      }
      const colors = runs.filter((r) => r.ids.includes(j)).map((r) => r.c);
      if (t.tough) t.tough = false;
      else if (t.half !== undefined && new Set(colors).size === 1) {
        if (colors.includes(t.c)) t.c = t.half;
        delete t.half;
      } else dead.add(j);
    });
    fall(g, dead);
  }
  if (!chain) g.streak = 0;
  if (g.progress === rules.goal) {
    let count = g.b.filter((t) => t.c === 5).length;
    const pool = g.b.filter((t) => t.c !== 5 && !t.pair);
    while (count++ < 3 && pool.length) {
      const t = pool.splice(Math.floor(random(g) * pool.length), 1)[0];
      g.b[g.b.indexOf(t)] = { id: t.id, c: 5, n: 4, lock: 0 };
    }
    if (matches(g.b).some((r) => r.c === 5)) {
      const stars = g.b.filter((t) => t.c === 5);
      const k = g.b.indexOf(stars[0]);
      const j = g.b.findIndex(
        (t, i) =>
          t.c !== 5 &&
          !t.pair &&
          !matches(
            g.b.map((cell, index) =>
              index === k ? t : index === i ? stars[0] : cell,
            ),
          ).some((r) => r.c === 5),
      );
      if (j >= 0) {
        const target = g.b[j];
        g.b[j] = { ...stars[0], id: target.id };
        g.b[k] = { ...target, id: stars[0].id };
        if (matches(g.b).some((r) => r.ids.includes(k)))
          g.b[k] = {
            id: stars[0].id,
            c: target.c,
            hidden: true,
            n: 3,
            lock: 0,
          };
      }
    }
  }
  snap();
  return frames;
}
