import { expect, test } from "@playwright/test"

// Temporary: tells what reaches the line on the machines of the checks.
for (let i = 0; i < 24; i++)
  test("probe " + i, async ({ page }) => {
    await page.addInitScript(() => {
      const log: string[] = []
      Object.assign(window, { log })
      for (const kind of [
        "pointerdown",
        "pointermove",
        "pointerup",
        "pointercancel",
        "gotpointercapture",
        "lostpointercapture",
        "keydown",
        "blur",
        "resize",
      ])
        window.addEventListener(
          kind,
          (e) => {
            const at = e as PointerEvent
            const el = e.target as HTMLElement
            log.push(
              [
                Math.round(performance.now()),
                kind,
                Math.round(at.clientX),
                Math.round(at.clientY),
                el.nodeName ?? "window",
                el.getAttribute?.("class") ?? "",
              ].join(" "),
            )
          },
          true,
        )
    })
    await page.goto("./#fechas/1914/1919")
    await expect(page.locator(".age-flows")).toContainText("Finlandia", { timeout: 40000 })
    const line = page.getByRole("slider", { name: "Línea entre las dos fechas" })
    await line.focus()
    await page.keyboard.press("ArrowLeft")
    await expect(line).toHaveAttribute("aria-valuenow", "47")
    const box = (await line.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, 400)
    await page.mouse.down()
    await page.mouse.move(700, 400, { steps: 4 })
    await page.mouse.up()
    await page.waitForTimeout(3000)
    const got = await line.getAttribute("aria-valuenow")
    const log = await page.evaluate(() => (window as unknown as { log: string[] }).log.join("\n"))
    const over = await page.evaluate(() =>
      document
        .elementsFromPoint(555, 400)
        .map((e) => e.nodeName + "." + e.getAttribute("class"))
        .join(" < "),
    )
    console.log("PROBE", i, got, JSON.stringify(box), "\n" + (got === "59" ? "" : log + "\n" + over))
  })
