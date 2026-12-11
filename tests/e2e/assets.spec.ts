import { test, expect } from "./fixtures";
import { visit } from "./ui";

type Manifest = {
  name?: string;
  short_name?: string;
  start_url?: string;
  icons?: { src: string; sizes?: string; type?: string }[];
};

test("el manifest y todos los iconos declarados responden correctamente", async ({
  page,
  request,
  baseURL,
}) => {
  await visit(page, "/");
  const manifestLink = page.locator('link[rel="manifest"]');
  await expect(manifestLink).toHaveAttribute("href", /\S/);
  const manifestURL = new URL(
    (await manifestLink.getAttribute("href"))!,
    baseURL,
  );
  expect(manifestURL.origin).toBe(new URL(baseURL!).origin);

  const response = await request.get(manifestURL.toString());
  expect(response.status(), "El manifest debe ser accesible").toBe(200);
  expect(response.headers()["content-type"]).toMatch(
    /application\/(?:manifest\+json|json)/i,
  );
  const manifest = (await response.json()) as Manifest;
  expect(manifest.name ?? manifest.short_name).toMatch(/clicker/i);
  expect(manifest.icons?.length ?? 0).toBeGreaterThan(0);

  if (manifest.start_url) {
    const startURL = new URL(manifest.start_url, manifestURL);
    expect(startURL.origin).toBe(manifestURL.origin);
    const startResponse = await request.get(startURL.toString());
    expect(startResponse.ok(), "La ruta inicial del manifest debe existir").toBe(true);
  }

  const pageIcons = await page
    .locator('link[rel~="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLLinkElement).href),
    );
  const icons = new Set([
    ...manifest.icons!.map((icon) => new URL(icon.src, manifestURL).toString()),
    ...pageIcons,
  ]);

  for (const iconURL of icons) {
    expect(new URL(iconURL).origin).toBe(manifestURL.origin);
    const icon = await request.get(iconURL);
    expect(icon.status(), `Icono no disponible: ${iconURL}`).toBe(200);
    expect(icon.headers()["content-type"], iconURL).toMatch(/^image\//i);
    expect((await icon.body()).byteLength, `Icono vacío: ${iconURL}`).toBeGreaterThan(0);
  }
});
