export class SupabaseDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseDataError";
  }
}

function errorProperty(error: unknown, property: string): string {
  if (!error || typeof error !== "object" || !(property in error)) return "";
  const value = (error as Record<string, unknown>)[property];
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

export function explainSupabaseError(
  error: unknown,
  fallback = "No se pudo completar la operación en Supabase.",
): SupabaseDataError {
  if (error instanceof SupabaseDataError) return error;

  const code = errorProperty(error, "code");
  const message = errorProperty(error, "message");
  const status = errorProperty(error, "status");
  const text = `${code} ${message}`;
  const businessErrors: Record<string, string> = {
    CLICKER_OWN_TRIP: "No puedes solicitar un asiento en tu propio viaje.",
    CLICKER_TRIP_UNAVAILABLE: "Este viaje ya no está disponible. Actualiza la lista.",
    CLICKER_NO_SEATS: "Este viaje no tiene asientos publicados.",
    CLICKER_TRIP_DEPARTED: "La hora de salida de este viaje ya pasó. Busca otra salida.",
    CLICKER_DEPARTURE_TOO_FAR: "Publica una salida dentro de los próximos 365 días.",
    CLICKER_REQUEST_IMMUTABLE: "Solo puedes cambiar el estado de tu propia solicitud.",
    CLICKER_REQUEST_STATUS: "La solicitud solo puede estar pendiente o cancelada.",
  };
  for (const [marker, friendlyMessage] of Object.entries(businessErrors)) {
    if (message.includes(marker)) return new SupabaseDataError(friendlyMessage);
  }
  if (/anonymous.*(?:disabled|not enabled)|anonymous_provider_disabled/i.test(text)) {
    return new SupabaseDataError(
      "Los accesos anónimos están desactivados en Supabase. Activa Anonymous Sign-Ins en Authentication → Sign In / Providers.",
    );
  }
  if (/captcha/i.test(text)) {
    return new SupabaseDataError(
      "Supabase requiere una verificación CAPTCHA. Esta demo todavía no integra ese formulario; revisa la configuración de autenticación del proyecto.",
    );
  }
  if (["PGRST205", "PGRST204", "42P01", "42703"].includes(code)) {
    return new SupabaseDataError(
      "El esquema de Clicker no está listo en Supabase. Ejecuta supabase/migrations/202612100001_clicker_demo.sql en el SQL Editor y después supabase/seed.sql.",
    );
  }
  if (code === "23505") {
    return new SupabaseDataError(
      "Ya tienes una solicitud para este viaje. Revisa Mis solicitudes; una solicitud cancelada se puede volver a enviar.",
    );
  }
  if (code === "42501" || status === "403") {
    return new SupabaseDataError(
      "Supabase rechazó la operación por permisos. Comprueba la sesión anónima y las políticas RLS de la migración de Clicker.",
    );
  }
  if (code === "23503") {
    return new SupabaseDataError(
      "El viaje o la sesión ya no están disponibles. Actualiza la página antes de reintentar.",
    );
  }
  if (["23514", "23502", "22007", "22008", "22003", "22P02"].includes(code)) {
    return new SupabaseDataError(
      "Los datos no cumplen las reglas del viaje. Revisa fecha, hora, asientos, aporte y campos obligatorios.",
    );
  }
  if (/rate_limit|too many requests/i.test(text) || status === "429") {
    return new SupabaseDataError(
      "Supabase limitó temporalmente las solicitudes. Espera un momento antes de volver a intentar.",
    );
  }
  if (/invalid.*(?:api.?key|jwt)|api.?key.*invalid/i.test(text) || status === "401") {
    return new SupabaseDataError(
      "Supabase no pudo autenticar esta conexión. Verifica la URL, la clave pública y que pertenezcan al mismo proyecto.",
    );
  }
  if (/fetch|network|load failed|connection|timeout/i.test(text)) {
    return new SupabaseDataError(
      "No pudimos confirmar la operación con Supabase. Revisa tu conexión y actualiza los datos antes de reintentar. No se ha cambiado al modo local.",
    );
  }

  return new SupabaseDataError(
    `${fallback} Revisa la conexión y la configuración del proyecto; el modo sigue siendo Supabase.`,
  );
}
