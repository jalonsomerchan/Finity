import { test, expect } from "@playwright/test";

test("mando estándar desde el inicio hasta la partida y vuelta", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
    const axes = [0, 0, 0, 0];
    Object.defineProperty(navigator, "getGamepads", {
      value: () => [{ index: 0, buttons, axes, mapping: "standard" }],
    });
  });
  await page.goto("/");
  const focused = page.locator("button:focus");
  const press = async (...codes: number[]) => {
    await page.evaluate(async (keys) => {
      const pad = navigator.getGamepads()[0]!;
      for (const down of [true, false]) {
        for (const i of keys) {
          if (i < 0) (pad.axes as number[])[1] = Number(down);
          else (pad.buttons[i] as { pressed: boolean }).pressed = down;
        }
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      }
    }, codes);
  };
  await expect(focused).toContainText("Clásico");
  await press(12);
  await expect(focused).toHaveText("6×6");
  await press(15);
  await press(15);
  await press(0);
  await expect(page.locator(".sizes [aria-pressed=true]")).toHaveText("8×8");
  await press(13);
  await press(-1);
  await expect(focused).toContainText("Infinito");
  await press(0);
  await expect(focused).toHaveText("Normal");
  await press(13);
  await expect(focused).toHaveText("Experto");
  await press(14);
  await expect(focused).toHaveText("Difícil");
  await press(0);
  await press(13);
  await expect(focused).toHaveText("Jugar");
  await press(0);
  await expect(page.locator(".mode")).toContainText("Infinito");
  const cursor = page.locator("[data-cursor]");
  await expect(cursor).toBeVisible();
  await expect(page.locator(".tile")).toHaveCount(64);
  await press(14);
  await expect(page.locator(".tile").nth(7)).toHaveAttribute(
    "data-cursor",
    "true",
  );
  await press(15);
  await press(15);
  await expect(page.locator(".tile").nth(1)).toHaveAttribute(
    "data-cursor",
    "true",
  );
  await press(4, 15);
  await expect(page.locator(".tools button").first()).toBeDisabled();
  await expect(page.locator(".tools button").first()).toBeEnabled();
  await press(2);
  await expect(page.locator(".chosen")).toContainText("Movimientos");
  await press(1);
  await expect(page.locator(".chosen")).toHaveCount(0);
  await press(9);
  await expect(focused).toContainText("Continuar");
  await press(13);
  await expect(focused).toHaveText("Ajustes");
  await press(0);
  await expect(focused).toHaveText("Sonido");
  await press(0);
  await expect(focused.locator("svg")).toHaveCount(0);
  await press(1);
  await expect(focused).toHaveText("Continuar");
  await press(9);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await press(9);
  await press(13);
  await press(13);
  await expect(focused).toContainText("Volver al inicio");
  await press(0);
  await expect(focused).toContainText("Continuar partida");
  await press(0);
  await expect(cursor).toBeVisible();
});
