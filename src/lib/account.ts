import { isAuthError, type Session, type User } from "@supabase/supabase-js";
import {
  configuredConnectionMode,
  readPublicSupabaseEnvironment,
  resolveSupabaseConfig,
} from "./config";
import { SupabaseDataError } from "./errors";
import {
  ACCOUNT_CALLBACK_PATH,
  getSupabaseClient,
  isAccountCallback,
  withSupabaseSessionLock,
} from "./supabase";

const googleUnavailable = "Google no está disponible ahora. Usa correo y contraseña o vuelve a intentarlo más tarde.";
const expiredLink = "Este enlace venció o ya se usó. Si ya confirmaste tu correo, entra con tu contraseña; si no, vuelve a empezar desde Acceso.";
const wrongBrowser = "Abre el enlace en el mismo navegador y dispositivo donde comenzaste. Si ya confirmaste tu correo, entra con tu contraseña; para Google, vuelve a iniciar el acceso.";
const callbackFailure = "No se pudo completar el acceso con este enlace. Vuelve a Acceso e inicia sesión otra vez.";
const rateLimited = "Hay demasiados intentos. Espera unos minutos antes de volver a intentarlo.";
const registrationFailure = "No se pudo completar el registro. Revisa tu conexión; si ya te registraste, revisa tu correo o inicia sesión.";

// Solo se muestran mensajes propios; las descripciones de Auth o del proveedor pueden contener datos personales.
const authMessages = new Map<string, string>([
  ["invalid_credentials", "No se pudo iniciar sesión. Revisa tu correo y tu contraseña."],
  ["email_not_confirmed", "Confirma tu correo antes de iniciar sesión. Revisa también la carpeta de spam."],
  ["email_address_invalid", "Escribe una dirección de correo válida."],
  ["email_address_not_authorized", "El servicio de correo no puede enviar la confirmación a esta dirección. Contacta al equipo de Clicker."],
  ["weak_password", "Elige una contraseña más larga y difícil de adivinar; combina letras, números y símbolos."],
  ["signup_disabled", "El registro está desactivado. Si ya tienes una cuenta, inicia sesión."],
  ["email_provider_disabled", "El acceso con correo está desactivado. Contacta al equipo de Clicker."],
  ["email_exists", registrationFailure],
  ["user_already_exists", registrationFailure],
  ["over_request_rate_limit", rateLimited],
  ["over_email_send_rate_limit", "Espera antes de solicitar otro correo de confirmación. Revisa también la carpeta de spam."],
  ["provider_disabled", googleUnavailable],
  ["access_denied", "No se autorizó el acceso. Vuelve a Acceso para intentarlo de nuevo."],
  ["otp_expired", expiredLink],
  ["flow_state_expired", expiredLink],
  ["flow_state_not_found", expiredLink],
  ["bad_code_verifier", wrongBrowser],
  ["pkce_code_verifier_not_found", wrongBrowser],
]);

function isLocalMode(): boolean {
  return configuredConnectionMode(readPublicSupabaseEnvironment()) === "local";
}

async function accountOperation<T>(fallback: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await withSupabaseSessionLock(operation);
  } catch (error) {
    if (error instanceof SupabaseDataError) throw error;
    if (isAuthError(error)) {
      const message = authMessages.get(error.code ?? "") ?? (error.status === 429 ? rateLimited : fallback);
      throw new SupabaseDataError(message);
    }
    throw new SupabaseDataError(fallback);
  }
}

function normalizedEmail(email: string): string {
  const value = email.trim();
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(value)) {
    throw new SupabaseDataError("Escribe una dirección de correo válida.");
  }
  return value;
}

function requireAccountSession(session: Session | null): void {
  if (!session?.user?.id || session.user.is_anonymous) {
    throw new SupabaseDataError("No se recibió una sesión de cuenta. Vuelve a Acceso e inicia sesión otra vez.");
  }
}

function callbackUrl(): string {
  return new URL(ACCOUNT_CALLBACK_PATH, window.location.origin).href;
}

/** Devuelve también al invitado existente (user.is_anonymous); nunca crea una sesión. */
export async function getAccount(): Promise<User | null> {
  if (isLocalMode()) return null;
  const { auth } = getSupabaseClient();
  return accountOperation("No se pudo leer tu sesión. Revisa tu conexión y vuelve a abrir Clicker.", async () => {
    const { data, error } = await auth.getSession();
    if (error) throw error;
    return data.session?.user ?? null;
  });
}

export function subscribeAccount(listener: (user: User | null) => void): () => void {
  if (isLocalMode()) {
    listener(null);
    return () => undefined;
  }
  const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
    listener(session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { auth } = getSupabaseClient();
  const address = normalizedEmail(email);
  if (!password) throw new SupabaseDataError("Escribe tu contraseña.");
  return accountOperation("No se pudo iniciar sesión. Revisa tu conexión y vuelve a intentarlo.", async () => {
    const { data, error } = await auth.signInWithPassword({ email: address, password });
    if (error) throw error;
    requireAccountSession(data.session);
  });
}

/**
 * Registra una cuenta separada del invitado. Con confirmación obligatoria el
 * invitado sigue activo; sus viajes y solicitudes le pertenecen y no se transfieren.
 */
export async function signUpWithPassword(
  email: string,
  password: string,
): Promise<"check-email" | "signed-in"> {
  const { auth } = getSupabaseClient();
  const address = normalizedEmail(email);
  if (password.length < 6) throw new SupabaseDataError("Usa una contraseña de al menos 6 caracteres.");
  return accountOperation(registrationFailure, async () => {
    const { data, error } = await auth.signUp({
      email: address,
      password,
      options: { emailRedirectTo: callbackUrl() },
    });
    if (error) throw error;
    if (!data.user?.id) throw new SupabaseDataError(registrationFailure);
    if (!data.session) return "check-email";
    requireAccountSession(data.session);
    return "signed-in";
  });
}

export async function getGoogleAvailability(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const config = resolveSupabaseConfig(readPublicSupabaseEnvironment());
    if (!config) return false;
    const response = await fetch(`${config.url}/auth/v1/settings`, {
      headers: { apikey: config.key },
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout?.(10_000),
    });
    if (!response.ok) return false;
    const settings = await response.json();
    return settings?.external?.google === true;
  } catch {
    return false;
  }
}

/** Inicia la redirección; la sesión de Google solo se recibe en el callback. */
export async function signInWithGoogle(): Promise<void> {
  const { auth } = getSupabaseClient();
  return accountOperation("No se pudo abrir Google. Revisa tu conexión e inténtalo de nuevo.", async () => {
    if (!(await getGoogleAvailability())) throw new SupabaseDataError(googleUnavailable);
    const { error } = await auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) throw error;
  });
}

export async function signOutAccount(): Promise<void> {
  const { auth } = getSupabaseClient();
  return accountOperation("No pudimos confirmar el cierre de esta sesión. Comprueba tu conexión y actualiza Clicker.", async () => {
    const { error } = await auth.signOut({ scope: "local" });
    if (error) throw error;
  });
}

// Los códigos PKCE son de un solo uso. Solo se comparte el canje mientras está en curso.
const pendingExchanges = new Map<string, Promise<void>>();

async function exchangeCallback(url: URL): Promise<void> {
  const { auth } = getSupabaseClient();
  const query = url.searchParams;
  const fragment = new URLSearchParams(url.hash.slice(1));
  const hasError = [query, fragment].some((params) =>
    params.has("error_code") || params.has("error") || params.has("error_description"),
  );
  if (hasError) {
    const reason = query.get("error_code") || fragment.get("error_code") ||
      query.get("error") || fragment.get("error");
    throw new SupabaseDataError(authMessages.get(reason ?? "") ?? callbackFailure);
  }
  const code = query.get("code")?.trim();
  if (!code) throw new SupabaseDataError("Este enlace no contiene un código de acceso. Vuelve a Acceso e inicia sesión.");
  const pending = pendingExchanges.get(code);
  if (pending) return pending;

  const result = accountOperation(callbackFailure, async () => {
    const { data, error } = await auth.exchangeCodeForSession(code);
    if (error) throw error;
    requireAccountSession(data.session);
  });
  pendingExchanges.set(code, result);
  try {
    await result;
  } finally {
    pendingExchanges.delete(code);
  }
}

export async function completeAccountCallback(): Promise<void> {
  if (!isAccountCallback()) throw new SupabaseDataError("Abre el enlace de acceso de Clicker en tu navegador.");
  const url = new URL(window.location.href);
  try {
    await exchangeCallback(url);
  } finally {
    if ((url.search || url.hash) && window.location.href === url.href) {
      window.history.replaceState(null, "", ACCOUNT_CALLBACK_PATH);
    }
  }
}
