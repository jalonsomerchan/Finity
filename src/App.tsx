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
  Check,
} from "lucide-react";
import {
  start,
  play,
  linked,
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
import { save, useData, commit, key, empty, effect } from "./state";
import { Sky } from "./Sky";
const icons = [Plus, LockOpen, Palette, ArrowLeftRight, Bomb],
  labels = ["Movimientos", "Desbloquear", "Color", "Intercambiar", "Eliminar"];
const variants = [Layers, Loop, Leaf, Timer];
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
function Face({ t, palette, unlimited }: { unlimited?: boolean; t: Tile; palette: string[] }) {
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
        {unlimited ? "∞" : t.lock ? (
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
  return [1, 2].map((axis) =>
    [0, 1, 2, 3].map((index) => {
      if (legal(tiles, index * 5, axis)) return null;
      const label = blockedLabel(axis, index);
      const active = drag?.a
        ? drag.a === axis && line(drag.i, axis) === index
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
          style={{ "--offset": 2 + index * 24 + "%" } as CSSProperties}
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
export default function App() {
  const data = useData(),
    { g: stored, stats, theme, sound, buzz } = data;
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
    [cursor, focus] = useState(-1),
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
  function open(p: string) {
    if (gate.current || demo) return;
    reset();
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
    setHome(false);
    save({ g: setUnlimited(start(mode, d), !!stored.unlimited) });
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
        "a" in m ? blockedLabel(m.a, line(m.i, m.a)) : "Movimiento bloqueado",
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
        Math.min(1, ((a === 1 ? x : y) * 4) / board.current!.clientWidth),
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
      if (current.time <= elapsed) setDrag(undefined);
      save({ g: { ...current, time: Math.max(0, current.time - elapsed) } });
    }, 100);
    return () => clearInterval(id);
  }, [menu, timed, modal, demo, ended]);
  useEffect(() => {
    function input(k: string, shift = false) {
      if (busy || drag) return;
      if (menu) {
        if (k === "Escape") show("");
        return;
      }
      if (k === "Escape") {
        if (demo) {
          teach(undefined);
          reset();
        } else if (slot >= 0) reset();
        else open(panel ? "" : "Pausa");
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
      const i = Math.max(cursor, 0);
      if (k === "Enter") {
        target(i);
        return;
      }
      const n = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(k);
      if (n < 0) return;
      const a = n < 2 ? 1 : 2,
        s = n % 2 ? 1 : -1;
      if (shift && slot < 0) {
        focus(i);
        void move({ i, a, s });
      } else
        focus(
          cursor < 0
            ? 0
            : a === 1
              ? i - (i % 4) + (((i % 4) + s + 4) % 4)
              : (i + s * 4 + 16) % 16,
        );
    }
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
    const controller = setInterval(() => {
      const pad = navigator.getGamepads?.().find(Boolean);
      if (!pad) return;
      const code = [14, 15, 12, 13, 1, 2, 3, 5, 0].find(
        (i) => pad.buttons[i]?.pressed,
      );
      if (code !== undefined && code !== previous.current)
        input(
          (
            {
              "14": "ArrowLeft",
              "15": "ArrowRight",
              "12": "ArrowUp",
              "13": "ArrowDown",
              "1": "Escape",
              "2": "1",
              "3": "2",
              "5": "3",
              "0": "Enter",
            } as Record<number, string>
          )[code],
          pad.buttons[4]?.pressed,
        );
      previous.current = code;
    }, 60);
    function hide() {
      if (!menu && document.hidden && !demo && !modal && !busy) open("Pausa");
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("keydown", keydown);
    return () => {
      clearInterval(controller);
      window.removeEventListener("keydown", keydown);
      document.removeEventListener("visibilitychange", hide);
    };
  });
  const previous = useRef<number | undefined>(undefined);
  const moving =
    drag?.a && legal(g.b, drag.i, drag.a) ? linked(g.b, drag.i, drag.a) : [];
  const progress = g.mode === 0 ? g.progress : g.lines % 10;
  const stat = stats[mode + "-" + d] ?? empty;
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
      <h3>Dificultad</h3>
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
                  {modes[stored.mode]} · {difficulties[stored.d]} ·{" "}
                  {stored.mode === 3
                    ? stored.time + " s"
                    : stored.score + " puntos"}
                </small>
              </span>
              <ChevronRight />
            </button>
          )}
          <h2>Elige un modo</h2>
          <div className="games">
            {modes.map((name, i) => {
              const Icon = variants[i];
              return (
                <button
                  key={name}
                  style={
                    { "--accent": palette[[1, 3, 4, 0][i]] } as CSSProperties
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
          <div className="rim">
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
                const ghost = v && (h ? i % 4 : i >> 2) === (v > 0 ? 3 : 0);
                const hit = frame?.hit.includes(i);
                return (ghost ? [0, -4 * Math.sign(v)] : [0]).map((copy) => (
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
                    data-id={t.id}
                    data-lock={t.lock}
                    aria-label={
                      t.hidden ? "Misteriosa" : symbols[t.c] + " " + (g.unlimited ? "sin límite" : t.n)
                    }
                    style={{
                      left: ((i % 4) + (h ? v + copy : 0)) * 25 + "%",
                      top: ((i >> 2) + (h ? 0 : v + copy)) * 25 + "%",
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
              {lessons[demo.turn]}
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
                        <small>{n + 1}</small>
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
                        : powers[power] + " · Toca una ficha"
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
                <button aria-label="Cerrar" onClick={() => show("")}>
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
                  aria-pressed={!!stored.unlimited}
                  onClick={() => save({ g: setUnlimited(stored, !stored.unlimited) })}
                >
                  Movimientos ilimitados {stored.unlimited && <Check />}
                </button>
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
                  Alinea 3 o 4 símbolos. Con cuatro, los demás del mismo color
                  recuperan un movimiento. Puedes preparar jugadas sin combinar.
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
                  1–3 y Enter. Mando con cruceta, L1 para mover, X/Y/R1 y A para
                  poderes.
                </p>
              </>
            )}
            {(modal === "Pausa" || modal === "Fin de partida") && (
              <>
                <p>
                  {modes[g.mode]} · {difficulties[g.d]}
                  <br />
                  {g.score} puntos · {g.lines} combinaciones
                </p>
                {!ended && (
                  <button className="primary" onClick={() => show("")}>
                    <Play />
                    Continuar
                  </button>
                )}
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
