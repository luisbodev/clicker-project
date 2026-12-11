import {
  test as base,
  expect,
  type Page,
  type TestInfo,
} from "@playwright/test";

type Diagnostics = {
  pageErrors: string[];
  consoleErrors: string[];
  failedRequests: string[];
  httpErrors: string[];
  forbiddenBackendRequests: string[];
};

function displayURL(rawURL: string): string {
  const url = new URL(rawURL);
  return `${url.origin}${url.pathname}`;
}

function isSupabaseURL(rawURL: string): boolean {
  const url = new URL(rawURL);
  const configuredURL = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const configuredHost = configuredURL && URL.canParse(configuredURL)
    ? new URL(configuredURL).hostname
    : undefined;

  return (
    /(^|\.)supabase\.(co|in|net)$/.test(url.hostname) ||
    url.hostname === configuredHost ||
    /^\/(?:auth|rest|realtime|storage)\/v1(?:\/|$)/.test(url.pathname)
  );
}

export const test = base.extend<{ browserDiagnostics: void }>({
  browserDiagnostics: [
    async ({ page, context }, use, testInfo) => {
      const diagnostics: Diagnostics = {
        pageErrors: [],
        consoleErrors: [],
        failedRequests: [],
        httpErrors: [],
        forbiddenBackendRequests: [],
      };

      // No API stubs: the application must exercise its real local-mode store.
      // This guard also prevents a mistakenly reused server from reaching a
      // configured Supabase project.
      await context.route("**/*", async (route) => {
        const url = route.request().url();
        if (isSupabaseURL(url)) {
          diagnostics.forbiddenBackendRequests.push(displayURL(url));
          await route.abort("blockedbyclient");
          return;
        }
        await route.continue();
      });
      await context.routeWebSocket(
        (url) => isSupabaseURL(url.toString()),
        (socket) => {
          diagnostics.forbiddenBackendRequests.push(displayURL(socket.url()));
          socket.close();
        },
      );

      page.on("pageerror", (error) => {
        diagnostics.pageErrors.push(error.message);
      });
      page.on("console", (message) => {
        if (message.type() === "error") {
          diagnostics.consoleErrors.push(message.text());
        }
      });
      page.on("requestfailed", (request) => {
        const failure = request.failure()?.errorText ?? "Unknown network error";
        // Chromium cancels superseded Next.js navigations/prefetches. Other
        // failures, including ERR_CONNECTION_REFUSED and ERR_FAILED, are errors.
        if (
          failure === "net::ERR_ABORTED" &&
          (request.isNavigationRequest() ||
            new URL(request.url()).searchParams.has("_rsc"))
        ) {
          return;
        }
        diagnostics.failedRequests.push(
          `${request.method()} ${displayURL(request.url())}: ${failure}`,
        );
      });
      page.on("response", (response) => {
        if (response.status() >= 400) {
          diagnostics.httpErrors.push(
            `${response.status()} ${displayURL(response.url())}`,
          );
        }
      });

      await use();

      await testInfo.attach("browser-diagnostics", {
        body: JSON.stringify(diagnostics, null, 2),
        contentType: "application/json",
      });
      expect.soft(
        diagnostics.forbiddenBackendRequests,
        "La suite local no debe llamar a Supabase; comprueba el entorno del servidor.",
      ).toEqual([]);
      expect.soft(diagnostics.pageErrors, "Errores JavaScript no controlados").toEqual([]);
      expect.soft(diagnostics.consoleErrors, "Errores en la consola del navegador").toEqual([]);
      expect.soft(diagnostics.failedRequests, "Solicitudes de red fallidas").toEqual([]);
      expect.soft(diagnostics.httpErrors, "Respuestas HTTP de error").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function capturePage(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({
    path,
    fullPage: true,
    animations: "disabled",
  });
  await testInfo.attach(name, { path, contentType: "image/png" });
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  const layout = await page.evaluate(() => {
    const viewport = window.innerWidth;
    const width = Math.max(
      document.documentElement.scrollWidth,
      document.body.scrollWidth,
    );
    const overflowing = Array.from(document.body.querySelectorAll("*"))
      .filter((element) => {
        const bounds = element.getBoundingClientRect();
        const styles = getComputedStyle(element);
        return (
          bounds.width > 0 &&
          bounds.height > 0 &&
          styles.visibility !== "hidden" &&
          styles.display !== "none" &&
          (bounds.left < -1 || bounds.right > viewport + 1)
        );
      })
      .slice(0, 8)
      .map((element) => ({
        tag: element.tagName.toLowerCase(),
        text: element.textContent?.trim().slice(0, 100),
        left: element.getBoundingClientRect().left,
        right: element.getBoundingClientRect().right,
      }));

    return { viewport, width, overflowing };
  });
  expect(
    layout.width,
    `Desbordamiento horizontal: ${JSON.stringify(layout)}`,
  ).toBeLessThanOrEqual(layout.viewport + 1);
}
