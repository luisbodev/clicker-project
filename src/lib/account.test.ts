import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setImmediate } from "node:timers/promises";
import {
  completeAccountCallback,
  getAccount,
  getGoogleAvailability,
  signInWithGoogle,
  signInWithPassword,
  signOutAccount,
  signUpWithPassword,
} from "./account";
import { getSupabaseClient, getSupabaseSessionId } from "./supabase";

const location = new URL("https://clicker.test/acceso");
const callback = `${location.origin}/auth/callback`;
const project = "http://127.0.0.1:54321";
const publicKey = "sb_publishable_unit_test";

before(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = project;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = publicKey;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location,
      history: {
        replaceState(_state: unknown, _title: string, path: string) {
          location.href = new URL(path, location).href;
        },
      },
    },
  });
});

after(async () => {
  await getSupabaseClient().auth.dispose();
  Reflect.deleteProperty(globalThis, "window");
});

test("el registro inicia PKCE sin sesión; dos efectos comparten el único canje y su error", async (t) => {
  let exchanges = 0;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const target = new URL(String(input));
    const body = JSON.parse(String(init?.body));
    assert.equal(target.origin, project);
    if (target.pathname === "/auth/v1/signup") {
      assert.equal(target.searchParams.get("redirect_to"), callback);
      assert.equal(body.code_challenge_method, "s256");
      assert.ok(body.code_challenge);
      return Response.json({ id: "registro-pendiente" });
    }
    assert.equal(target.pathname, "/auth/v1/token");
    assert.equal(target.searchParams.get("grant_type"), "pkce");
    assert.ok(body.code_verifier);
    exchanges++;
    return Response.json({ error_code: "flow_state_expired" }, { status: 400 });
  });
  assert.equal(await getAccount(), null);
  assert.equal(await signUpWithPassword("prueba@correo.invalid", "solo-prueba"), "check-email");
  assert.equal(await getAccount(), null);

  location.href = `${callback}?code=ejemplo&next=https://destino.invalid/#access_token=descartar`;
  await Promise.all([
    assert.rejects(completeAccountCallback(), /venció/),
    assert.rejects(completeAccountCallback(), /venció/),
  ]);
  assert.equal(exchanges, 1);
  assert.equal(location.href, callback);
  await assert.rejects(completeAccountCallback(), /no contiene un código/);
});

test("un error en el fragmento domina al código; el callback nunca recupera otro usuario ni crea invitados", async (t) => {
  const { auth } = getSupabaseClient();
  const sessionRead = t.mock.method(auth, "getSession");
  const network = t.mock.method(globalThis, "fetch", () => {
    throw new Error("Petición inesperada");
  });
  location.href = `${callback}?code=ignorar#error=access_denied&error_code=otp_expired&error_description=privado`;
  await assert.rejects(completeAccountCallback(), (error: Error) => {
    assert.match(error.message, /venció/);
    assert.doesNotMatch(error.message, /privado/);
    return true;
  });
  assert.equal(location.href, callback);
  assert.equal(sessionRead.mock.callCount(), 0);
  await assert.rejects(getSupabaseSessionId(), /Completa el acceso/);
  assert.equal(network.mock.callCount(), 0);
});

test("el acceso por contraseña espera a la creación de invitado incluso si esta falla", async (t) => {
  location.href = new URL("/", location).href;
  const guestStarted = Promise.withResolvers<void>();
  const releaseGuest = Promise.withResolvers<void>();
  let passwordRequests = 0;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const target = new URL(String(input));
    if (target.pathname === "/auth/v1/signup") {
      guestStarted.resolve();
      await releaseGuest.promise;
      return Response.json({ error_code: "anonymous_provider_disabled" }, { status: 422 });
    }
    assert.equal(target.searchParams.get("grant_type"), "password");
    passwordRequests++;
    return Response.json({ error_code: "email_not_confirmed" }, { status: 400 });
  });
  const guest = assert.rejects(getSupabaseSessionId(), /desactivados/);
  await guestStarted.promise;
  const account = assert.rejects(signInWithPassword("prueba@correo.invalid", "solo-prueba"), /Confirma tu correo/);
  await setImmediate();
  try {
    assert.equal(passwordRequests, 0);
  } finally {
    releaseGuest.resolve();
  }
  await Promise.all([guest, account]);
  assert.equal(passwordRequests, 1);
});

test("los viajes releen la identidad del SDK tras cambiar de cuenta y el cierre es local", async (t) => {
  const { auth } = getSupabaseClient();
  let user: { id: string; is_anonymous: boolean } | null = { id: "invitado", is_anonymous: true };
  t.mock.method(auth, "getSession", async () => ({
    data: { session: user ? { user } : null },
    error: null,
  }));
  const signOut = t.mock.method(auth, "signOut");
  assert.equal(await getSupabaseSessionId(), "invitado");
  assert.equal((await getAccount())?.is_anonymous, true);
  user = { id: "cuenta", is_anonymous: false };
  assert.equal(await getSupabaseSessionId(), "cuenta");
  await assert.rejects(getSupabaseSessionId("invitado"), /Tu sesión cambió/);
  assert.equal(await getSupabaseSessionId("cuenta"), "cuenta");
  await signOutAccount();
  assert.deepEqual(signOut.mock.calls[0].arguments, [{ scope: "local" }]);
  user = null;
  assert.equal(await getAccount(), null);
  await assert.rejects(getSupabaseSessionId("cuenta"), /Tu sesión cambió/);
  location.href = callback;
  await assert.rejects(getSupabaseSessionId(), /Completa el acceso/);
});

test("Google exige external.google === true en la respuesta pública y no redirige si no está disponible", async (t) => {
  let settings = Response.json({ external: { google: true } });
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(String(input), `${project}/auth/v1/settings`);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("apikey"), publicKey);
    assert.equal(headers.has("authorization"), false);
    return settings.clone();
  });
  assert.equal(await getGoogleAvailability(), true);
  settings = Response.json({ external: { google: "true" } });
  assert.equal(await getGoogleAvailability(), false);
  settings = new Response(null, { status: 503 });
  assert.equal(await getGoogleAvailability(), false);
  const oauth = t.mock.method(getSupabaseClient().auth, "signInWithOAuth");
  await assert.rejects(signInWithGoogle(), /Usa correo y contraseña/);
  assert.equal(oauth.mock.callCount(), 0);

  settings = Response.json({ external: { google: true } });
  await signInWithGoogle();
  const authorization = await oauth.mock.calls[0].result;
  assert.ok(authorization?.data.url);
  const target = new URL(authorization.data.url);
  assert.equal(target.origin, project);
  assert.equal(target.searchParams.get("provider"), "google");
  assert.equal(target.searchParams.get("redirect_to"), callback);
  assert.equal(target.searchParams.get("code_challenge_method"), "s256");
});
