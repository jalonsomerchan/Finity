import { track as analyticsTrack } from "./analytics";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type CSSProperties,
} from "react";
import { motion } from "motion/react";
import {
  ChartNoAxesColumn,
  Settings,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronRight,
  House,
  Layers,
  Trophy,
  CircleHelp,
  X,
  Plus,
  LockOpen,
  Palette,
  ArrowLeftRight,
  Bomb,
  ArrowUpDown,
  LockKeyhole,
  Star,
  Shield,
  Link2,
  Pause,
  Play,
  Infinity as Loop,
  Leaf,
  Timer,
  Target,
  Check,
} from "lucide-react";
import {
  start,
  play,
  linked,
  side,
  destination,
  sizes,
  modeRules,
  line,
  legal,
  over,
  setUnlimited,
  themes,
  modes,
  difficulties,
  powers,
  rules,
  usable,
  type Game,
  type Tile,
  type Action,
  type Frame,
} from "./engine";
import { save, useData, commit, recordKey, key, empty, effect } from "./state";
import { useGamepad } from "./useGamepad";
import { Sky } from "./Sky";
const icons = [Plus, LockOpen, Palette, ArrowLeftRight, Bomb],
  labels = ["Movimientos", "Desbloquear", "Color", "Intercambiar", "Eliminar"];
const variants = [Layers, Loop, Leaf, Timer, Target];
const symbols = [
  "Círculo",
  "Rombo",
  "Triángulo",
  "Cruz",
  "Hexágono",
  "Estrella",
];
const lessons = [
  "Desliza la primera fila a la derecha. La última ficha aparecerá a la izquierda y cada ficha perderá un punto.",
  "Los candados laterales bloquean la primera fila. Desliza la primera columna hacia abajo para gastar el último movimiento perpendicular.",
  "El candado de la ficha bloquea su fila y su columna. Mira los extremos del tablero. Combina para eliminarla.",
];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function Glyph({ c }: { c: number }) {
  return (
    <svg
      className="glyph"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="9"
      strokeLinejoin="round"
    >
      {
        [
          <circle key="0" cx="32" cy="32" r="20" />,
          <path key="1" d="M32 7 57 32 32 57 7 32Z" />,
          <path key="2" d="M32 10 55 51H9Z" />,
          <path
            key="3"
            d="M32 12V52M12 32H52"
            strokeWidth="14"
            strokeLinecap="round"
          />,
          <path key="4" d="M32 8 53 20V44L32 56 11 44V20Z" />,
          <Star key="5" x="6" y="6" width="52" height="52" />,
        ][c]
      }
    </svg>
  );
}
function Face({
  t,
  palette,
  unlimited,
}: {
  unlimited?: boolean;
  t: Tile;
  palette: string[];
}) {
  const Arrow =
    t.lock === 1 ? ArrowUpDown : t.lock === 2 ? ArrowLeftRight : LockKeyhole;
  return (
    <div
      className={"face lock" + t.lock}
      style={
        {
          "--color": t.hidden ? "#8a9dbb" : palette[t.c],
          "--half": palette[t.half ?? t.c],
        } as CSSProperties
      }
    >
      {t.hidden ? (
        <b>?</b>
      ) : t.half !== undefined ? (
        <div className="dual">
          <Glyph c={t.c} />
          <Glyph c={t.half} />
        </div>
      ) : (
        <Glyph c={t.c} />
      )}
      <div className="dots" key={t.lock}>
        {unlimited ? (
          "∞"
        ) : t.lock ? (
          <Arrow size="1em" strokeWidth={3} />
        ) : (
          Array.from({ length: t.n }, (_, i) => <i key={i} />)
        )}
      </div>
      {t.tough && <Shield className="special" />}
      {t.pair && (
        <span className="special">
          <Link2 size="1em" />
          {t.pair % 100}
        </span>
      )}
    </div>
  );
}
function blockedLabel(axis: number, index: number) {
  return (axis === 1 ? "Fila " : "Columna ") + (index + 1) + " bloqueada";
}

function LockRails({
  tiles,
  drag,
  notice,
}: {
  tiles: Tile[];
  drag?: Drag;
  notice: string;
}) {
  const n = side(tiles);
  return [1, 2].map((axis) =>
    Array.from({ length: n }, (_, index) => {
      if (legal(tiles, index * (n + 1), axis)) return null;
      const label = blockedLabel(axis, index);
      const active = drag?.a
        ? drag.a === axis && line(drag.i, axis, n) === index
        : notice === label;
      return (
        <div
          key={axis + "-" + index}
          role="img"
          aria-label={label}
          className={
            "rail " +
            (axis === 1 ? "row" : "column") +
            (active ? " blocked-attempt" : "")
          }
          style={{ "--offset": 2 + (index * 96) / n + "%" } as CSSProperties}
        >
          <span>
            <LockKeyhole />
          </span>
          <span>
            <LockKeyhole />
          </span>
        </div>
      );
    }),
  );
}
type Drag = {
  i: number;
  x: number;
  y: number;
  a: number;
  v: number;
  id: number;
};
function sizeText(n: number) {
  return n + "×" + n;
}
function SizePicker({
  value,
  choose,
}: {
  value: number;
  choose: (n: number) => void;
}) {
  return (
    <div className="sizes" role="group" aria-label="Tamaño del tablero">
      {sizes.map((n) => (
        <button key={n} aria-pressed={n === value} onClick={() => choose(n)}>
          {sizeText(n)}
        </button>
      ))}
    </div>
  );
}
export default function App() {
  const data = useData(),
    { g: stored, stats, theme, sound, buzz } = data;
  const [statSize, setStatSize] = useState(data.size);
  const free = data.free ?? !!stored.unlimited;
  const [home, setHome] = useState(true);
  const [panel, show] = useState(""),
    [mode, setMode] = useState(stored.mode),
    [d, setD] = useState(stored.d);
  const [demo, teach] = useState<Game>(),
    [frame, setFrame] = useState<Frame>(),
    [drag, setDrag] = useState<Drag>(),
    [busy, setBusy] = useState(false);
  const [slot, pick] = useState(-1),
    [first, select] = useState(-1),
    [selection, focus] = useState(-1),
    [notice, tell] = useState("");
  const board = useRef<HTMLDivElement>(null),
    timer = useRef(0),
    gate = useRef(false);
  const g = frame?.g ?? demo ?? stored,
    ended = !busy && over(g),
    menu = home && !demo,
    canResume =
      !over(stored) && (stored.turn > 0 || stored.time < rules.seconds),
    modal = panel || (!menu && ended ? "Fin de partida" : "");
  const n = side(g.b);
  const palette = [...themes[theme], "#fff4bf"],
    power = g.bag[slot],
    Mode = variants[g.mode],
    timed = g.mode === 3;
  function hint(msg: string) {
    tell(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(""), 1800);
  }
  function reset() {
    pick(-1);
    select(-1);
    setDrag(undefined);
    tell("");
  }
  const history = useRef<string[]>([]);
  function back() {
    show(history.current.pop() ?? "");
  }
  function open(p: string) {
    if (gate.current || demo) return;
    reset();
    if (panel && p) history.current.push(panel);
    else history.current = [];
    setStatSize(menu ? data.size : side(stored.b));
    setMode(g.mode);
    setD(g.d);
    show(p);
  }
  function goHome() {
    if (gate.current || demo) return;
    open("");
    focus(-1);
    setHome(true);
  }
  function launch() {
    analyticsTrack('game_start');
    setHome(false);
    save({ g: setUnlimited(start(mode, d, undefined, data.size), free), free });
    show("");
    reset();
    focus(-1);
  }
  async function move(m: Action) {
    if (gate.current || modal || menu) return;
    setDrag(undefined);
    if (
      demo &&
      (!("a" in m) ||
        demo.turn >= 2 ||
        m.s !== 1 ||
        (demo.turn === 0 ? m.a !== 1 || m.i >= 4 : m.a !== 2 || m.i % 4 !== 0))
    ) {
      effect(100);
      return;
    }
    const frames = play(g, m);
    if (!frames.length) {
      hint(
        "a" in m
          ? blockedLabel(m.a, line(m.i, m.a, n))
          : "Movimiento bloqueado",
      );
      effect(105);
      return;
    }
    gate.current = true;
    setBusy(true);
    reset();
    effect();
    if ("a" in m) {
      setDrag({ i: m.i, x: 0, y: 0, a: m.a, v: m.s, id: -1 });
      await wait(135);
      setDrag(undefined);
    }
    for (const f of frames) {
      setFrame(f);
      if (f.hit.length) {
        effect(500 + f.chain * 90);
        await wait(355);
      } else await wait(245);
    }
    const next = frames.at(-1)!.g;
    if (demo) teach(next);
    else {
      commit(next, g);
      if (next.level > g.level) analyticsTrack('level_complete', { level: g.level, score: next.score });
      if (!over(g) && over(next)) analyticsTrack('game_end', { outcome: 'loss', score: next.score });
      if (next.level > g.level) hint("¡Nivel " + next.level + "!");
      else if (next.streak > 1) hint("¡Racha ×" + next.streak + "!");
    }
    setFrame(undefined);
    gate.current = false;
    setBusy(false);
  }
  function target(i: number) {
    if (power === undefined) return;
    if (!usable(g.b[i], power)) {
      hint("Elige otra ficha");
      return;
    }
    if (power === 3 && first < 0) {
      select(i);
      return;
    }
    if (first === i) {
      select(-1);
      return;
    }
    void move({ slot, i: first < 0 ? i : first, j: i });
  }
  function down(e: PointerEvent<HTMLDivElement>, i: number) {
    if (!e.isPrimary || e.button || busy || modal || drag) return;
    focus(-1);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ i, id: e.pointerId, x: e.clientX, y: e.clientY, a: 0, v: 0 });
  }
  function track(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId || busy || slot >= 0) return;
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y;
    if (!drag.a && Math.max(Math.abs(x), Math.abs(y)) < 6) return;
    const a = drag.a || (Math.abs(x) > Math.abs(y) ? 1 : 2);
    setDrag({
      ...drag,
      a,
      v: Math.max(
        -1,
        Math.min(1, ((a === 1 ? x : y) * n) / board.current!.clientWidth),
      ),
    });
  }
  function release(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId || busy) return;
    setDrag(undefined);
    if (slot >= 0) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 14)
        target(drag.i);
    } else if (Math.abs(drag.v) > 0.23)
      void move({ i: drag.i, a: drag.a, s: Math.sign(drag.v) });
  }
  useEffect(() => {
    if (menu || !timed || modal || demo || ended) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      if (now - last < 1000) return;
      if (gate.current) return;
      const current = useData.getState().g;
      const elapsed = Math.floor((now - last) / 1000);
      last += elapsed * 1000;
      if (current.time <= elapsed) {
        if (current.time > 0) analyticsTrack('game_end', { score: current.score });
        setDrag(undefined);
      }
      save({ g: { ...current, time: Math.max(0, current.time - elapsed) } });
    }, 100);
    return () => clearInterval(id);
  }, [menu, timed, modal, demo, ended]);
  function input(k: string, shift = false, fromPad = false) {
    if (busy || drag) return;
    if (menu) {
      if (k === "Escape") back();
      return;
    }
    if (k === "Escape") {
      if (demo) {
        teach(undefined);
        reset();
      } else if (slot >= 0) reset();
      else if (panel) back();
      else open("Pausa");
      return;
    }
    if (modal) return;
    if (demo && k === "Enter") {
      teach(undefined);
      return;
    }
    if (["1", "2", "3"].includes(k) && !demo && g.bag[+k - 1] !== undefined) {
      select(-1);
      pick(slot === +k - 1 ? -1 : +k - 1);
      return;
    }
    const i = Math.max(selection, 0);
    if (k === "Enter") {
      target(i);
      return;
    }
    const direction = [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
    ].indexOf(k);
    if (direction < 0) return;
    const a = direction < 2 ? 1 : 2,
      s = direction % 2 ? 1 : -1;
    if (shift && slot < 0) {
      focus(i);
      void move({ i, a, s });
    } else focus(selection < 0 && !fromPad ? 0 : destination(i, a, s, n));
  }
  const pad = useGamepad(
    modal || (menu ? "home" : "board"),
    busy || !!drag,
    (key, shift) => {
      if (key === "Start") {
        if (modal === "Pausa") show("");
        else if (!menu && !modal && !demo) open("Pausa");
        return;
      }
      if (key === "Escape" && modal) {
        if (modal === "Fin de partida") goHome();
        else back();
        return;
      }
      if (demo && key === "Enter" && demo.turn < 2) return;
      input(key, shift, true);
    },
  );
  const cursor = pad ? Math.max(selection, 0) : selection;
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (slot >= 0 && e.key === "Enter") e.preventDefault();
      if (!menu && !modal && e.key.startsWith("Arrow")) e.preventDefault();
      if (
        e.key === "Enter" &&
        document.activeElement?.tagName === "BUTTON" &&
        slot < 0
      )
        return;
      input(e.key, e.shiftKey);
    }
    function hide() {
      if (!menu && document.hidden && !demo && !modal && !busy) open("Pausa");
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("keydown", keydown);
    return () => {
      window.removeEventListener("keydown", keydown);
      document.removeEventListener("visibilitychange", hide);
    };
  });

  const moving =
    drag?.a && legal(g.b, drag.i, drag.a) ? linked(g.b, drag.i, drag.a) : [];
  const progress = g.mode === 0 ? g.progress : g.lines % 10;
  const stat = stats[recordKey(mode, d, statSize)] ?? empty;
  const choose = (
    <>
      {(!menu || modal === "Estadísticas") && (
        <div className="options">
          {modes.map((name, i) => {
            const Icon = variants[i];
            return (
              <button
                key={i}
                className={mode === i ? "on" : ""}
                onClick={() => setMode(i)}
              >
                <Icon />
                {name}
              </button>
            );
          })}
        </div>
      )}
      {modal === "Estadísticas" && (
        <SizePicker value={statSize} choose={setStatSize} />
      )}
      <h3>
        Dificultad {modal === "Nueva partida" && " · " + sizeText(data.size)}
      </h3>
      <div className="options">
        {difficulties.map((name, i) => (
          <button
            key={i}
            className={d === i ? "on" : ""}
            onClick={() => setD(i)}
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
  return (
    <>
      <Sky />
      <header>
        {menu ? (
          <button className="help" onClick={() => open("Cómo jugar")}>
            <CircleHelp />
            Cómo jugar
          </button>
        ) : (
          <button
            className="brand"
            aria-label="Volver al inicio"
            onClick={goHome}
          >
            <img src={`${import.meta.env.BASE_URL}mark.svg`} />
            Finity
          </button>
        )}
        <nav>
          <button
            aria-label="Estadísticas"
            onClick={() => open("Estadísticas")}
          >
            <ChartNoAxesColumn />
          </button>
          <button aria-label="Sonido" onClick={() => save({ sound: !sound })}>
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button aria-label="Ajustes" onClick={() => open("Ajustes")}>
            <Settings />
          </button>
        </nav>
      </header>
      {menu ? (
        <motion.main
          className="home"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="fan" aria-hidden="true">
            {[0, 1, 2].map((c) => (
              <div
                key={c}
                className="face"
                style={
                  {
                    "--color": palette[c],
                    "--half": palette[c],
                  } as CSSProperties
                }
              >
                <Glyph c={c} />
              </div>
            ))}
          </div>
          <h1>Finity</h1>
          {canResume && (
            <button
              className="resume"
              onClick={() => {
                reset();
                setHome(false);
              }}
            >
              <Play fill="currentColor" />
              <span>
                Continuar partida
                <small>
                  {modes[stored.mode]} · {sizeText(side(stored.b))} ·{" "}
                  {difficulties[stored.d]} ·{" "}
                  {stored.mode === 3
                    ? stored.time + " s"
                    : stored.score + " puntos"}
                </small>
              </span>
              <ChevronRight />
            </button>
          )}
          <SizePicker value={data.size} choose={(size) => save({ size })} />
          <h2>{pad ? "A · Elegir   B · Volver" : "Elige un modo"}</h2>
          <div className="games">
            {modes.map((name, i) => {
              const Icon = variants[i];
              return (
                <button
                  key={name}
                  style={
                    { "--accent": palette[[1, 3, 4, 0, 2][i]] } as CSSProperties
                  }
                  onClick={() => {
                    open("Nueva partida");
                    setMode(i);
                  }}
                >
                  <span className="badge">
                    <Icon />
                  </span>
                  <span>
                    {name}
                    <small>
                      {
                        [
                          "Combina estrellas y sube de nivel",
                          "Supera tu mejor puntuación",
                          "Juega con movimientos extra",
                          "Haz más combos en 90 segundos",
                          "Juega mientras quede una combinación",
                        ][i]
                      }
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              );
            })}
          </div>
        </motion.main>
      ) : (
        <main>
          <section className="scores">
            <div>
              Puntos<strong>{g.score.toLocaleString("es-ES")}</strong>
            </div>
            <button className="mode" onClick={() => open("Nueva partida")}>
              <Mode />
              {modes[g.mode]}
              <ChevronDown />
            </button>
            <div>
              <Trophy /> Récord<strong>{stats[key(g)]?.best ?? 0}</strong>
            </div>
          </section>
          <div className="level">
            <span>
              {timed
                ? "Tiempo · " + g.time + " s"
                : g.mode === 0
                  ? "Nivel " + g.level
                  : difficulties[g.d]}
            </span>
            <div>
              <i
                style={{
                  width:
                    (timed ? g.time / rules.seconds : progress / rules.goal) *
                      100 +
                    "%",
                }}
              />
            </div>
            {g.mode === 0
              ? progress === 10
                ? "3 estrellas"
                : progress + " / 10"
              : g.lines + " combos"}
          </div>
          <div
            className="rim"
            style={{ "--n": n, "--unit": 4 / n + "cqw" } as CSSProperties}
          >
            <div
              ref={board}
              className="board"
              onPointerMove={track}
              onPointerUp={release}
              onLostPointerCapture={(e) => {
                if (drag?.id === e.pointerId && !gate.current)
                  setDrag(undefined);
              }}
              onPointerCancel={() => {
                if (!busy) setDrag(undefined);
              }}
            >
              {g.b.flatMap((t, i) => {
                const active = moving.includes(i),
                  v = active ? drag!.v : 0,
                  h = drag?.a === 1;
                const ghost =
                  v && line(i, h ? 2 : 1, n) === (v > 0 ? n - 1 : 0);
                const hit = frame?.hit.includes(i);
                return (ghost ? [0, -n * Math.sign(v)] : [0]).map((copy) => (
                  <motion.div
                    key={t.id + "_" + copy}
                    className={
                      "tile " +
                      (first === i ||
                      cursor === i ||
                      (demo &&
                        (demo.turn === 0
                          ? i < 4
                          : demo.turn === 1
                            ? i % 4 === 0
                            : i === 4))
                        ? "selected"
                        : "")
                    }
                    onPointerDown={(e) => down(e, i)}
                    data-cursor={pad && cursor === i ? "true" : undefined}
                    data-id={t.id}
                    data-lock={t.lock}
                    aria-label={
                      t.hidden
                        ? "Misteriosa"
                        : symbols[t.c] +
                          " " +
                          (g.unlimited ? "sin límite" : t.n)
                    }
                    style={{
                      left: (((i % n) + (h ? v + copy : 0)) * 100) / n + "%",
                      top:
                        ((Math.floor(i / n) + (h ? 0 : v + copy)) * 100) / n +
                        "%",
                      transition: busy && drag ? "left .13s,top .13s" : "none",
                    }}
                    layout={frame && !drag ? "position" : false}
                    initial={
                      frame && !copy ? { y: "-110%", opacity: 0 } : false
                    }
                    animate={{
                      y: 0,
                      opacity: 1,
                      scale: hit ? [1, 1.08, 0.12] : 1,
                    }}
                    transition={{
                      duration: 0.26,
                      type: hit ? "tween" : "spring",
                      bounce: 0.24,
                    }}
                  >
                    <Face unlimited={g.unlimited} t={t} palette={palette} />
                    {hit &&
                      Array.from({ length: 8 }, (_, k) => (
                        <em
                          key={k}
                          style={{ transform: "rotate(" + k * 45 + "deg)" }}
                        />
                      ))}
                  </motion.div>
                ));
              })}
            </div>
            <LockRails tiles={g.b} drag={drag} notice={notice} />
            {frame?.hit.length && frame.chain ? (
              <b className="combo">
                +{frame.hit.length * rules.points * frame.chain}
                {frame.chain > 1 ? " ×" + frame.chain : ""}
              </b>
            ) : null}
          </div>
          {demo ? (
            <div className="lesson">
              {pad && demo.turn < 2
                ? demo.turn === 0
                  ? "Mantén L1 y pulsa derecha en la primera fila."
                  : "Mantén L1 y pulsa abajo en la primera columna."
                : lessons[demo.turn]}
              <button disabled={busy} onClick={() => teach(undefined)}>
                {demo.turn === 2 ? "¡Entendido!" : "Salir"}
              </button>
            </div>
          ) : (
            <>
              <div className="tools">
                {[0, 1, 2].map((n) => {
                  const p = g.bag[n],
                    Icon = icons[p] ?? Plus;
                  return (
                    <button
                      key={n}
                      disabled={busy || p === undefined}
                      className={"p" + p + (slot === n ? " chosen" : "")}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        reset();
                        pick(slot === n ? -1 : n);
                      }}
                    >
                      <span>
                        <Icon />
                        <small>{pad ? ["X", "Y", "R1"][n] : n + 1}</small>
                      </span>
                      {labels[p] ?? "Vacío"}
                    </button>
                  );
                })}
              </div>
              <footer>
                <button
                  aria-label="Cómo jugar"
                  onClick={() => open("Cómo jugar")}
                >
                  <CircleHelp />
                </button>
                <span>
                  {notice ||
                    (slot >= 0
                      ? first >= 0
                        ? "Elige una ficha adyacente"
                        : powers[power] +
                          (pad ? " · A para aplicar" : " · Toca una ficha")
                      : pad
                        ? "L1 + dirección · Start para pausar"
                        : !g.turn
                          ? "Desliza una fila o columna"
                          : "")}
                </span>
                <button aria-label="Pausa" onClick={() => open("Pausa")}>
                  <Pause />
                </button>
              </footer>
            </>
          )}
        </main>
      )}
      {modal && (
        <div className="shade" onClick={() => show("")}>
          <motion.article
            role="dialog"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>
              {menu && modal === "Nueva partida" ? modes[mode] : modal}
              {panel && (
                <button aria-label="Cerrar" onClick={back}>
                  <X />
                </button>
              )}
            </h2>
            {["Nueva partida", "Estadísticas"].includes(modal) && choose}
            {modal === "Nueva partida" && (
              <>
                <p>
                  {
                    [
                      "Llena la barra y alinea tres estrellas para ascender.",
                      "Suma puntos hasta quedarte sin movimientos.",
                      "Disfruta de tres movimientos extra por ficha.",
                      "Consigue el máximo de combinaciones en 90 segundos.",
                      "Movimientos ilimitados. Puedes preparar jugadas. La partida termina si ningún desplazamiento de una casilla permite eliminar fichas, aunque te queden poderes.",
                    ][mode]
                  }
                </p>
                {canResume && (
                  <p>Se sustituirá tu partida de {modes[stored.mode]}.</p>
                )}
                <button className="primary" onClick={launch}>
                  {canResume ? "Reemplazar partida" : "Jugar"}
                </button>
              </>
            )}
            {modal === "Estadísticas" && (
              <p>
                Récord · {stat.best} {mode === 3 ? "combos" : "puntos"}
                <br />
                Partidas · {stat.games}
                <br />
                Jugadas · {stat.turns}
                <br />
                Combinaciones · {stat.lines}
                {!mode && (
                  <>
                    <br />
                    Nivel máximo · {stat.level}
                  </>
                )}
              </p>
            )}
            {modal === "Ajustes" && (
              <>
                <button onClick={() => save({ sound: !sound })}>
                  Sonido {sound && <Check />}
                </button>
                <button onClick={() => save({ buzz: !buzz })}>
                  Vibración {buzz && <Check />}
                </button>
                <button
                  aria-pressed={free}
                  onClick={() =>
                    save({ free: !free, g: setUnlimited(stored, !free) })
                  }
                >
                  Movimientos ilimitados {free && <Check />}
                </button>
                {modeRules[stored.mode].requiresOption && (
                  <p>Última jugada siempre tiene movimientos ilimitados.</p>
                )}
                <h3>Tema</h3>
                {Object.entries(themes).map(([name, colors]) => (
                  <button
                    key={name}
                    onClick={() => save({ theme: name as keyof typeof themes })}
                  >
                    {colors.map((c) => (
                      <i style={{ background: c }} key={c} />
                    ))}
                    {name}
                    {theme === name && <Check />}
                  </button>
                ))}
                <button onClick={() => open("Cómo jugar")}>Cómo jugar</button>
              </>
            )}
            {modal === "Ajustes" && <p style={{fontSize: "0.8rem", lineHeight: 1.4}}>Analítica de juego: contamos aperturas, acciones y resultados agregados, además del tipo de dispositivo y navegador. No guardamos tu IP, User-Agent completo ni identificadores en la analítica, ni usamos cookies de medición. Respetamos DNT y GPC del navegador.</p>}
{modal === "Cómo jugar" && (
              <>
                <button
                  className="primary"
                  onClick={() => {
                    const tutorial = start(0, 1, 156);
                    tutorial.b.slice(0, 4).forEach((t) => (t.n = 1));
                    teach(tutorial);
                    show("");
                  }}
                >
                  Practicar gestos
                </button>
                <p>
                  Alinea al menos 3 símbolos. Con cuatro o más, los demás del
                  mismo color recuperan un movimiento. Puedes preparar jugadas
                  sin combinar.
                </p>
                <p>
                  Los candados laterales marcan filas bloqueadas. Los de arriba
                  y abajo marcan columnas bloqueadas. Los puntos indican
                  movimientos. Las flechas muestran el último eje libre. Combina
                  para retirar candados. Gana poderes con cuartetos, rachas y
                  cada tres líneas.
                </p>
                <p>
                  Las bicolor pierden una mitad por color. Los escudos aguantan
                  dos combinaciones. Los enlaces con el mismo número arrastran
                  ambas líneas. Las incógnitas se revelan cuando cae otra ficha
                  encima.
                </p>
                <p>
                  Flechas para elegir, Mayús + flechas para mover. Poderes con
                  1–3 y Enter.
                </p>
                <p>
                  Mando: cruceta o palanca izquierda para navegar, A para elegir
                  y B para volver. Mueve las fichas con L1 + dirección. Elige un
                  poder con X, Y o R1 y aplica con A. Start pausa o reanuda. Usa
                  la palanca derecha para leer los paneles largos.
                </p>
              </>
            )}
            {(modal === "Pausa" || modal === "Fin de partida") && (
              <>
                <p>
                  {modes[g.mode]} · {sizeText(n)} · {difficulties[g.d]}
                  <br />
                  {g.score} puntos · {g.lines} combinaciones
                </p>
                {ended && modeRules[g.mode].requiresOption && (
                  <p>Ya no puedes eliminar fichas en un solo movimiento.</p>
                )}
                {!ended && (
                  <button className="primary" onClick={() => show("")}>
                    <Play />
                    Continuar
                  </button>
                )}
                <button onClick={() => open("Ajustes")}>Ajustes</button>
                <button onClick={goHome}>
                  <House />
                  Volver al inicio
                </button>
                <button onClick={() => open("Nueva partida")}>
                  Nueva partida
                </button>
                <button onClick={() => open("Estadísticas")}>
                  Estadísticas
                </button>
              </>
            )}
          </motion.article>
        </div>
      )}
    </>
  );
}
