import {
  test,
  expect,
  capturePage,
  expectNoHorizontalOverflow,
} from "./fixtures";
import {
  detailLabel,
  expectOnePendingRequest,
  openSeededRequest,
  pendingLabel,
  reload,
  sendRequest,
  visit,
} from "./ui";

for (const route of ["/", "/viajes", "/publicar", "/solicitudes"]) {
  test(`móvil de 375 px: ${route} no tiene desbordamiento horizontal`, async ({
    page,
  }, testInfo) => {
    await visit(page, route);
    await expect(page.getByRole("main")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await capturePage(page, testInfo, `${route.slice(1) || "landing"}-mobile-375`);
  });
}

test("el diálogo puede abrirse y cerrarse con teclado y conserva el foco", async ({
  page,
}, testInfo) => {
  await visit(page, "/viajes");
  const trigger = page
    .getByRole("main")
    .getByRole("button", { name: detailLabel })
    .first();
  await expect(trigger).toBeVisible();
  await trigger.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName(/\S/);
  await expectNoHorizontalOverflow(page);

  const focusable = dialog.locator(
    'button:not([disabled]):visible, a[href]:visible, input:not([disabled]):not([type="hidden"]):visible, select:not([disabled]):visible, textarea:not([disabled]):visible, [tabindex="0"]:visible',
  );
  await expect(focusable.first()).toBeVisible();
  await focusable.last().focus();
  await page.keyboard.press("Tab");
  expect(
    await dialog.evaluate((element) => element.contains(document.activeElement)),
    "Tab debe mantener el foco dentro del diálogo",
  ).toBe(true);
  await focusable.first().focus();
  await page.keyboard.press("Shift+Tab");
  expect(
    await dialog.evaluate((element) => element.contains(document.activeElement)),
    "Shift+Tab debe mantener el foco dentro del diálogo",
  ).toBe(true);
  await capturePage(page, testInfo, "dialogo-teclado-mobile-375");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("móvil de 375 px: solicitar y recargar conserva una solicitud pendiente", async ({
  page,
}, testInfo) => {
  await openSeededRequest(page);
  await expectNoHorizontalOverflow(page);
  await sendRequest(page);
  await expectOnePendingRequest(page);
  await reload(page);

  await expect(page.getByRole("main").getByText(pendingLabel)).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
  await capturePage(page, testInfo, "solicitud-pendiente-mobile-375");
});
