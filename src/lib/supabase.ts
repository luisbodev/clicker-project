import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readPublicSupabaseEnvironment, resolveSupabaseConfig } from "./config";
import type { Database } from "./database";
import { explainSupabaseError, SupabaseDataError } from "./errors";

let browserClient: SupabaseClient<Database> | null = null;
let sessionPromise: Promise<string> | null = null;
let rememberedSessionId: string | null = null;

/** Solo se construye al ejecutar una operación desde el navegador. */
export function getSupabaseClient(): SupabaseClient<Database> {
  if (typeof window === "undefined") {
    throw new Error("Abre Clicker en un navegador para cargar o guardar los viajes.");
  }
  if (browserClient) return browserClient;

  const config = resolveSupabaseConfig(readPublicSupabaseEnvironment());
  if (!config) {
    throw new Error("Supabase no está configurado. La app debe utilizar el modo local.");
  }

  browserClient = createClient<Database>(config.url, config.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  browserClient.auth.onAuthStateChange((_event, session) => {
    rememberedSessionId = session?.user.id ?? null;
  });
  return browserClient;
}

/**
 * Comparte la recuperación/creación de sesión entre llamadas concurrentes.
 * Una sesión anónima identifica este navegador, no verifica a una persona.
 */
export async function getSupabaseSessionId(): Promise<string> {
  const client = getSupabaseClient();
  if (rememberedSessionId) return rememberedSessionId;

  if (!sessionPromise) {
    sessionPromise = (async () => {
      try {
        const existing = await client.auth.getSession();
        if (existing.error) throw existing.error;
        if (existing.data.session?.user.id) {
          rememberedSessionId = existing.data.session.user.id;
          return rememberedSessionId;
        }

        const anonymous = await client.auth.signInAnonymously();
        if (anonymous.error) throw anonymous.error;
        if (!anonymous.data.session || !anonymous.data.user?.id) {
          throw new SupabaseDataError(
            "Supabase no devolvió una sesión anónima. Revisa la configuración de Authentication.",
          );
        }
        rememberedSessionId = anonymous.data.user.id;
        return rememberedSessionId;
      } catch (error) {
        throw explainSupabaseError(error, "No se pudo iniciar la sesión anónima.");
      }
    })().finally(() => {
      // Permite reintentar un fallo sin mantener una promesa rechazada en caché.
      sessionPromise = null;
    });
  }

  return sessionPromise;
}
