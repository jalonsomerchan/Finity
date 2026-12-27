import Dexie from "dexie";
import { create } from "zustand";
import { start, over, side, type Game, type themes } from "./engine";
type Stat = {
  best: number;
  games: number;
  lines: number;
  turns: number;
  level: number;
};
export const empty: Stat = { best: 0, games: 0, lines: 0, turns: 0, level: 1 };
type Data = {
  size: number;
  free?: boolean;
  g: Game;
  stats: Record<string, Stat>;
  theme: keyof typeof themes;
  sound: boolean;
  buzz: boolean;
};
const db = new Dexie("finity");
db.version(1).stores({ data: "" });
export const recordKey = (mode: number, d: number, n: number) =>
  mode + "-" + d + (n === 4 ? "" : "-" + n);
export const key = (g: Game) => recordKey(g.mode, g.d, side(g.b));
export const useData = create<Data>(() => ({
  size: 4,
  g: start(0, 1, 156),
  stats: {},
  theme: "Neon",
  sound: true,
  buzz: true,
}));
export async function load() {
  try {
    const saved = await db.table("data").get("save");
    if (saved) useData.setState(saved);
  } catch {
    console.warn("Sin almacenamiento local");
  }
}
export function save(patch: Partial<Data>) {
  useData.setState(patch);
  db.table("data")
    .put(useData.getState(), "save")
    .catch(() => console.warn("No se pudo guardar"));
}
export function commit(g: Game, old: Game) {
  const { stats } = useData.getState(),
    k = key(g),
    s = stats[k] ?? empty;
  save({
    g,
    stats: {
      ...stats,
      [k]: {
        games: s.games + Number(!old.turn && !!g.turn),
        best: Math.max(s.best, g.mode === 3 ? g.lines : g.score),
        level: Math.max(s.level, g.level),
        turns: s.turns + g.turn - old.turn,
        lines: s.lines + g.lines - old.lines,
      },
    },
  });
}
let audio: AudioContext;
export function effect(freq = 340) {
  const { sound, buzz } = useData.getState();
  if (buzz) navigator.vibrate?.(12);
  if (!sound || !window.AudioContext) return;
  audio ??= new AudioContext();
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  osc.frequency.value = freq;
  osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.09);
  gain.gain.value = 0.075;
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(now + 0.19);
}
export function updateSafe() {
  const g = useData.getState().g;
  return !g.turn || over(g);
}
