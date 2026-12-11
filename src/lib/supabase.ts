import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readPublicSupabaseEnvironment, resolveSupabaseConfig } from "./config";
import type { Database } from "./database";
import { explainSupabaseError, SupabaseDataError } from "./errors";

let browserClient: SupabaseClient<Database> | null = null;
let sessionQueue = Promise.resolve();

export const ACCOUNT_CALLBACK_PATH = "/auth/callback";

export function isAccountCallback(): boolean {
  return (
    typeof window !== "undefined" &&
    window.location.pathname.replace(/\/$/, "") === ACCOUNT_CALLBACK_PATH
  );
}

/** Solo se construye al ejecutar una operación desde el navegador. */
export function getSupabaseClient(): SupabaseClient<Database> {
  if (typeof window === "undefined") {
    throw new Error("Abre Clicker en un navegador para acceder a tu cuenta o a los viajes.");
  }
  if (browserClient) return browserClient;

  const config = resolveSupabaseConfig(readPublicSupabaseEnvironment());
  if (!config) {
    throw new Error("Las cuentas requieren Supabase. En modo local puedes usar Clicker como invitado.");
  }

  browserClient = createClient<Database>(config.url, config.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  });
  return browserClient;
}

/**
 * Una creación de invitado ya iniciada debe terminar antes de cambiar de cuenta.
 * Web Locks coordina también las pestañas que comparten el almacenamiento del SDK.
 */
export async function withSupabaseSessionLock<T>(operation: () => Promise<T>): Promise<T> {
  const run = async () => {
    // El login por contraseña y el registro no esperan internamente la recuperación inicial.
    await getSupabaseClient().auth.initialize();
    return operation();
  };
  const locks = window.navigator?.locks;
  if (locks) return await locks.request("clicker:supabase-session", run);

  const result = sessionQueue.then(run);
  sessionQueue = result.then(() => undefined, () => undefined);
  return result;
}

/** No permite que una acción iniciada en una cuenta se ejecute con otra. */
export async function getSupabaseSessionId(expectedUserId?: string): Promise<string> {
  const { auth } = getSupabaseClient();
  try {
    return await withSupabaseSessionLock(async () => {
      const existing = await auth.getSession();
      if (existing.error) throw existing.error;
      const userId = existing.data.session?.user.id;
      if (expectedUserId && userId !== expectedUserId) {
        throw new SupabaseDataError("Tu sesión cambió. Revisá tu cuenta antes de volver a intentarlo.");
      }
      if (userId) return userId;

      if (isAccountCallback()) {
        throw new SupabaseDataError("Completa el acceso a tu cuenta antes de cargar los viajes.");
      }
      const { data, error } = await auth.signInAnonymously();
      if (error) throw error;
      if (!data.session?.user.id) {
        throw new SupabaseDataError(
          "Supabase no devolvió una sesión anónima. Revisa la configuración de Authentication.",
        );
      }
      return data.session.user.id;
    });
  } catch (error) {
    throw explainSupabaseError(error, "No se pudo obtener la sesión para los viajes.");
  }
}
