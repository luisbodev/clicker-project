import { expect, expectNoHorizontalOverflow, test } from "./fixtures";
import { expectOnePendingRequest, openSeededRequest, sendRequest, visit } from "./ui";

const localNotice = /\blocal\b.*\bsin cuentas reales\b/i;

test("el acceso desde la cabecera explica el modo local y permite continuar como conductor", async ({
  page,
}) => {
  await visit(page, "/");
  const access = page.getByRole("banner").getByRole("link", { name: "Ingresar" });
  await expect(access).toHaveAttribute("href", "/acceso");
  await access.click();

  await expect(page).toHaveURL("/acceso");
  const main = page.getByRole("main");
  await expect(main.getByText(localNotice)).toBeVisible();
  for (const mode of ["Iniciar sesión", "Crear cuenta"]) {
    await main.getByRole("tab", { name: mode }).click();
    const form = main.getByRole("form", { name: `${mode} con correo` });
    await expect(form.getByRole("textbox", { name: "Correo electrónico" })).toBeDisabled();
    await expect(form.getByLabel("Contraseña", { exact: true })).toBeDisabled();
    await expect(form.getByRole("button", { name: mode })).toBeDisabled();
  }
  await expect(main.getByRole("button", { name: "Continuar con Google" })).toBeDisabled();

  await main.getByRole("radio", { name: "Conductor" }).check();
  await main.getByRole("link", { name: "Continuar como invitado" }).click();
  await expect(page).toHaveURL("/publicar");
  await expect(main.getByLabel(/alias de conductor/i)).toBeEditable();
});

test("volver a la demo como pasajero invitado conserva su solicitud local", async ({ page }) => {
  const selected = await openSeededRequest(page);
  await sendRequest(page);
  await expectOnePendingRequest(page);

  await page.goto("/acceso");
  const main = page.getByRole("main");
  await expect(main.getByRole("radio", { name: "Pasajero" })).toBeChecked();
  await main.getByRole("link", { name: "Continuar como invitado" }).click();
  await expect(page).toHaveURL("/viajes");

  await main.getByRole("button", { name: selected.detailName, exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(/ya tenés una solicitud pendiente/i);
  await expectOnePendingRequest(page);
});

test("el callback local sin código informa del fallo y permite volver manualmente al acceso", async ({
  page,
}) => {
  await page.goto("/auth/callback?next=/solicitudes");
  const main = page.getByRole("main");
  await expect(main.getByRole("alert")).toContainText(/código de acceso|modo local/i);
  await expect(page).toHaveURL("/auth/callback");

  const retry = main.getByRole("link", { name: "Volver a Acceso" });
  await expect(retry).toHaveAttribute("href", "/acceso");
  await retry.click();
  await expect(page).toHaveURL("/acceso");
  await expect(main.getByText(localNotice)).toBeVisible();
  await expect(main.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(0);
});

test.describe("acceso desde un móvil de 375 px", () => {
  test.use({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });

  test("el menú devuelve el foco al cerrarse y permite abrir el acceso con teclado", async ({
    page,
  }) => {
    await visit(page, "/");
    const banner = page.getByRole("banner");
    const openMenu = banner.getByRole("button", { name: "Abrir menú" });
    await openMenu.press("Enter");

    const mobileNav = banner.getByRole("navigation", { name: "Navegación móvil" });
    const access = mobileNav.getByRole("link", { name: "Ingresar" });
    await expect(access).toHaveAttribute("href", "/acceso");
    await access.focus();
    await page.keyboard.press("Escape");
    await expect(mobileNav).toBeHidden();
    await expect(openMenu).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(mobileNav).toBeVisible();
    const linkCount = await mobileNav.getByRole("link").count();
    for (let step = 0; step < linkCount; step++) {
      if (await access.evaluate((link) => link === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(access).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/acceso");
    await expect(page.getByRole("main").getByText(localNotice)).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
});
