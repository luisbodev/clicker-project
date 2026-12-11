"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
};

type InstallContext = "browser" | "ios-safari" | "ios-other" | "installed";
type PwaInstallProps = { className?: string };

const DISPLAY_MODE_QUERY =
  "(display-mode: standalone), (display-mode: minimal-ui), (display-mode: fullscreen)";

function getInstallContext(): InstallContext {
  const standaloneNavigator = navigator as Navigator & { standalone?: boolean };

  if (
    standaloneNavigator.standalone ||
    window.matchMedia(DISPLAY_MODE_QUERY).matches
  ) {
    return "installed";
  }

  const userAgent = navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/.test(userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (!isIOS || !window.isSecureContext) return "browser";

  const isSafari =
    /Safari/.test(userAgent) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA|YaBrowser/.test(userAgent);

  return isSafari ? "ios-safari" : "ios-other";
}

function getServerInstallContext(): InstallContext {
  return "browser";
}

function subscribeToInstallContext(onChange: () => void) {
  const media = window.matchMedia(DISPLAY_MODE_QUERY);
  media.addEventListener("change", onChange);
  window.addEventListener("pageshow", onChange);

  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener("pageshow", onChange);
  };
}

function InstallIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M10 2.5v9m-3-3 3 3 3-3M4 12.5v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

const actionClassName =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#12263A]/15 bg-white px-4 py-2 text-xs font-semibold text-[#12263A] transition-colors hover:bg-[#F0F5E9] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#12263A] disabled:cursor-wait disabled:opacity-60";

/**
 * Ubicar una sola vez en el layout, por ejemplo en el pie o junto a la cuenta.
 * Sin props obligatorias; className permite ajustar su ubicación.
 * Siempre registra el SW cuando el contexto es seguro. La UI solo aparece
 * con un prompt instalable, instrucciones útiles para iOS o un resultado.
 */
export default function PwaInstall({ className = "" }: PwaInstallProps) {
  const context = useSyncExternalStore(
    subscribeToInstallContext,
    getInstallContext,
    getServerInstallContext,
  );
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(
    null,
  );
  const [isPrompting, setIsPrompting] = useState(false);
  const [installedThisSession, setInstalledThisSession] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (
      !window.isSecureContext ||
      !/^https?:$/.test(window.location.protocol) ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    const handleInstallPrompt = (event: Event) => {
      const promptEvent = event as InstallPromptEvent;
      if (
        typeof promptEvent.prompt !== "function" ||
        getInstallContext() === "installed"
      ) {
        return;
      }

      event.preventDefault();
      setInstallPrompt(promptEvent);
      setStatus("");
    };

    const handleInstalled = () => {
      setInstalledThisSession(true);
      setInstallPrompt(null);
      setStatus("");
    };

    const registerServiceWorker = () => {
      const scriptURL = new URL("/sw.js", window.location.origin);
      if (scriptURL.origin !== window.location.origin) return;

      void navigator.serviceWorker
        .register(scriptURL.href, { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // La navegación online sigue disponible si el navegador bloquea el SW.
        });
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);

    if (document.readyState === "complete") {
      registerServiceWorker();
    } else {
      window.addEventListener("load", registerServiceWorker, { once: true });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      window.removeEventListener("load", registerServiceWorker);
    };
  }, []);

  async function install() {
    if (!installPrompt || isPrompting) return;

    setIsPrompting(true);
    setStatus("");

    try {
      // El navegador exige que prompt() nazca de este clic de la persona.
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;

      if (choice.outcome === "accepted") {
        setStatus("Completá la instalación en tu navegador.");
      }
    } catch {
      setStatus(
        "No pudimos abrir la instalación. Probá desde el menú de tu navegador.",
      );
    } finally {
      // Cada evento nativo se puede usar una sola vez, incluso si se descarta.
      setInstallPrompt(null);
      setIsPrompting(false);
    }
  }

  if (context === "installed" || installedThisSession) return null;

  const showIOSHelp = context === "ios-safari" || context === "ios-other";
  if (!installPrompt && !showIOSHelp && !status) return null;

  return (
    <div className={className}>
      {installPrompt ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={actionClassName}
          onClick={() => void install()}
          disabled={isPrompting}
          aria-busy={isPrompting}
        >
          <InstallIcon />
          {isPrompting ? "Abriendo…" : "Instalar Clicker"}
        </Button>
      ) : showIOSHelp ? (
        <details className="max-w-xs text-[#12263A]">
          <summary
            className={`${actionClassName} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
          >
            <InstallIcon />
            Instalar Clicker
            <span className="sr-only">: instrucciones para iPhone o iPad</span>
          </summary>
          <div className="mt-3 rounded-2xl border border-[#12263A]/10 bg-white p-4 text-sm leading-relaxed">
            <p className="font-semibold">Tu ruta, a un toque.</p>
            <ol className="mt-2 list-decimal space-y-2 pl-5">
              {context === "ios-other" && (
                <li>Abrí esta página en Safari.</li>
              )}
              <li>
                Tocá <strong>Compartir</strong> en el navegador.
              </li>
              <li>
                Elegí <strong>Agregar a pantalla de inicio</strong> y luego{" "}
                <strong>Agregar</strong>.
              </li>
            </ol>
            <p className="mt-3 text-xs text-[#52616B]">
              Necesitás conexión para buscar o solicitar un asiento.
            </p>
          </div>
        </details>
      ) : null}
      <p
        className={status ? "mt-2 max-w-xs text-xs text-[#52616B]" : "sr-only"}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {status}
      </p>
    </div>
  );
}
