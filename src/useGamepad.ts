import { useEffect, useEffectEvent, useRef, useState } from "react";

const directions = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
const buttons: Record<number, string> = {
  0: "Enter",
  1: "Escape",
  2: "1",
  3: "2",
  5: "3",
  9: "Start",
};
function direction(pad: Gamepad, threshold: number) {
  const d = [14, 15, 12, 13].findIndex((i) => pad.buttons[i]?.pressed);
  if (d >= 0) return directions[d];
  const [x = 0, y = 0] = pad.axes;
  if (Math.max(Math.abs(x), Math.abs(y)) < threshold) return "";
  return directions[
    Math.abs(x) > Math.abs(y) ? (x < 0 ? 0 : 1) : y < 0 ? 2 : 3
  ];
}
function controls() {
  const dialog = document.querySelector("[role=dialog]");
  const root = dialog ?? document.querySelector("#root");
  return Array.from(
    root?.querySelectorAll<HTMLButtonElement>("button:enabled") ?? [],
  ).filter((el) => el.getClientRects().length);
}
function highlight(el?: HTMLButtonElement) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}
// Keep horizontal movement within each visual row, including wrapped mode grids.
function navigate(key: string) {
  const all = controls();
  const current = all.find((el) => el === document.activeElement);
  if (!current) {
    highlight(all[0]);
    return;
  }
  if (key === "Enter") {
    current.click();
    return;
  }
  if (!directions.includes(key)) return;
  const items = all
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { el, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })
    .sort((a, b) => a.y - b.y);
  const rows: (typeof items)[] = [];
  for (const item of items) {
    const row = rows.at(-1);
    if (row && Math.abs(row[0].y - item.y) < 10) row.push(item);
    else rows.push([item]);
  }
  const index = rows.findIndex((row) => row.some((i) => i.el === current));
  const row = rows[index].sort((a, b) => a.x - b.x);
  const col = row.findIndex((i) => i.el === current);
  const step = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
  if (key === "ArrowLeft" || key === "ArrowRight") {
    highlight(row[(col + step + row.length) % row.length].el);
  } else {
    const next = rows[(index + step + rows.length) % rows.length];
    const distance = (x: number) => Math.abs(x - row[col].x);
    highlight(
      next.reduce((a, b) => (distance(a.x) <= distance(b.x) ? a : b)).el,
    );
  }
}
export function useGamepad(
  screen: string,
  locked: boolean,
  action: (key: string, shift: boolean) => void,
) {
  const [active, setActive] = useState(false);
  const lastHome = useRef<HTMLButtonElement | null>(null);
  const handle = useEffectEvent((key: string, shift: boolean) => {
    if (locked) return;
    if (screen === "board" || key === "Escape" || key === "Start") {
      action(key, shift);
      return;
    }
    if (
      screen === "home" &&
      document.activeElement instanceof HTMLButtonElement
    )
      lastHome.current = document.activeElement;
    navigate(key);
  });
  useEffect(() => {
    if (!active) return;
    document.body.classList.add("using-pad");
    if (screen !== "board") {
      const all = controls();
      const preferred =
        screen === "home"
          ? lastHome.current?.isConnected
            ? lastHome.current
            : all.find((b) => b.matches(".resume,.games button"))
          : (all.find((b) => b.matches(".on")) ??
            all.find((b) => !b.closest("h2")));
      highlight(preferred ?? all[0]);
    } else if (document.activeElement instanceof HTMLButtonElement)
      document.activeElement.blur();
    return () => document.body.classList.remove("using-pad");
  }, [screen, active]);
  useEffect(() => {
    let frame = 0,
      held = "",
      due = 0,
      previous = new Set<number>(),
      padIndex = -1;
    function pointer() {
      setActive(false);
    }
    function poll(now: number) {
      frame = requestAnimationFrame(poll);
      if (document.hidden) return;
      let pads;
      try {
        pads = navigator.getGamepads?.();
      } catch {
        return;
      }
      const pad = pads?.[padIndex] ?? pads?.find(Boolean);
      if (!pad) {
        if (padIndex !== -1) {
          padIndex = -1;
          held = "";
          previous.clear();
          setActive(false);
        }
        return;
      }
      const connected = padIndex !== pad.index;
      padIndex = pad.index;
      const dir = direction(pad, held ? 0.37 : 0.58);
      const pressed = new Set(
        Object.keys(buttons)
          .map(Number)
          .filter((i) => pad.buttons[i]?.pressed),
      );
      const tap = [9, 1, 0, 2, 3, 5].find(
        (i) => pressed.has(i) && !previous.has(i),
      );
      previous = pressed;
      const shift = !!pad.buttons[4]?.pressed;
      const scroll = pad.axes[3] ?? 0;
      if (connected || dir || tap !== undefined || Math.abs(scroll) > 0.4)
        setActive(true);
      if (Math.abs(scroll) > 0.4)
        document.querySelector("article")?.scrollBy(0, scroll * 8);
      if (tap !== undefined) handle(buttons[tap], shift);
      else if (dir && (dir !== held || (!shift && now >= due))) {
        handle(dir, shift);
        due = now + (dir === held ? 145 : 400);
      }
      held = dir;
    }
    frame = requestAnimationFrame(poll);
    window.addEventListener("pointerdown", pointer);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointerdown", pointer);
    };
  }, []);
  return active;
}
