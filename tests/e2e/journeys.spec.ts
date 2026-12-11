import { test, expect, capturePage } from "./fixtures";
import {
  action,
  cancelledLabel,
  detailLabel,
  emptySearchLabel,
  expectOnePendingRequest,
  openSeededRequest,
  pendingLabel,
  publishedCard,
  publishedTrip,
  publishTrip,
  reload,
  requestLabel,
  sendRequest,
  visit,
} from "./ui";

test("landing: Tengo carro lleva a publicar un viaje", async ({
  page,
}, testInfo) => {
  await visit(page, "/");
  await capturePage(page, testInfo, "landing-desktop");
  await action(page.getByRole("main"), /tengo carro/i).click();

  await expect(page).toHaveURL(/\/publicar(?:[?#]|$)/);
  await expect(page.getByRole("main").getByLabel(/alias de conductor/i)).toBeVisible();
});

test("landing: Busco viaje lleva al buscador y permite explorar todos los viajes", async ({
  page,
}) => {
  await visit(page, "/");
  await action(page.getByRole("main"), /busco viaje/i).click();
  await expect(page).toHaveURL(/\/#viajes$/);
  await expect(
    page.getByRole("form", { name: /buscar un viaje de ejemplo/i }),
  ).toBeInViewport();
  await page.getByRole("link", { name: /explorar todos los viajes/i }).click();
  await expect(page).toHaveURL(/\/viajes(?:[?#]|$)/);
  await expect(
    page.getByRole("main").getByRole("button", { name: detailLabel }).first(),
  ).toBeVisible();
});

test("buscar una ruta sin coincidencias elimina los resultados anteriores", async ({
  page,
}, testInfo) => {
  await visit(page, "/viajes");
  const main = page.getByRole("main");
  const detailButtons = main.getByRole("button", { name: detailLabel });
  await expect(detailButtons.first()).toBeVisible();
  await capturePage(page, testInfo, "viajes-desktop");

  await main.getByLabel(/^vas para$|^destino$/i).fill(
    "Destino ficticio sin coincidencias E2E",
  );
  await action(main, /^buscar(?: viaje[s]?)?$/i).click();

  await expect(
    main.getByRole("heading", { name: emptySearchLabel }),
  ).toBeVisible();
  await expect(detailButtons).toHaveCount(0);
  await capturePage(page, testInfo, "busqueda-sin-resultados-desktop");

  await main.getByRole("button", { name: /ver todos los ejemplos/i }).click();
  await expect(detailButtons.first()).toBeVisible();
  await expect(
    main.getByRole("heading", { name: emptySearchLabel }),
  ).toHaveCount(0);
});

test("publicar como conductor conserva el viaje al recargar", async ({
  page,
}, testInfo) => {
  await publishTrip(page);
  await visit(page, "/viajes");
  let card = publishedCard(page);
  await expect(card).toBeVisible();
  await expect(card).toContainText(publishedTrip.origin);
  await expect(card).toContainText(publishedTrip.destination);
  await expect(card).toContainText(publishedTrip.vehicle);

  await reload(page);
  card = publishedCard(page);
  await expect(card).toBeVisible();
  await expect(
    page.getByRole("main").getByText(publishedTrip.driverName, { exact: true }),
  ).toHaveCount(1);
  await expect(card).toContainText(publishedTrip.vehicle);
  await capturePage(page, testInfo, "viaje-publicado-persistente-desktop");
});

test("un conductor no puede solicitar un cupo de su propio viaje", async ({
  page,
}) => {
  await publishTrip(page);
  await visit(page, "/viajes");
  const card = publishedCard(page);
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: detailLabel }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: /revisando tus solicitudes/i }),
  ).toHaveCount(0);

  const requestButton = dialog.getByRole("button", { name: requestLabel });
  if ((await requestButton.count()) > 0 && (await requestButton.isEnabled())) {
    await requestButton.click();
    await expect(dialog.getByRole("alert")).toContainText(
      /tu propio viaje|tu (?:propia )?publicación|vos mismo|eres el conductor/i,
    );
  } else if ((await requestButton.count()) > 0) {
    await expect(requestButton).toBeDisabled();
  } else {
    await expect(
      dialog.getByText(/tu viaje|publicado por ti|eres el conductor|tu publicación/i).first(),
    ).toBeVisible();
  }

  await visit(page, "/solicitudes");
  await expect(
    page.getByRole("heading", { name: /todavía no pediste un asiento/i }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByText(pendingLabel)).toHaveCount(0);
});

test("solicitar un viaje de ejemplo persiste como pendiente al recargar", async ({
  page,
}, testInfo) => {
  await openSeededRequest(page);
  await capturePage(page, testInfo, "dialogo-solicitud-desktop");
  await sendRequest(page);
  await expectOnePendingRequest(page);
  await reload(page);

  await expect(page.getByRole("main").getByText(pendingLabel)).toHaveCount(1);
  await expect(page.getByRole("main").getByText(/^confirmad[ao]$/i)).toHaveCount(0);
  await capturePage(page, testInfo, "solicitud-pendiente-persistente-desktop");
});

test("volver a solicitar el mismo viaje no crea solicitudes duplicadas", async ({
  page,
}) => {
  const selected = await openSeededRequest(page);
  await sendRequest(page);
  await expectOnePendingRequest(page);

  await visit(page, "/viajes");
  await page.getByRole("button", {
    name: selected.detailName,
    exact: true,
  }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/ya tenés una solicitud pendiente/i);
  await expect(
    dialog.getByText(selected.availableSeats, { exact: true }),
    "Una solicitud pendiente no debe descontar los cupos del viaje",
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: requestLabel }),
  ).toHaveCount(0);

  await expectOnePendingRequest(page);
  await reload(page);
  await expect(page.getByRole("main").getByText(pendingLabel)).toHaveCount(1);
});

test("cancelar una solicitud mantiene la cancelación después de recargar", async ({
  page,
}, testInfo) => {
  await openSeededRequest(page);
  await sendRequest(page);
  await expectOnePendingRequest(page);

  const cancel = page.getByRole("main").getByRole("button", {
    name: /^cancelar(?: solicitud)?$/i,
  });
  await cancel.click();
  await expect(page.getByRole("main").getByText(cancelledLabel)).toHaveCount(1);
  await expect(page.getByRole("main").getByText(pendingLabel)).toHaveCount(0);
  await reload(page);
  await expect(page.getByRole("main").getByText(cancelledLabel)).toHaveCount(1);
  await expect(page.getByRole("main").getByText(pendingLabel)).toHaveCount(0);
  await capturePage(page, testInfo, "solicitud-cancelada-desktop");
});
