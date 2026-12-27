import { expect, test } from "vitest";
import {
  setUnlimited,
  start,
  shift,
  legal,
  over,
  play,
  matches,
  linked,
} from "./engine";
test("semillas jugables, sin tríos previos", () => {
  for (let i = 0; i < 80; i++) {
    const g = start(0, i % 4, i);
    expect(start(0, i % 4, i)).toEqual(g);
    expect(matches(g.b)).toEqual([]);
    expect(
      [1, 2].some((a) =>
        [0, 5, 10, 15].some((j) =>
          [-1, 1].some((s) => matches(shift(g.b, j, a, s)).length),
        ),
      ),
    ).toBe(true);
  }
});
test("rotación circular, bloqueo, cancelación y pureza", () => {
  const g = start(0, 1, 156);
  g.b[3].n = 1;
  expect(play(g, { i: 0, a: 1, s: 0 })).toEqual([]);
  const next = play(g, { i: 0, a: 1, s: 1 }).at(-1)!.g;
  expect(next.b[0].id).toBe(g.b[3].id);
  expect(g.b[3].n).toBe(1);
  expect(legal(next.b, 0, 1)).toBe(false);
  expect(play(next, { i: 0, a: 1, s: 1 })).toEqual([]);
  expect(shift(next.b, 0, 2, 1)[4].lock).toBe(3);
});
test("cruce sin duplicados y resistencia", () => {
  const g = start(0, 1, 156);
  for (const i of [1, 4, 5, 6, 9]) g.b[i].c = 3;
  g.b[7].c = 2;
  g.b[5].tough = true;
  g.b[6].half = 0;
  const frames = play(g, { i: 15, slot: 0 });
  expect(frames[0].g.score).toBe(50);
  expect(frames.at(-1)!.g.b.some((t) => t.id === g.b[5].id && !t.tough)).toBe(
    true,
  );
  expect(frames.at(-1)!.g.b.some((t) => t.id === g.b[6].id && t.c === 0)).toBe(
    true,
  );
});
test("uniones transitivas y fin de partida con reserva", () => {
  const g = start();
  g.b[0].pair = g.b[5].pair = 44;
  g.b[4].pair = g.b[8].pair = 45;
  expect(linked(g.b, 0, 1)).toHaveLength(12);
  g.b.forEach((t) => (t.lock = 3));
  expect(over(g)).toBe(false);
  g.bag = [];
  expect(over(g)).toBe(true);
});
test("cuarteto devuelve un movimiento y la gravedad revela incógnitas", () => {
  const g = start(0, 1, 156);
  g.b.slice(0, 4).forEach((t) => (t.c = 0));
  g.b[4].hidden = true;
  const next = play(g, { i: 15, slot: 0 }).at(-1)!.g;
  expect(next.b[4].hidden).toBe(false);
  expect(next.b[6].n).toBe(g.b[6].n + 1);
});
test("ascenso y reloj", () => {
  const g = start(0, 1, 156);
  g.progress = 10;
  g.b.slice(0, 3).forEach((t) => (t.c = 5));
  expect(play(g, { i: 15, slot: 0 }).at(-1)!.g.level).toBe(2);
  g.mode = 3;
  g.time = 0;
  expect(over(g)).toBe(true);
});
test("potenciadores respetan adyacencia, límites y desbloqueo", () => {
  const g = start(1, 2, 156);
  g.bag = [1, 2, 3];
  expect(play(g, { i: 0, slot: 0 })).toEqual([]);
  g.b[0].lock = 3;
  g.b[0].n = 0;
  expect(play(g, { i: 0, slot: 0 }).at(-1)?.g.b[0].lock).toBe(0);
  expect(play(g, { i: 3, j: 4, slot: 2 })).toEqual([]);
  expect(play(g, { i: 0, j: 1, slot: 2 }).at(-1)?.g.b[1].id).toBe(g.b[0].id);
  expect(play(g, { i: 0, slot: 1 }).at(-1)?.g.b[0].c).not.toBe(g.b[0].c);
});
test("tablero estable en partidas de todas las dificultades", () => {
  for (let d = 0; d < 4; d++) {
    let g = start(0, d, 174);
    for (let n = 0; n < 50 && !over(g); n++) {
      const action = [1, 2]
        .flatMap((a) => [0, 5, 10, 15].map((i) => ({ i, a, s: 1 })))
        .find((m) => legal(g.b, m.i, m.a));
      const frames = action
        ? play(g, action)
        : g.bag
            .flatMap((_, slot) =>
              g.b.map((_, i) => play(g, { i, slot, j: i % 4 ? i - 1 : i + 1 })),
            )
            .find((f) => f.length)!;
      g = frames.at(-1)!.g;
      expect(new Set(g.b.map((t) => t.id)).size).toBe(16);
      expect(g.bag.length).toBeLessThanOrEqual(3);
    }
  }
});

test("movimientos ilimitados desbloquea las fichas y conserva el reloj", () => {
  const g = start(3, 1, 156);
  g.b.forEach((t) => Object.assign(t, { lock: 3, n: 0 }));
  const free = setUnlimited(g, true);
  const move = { i: 0, a: 1, s: 1 };
  const last = play(free, move).at(-1)!.g;
  expect(last.b.every((t) => !t.lock && t.n > 0)).toBe(true);
  expect(over({ ...free, time: 0 })).toBe(true);
  expect(shift(setUnlimited(free, false).b, 0, 1, 1)[0].lock).toBe(1);
});
test.each([4, 5, 6, 7, 8])("geometría, gravedad y opciones de lado %i", (n) => {
  const g = start(4, 1, 69, n);
  expect(g.b).toHaveLength(n * n);
  expect(matches(g.b)).toEqual([]);
  expect(over(g)).toBe(false);
  expect(setUnlimited(g, false).unlimited).toBe(true);
  expect(shift(g.b, 0, 1, -1, true)[n - 1]).toEqual(g.b[0]);
  expect(shift(g.b, 0, 2, -1, true)[n * (n - 1)]).toEqual(g.b[0]);
  expect(play(g, { slot: 1, i: n - 1, j: n })).toEqual([]);
  const removed = play(g, { slot: 2, i: n * n - 1 }).at(-1)!.g;
  expect(removed.b).toHaveLength(n * n);
  expect(removed.b.some((t) => t.id === g.b[n * n - 1].id)).toBe(false);
  g.b.forEach((t, i) => (t.c = (Math.floor(i / n) + (i % n)) % 5));
  expect(over(g)).toBe(true);
  expect(play(g, { a: 1, i: 0, s: 1 })).toEqual([]);
  g.b[n].c = 4;
  g.b[n * 2].c = 4;
  g.b[1].c = 4;
  expect(over(g)).toBe(false);
  const next = play(g, { i: 0, a: 1, s: -1 }).at(-1)!.g;
  expect(next.lines).toBeGreaterThan(0);
  expect(next.b.every((t) => !t.lock)).toBe(true);
});
test("Última jugada admite preparación y termina tras perder la última opción", () => {
  let found = false;
  for (let seed = 0; seed < 150 && !found; seed++) {
    const g = start(4, 0, seed);
    const next = play(g, { i: 0, a: 1, s: 1 }).at(-1)!.g;
    if (next.lines === 0 && over(next)) {
      expect(next.b[0]).toEqual(g.b[3]);
      expect(next.bag).toHaveLength(3);
      found = true;
    }
  }
  expect(found).toBe(true);
});
