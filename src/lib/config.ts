import type { ConnectionMode } from "@/lib/types";

type SupabaseEnvironment = {
  url?: string;
  publishableKey?: string;
  anonKey?: string;
};

export type PublicSupabaseConfig = { url: string; key: string };

function configuredValue(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  const placeholder =
    /your[-_ ]?(?:project|supabase|key)|replace[-_ ]?(?:me|with)|tu[-_ ]?(?:proyecto|clave)|<[^>]+>|example\.com|\.example(?:\/|$)|xxxxx/i;
  return placeholder.test(trimmed) ? "" : trimmed;
}

function environmentValues(environment: SupabaseEnvironment) {
  return {
    url: configuredValue(environment.url),
    key:
      configuredValue(environment.publishableKey) ||
      configuredValue(environment.anonKey),
  };
}

export function readPublicSupabaseEnvironment(): SupabaseEnvironment {
  // Las propiedades explícitas permiten que Next.js las incorpore al bundle.
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function configuredConnectionMode(
  environment: SupabaseEnvironment,
): ConnectionMode {
  const { url, key } = environmentValues(environment);
  // Una configuración parcial conserva el modo Supabase y produce un error
  // accionable al cargar datos; nunca activa un fallback silencioso.
  return url || key ? "supabase" : "local";
}

function assertPublicKey(key: string): void {
  const privilegedKeyMessage =
    "No uses claves secret o service_role en NEXT_PUBLIC_. Utiliza una clave publishable o la clave pública anon de Supabase.";
  if (key.startsWith("sb_secret_")) throw new Error(privilegedKeyMessage);
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return;

  const segments = key.split(".");
  if (segments.length === 3 && segments.every((segment) => /^[A-Za-z0-9_-]+$/.test(segment))) {
    let payload: unknown;
    try {
      const encoded = segments[1].replace(/-/g, "+").replace(/_/g, "/");
      payload = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")));
    } catch {
      throw new Error("La clave pública de Supabase no tiene un formato válido.");
    }
    if (payload && typeof payload === "object" && "role" in payload) {
      if (payload.role === "anon") return;
      throw new Error(privilegedKeyMessage);
    }
  }

  throw new Error(
    "La clave de Supabase debe ser publishable (sb_publishable_…) o la clave JWT pública anon.",
  );
}

export function resolveSupabaseConfig(
  environment: SupabaseEnvironment,
): PublicSupabaseConfig | null {
  const { url, key } = environmentValues(environment);
  if (!url && !key) return null;
  if (!url || !key) {
    throw new Error(
      "La configuración de Supabase está incompleta. Define NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (o NEXT_PUBLIC_SUPABASE_ANON_KEY), y reinicia o vuelve a desplegar la app.",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL debe ser la URL válida de tu proyecto Supabase.");
  }
  const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  const validDomain =
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i.test(
      parsed.hostname,
    );
  if (
    (!localHost && (parsed.protocol !== "https:" || !validDomain)) ||
    (localHost && !["http:", "https:"].includes(parsed.protocol)) ||
    parsed.hostname === "supabase.co" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    !["", "/"].includes(parsed.pathname)
  ) {
    throw new Error(
      "Usa la URL base HTTPS de tu proyecto Supabase, sin rutas, credenciales ni parámetros. HTTP solo se admite para desarrollo en localhost.",
    );
  }

  assertPublicKey(key);
  return { url: parsed.origin, key };
}
