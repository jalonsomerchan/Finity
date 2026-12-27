import {
  rules,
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
export const line = (i: number, a: number) => (a === 1 ? i >> 2 : i % 4);
const at = (r: number, k: number, a: number) =>
  a === 1 ? r * 4 + k : k * 4 + r;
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
  const rows = new Set([line(i, a)]);
  for (const r of rows)
    for (const t of b.filter((t, j) => t.pair && line(j, a) === r))
      b.forEach((u, j) => {
        if (t.pair === u.pair) rows.add(line(j, a));
      });
  return b.flatMap((_, j) => (rows.has(line(j, a)) ? [j] : []));
}
export function legal(b: Tile[], i: number, a: number) {
  return linked(b, i, a).every((j) => !(b[j].lock & a));
}
export function shift(b: Tile[], i: number, a: number, dir: number, unlimited = false) {
  const out = b.slice();
  for (const j of linked(b, i, a)) {
    const t = { ...b[j] };
    if (!unlimited) {
      if (t.lock) t.lock = 3;
      else if (--t.n === 0) t.lock = a;
    }
    out[at(line(j, a), (line(j, 3 - a) + dir + 4) % 4, a)] = t;
  }
  return out;
}
export function matches(b: Tile[]) {
  const runs: { c: number; ids: number[] }[] = [];
  for (const a of [1, 2])
    for (let r = 0; r < 4; r++)
      for (let c = 0; c <= 5; c++) {
        let ids: number[] = [];
        for (let k = 0; k <= 4; k++) {
          const j = at(r, k, a),
            t = b[j];
          if (k < 4 && !t.hidden && (t.c === c || t.half === c)) ids.push(j);
          else {
            if (ids.length >= 3) runs.push({ c, ids });
            ids = [];
          }
        }
      }
  return runs;
}
export function setUnlimited(game: Game, unlimited: boolean): Game {
  const b = game.b.map((t) =>
    unlimited && t.lock ? { ...t, lock: 0, n: 1 } : t,
  );
  return { ...game, unlimited, b };
}

export function start(mode = 0, d = 1, seed = Date.now() >>> 0) {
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
    bag: [0, 3, 4],
    streak: 0,
    time: rules.seconds,
    turn: 0,
  };
  deal(g);
  return g;
}
function deal(g: Game) {
  do {
    g.b = Array.from({ length: 16 }, () => tile(g, false));
  } while (
    matches(g.b).length ||
    ![1, 2].some((a) =>
      [0, 1, 2, 3].some((r) =>
        [-1, 1].some((s) => matches(shift(g.b, at(r, 0, a), a, s)).length),
      ),
    )
  );
}

function fall(g: Game, dead: Set<number>) {
  const before = g.b.slice();
  for (let x = 0; x < 4; x++) {
    let y = x + 12;
    for (let j = y; j >= 0; j -= 4)
      if (!dead.has(j)) {
        g.b[y] = before[j];
        y -= 4;
      }
    for (; y >= 0; y -= 4) g.b[y] = tile(g);
  }
  g.b.forEach((t, i) => {
    if (
      t.hidden &&
      i >= 4 &&
      before[before.indexOf(t) - 4]?.id !== g.b[i - 4].id
    )
      t.hidden = false;
    if (t.pair === t.id && !before.includes(t)) {
      const u = g.b[i % 4 === 3 ? i - 1 : i + 1];
      if (!u.pair && u.c !== 5) u.pair = t.id;
      else delete t.pair;
    }
  });
  for (const t of g.b)
    if (t.pair && !g.b.some((u) => u !== t && u.pair === t.pair)) delete t.pair;
}
export const adjacent = (i: number, j: number) =>
  Math.abs((i % 4) - (j % 4)) + Math.abs((i >> 2) - (j >> 2)) === 1;
export function usable(t: Tile, p: number) {
  return powerRules[p]?.accepts(t) ?? false;
}
export function over(g: Game) {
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
    if (!power || !usable(t, p) || (power.pair && (!g.b[j] || !adjacent(i, j))))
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
        runs.some((r) => r.ids.length === 4) ||
        g.lines % 3 === 0)
    )
      g.bag.push(Math.floor(random(g) * powers.length));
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
          runs.some(
            (r) => r.ids.length === 4 && (r.c === t.c || r.c === t.half),
          )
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
