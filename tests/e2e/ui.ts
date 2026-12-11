import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

export const detailLabel = /^ver viaje de /i;
export const requestLabel = /^solicitar(?:\s+(?:un\s+)?(?:asiento|cupo|viaje))?$/i;
export const pendingLabel = /^pendiente(?:\s*·\s*ejemplo)?$/i;
export const cancelledLabel = /^cancelada(?:\s*·\s*ejemplo)?$/i;
export const emptySearchLabel =
  /no (?:encontramos|hay|se encontraron) (?:viajes|ejemplos)|sin (?:viajes|resultados|coincidencias)|todavía no coincidimos/i;

async function expectLocalReady(page: Page): Promise<void> {
  await expect(
    page.getByRole("contentinfo").getByRole("status"),
    "La aplicación debe indicar que está usando persistencia local",
  ).toContainText(/demo local/i);
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
}

export async function visit(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expectLocalReady(page);
}

export async function reload(page: Page): Promise<void> {
  await page.reload();
  await expectLocalReady(page);
}

export function action(
  scope: Page | Locator,
  name: string | RegExp,
): Locator {
  return scope
    .getByRole("button", { name })
    .or(scope.getByRole("link", { name }))
    .first();
}

export async function fillField(
  field: Locator,
  value: string,
  optionName: string = value,
): Promise<void> {
  await expect(field).toBeVisible();
  const tag = await field.evaluate((element) => element.tagName.toLowerCase());

  if (tag === "select") {
    const option = field.getByRole("option", { name: optionName, exact: true });
    if ((await option.count()) > 0) {
      await field.selectOption({ label: optionName });
    } else {
      await field.selectOption(value);
    }
    return;
  }

  if (tag === "button" && (await field.getAttribute("role")) === "combobox") {
    await field.click();
    await field.page().getByRole("option", { name: optionName, exact: true }).click();
    return;
  }

  await field.fill(value);
}

function futureDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export const publishedTrip = {
  driverName: "Clara Prueba E2E",
  origin: "Lourdes",
  destination: "San Salvador",
  departureTime: "07:30",
  seats: "3",
  contribution: "2.50",
  vehicle: "Sedán azul E2E",
  meetingPoint: "Punto ficticio de encuentro E2E",
  description: "Trayecto ficticio para comprobar la publicación local.",
};

export async function publishTrip(page: Page): Promise<void> {
  await visit(page, "/publicar");
  const main = page.getByRole("main");

  await fillField(
    main.getByLabel(/alias de conductor|(?:tu )?nombre(?: del conductor)?/i),
    publishedTrip.driverName,
  );
  await fillField(main.getByLabel(/^origen\b|^desde\b/i), publishedTrip.origin);
  await fillField(
    main.getByLabel(/^destino\b|^hacia\b/i),
    publishedTrip.destination,
  );
  await fillField(main.getByLabel(/fecha/i), futureDate());
  await fillField(main.getByLabel(/hora/i), publishedTrip.departureTime);
  await fillField(
    main.getByLabel(/cupos|asientos (?:disponibles|para compartir)/i),
    publishedTrip.seats,
    `${publishedTrip.seats} asientos`,
  );
  await fillField(
    main.getByLabel(/aporte|contribuci[oó]n/i),
    publishedTrip.contribution,
  );
  await fillField(main.getByLabel(/veh[ií]culo/i), publishedTrip.vehicle);
  await fillField(
    main.getByLabel(/punto de encuentro/i),
    publishedTrip.meetingPoint,
  );
  await fillField(
    main.getByLabel(/descripci[oó]n|notas|detalles adicionales|algo que querás agregar/i),
    publishedTrip.description,
  );

  const adultConsent = main.getByRole("checkbox", {
    name: /18|mayor de edad/i,
  });
  if ((await adultConsent.count()) > 0) {
    await adultConsent.check();
  }

  await main
    .getByRole("button", { name: /^publicar(?: mi)? viaje(?: de ejemplo)?$/i })
    .click();
  await expect(
    page.getByRole("status").filter({
      hasText: /guardamos tu viaje|viaje publicado|publicaste tu viaje/i,
    }),
  ).toBeVisible();
}

export function publishedCard(page: Page): Locator {
  return page.getByRole("main").getByRole("article")
    .filter({ hasText: publishedTrip.driverName })
    .first();
}

export type SelectedTrip = {
  detailName: string;
  availableSeats: string;
};

export async function openSeededRequest(
  page: Page,
): Promise<SelectedTrip> {
  await visit(page, "/viajes");
  const detailButton = page
    .getByRole("main")
    .getByRole("button", { name: detailLabel })
    .first();
  await expect(detailButton).toBeVisible();
  const detailName = (await detailButton.getAttribute("aria-label"))!;
  await detailButton.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const availableSeats = (
    await dialog.getByText(/^\d+\s+asientos?$/i).innerText()
  ).trim();
  return { detailName, availableSeats };
}

export async function sendRequest(page: Page): Promise<void> {
  const dialog = page.getByRole("dialog");
  const adultConsent = dialog.getByRole("checkbox", {
    name: /18|mayor de edad/i,
  });
  if ((await adultConsent.count()) > 0) {
    await adultConsent.check();
  }

  await dialog
    .getByRole("button", {
      name: requestLabel,
    })
    .click();
  await expect(
    dialog.getByRole("status").filter({
      hasText: /solicitud de ejemplo guardada|solicitud enviada/i,
    }),
  ).toBeVisible();
  await expect(dialog.getByRole("link", { name: /ver mis solicitudes/i })).toBeVisible();
}

export async function expectOnePendingRequest(page: Page): Promise<void> {
  await page.getByRole("dialog")
    .getByRole("link", { name: /ver mis solicitudes/i })
    .click();
  await expect(page).toHaveURL(/\/solicitudes(?:[?#]|$)/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectLocalReady(page);
  const main = page.getByRole("main");
  await expect(main.getByText(pendingLabel)).toHaveCount(1);
  await expect(main.getByText(/^confirmad[ao]$/i)).toHaveCount(0);
  await expect(
    main.getByText(/no es una reserva confirmada ni descuenta cupos/i),
  ).toBeVisible();
}
