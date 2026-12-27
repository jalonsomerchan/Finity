import { test, expect } from "@playwright/test";
for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1280, 900],
  [375, 667],
  [1366, 768],
]) {
  test("Partida " + width, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator(".games button")).toHaveCount(5);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(height);
    await page.getByText("Clásico").click();
    await page.getByRole("button", { name: "Jugar", exact: true }).click();
    const tile = page.locator(".tile").first();
    await expect(tile).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(height);
    const swipe = async (x: number, y: number) => {
      const rect = (await tile.boundingBox())!;
      const cx = rect.x + rect.width / 2,
        cy = rect.y + rect.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + rect.width * x, cy + rect.height * y, {
        steps: 5,
      });
      await page.mouse.up();
    };
    const id = await tile.getAttribute("data-id");
    await swipe(0.12, 0);
    await expect(tile).toHaveAttribute("data-id", id!);
    await swipe(1, 0);
    await expect(tile).not.toHaveAttribute("data-id", id!);
    await expect(page.locator(".tools button").first()).toBeEnabled();
    const next = await tile.getAttribute("data-id");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.getByText("Continuar partida").click();
    await expect(tile).toHaveAttribute("data-id", next!);
    await page.getByLabel("Cómo jugar").click();
    await page.getByText("Practicar gestos").click();
    await swipe(1, 0);
    await expect(tile).toHaveAttribute("data-lock", "1");
    await expect(page.getByText("Salir")).toBeEnabled();
    await expect(page.getByLabel("Fila 1 bloqueada")).toBeVisible();
    await expect(page.locator(".rail.column")).toHaveCount(0);
    await swipe(0, 1);
    await expect(page.getByText("¡Entendido!")).toBeEnabled();
    await expect(page.getByLabel("Columna 1 bloqueada")).toBeVisible();
    await expect(page.getByLabel("Fila 2 bloqueada")).toBeVisible();
    await expect(page.locator(".rail")).toHaveCount(3);
    await page.getByText("¡Entendido!").click();
    await expect(tile).toHaveAttribute("data-id", next!);
    await context.setOffline(true);
    await page.reload();
    await page.getByText("Continuar partida").click();
    await expect(tile).toHaveAttribute("data-id", next!);
  });
}
test("gesto táctil, teclado, cambio de modo y pausa", async ({ browser }) => {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 393, height: 852 },
  });
  await page.goto("http://localhost:4382");
  await page.getByText("Clásico").tap();
  await page.getByRole("button", { name: "Jugar", exact: true }).tap();
  const tile = page.locator(".tile").first();
  const box = (await tile.boundingBox())!;
  const id = await tile.getAttribute("data-id");
  const client = await page.context().newCDPSession(page);
  const point = { x: box.x + 30, y: box.y + 30 };
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ ...point, x: point.x + 60 }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(tile).not.toHaveAttribute("data-id", id!);
  await expect(page.locator(".tools button").first()).toBeEnabled();
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(tile).toHaveAttribute("data-id", id!);
  await expect(page.locator(".tools button").first()).toBeEnabled();
  await page.locator(".mode").tap();
  await page.getByText("Contrarreloj").tap();
  await page.getByText("Experto").tap();
  await page.getByText("Reemplazar partida").tap();
  await expect(page.getByText(/Tiempo · 89/)).toBeVisible();
  await page.getByLabel("Pausa").tap();
  await page.getByText("Continuar").tap();
  await page.close();
});
test("inicio, selección de modo y reloj detenido en el menú", async ({
  page,
}) => {
  await page.goto("/");
  for (const mode of ["Clásico", "Infinito", "Relajado", "Contrarreloj"]) {
    await page.locator(".games button").filter({ hasText: mode }).click();
    await page.getByText("Difícil", { exact: true }).click();
    await page.getByRole("button", { name: "Jugar", exact: true }).click();
    await expect(page.locator(".mode")).toHaveText(mode);
    if (mode === "Contrarreloj")
      await expect(page.locator(".level")).toContainText("89 s");
    await page.getByLabel("Pausa").click();
    await page.getByText("Volver al inicio").click();
  }
  await page.waitForTimeout(1200);
  await expect(page.locator(".resume")).toContainText("89 s");
  await page.locator(".resume").click();
  await expect(page.locator(".level")).toContainText("89 s");
});
test("selector de tamaño, Última jugada y reanudación", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".sizes [aria-pressed=true]")).toHaveText("4×4");
  for (const n of [5, 6, 7, 8]) {
    await page.getByText(n + "×" + n, { exact: true }).click();
    await page.locator(".games button").last().click();
    await page.getByRole("button", { name: "Jugar", exact: true }).click();
    await expect(page.locator(".tile")).toHaveCount(n * n);
    await expect(page.locator(".tile .dots").first()).toHaveText("∞");
    const box = await page.locator(".board").boundingBox();
    const last = await page.locator(".tile").last().boundingBox();
    expect(Math.abs(last!.x + last!.width - box!.x - box!.width)).toBeLessThan(
      1,
    );
    expect(
      Math.abs(last!.y + last!.height - box!.y - box!.height),
    ).toBeLessThan(1);
    if (n !== 8) await page.getByLabel("Volver al inicio").click();
  }
  await page.keyboard.press("Shift+ArrowUp");
  await expect(page.locator(".tools button").first()).toBeDisabled();
  await expect(page.locator(".tools button").first()).toBeEnabled();
  await page.reload();
  await expect(page.locator(".resume")).toContainText("8×8");
  await page.getByText("4×4", { exact: true }).click();
  await page.locator(".resume").click();
  await expect(page.locator(".tile")).toHaveCount(64);
});
