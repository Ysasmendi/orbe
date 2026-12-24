import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"

test.use({ storageState: { cookies: [], origins: [] } })

const scene = (page: Page) => page.getByRole("region", { name: "Primera visita" })
const press = (page: Page, name: string) => scene(page).getByRole("button", { name, exact: true }).click()
async function arrive(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25000 })
}

test("the first minute teaches by doing and appears only once", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await arrive(page)
  await expect(page.getByRole("heading", { name: "Cada frontera tiene un motivo" })).toBeFocused()
  await expect(page.getByRole("button", { name: "Explorar", exact: true })).toBeHidden()
  await press(page, "Empezar")
  await expect(scene(page).getByRole("button", { name: "Seguir" })).toHaveCount(0)
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowLeft")
  await press(page, "Seguir")
  await press(page, "Un río")
  await expect(scene(page).getByRole("status")).toContainText("Por ahí no")
  await press(page, "Una regla")
  await expect(scene(page).getByRole("status")).toContainText("paralelo 22")
  await press(page, "Seguir")
  await press(page, "Una montaña")
  await press(page, "Seguir")
  await press(page, "Enséñamelo")
  await expect(scene(page).getByRole("status")).toContainText("azules")
  await press(page, "Seguir")
  await press(page, "1492")
  await expect(scene(page)).toContainText("Granada")
  await press(page, "Seguir")
  await press(page, "Ver todo lo que hay")
  await expect(page.getByRole("dialog", { name: "Explorar el atlas" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page).not.toHaveURL(/#/)
  await page.reload()
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25000 })
  await expect(page.getByRole("button", { name: "Explorar", exact: true })).toBeVisible()
  await expect(scene(page)).toHaveCount(0)
  expect(errors).toEqual([])
})

test("a shared link goes straight to its place and the first minute can be repeated", async ({ page }) => {
  await arrive(page, "#pais/ESP")
  await expect(page.getByRole("article", { name: "Ficha del atlas" })).toContainText("España")
  await expect(scene(page)).toHaveCount(0)
  await page.getByRole("combobox").click()
  await page.getByRole("combobox").fill("el mapa en un minuto")
  await page.keyboard.press("Enter")
  await expect(scene(page)).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(scene(page)).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Explorar", exact: true })).toBeVisible()
})
